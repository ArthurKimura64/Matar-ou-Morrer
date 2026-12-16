import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import ConfirmModal from '../../components/ConfirmModal';
import { useRoomLive, useRoomStatic } from '../../context/RoomContext';
import { useEscapeKey } from '../../hooks/useEscapeKey';
import { RoomService } from '../../services/roomService';
import { subscribeAppResume } from '../../utils/appResume';
import AddMarkerModal from './AddMarkerModal';
import MapToken, { MapIcon } from './MapToken';
import {
  BASE_DISC_CSS_PX,
  BOARD_DOT_WIDTH_RATIO,
  clamp,
  clampCameraToBounds,
  computeFitScale,
  DRAG_BROADCAST_INTERVAL_MS,
  getDefaultPlayerPos,
  getDeterministicColor,
  getInitials,
  getMaxStageWidth,
  MAX_RELATIVE_ZOOM,
  normalizeMapState
} from './mapMath';
import './RoomMapView.css';

const DOCK_BTN_CLASS =
  'h-8 min-w-8 px-1.5 rounded-lg border-0 bg-transparent text-slate-200 inline-flex items-center justify-center hover:bg-white/15 hover:text-white transition-colors';

// ==================== COMPONENTE PRINCIPAL ====================

const RoomMapView = ({
  roomId: roomIdProp,
  players: playersProp,
  currentPlayer: currentPlayerProp,
  matchStatus: matchStatusProp,
  matchStartedAt: matchStartedAtProp,
  roomRealtime: roomRealtimeProp,
  isMaster: isMasterProp,
  onShowToast: onShowToastProp,
  isActive = true,
  fillContainer = false,
  imageUrl = null
}) => {
  const effectiveImageUrl = useMemo(() => {
    if (imageUrl) return imageUrl;
    if (typeof window !== 'undefined' && window.innerWidth <= 900) {
      return '/MapBoard-mobile.webp';
    }
    return '/MapBoard.webp';
  }, [imageUrl]);
  const staticCtx = useRoomStatic();
  const liveCtx = useRoomLive();
  const roomId = roomIdProp ?? staticCtx?.roomId;
  const players = playersProp ?? liveCtx?.players ?? [];
  const currentPlayer = currentPlayerProp ?? liveCtx?.currentPlayerData;
  const matchStatus = matchStatusProp !== undefined ? matchStatusProp : (liveCtx?.matchStatus ?? null);
  const matchStartedAt =
    matchStartedAtProp !== undefined ? matchStartedAtProp : (liveCtx?.roomData?.match_started_at ?? null);
  const roomRealtime = roomRealtimeProp ?? staticCtx?.roomRealtime;
  const isMaster = isMasterProp !== undefined ? isMasterProp : (liveCtx?.isMaster ?? false);
  const onShowToast = onShowToastProp ?? staticCtx?.showToast;

  const viewportRef = useRef(null);
  const stageRef = useRef(null);
  const zoomReadoutRef = useRef(null);

  const [boardSize, setBoardSize] = useState({ width: 1200, height: 900 });
  const boardSizeRef = useRef(boardSize);
  boardSizeRef.current = boardSize;

  const cameraRef = useRef({ tx: 0, ty: 0, scale: 0.6, rotation: 0, fitScale: 0.6 });

  const [isPanning, setIsPanning] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [pinsLocked, setPinsLocked] = useState(false);
  const [showLabels, setShowLabels] = useState(true);
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const [imageError, setImageError] = useState(false);
  const [selectedMarkerId, setSelectedMarkerId] = useState(null);
  const [pingedPlayerId, setPingedPlayerId] = useState(null);
  const [remoteMovers, setRemoteMovers] = useState({});

  const [showAddMarker, setShowAddMarker] = useState(false);
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [newMarkerLabel, setNewMarkerLabel] = useState('Criatura');
  const [newMarkerIcon, setNewMarkerIcon] = useState('👾');
  const [newMarkerColor, setNewMarkerColor] = useState('#a855f7');

  const [mapState, setMapState] = useState({ players: {}, markers: [] });
  const mapStateRef = useRef(mapState);
  mapStateRef.current = mapState;
  const draggingRef = useRef(null);
  const [draggingKey, setDraggingKey] = useState(null);
  const lastDragBcastRef = useRef(0);
  const moverTimersRef = useRef({});
  const pingTimerRef = useRef(null);

  const pointersRef = useRef(new Map());
  const pinchStartRef = useRef(null);
  const panStartRef = useRef(null);
  const lastTapRef = useRef({ time: 0, x: 0, y: 0 });

  const visiblePlayers = useMemo(
    () =>
      players.filter(
        (p) => p.is_connected !== false || (matchStatus === 'in_progress' && p.in_match === true)
      ),
    [players, matchStatus]
  );

  const loadMapState = useCallback(async () => {
    if (!roomId || draggingRef.current) return;
    const res = await RoomService.getRoomMapState(roomId);
    if (res.success) {
      setMapState(normalizeMapState(res.mapState));
    }
  }, [roomId]);

  useEffect(() => {
    if (isActive) {
      loadMapState();
    } else {
      setIsExpanded(false);
      setShowMoreMenu(false);
    }
  }, [isActive, loadMapState]);

  const prevMatchStartedAtRef = useRef(matchStartedAt);
  useEffect(() => {
    if (matchStartedAt && matchStartedAt !== prevMatchStartedAtRef.current) {
      setSelectedMarkerId(null);
      loadMapState();
    }
    prevMatchStartedAtRef.current = matchStartedAt;
  }, [matchStartedAt, loadMapState]);

  useEffect(() => {
    if (!isActive) return;
    return subscribeAppResume(() => {
      loadMapState();
    });
  }, [isActive, loadMapState]);

  useEffect(() => {
    return () => {
      Object.values(moverTimersRef.current).forEach(clearTimeout);
      if (pingTimerRef.current) clearTimeout(pingTimerRef.current);
    };
  }, []);

  const registerRemoteMover = useCallback((tokenKey, moverName) => {
    if (!tokenKey || !moverName) return;
    setRemoteMovers((prev) => (prev[tokenKey] === moverName ? prev : { ...prev, [tokenKey]: moverName }));
    if (moverTimersRef.current[tokenKey]) {
      clearTimeout(moverTimersRef.current[tokenKey]);
    }
    moverTimersRef.current[tokenKey] = setTimeout(() => {
      delete moverTimersRef.current[tokenKey];
      setRemoteMovers((prev) => {
        if (!prev[tokenKey]) return prev;
        const next = { ...prev };
        delete next[tokenKey];
        return next;
      });
    }, 1100);
  }, []);

  const clearRemoteMover = useCallback((tokenKey) => {
    if (!tokenKey) return;
    if (moverTimersRef.current[tokenKey]) {
      clearTimeout(moverTimersRef.current[tokenKey]);
      delete moverTimersRef.current[tokenKey];
    }
    setRemoteMovers((prev) => {
      if (!prev[tokenKey]) return prev;
      const next = { ...prev };
      delete next[tokenKey];
      return next;
    });
  }, []);

  useEffect(() => {
    const unsubscribe = roomRealtime?.subscribeMap?.((payload) => {
      if (!payload?.action) return;

      if (payload.action === 'move_player' && payload.playerId) {
        const drag = draggingRef.current;
        if (drag && drag.kind === 'player' && drag.id === payload.playerId) return;
        const key = `player:${payload.playerId}`;
        if (payload.isFinal) clearRemoteMover(key);
        else if (payload.moverName) registerRemoteMover(key, payload.moverName);
        setMapState((prev) => ({
          ...prev,
          players: {
            ...prev.players,
            [payload.playerId]: { x: payload.x, y: payload.y }
          }
        }));
      } else if (payload.action === 'move_marker' && payload.id) {
        const drag = draggingRef.current;
        if (drag && drag.kind === 'marker' && drag.id === payload.id) return;
        const key = `marker:${payload.id}`;
        if (payload.isFinal) clearRemoteMover(key);
        else if (payload.moverName) registerRemoteMover(key, payload.moverName);
        setMapState((prev) => ({
          ...prev,
          markers: prev.markers.map((m) => (m.id === payload.id ? { ...m, x: payload.x, y: payload.y } : m))
        }));
      } else if (payload.action === 'full_state' && payload.mapState) {
        const drag = draggingRef.current;
        const normalized = normalizeMapState(payload.mapState);
        if (!drag) {
          setMapState(normalized);
        } else {
          setMapState((prev) => {
            if (drag.kind === 'player' && prev.players[drag.id]) {
              return {
                ...normalized,
                players: { ...normalized.players, [drag.id]: prev.players[drag.id] }
              };
            }
            if (drag.kind === 'marker') {
              const prevMarker = prev.markers.find((m) => m.id === drag.id);
              if (prevMarker) {
                return {
                  ...normalized,
                  markers: normalized.markers.map((m) =>
                    m.id === drag.id ? { ...m, x: prevMarker.x, y: prevMarker.y } : m
                  )
                };
              }
            }
            return normalized;
          });
        }
      } else if (payload.action === 'reconnected') {
        loadMapState();
      }
    });

    return () => unsubscribe?.();
  }, [roomRealtime, registerRemoteMover, clearRemoteMover, loadMapState]);

  const applyCamera = useCallback((desiredCamera, explicitSize = null) => {
    const vp = viewportRef.current;
    const stage = stageRef.current;
    const size = explicitSize || boardSizeRef.current;
    const hasViewportSize = Boolean(vp && vp.clientWidth > 0 && vp.clientHeight > 0);

    const next = hasViewportSize
      ? clampCameraToBounds(desiredCamera, {
          viewportWidth: vp.clientWidth,
          viewportHeight: vp.clientHeight,
          boardSize: size
        })
      : { ...cameraRef.current, ...desiredCamera };

    cameraRef.current = next;

    if (stage) {
      const boardDotPx = size.width * BOARD_DOT_WIDTH_RATIO;
      const naturalScreenPx = boardDotPx * next.scale;
      const clampedScreenPx = clamp(naturalScreenPx, 11, 34);
      const tokenScale = clampedScreenPx / BASE_DISC_CSS_PX / Math.max(next.scale, 0.05);

      // Usa translate() 2D + scale() para reduzir pressão de textura na GPU mobile
      stage.style.transform = `translate(${next.tx.toFixed(1)}px, ${next.ty.toFixed(1)}px) scale(${next.scale.toFixed(4)}) rotate(${next.rotation}deg)`;
      stage.style.setProperty('--map-inv-rot', `${-next.rotation}deg`);
      stage.style.setProperty('--map-token-scale', tokenScale.toFixed(4));
    }

    if (zoomReadoutRef.current) {
      const pct = next.fitScale > 0 ? Math.round((next.scale / next.fitScale) * 100) : 100;
      zoomReadoutRef.current.textContent = `${pct}%`;
    }
  }, []);

  const fitMapToViewport = useCallback(
    (nextRotation = null, explicitSize = null) => {
      const vp = viewportRef.current;
      const size = explicitSize || boardSizeRef.current;
      if (!vp || vp.clientWidth <= 0 || vp.clientHeight <= 0 || !size.width || !size.height) return;

      const rotation = nextRotation !== null ? nextRotation : cameraRef.current.rotation;
      const fitScale = computeFitScale({
        viewportWidth: vp.clientWidth,
        viewportHeight: vp.clientHeight,
        boardSize: size,
        rotation
      });

      applyCamera({ tx: 0, ty: 0, scale: fitScale, rotation }, size);
    },
    [applyCamera]
  );

  const layoutModeKey = `${isActive ? 1 : 0}-${fillContainer ? 1 : 0}-${isExpanded ? 1 : 0}`;

  // Reajusta quando o mapa fica visível ou muda entre Tela Cheia / Dividido
  useEffect(() => {
    if (!isActive || !layoutModeKey) return;
    const raf = requestAnimationFrame(() => {
      const prev = cameraRef.current;
      const wasAtMin = prev.fitScale > 0 && prev.scale <= prev.fitScale * 1.03;
      if (wasAtMin) fitMapToViewport(prev.rotation);
      else applyCamera(prev);
    });
    return () => cancelAnimationFrame(raf);
  }, [isActive, layoutModeKey, applyCamera, fitMapToViewport]);

  useEffect(() => {
    const vp = viewportRef.current;
    if (!vp) return;

    const syncViewportResize = () => {
      if (!vp.clientWidth || !vp.clientHeight) return;
      const prev = cameraRef.current;
      const wasAtMinZoom = prev.fitScale > 0 && prev.scale <= prev.fitScale * 1.03;
      if (wasAtMinZoom) fitMapToViewport(prev.rotation);
      else applyCamera(prev);
    };

    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(syncViewportResize);
      observer.observe(vp);
      return () => observer.disconnect();
    }

    window.addEventListener('resize', syncViewportResize);
    return () => window.removeEventListener('resize', syncViewportResize);
  }, [applyCamera, fitMapToViewport]);

  const closeExpanded = useCallback(() => {
    setShowMoreMenu(false);
    setIsExpanded(false);
  }, []);

  const closeMoreMenu = useCallback(() => {
    setShowMoreMenu(false);
  }, []);

  useEscapeKey(isExpanded && !showAddMarker && !showResetConfirm, closeExpanded);
  useEscapeKey(showMoreMenu, closeMoreMenu);

  const handleImageLoad = useCallback(
    (e) => {
      const img = e.currentTarget;
      const natW = img.naturalWidth || 1600;
      const natH = img.naturalHeight || 1200;
      const maxWidth = getMaxStageWidth();
      const ratio = natW > maxWidth ? maxWidth / natW : 1;
      const nextSize = {
        width: Math.round(natW * ratio),
        height: Math.round(natH * ratio)
      };
      boardSizeRef.current = nextSize;
      setBoardSize(nextSize);
      requestAnimationFrame(() => fitMapToViewport(0, nextSize));
    },
    [fitMapToViewport]
  );

  useEffect(() => {
    const vp = viewportRef.current;
    if (!vp) return;

    const handleWheel = (e) => {
      e.preventDefault();
      const prev = cameraRef.current;
      const factor = e.deltaY < 0 ? 1.15 : 0.87;
      const rect = vp.getBoundingClientRect();
      const cx = e.clientX - (rect.left + rect.width / 2);
      const cy = e.clientY - (rect.top + rect.height / 2);

      const maxScale = Math.max(prev.fitScale * MAX_RELATIVE_ZOOM, 2.4);
      const nextScale = clamp(prev.scale * factor, prev.fitScale, maxScale);
      const scaleRatio = nextScale / prev.scale;

      applyCamera({
        ...prev,
        scale: nextScale,
        tx: cx - (cx - prev.tx) * scaleRatio,
        ty: cy - (cy - prev.ty) * scaleRatio
      });
    };

    vp.addEventListener('wheel', handleWheel, { passive: false });
    return () => vp.removeEventListener('wheel', handleWheel);
  }, [applyCamera]);

  const handleZoomBy = useCallback(
    (factor) => {
      const prev = cameraRef.current;
      const maxScale = Math.max(prev.fitScale * MAX_RELATIVE_ZOOM, 2.4);
      const nextScale = clamp(prev.scale * factor, prev.fitScale, maxScale);
      const scaleRatio = nextScale / prev.scale;

      applyCamera({
        ...prev,
        scale: nextScale,
        tx: prev.tx * scaleRatio,
        ty: prev.ty * scaleRatio
      });
    },
    [applyCamera]
  );

  const handleRotateBy90 = useCallback(() => {
    const vp = viewportRef.current;
    if (!vp) return;

    const prev = cameraRef.current;
    const nextRotation = (prev.rotation + 90) % 360;
    const nextFitScale = computeFitScale({
      viewportWidth: vp.clientWidth,
      viewportHeight: vp.clientHeight,
      boardSize: boardSizeRef.current,
      rotation: nextRotation
    });

    const relativeZoom = prev.fitScale > 0 ? prev.scale / prev.fitScale : 1;
    applyCamera({
      tx: -prev.ty,
      ty: prev.tx,
      scale: nextFitScale * relativeZoom,
      rotation: nextRotation
    });
  }, [applyCamera]);

  const handleFocusMyPin = useCallback(() => {
    if (!currentPlayer?.id) return;
    const myIdx = visiblePlayers.findIndex((p) => p.id === currentPlayer.id);
    if (myIdx === -1) return;

    const savedPos = mapState.players[currentPlayer.id];
    const pos = savedPos || getDefaultPlayerPos(myIdx, visiblePlayers.length);

    const { width, height } = boardSizeRef.current;
    const prev = cameraRef.current;
    const targetScale = Math.max(prev.scale, prev.fitScale * 2.5);

    const bx = ((pos.x - 50) / 100) * width;
    const by = ((pos.y - 50) / 100) * height;
    const rad = (prev.rotation * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    const rx = bx * cos - by * sin;
    const ry = bx * sin + by * cos;

    applyCamera({
      ...prev,
      scale: targetScale,
      tx: -targetScale * rx,
      ty: -targetScale * ry
    });

    setPingedPlayerId(currentPlayer.id);
    if (pingTimerRef.current) clearTimeout(pingTimerRef.current);
    pingTimerRef.current = setTimeout(() => setPingedPlayerId(null), 1500);
  }, [currentPlayer?.id, visiblePlayers, mapState.players, applyCamera]);

  // ==================== PAN, PINÇA E DUPLO TOQUE ====================

  const handleViewportPointerDown = useCallback((e) => {
    if (draggingRef.current) return;
    setSelectedMarkerId(null);
    setShowMoreMenu(false);

    e.currentTarget.setPointerCapture(e.pointerId);
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointersRef.current.size === 1) {
      setIsPanning(true);
      panStartRef.current = {
        clientX: e.clientX,
        clientY: e.clientY,
        tx: cameraRef.current.tx,
        ty: cameraRef.current.ty,
        moved: false
      };
      pinchStartRef.current = null;
    } else if (pointersRef.current.size === 2) {
      setIsPanning(false);
      panStartRef.current = null;
      const rect = e.currentTarget.getBoundingClientRect();
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);

      pinchStartRef.current = {
        dist: Math.max(dist, 1),
        midX: (pts[0].x + pts[1].x) / 2 - (rect.left + rect.width / 2),
        midY: (pts[0].y + pts[1].y) / 2 - (rect.top + rect.height / 2),
        scale: cameraRef.current.scale,
        tx: cameraRef.current.tx,
        ty: cameraRef.current.ty
      };
    }
  }, []);

  const handleViewportPointerMove = useCallback(
    (e) => {
      if (!pointersRef.current.has(e.pointerId)) return;
      pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (pointersRef.current.size === 2 && pinchStartRef.current) {
        const start = pinchStartRef.current;
        const prev = cameraRef.current;
        const rect = e.currentTarget.getBoundingClientRect();
        const pts = Array.from(pointersRef.current.values());
        const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        const curMidX = (pts[0].x + pts[1].x) / 2 - (rect.left + rect.width / 2);
        const curMidY = (pts[0].y + pts[1].y) / 2 - (rect.top + rect.height / 2);

        const maxScale = Math.max(prev.fitScale * MAX_RELATIVE_ZOOM, 2.4);
        const nextScale = clamp(start.scale * (dist / start.dist), prev.fitScale, maxScale);
        const ratio = nextScale / start.scale;

        applyCamera({
          ...prev,
          scale: nextScale,
          tx: curMidX - (start.midX - start.tx) * ratio,
          ty: curMidY - (start.midY - start.ty) * ratio
        });
      } else if (pointersRef.current.size === 1 && panStartRef.current) {
        const start = panStartRef.current;
        const dx = e.clientX - start.clientX;
        const dy = e.clientY - start.clientY;
        if (!start.moved && Math.hypot(dx, dy) > 6) {
          start.moved = true;
        }
        applyCamera({
          ...cameraRef.current,
          tx: start.tx + dx,
          ty: start.ty + dy
        });
      }
    },
    [applyCamera]
  );

  const handleViewportPointerUp = useCallback(
    (e) => {
      const wasCleanTap = pointersRef.current.size === 1 && panStartRef.current && !panStartRef.current.moved;

      pointersRef.current.delete(e.pointerId);
      if (pointersRef.current.size < 2) {
        pinchStartRef.current = null;
      }
      if (pointersRef.current.size === 1) {
        const [remaining] = Array.from(pointersRef.current.values());
        panStartRef.current = {
          clientX: remaining.x,
          clientY: remaining.y,
          tx: cameraRef.current.tx,
          ty: cameraRef.current.ty,
          moved: true
        };
        setIsPanning(true);
      } else {
        panStartRef.current = null;
        setIsPanning(false);
      }

      if (wasCleanTap && e.type === 'pointerup') {
        const now = Date.now();
        const prevTap = lastTapRef.current;
        const isDoubleTap =
          now - prevTap.time < 300 && Math.hypot(e.clientX - prevTap.x, e.clientY - prevTap.y) < 30;

        if (isDoubleTap) {
          lastTapRef.current = { time: 0, x: 0, y: 0 };
          const vp = viewportRef.current;
          if (!vp) return;
          const prev = cameraRef.current;
          const relativeZoom = prev.fitScale > 0 ? prev.scale / prev.fitScale : 1;

          if (relativeZoom < 2.2) {
            const rect = vp.getBoundingClientRect();
            const cx = e.clientX - (rect.left + rect.width / 2);
            const cy = e.clientY - (rect.top + rect.height / 2);
            const nextScale = prev.fitScale * 2.6;
            const scaleRatio = nextScale / prev.scale;
            applyCamera({
              ...prev,
              scale: nextScale,
              tx: cx - (cx - prev.tx) * scaleRatio,
              ty: cy - (cy - prev.ty) * scaleRatio
            });
          } else {
            fitMapToViewport();
          }
        } else {
          lastTapRef.current = { time: now, x: e.clientX, y: e.clientY };
        }
      }
    },
    [applyCamera, fitMapToViewport]
  );

  // ==================== ARRASTE OTIMIZADO DE PINOS (DOM DIRETO) ====================

  const handleTokenPointerDown = useCallback(
    (e, kind, id, startX, startY) => {
      if (pinsLocked) return;
      e.stopPropagation();
      setShowMoreMenu(false);
      setSelectedMarkerId(kind === 'marker' ? id : null);

      const targetEl = e.currentTarget;
      targetEl.setPointerCapture(e.pointerId);
      draggingRef.current = {
        kind,
        id,
        el: targetEl,
        pointerId: e.pointerId,
        startClientX: e.clientX,
        startClientY: e.clientY,
        startX,
        startY,
        currentX: startX,
        currentY: startY,
        moved: false
      };
      setDraggingKey(`${kind}:${id}`);
    },
    [pinsLocked]
  );

  const handleTokenPointerMove = useCallback(
    (e) => {
      const drag = draggingRef.current;
      if (!drag || drag.pointerId !== e.pointerId) return;
      e.stopPropagation();

      const { width, height } = boardSizeRef.current;
      if (!width || !height) return;

      const dxScreen = e.clientX - drag.startClientX;
      const dyScreen = e.clientY - drag.startClientY;

      if (!drag.moved && Math.hypot(dxScreen, dyScreen) < 3) return;
      drag.moved = true;

      const { scale, rotation } = cameraRef.current;
      const sdx = dxScreen / scale;
      const sdy = dyScreen / scale;

      const rad = (rotation * Math.PI) / 180;
      const cos = Math.cos(rad);
      const sin = Math.sin(rad);
      const localDx = sdx * cos + sdy * sin;
      const localDy = -sdx * sin + sdy * cos;

      const nextX = Number(clamp(drag.startX + (localDx / width) * 100, 1, 99).toFixed(2));
      const nextY = Number(clamp(drag.startY + (localDy / height) * 100, 1, 99).toFixed(2));

      drag.currentX = nextX;
      drag.currentY = nextY;

      // Move direto no DOM sem disparar 60-120 re-renders por segundo no React
      if (drag.el) {
        drag.el.style.left = `${nextX}%`;
        drag.el.style.top = `${nextY}%`;
      }

      const now = Date.now();
      if (now - lastDragBcastRef.current >= DRAG_BROADCAST_INTERVAL_MS) {
        lastDragBcastRef.current = now;
        const moverName = currentPlayer?.name || 'Jogador';
        roomRealtime?.sendMapBroadcast?.(
          drag.kind === 'player'
            ? { action: 'move_player', playerId: drag.id, x: nextX, y: nextY, moverName }
            : { action: 'move_marker', id: drag.id, x: nextX, y: nextY, moverName }
        );
      }
    },
    [roomRealtime, currentPlayer?.name]
  );

  const handleTokenPointerUp = useCallback(
    async (e) => {
      const drag = draggingRef.current;
      if (!drag || drag.pointerId !== e.pointerId) return;
      e.stopPropagation();

      draggingRef.current = null;
      setDraggingKey(null);

      if (!drag.moved) return;

      const { kind, id, currentX, currentY } = drag;

      // Grava 1 única vez no estado React ao soltar
      if (kind === 'player') {
        setMapState((prev) => ({
          ...prev,
          players: { ...prev.players, [id]: { x: currentX, y: currentY } }
        }));
      } else {
        setMapState((prev) => ({
          ...prev,
          markers: prev.markers.map((m) => (m.id === id ? { ...m, x: currentX, y: currentY } : m))
        }));
      }

      const action = kind === 'player' ? 'move_player' : 'move_marker';
      const payload =
        kind === 'player' ? { playerId: id, x: currentX, y: currentY } : { id, x: currentX, y: currentY };

      roomRealtime?.sendMapBroadcast?.({ action, ...payload, isFinal: true });

      const res = await RoomService.updateRoomMapState(roomId, action, payload);
      if (!res.success) {
        onShowToast?.(res.error || 'Erro ao salvar posição no mapa', 'error');
      }
    },
    [roomId, roomRealtime, onShowToast]
  );

  const handleTokenPointerCancel = useCallback(
    (e) => {
      const drag = draggingRef.current;
      if (!drag || drag.pointerId !== e.pointerId) return;
      e.stopPropagation();

      if (drag.el) {
        drag.el.style.left = `${drag.startX}%`;
        drag.el.style.top = `${drag.startY}%`;
      }

      if (drag.moved) {
        const action = drag.kind === 'player' ? 'move_player' : 'move_marker';
        const payload =
          drag.kind === 'player'
            ? { playerId: drag.id, x: drag.startX, y: drag.startY }
            : { id: drag.id, x: drag.startX, y: drag.startY };
        roomRealtime?.sendMapBroadcast?.({ action, ...payload, isFinal: true });
      }

      draggingRef.current = null;
      setDraggingKey(null);
    },
    [roomRealtime]
  );

  // ==================== MARCADORES & LIMPEZA (ANFITRIÃO) ====================

  const handleCreateMarker = useCallback(
    async (e) => {
      e.preventDefault();
      const id = `mk_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const payload = {
        id,
        label: newMarkerLabel.trim() || 'Marcador',
        icon: newMarkerIcon || '📍',
        color: newMarkerColor || '#f59e0b',
        x: 50,
        y: 50,
        ownerId: currentPlayer?.id || null
      };

      setShowAddMarker(false);
      const res = await RoomService.updateRoomMapState(roomId, 'add_marker', payload);
      if (res.success && res.mapState) {
        setMapState(normalizeMapState(res.mapState));
        roomRealtime?.sendMapBroadcast?.({ action: 'full_state', mapState: res.mapState });
        onShowToast?.(
          `Marcador "${payload.label}" adicionado no centro! Arraste para mover ou toque nele para remover.`,
          'info',
          5000
        );
      } else {
        onShowToast?.(res.error || 'Erro ao adicionar marcador', 'error');
      }
    },
    [roomId, currentPlayer?.id, newMarkerLabel, newMarkerIcon, newMarkerColor, roomRealtime, onShowToast]
  );

  const handleRemoveMarker = useCallback(
    async (e, markerId) => {
      e.stopPropagation();
      setSelectedMarkerId(null);
      const removedMarker = mapStateRef.current.markers.find((m) => m.id === markerId) || null;
      const res = await RoomService.updateRoomMapState(roomId, 'remove_marker', { id: markerId });
      if (res.success && res.mapState) {
        setMapState(normalizeMapState(res.mapState));
        roomRealtime?.sendMapBroadcast?.({ action: 'full_state', mapState: res.mapState });

        if (removedMarker && onShowToast) {
          const restorePayload = {
            id: removedMarker.id,
            label: removedMarker.label || 'Marcador',
            icon: removedMarker.icon || '📍',
            color: removedMarker.color || '#f59e0b',
            x: removedMarker.x ?? 50,
            y: removedMarker.y ?? 50,
            ownerId: removedMarker.ownerId ?? currentPlayer?.id ?? null
          };
          onShowToast(`Marcador "${restorePayload.label}" removido.`, 'info', 5500, {
            action: {
              label: '↩️ Desfazer',
              onClick: async () => {
                const undoRes = await RoomService.updateRoomMapState(roomId, 'add_marker', restorePayload);
                if (undoRes.success && undoRes.mapState) {
                  setMapState(normalizeMapState(undoRes.mapState));
                  roomRealtime?.sendMapBroadcast?.({ action: 'full_state', mapState: undoRes.mapState });
                } else {
                  onShowToast(undoRes.error || 'Não foi possível restaurar o marcador.', 'error');
                }
              }
            }
          });
        }
      } else {
        onShowToast?.(res.error || 'Erro ao remover marcador', 'error');
      }
    },
    [roomId, currentPlayer?.id, roomRealtime, onShowToast]
  );

  const handleConfirmResetMap = useCallback(async () => {
    setShowResetConfirm(false);
    const res = await RoomService.updateRoomMapState(roomId, 'reset_map', {});
    if (res.success && res.mapState) {
      setMapState(normalizeMapState(res.mapState));
      roomRealtime?.sendMapBroadcast?.({ action: 'full_state', mapState: res.mapState });
      onShowToast?.('Posições e marcadores do mapa foram limpos.', 'info');
    } else {
      onShowToast?.(res.error || 'Erro ao limpar mapa', 'error');
    }
  }, [roomId, roomRealtime, onShowToast]);

  const stopControlsPointer = useCallback((e) => e.stopPropagation(), []);

  const viewportSizeClass = isExpanded
    ? 'fixed inset-0 w-screen h-dvh rounded-none border-0 z-30'
    : fillContainer
    ? 'w-full h-full min-h-55 rounded-xl border border-kod-border'
    : 'map-viewport-normal rounded-xl border border-kod-border';

  return (
    <section className={fillContainer ? 'h-full w-full' : 'w-full'} aria-label="Mapa interativo da sala">
      <div
        ref={viewportRef}
        className={`map-viewport ${isPanning ? 'is-panning' : ''} ${viewportSizeClass}`}
        onPointerDown={handleViewportPointerDown}
        onPointerMove={handleViewportPointerMove}
        onPointerUp={handleViewportPointerUp}
        onPointerCancel={handleViewportPointerUp}
      >
        {/* Botão claro para sair da Tela Cheia (Mobile e Desktop) */}
        {isExpanded && (
          <div
            className="absolute right-3 z-40 pointer-events-auto"
            style={{ top: 'max(12px, env(safe-area-inset-top, 12px))' }}
            onPointerDown={stopControlsPointer}
          >
            <button
              type="button"
              onClick={() => {
                setShowMoreMenu(false);
                setIsExpanded(false);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-zinc-950/90 border border-white/35 text-white text-xs sm:text-sm font-bold shadow-2xl backdrop-blur-md hover:bg-red-600/90 hover:border-red-300 active:scale-95 transition-all"
              aria-label="Sair da tela cheia"
            >
              <span aria-hidden="true">✕</span>
              <span>Sair da Tela Cheia</span>
            </button>
          </div>
        )}

        {/* Cápsula Única de Controles */}
        <div
          className={`map-dock-wrap ${isExpanded ? 'is-expanded-mobile' : ''}`}
          onPointerDown={stopControlsPointer}
          onWheel={stopControlsPointer}
        >
          <div
            className="inline-flex items-center gap-0.5 p-1 rounded-xl bg-zinc-950/85 border border-white/15 backdrop-blur-md shadow-2xl"
            role="toolbar"
            aria-label="Controles do mapa"
          >
            <button
              type="button"
              className={DOCK_BTN_CLASS}
              onClick={() => handleZoomBy(0.8)}
              title="Diminuir zoom"
              aria-label="Diminuir zoom"
            >
              <MapIcon name="minus" />
            </button>

            <button
              ref={zoomReadoutRef}
              type="button"
              className={`${DOCK_BTN_CLASS} min-w-11 text-xs font-bold tabular-nums text-white`}
              onClick={() => fitMapToViewport()}
              title="Clique para centralizar o mapa na tela"
              aria-label="Centralizar mapa"
            >
              100%
            </button>

            <button
              type="button"
              className={DOCK_BTN_CLASS}
              onClick={() => handleZoomBy(1.25)}
              title="Aumentar zoom"
              aria-label="Aumentar zoom"
            >
              <MapIcon name="plus" />
            </button>

            <span className="w-px h-5 mx-0.5 bg-white/15 shrink-0" aria-hidden="true" />

            <button
              type="button"
              className={DOCK_BTN_CLASS}
              onClick={handleRotateBy90}
              title="Girar mapa 90°"
              aria-label="Girar mapa 90 graus"
            >
              <MapIcon name="rotate" />
            </button>

            <button
              type="button"
              className={DOCK_BTN_CLASS}
              onClick={handleFocusMyPin}
              title="Ir para o meu pino"
              aria-label="Ir para o meu pino"
            >
              <MapIcon name="focusMe" />
            </button>

            <span className="w-px h-5 mx-0.5 bg-white/15 shrink-0" aria-hidden="true" />

            <button
              type="button"
              className={`${DOCK_BTN_CLASS} ${pinsLocked ? 'bg-amber-500/25 text-amber-400' : ''}`}
              onClick={() => setPinsLocked((prev) => !prev)}
              title={
                pinsLocked
                  ? 'Pinos travados — clique para voltar a arrastar pinos'
                  : 'Travar pinos (move apenas a câmera)'
              }
              aria-label={pinsLocked ? 'Destravar pinos' : 'Travar pinos'}
              aria-pressed={pinsLocked}
            >
              <MapIcon name={pinsLocked ? 'lock' : 'unlock'} />
            </button>

            <button
              type="button"
              className={`${DOCK_BTN_CLASS} text-emerald-400 hover:bg-emerald-500/20 hover:text-emerald-300`}
              onClick={() => {
                setShowMoreMenu(false);
                setShowAddMarker(true);
              }}
              title="Adicionar marcador (criatura, ilusão, torreta, bomba...)"
              aria-label="Adicionar marcador"
            >
              <MapIcon name="pinPlus" />
            </button>

            <span className="w-px h-5 mx-0.5 bg-white/15 shrink-0" aria-hidden="true" />

            <button
              type="button"
              className={`${DOCK_BTN_CLASS} ${isExpanded ? 'bg-kod-accent/20 text-kod-accent' : ''}`}
              onClick={() => {
                setShowMoreMenu(false);
                setIsExpanded((prev) => !prev);
              }}
              title={isExpanded ? 'Sair da tela cheia (Esc)' : 'Expandir em tela cheia'}
              aria-label={isExpanded ? 'Sair da tela cheia' : 'Tela cheia'}
            >
              <MapIcon name={isExpanded ? 'shrink' : 'expand'} />
            </button>

            <button
              type="button"
              className={`${DOCK_BTN_CLASS} ${showMoreMenu ? 'bg-kod-accent/20 text-kod-accent' : ''}`}
              onClick={() => setShowMoreMenu((prev) => !prev)}
              title="Mais opções"
              aria-label="Mais opções do mapa"
              aria-expanded={showMoreMenu}
              aria-haspopup="menu"
            >
              <MapIcon name="more" />
            </button>
          </div>

          {showMoreMenu && (
            <div className="map-popover-wrap w-52 rounded-xl bg-zinc-950/95 border border-white/20 p-2 backdrop-blur-md shadow-2xl flex flex-col gap-1.5">
              <button
                type="button"
                className="kod-btn kod-btn-sm kod-btn-outline w-full text-xs"
                onClick={() => {
                  setShowLabels((prev) => !prev);
                  setShowMoreMenu(false);
                }}
              >
                {showLabels ? '🏷️ Ocultar nomes nos pinos' : '🏷️ Mostrar nomes nos pinos'}
              </button>

              {isMaster && (
                <button
                  type="button"
                  className="kod-btn kod-btn-sm kod-btn-outline border-kod-danger text-kod-danger hover:bg-kod-danger/15 w-full text-xs"
                  onClick={() => {
                    setShowMoreMenu(false);
                    setShowResetConfirm(true);
                  }}
                >
                  🧹 Limpar pinos e marcadores
                </button>
              )}
            </div>
          )}
        </div>

        {/* Palco do Tabuleiro */}
        {imageError ? (
          <div className="text-center p-5 text-kod-main max-w-md">
            <div className="text-4xl" aria-hidden="true">
              🗺️
            </div>
            <h3 className="text-sm font-bold text-kod-warning mt-2 mb-1">Imagem do mapa não encontrada</h3>
            <p className="text-xs text-kod-muted m-0">
              Salve a imagem do tabuleiro em <code>public/MapBoard.webp</code> para visualizar o mapa aqui.
            </p>
          </div>
        ) : (
          <div
            ref={stageRef}
            className="map-board-stage"
            style={{ width: `${boardSize.width}px`, height: `${boardSize.height}px` }}
          >
            <img
              src={effectiveImageUrl}
              alt="Mapa Kill or Die"
              className="map-board-image"
              draggable={false}
              decoding="async"
              onLoad={handleImageLoad}
              onError={() => setImageError(true)}
            />

            <div className="map-overlay-layer">
              {visiblePlayers.map((player, idx) => {
                const savedPos = mapState.players[player.id];
                const pos = savedPos || getDefaultPlayerPos(idx, visiblePlayers.length);
                const isDead =
                  matchStatus === 'in_progress' && player.in_match === true && player.is_alive === false;
                const tokenKey = `player:${player.id}`;

                return (
                  <MapToken
                    key={player.id}
                    kind="player"
                    id={player.id}
                    x={pos.x}
                    y={pos.y}
                    color={getDeterministicColor(player.id)}
                    symbol={isDead ? '💀' : getInitials(player.name)}
                    label={player.name}
                    title={player.character_name ? `${player.name} (${player.character_name})` : player.name}
                    showLabel={showLabels}
                    isMe={player.id === currentPlayer?.id}
                    isDead={isDead}
                    isLocked={pinsLocked}
                    isSelected={false}
                    isDragging={draggingKey === tokenKey}
                    isPinged={pingedPlayerId === player.id}
                    movingBy={remoteMovers[tokenKey] || null}
                    onPointerDown={handleTokenPointerDown}
                    onPointerMove={handleTokenPointerMove}
                    onPointerUp={handleTokenPointerUp}
                    onPointerCancel={handleTokenPointerCancel}
                  />
                );
              })}

              {mapState.markers.map((marker) => {
                const tokenKey = `marker:${marker.id}`;
                return (
                  <MapToken
                    key={marker.id}
                    kind="marker"
                    id={marker.id}
                    x={marker.x}
                    y={marker.y}
                    color={marker.color || '#f59e0b'}
                    symbol={marker.icon || '📍'}
                    label={marker.label}
                    title={`${marker.label} (toque para remover ou arraste para mover)`}
                    showLabel={showLabels}
                    isMe={false}
                    isDead={false}
                    isLocked={pinsLocked}
                    isSelected={selectedMarkerId === marker.id}
                    isDragging={draggingKey === tokenKey}
                    isPinged={false}
                    movingBy={remoteMovers[tokenKey] || null}
                    onPointerDown={handleTokenPointerDown}
                    onPointerMove={handleTokenPointerMove}
                    onPointerUp={handleTokenPointerUp}
                    onPointerCancel={handleTokenPointerCancel}
                    onRemove={handleRemoveMarker}
                  />
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Modal: Adicionar Marcador Extra */}
      <AddMarkerModal
        show={showAddMarker}
        onClose={() => setShowAddMarker(false)}
        onSubmit={handleCreateMarker}
        markerIcon={newMarkerIcon}
        onChangeIcon={setNewMarkerIcon}
        markerLabel={newMarkerLabel}
        onChangeLabel={setNewMarkerLabel}
        markerColor={newMarkerColor}
        onChangeColor={setNewMarkerColor}
      />

      <ConfirmModal
        show={showResetConfirm}
        title="🧹 Limpar Mapa"
        message="Deseja resetar as posições de todos os jogadores para o centro e apagar todos os marcadores extras da sala?"
        confirmLabel="Sim, limpar mapa"
        cancelLabel="Cancelar"
        confirmVariant="danger"
        onConfirm={handleConfirmResetMap}
        onCancel={() => setShowResetConfirm(false)}
      />
    </section>
  );
};

export default memo(RoomMapView);
