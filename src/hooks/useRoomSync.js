import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { supabase } from '../config/supabaseClient';
import authService from '../services/authService';
import { RoomService } from '../services/roomService';
import { statsService } from '../services/statsService';
import { subscribeAppResume } from '../utils/appResume';

function buildPlayersSignature(list = [], lockCount = 0) {
  if (!Array.isArray(list) || list.length === 0) return `empty:${lockCount}`;
  const rows = list
    .map((p) => {
      const c = p.counters || {};
      const exposedKey = Array.isArray(p.exposed_cards) ? p.exposed_cards.join(',') : '';
      return `${p.id}:${p.status}:${p.is_connected ? 1 : 0}:${p.in_match ? 1 : 0}:${p.is_alive !== false ? 1 : 0}:${p.elimination_order ?? ''}:${p.eliminations_count ?? 0}:${p.actor_id || ''}:${c.vida ?? ''}/${c.esquiva ?? ''}/${c.oport ?? ''}/${c.item ?? ''}:${exposedKey}:${p.last_activity || ''}`;
    })
    .join('|');
  return `${lockCount}|${rows}`;
}

function buildRoomSignature(r) {
  if (!r) return 'empty';
  const turnLen = Array.isArray(r.turn_order) ? r.turn_order.length : 0;
  return `${r.id}:${r.name || ''}:${r.is_active ? 1 : 0}:${r.master_player_id || ''}:${r.match_status || ''}:${r.match_started_at || ''}:${r.current_turn_player_id || ''}:${r.turn_number || 1}:${turnLen}:${r.last_activity || ''}`;
}

export const useRoomSync = ({ room, currentPlayer, onLeaveRoom, showToast, localization = {} }) => {
  const [players, setPlayers] = useState([]);
  const playersRef = useRef(players);
  playersRef.current = players;
  const [roomData, setRoomData] = useState(room);

  const roomId = room?.id;
  const currentPlayerId = currentPlayer?.id;
  const matchStatus = roomData?.match_status || null;
  const matchStatusRef = useRef(matchStatus);
  matchStatusRef.current = matchStatus;

  const currentPlayerData = useMemo(
    () => players.find((p) => p.id === currentPlayerId) || currentPlayer,
    [players, currentPlayerId, currentPlayer]
  );

  const isAlive = currentPlayerData?.is_alive !== false;
  const isInMatch = currentPlayerData?.in_match === true;

  const onLeaveRoomRef = useRef(onLeaveRoom);
  const showToastRef = useRef(showToast);
  const localizationRef = useRef(localization);
  const hasAnnouncedJoinRef = useRef(false);

  const lastBroadcastAtRef = useRef(0);
  const broadcastThrottleTimerRef = useRef(null);
  const pendingBroadcastRef = useRef(null);

  useEffect(() => {
    onLeaveRoomRef.current = onLeaveRoom;
  }, [onLeaveRoom]);
  useEffect(() => {
    showToastRef.current = showToast;
  }, [showToast]);
  useEffect(() => {
    localizationRef.current = localization;
  }, [localization]);

  const roomChannelRef = useRef(null);
  const reconnectChannelRef = useRef(null);
  const isChannelSubscribedRef = useRef(false);
  const combatListenersRef = useRef(new Set());
  const mapListenersRef = useRef(new Set());
  const activityListenersRef = useRef(new Set());

  const lastSyncTimeRef = useRef(0);
  const lastPlayersHashRef = useRef('');
  const lastRoomHashRef = useRef('');
  const loadSeqRef = useRef(0);
  const isSyncPausedRef = useRef(false);
  const isReconnectingRef = useRef(false);

  const fieldLocksRef = useRef({});
  const sessionIdRef = useRef(`${Date.now()}_${Math.random().toString(36).slice(2, 8)}`);
  const broadcastSeqRef = useRef(0);
  const remoteSeqRef = useRef({});

  const setSyncPaused = useCallback((paused) => {
    isSyncPausedRef.current = Boolean(paused);
  }, []);

  const clearFieldLocks = useCallback(() => {
    fieldLocksRef.current = {};
  }, []);

  const lockPlayerFields = useCallback((playerId, patch, durationMs = 2500) => {
    if (!playerId || !patch) return;
    const until = Date.now() + durationMs;
    if (!fieldLocksRef.current[playerId]) {
      fieldLocksRef.current[playerId] = {};
    }
    Object.entries(patch).forEach(([key, value]) => {
      if (key === 'id') return;
      fieldLocksRef.current[playerId][key] = { value, until };
    });
  }, []);

  const mergeWithFieldLocks = useCallback((playerRow) => {
    if (!playerRow?.id) return playerRow;
    const locks = fieldLocksRef.current[playerRow.id];
    if (!locks) return playerRow;

    const now = Date.now();
    let merged = null;
    let hasActiveLock = false;

    Object.keys(locks).forEach((key) => {
      if (locks[key].until > now) {
        hasActiveLock = true;
        if (!merged) merged = { ...playerRow };
        merged[key] = locks[key].value;
      } else {
        delete locks[key];
      }
    });

    if (!hasActiveLock) {
      delete fieldLocksRef.current[playerRow.id];
    }

    return merged || playerRow;
  }, []);

  const broadcastRoomSync = useCallback(
    (playerPatch = null, { fullSync = false, roomPatch = null, clearLocks = false } = {}) => {
      if (!roomChannelRef.current) return;
      roomChannelRef.current.send({
        type: 'broadcast',
        event: 'room_sync',
        payload: {
          senderId: currentPlayerId,
          sessionId: sessionIdRef.current,
          seq: ++broadcastSeqRef.current,
          playerPatch,
          roomPatch,
          fullSync,
          clearLocks,
          ts: Date.now()
        }
      });
    },
    [currentPlayerId]
  );

  const subscribeCombat = useCallback((listener) => {
    if (typeof listener !== 'function') return () => {};
    combatListenersRef.current.add(listener);
    return () => {
      combatListenersRef.current.delete(listener);
    };
  }, []);

  const sendCombatBroadcast = useCallback(
    (payload = { action: 'refresh' }) => {
      if (!roomChannelRef.current) return;
      roomChannelRef.current.send({
        type: 'broadcast',
        event: 'combat_sync',
        payload: {
          senderId: currentPlayerId,
          ts: Date.now(),
          ...payload
        }
      });
    },
    [currentPlayerId]
  );

  const subscribeMap = useCallback((listener) => {
    if (typeof listener !== 'function') return () => {};
    mapListenersRef.current.add(listener);
    return () => {
      mapListenersRef.current.delete(listener);
    };
  }, []);

  const sendMapBroadcast = useCallback(
    (payload) => {
      if (!roomChannelRef.current || !payload) return;
      roomChannelRef.current.send({
        type: 'broadcast',
        event: 'map_sync',
        payload: {
          senderId: currentPlayerId,
          ts: Date.now(),
          ...payload
        }
      });
    },
    [currentPlayerId]
  );

  const subscribeActivity = useCallback((listener) => {
    if (typeof listener !== 'function') return () => {};
    activityListenersRef.current.add(listener);
    return () => {
      activityListenersRef.current.delete(listener);
    };
  }, []);

  const sendActivityBroadcast = useCallback(
    (entry) => {
      if (!roomChannelRef.current || !entry) return;
      roomChannelRef.current.send({
        type: 'broadcast',
        event: 'room_activity',
        payload: {
          senderId: currentPlayerId,
          entry
        }
      });
    },
    [currentPlayerId]
  );

  const roomRealtime = useMemo(
    () => ({
      subscribeCombat,
      sendCombatBroadcast,
      subscribeMap,
      sendMapBroadcast,
      subscribeActivity,
      sendActivityBroadcast,
      isConnected: () => isChannelSubscribedRef.current
    }),
    [
      subscribeCombat,
      sendCombatBroadcast,
      subscribeMap,
      sendMapBroadcast,
      subscribeActivity,
      sendActivityBroadcast
    ]
  );

  const applyLocalPlayerPatch = useCallback(
    (patch, { fullSync = false } = {}) => {
      if (!currentPlayerId || !patch) return;
      const fullPatch = { id: currentPlayerId, ...patch };
      lockPlayerFields(currentPlayerId, fullPatch, 2500);

      lastPlayersHashRef.current = '';
      setPlayers((prev) => prev.map((p) => (p.id === currentPlayerId ? { ...p, ...fullPatch } : p)));

      const now = Date.now();
      const elapsed = now - lastBroadcastAtRef.current;
      const mergedPatch = pendingBroadcastRef.current
        ? { ...pendingBroadcastRef.current.patch, ...fullPatch }
        : fullPatch;
      const mergedFullSync = Boolean(pendingBroadcastRef.current?.fullSync || fullSync);

      if (elapsed >= 110 || fullSync) {
        if (broadcastThrottleTimerRef.current) {
          clearTimeout(broadcastThrottleTimerRef.current);
          broadcastThrottleTimerRef.current = null;
        }
        pendingBroadcastRef.current = null;
        lastBroadcastAtRef.current = now;
        broadcastRoomSync(mergedPatch, { fullSync: mergedFullSync });
      } else {
        pendingBroadcastRef.current = { patch: mergedPatch, fullSync: mergedFullSync };
        if (!broadcastThrottleTimerRef.current) {
          broadcastThrottleTimerRef.current = setTimeout(() => {
            broadcastThrottleTimerRef.current = null;
            const pending = pendingBroadcastRef.current;
            pendingBroadcastRef.current = null;
            if (pending) {
              lastBroadcastAtRef.current = Date.now();
              broadcastRoomSync(pending.patch, { fullSync: pending.fullSync });
            }
          }, 110 - elapsed);
        }
      }
    },
    [currentPlayerId, lockPlayerFields, broadcastRoomSync]
  );

  const applyLocalRoomPatch = useCallback(
    (roomPatch, { fullSync = true, clearLocks = false } = {}) => {
      if (!roomPatch) return;
      if (clearLocks) {
        fieldLocksRef.current = {};
      }
      lastRoomHashRef.current = '';
      setRoomData((prev) => ({ ...prev, ...roomPatch }));
      broadcastRoomSync(null, { roomPatch, fullSync, clearLocks });
    },
    [broadcastRoomSync]
  );

  const verifyOrReconnectCurrentPlayer = useCallback(async () => {
    if (!currentPlayerId || !roomId || isReconnectingRef.current) return;
    isReconnectingRef.current = true;

    try {
      const { data: myRow, error } = await supabase
        .from('players')
        .select('id, room_id, is_connected')
        .eq('id', currentPlayerId)
        .maybeSingle();

      if (error) {
        console.warn('Aviso temporário ao verificar jogador na sala:', error.message);
        return;
      }

      if (!myRow) {
        showToastRef.current?.(
          localizationRef.current['UI.Room.RemovedFromRoom'] || 'Você foi removido da sala.',
          'error'
        );
        onLeaveRoomRef.current?.();
        return;
      }

      if (myRow.is_connected === false) {
        const reconnRes = await RoomService.reconnectPlayer(currentPlayerId);
        if (!reconnRes.success) {
          const session = await authService.getSession();
          const uid = session?.user?.id;
          if (uid) {
            const banStatus = await authService.checkBanStatus(uid);
            if (banStatus?.banned) {
              await authService.signOut();
              showToastRef.current?.(
                `Sua conta foi banida. Motivo: ${banStatus.reason || 'Não especificado'}`,
                'error',
                6000
              );
              onLeaveRoomRef.current?.();
              return;
            }
          }
          return;
        }
        broadcastRoomSync({ id: currentPlayerId, is_connected: true }, { fullSync: true });
      }
    } catch (err) {
      console.warn('Falha ao verificar reconexão:', err);
    } finally {
      isReconnectingRef.current = false;
    }
  }, [currentPlayerId, roomId, broadcastRoomSync]);

  const loadRoomData = useCallback(async () => {
    if (!roomId || isSyncPausedRef.current) return;

    const reqSeq = ++loadSeqRef.current;
    lastSyncTimeRef.current = Date.now();

    try {
      const [playersRes, roomRes] = await Promise.all([
        RoomService.getRoomPlayers(roomId, true),
        RoomService.getRoomById(roomId)
      ]);

      if (isSyncPausedRef.current || reqSeq !== loadSeqRef.current) return;

      if (playersRes.success && Array.isArray(playersRes.players)) {
        const activePlayers = playersRes.players.map(mergeWithFieldLocks);

        if (currentPlayerId && !activePlayers.some((p) => p.id === currentPlayerId)) {
          await verifyOrReconnectCurrentPlayer();
        } else {
          const activeLockCount = Object.keys(fieldLocksRef.current).length;
          const nextHash = buildPlayersSignature(activePlayers, activeLockCount);
          if (nextHash !== lastPlayersHashRef.current) {
            lastPlayersHashRef.current = nextHash;
            setPlayers(activePlayers);
          }
        }
      }

      if (roomRes.notFound) {
        showToastRef.current?.('Esta sala foi encerrada.', 'info');
        onLeaveRoomRef.current?.();
        return;
      }

      if (roomRes.success && roomRes.room) {
        const nextRoomHash = buildRoomSignature(roomRes.room);
        if (nextRoomHash !== lastRoomHashRef.current) {
          lastRoomHashRef.current = nextRoomHash;
          setRoomData(roomRes.room);
        }
      }
    } catch (err) {
      console.error('Erro ao sincronizar dados da sala:', err);
    }
  }, [roomId, currentPlayerId, mergeWithFieldLocks, verifyOrReconnectCurrentPlayer]);

  // Heartbeat (40s) + reconexão unificada via subscribeAppResume (visibility + online)
  useEffect(() => {
    if (!currentPlayerId || !roomId) return;

    const sendHeartbeat = () => {
      if (document.visibilityState === 'visible') {
        RoomService.updatePlayerFields(currentPlayerId, { is_connected: true });
      }
    };

    const runResumeSync = async () => {
      if (!isChannelSubscribedRef.current) {
        reconnectChannelRef.current?.();
      }
      await verifyOrReconnectCurrentPlayer();
      await loadRoomData();
    };

    const heartbeatTimer = setInterval(sendHeartbeat, 40000);
    const unsubscribeResume = subscribeAppResume(runResumeSync);

    return () => {
      clearInterval(heartbeatTimer);
      unsubscribeResume();
    };
  }, [currentPlayerId, roomId, verifyOrReconnectCurrentPlayer, loadRoomData]);

  // Avisos automáticos de Carta Exposta e Eliminação
  const prevPlayersSnapRef = useRef({});
  useEffect(() => {
    const prevSnap = prevPlayersSnapRef.current;
    const nextSnap = {};

    players.forEach((p) => {
      const exposedCount = Array.isArray(p.exposed_cards) ? p.exposed_cards.length : 0;
      const isAliveNow = p.is_alive !== false;
      nextSnap[p.id] = { exposedCount, isAliveNow, name: p.name };

      const old = prevSnap[p.id];
      if (old && p.id !== currentPlayerId) {
        if (exposedCount > old.exposedCount) {
          showToastRef.current?.(`👁️ ${p.name} expôs uma carta na mesa!`, 'info');
        }
        if (old.isAliveNow && !isAliveNow && matchStatus === 'in_progress') {
          showToastRef.current?.(`☠️ ${p.name} foi eliminado da partida!`, 'error');
        }
        if (!old.isAliveNow && isAliveNow && matchStatus === 'in_progress' && p.in_match === true) {
          showToastRef.current?.(`✨ ${p.name} ressuscitou na partida!`, 'success');
        }
      }
    });

    prevPlayersSnapRef.current = nextSnap;
  }, [players, currentPlayerId, matchStatus]);

  // Canal Realtime Único da Sala
  useEffect(() => {
    if (!roomId) return;

    let isMounted = true;
    let channel = null;
    let reconnectTimer = null;
    let fallbackLoadTimer = null;
    let hasSubscribedOnce = false;
    let hasLoadedInitial = false;
    let setupSeq = 0;

    const triggerInitialLoadIfNeeded = () => {
      if (!isMounted || hasLoadedInitial) return;
      hasLoadedInitial = true;
      loadRoomData();
    };

    const scheduleReconnect = () => {
      if (!isMounted) return;
      clearTimeout(reconnectTimer);
      reconnectTimer = setTimeout(() => {
        if (isMounted) setupChannel();
      }, 2500);
    };

    const setupChannel = async () => {
      if (!isMounted) return;
      const seq = ++setupSeq;
      if (reconnectTimer) {
        clearTimeout(reconnectTimer);
        reconnectTimer = null;
      }
      isChannelSubscribedRef.current = false;

      if (channel) {
        const prevChannel = channel;
        channel = null;
        roomChannelRef.current = null;
        try {
          await supabase.removeChannel(prevChannel);
        } catch {
          /* ignora erro ao remover canal anterior */
        }
      }

      // Aguarda remoção de qualquer canal anterior em estado 'leaving' no mesmo tópico (ex.: remount rápido / StrictMode)
      const topicName = `realtime:kod_room_${roomId}`;
      const staleChannels = (supabase.getChannels?.() || []).filter((c) => c?.topic === topicName);
      for (const stale of staleChannels) {
        try {
          await supabase.removeChannel(stale);
        } catch {
          /* ignora erro ao limpar canal residual */
        }
      }

      if (!isMounted || seq !== setupSeq) return;

      const currentChannel = supabase.channel(`kod_room_${roomId}`, {
        config: { broadcast: { self: false } }
      });
      channel = currentChannel;
      roomChannelRef.current = currentChannel;

      const isCurrentChannel = () => isMounted && roomChannelRef.current === currentChannel;

      currentChannel
        .on('broadcast', { event: 'room_sync' }, ({ payload }) => {
          if (!isCurrentChannel() || isSyncPausedRef.current || !payload) return;

          if (payload.senderId && payload.sessionId && typeof payload.seq === 'number') {
            const last = remoteSeqRef.current[payload.senderId];
            if (last && last.sessionId === payload.sessionId && payload.seq <= last.seq) {
              return;
            }
            remoteSeqRef.current[payload.senderId] = {
              sessionId: payload.sessionId,
              seq: payload.seq
            };
          }

          if (payload.clearLocks) {
            fieldLocksRef.current = {};
          }

          if (payload.roomPatch) {
            lastRoomHashRef.current = '';
            setRoomData((prev) => ({ ...prev, ...payload.roomPatch }));
          }

          if (payload.playerPatch?.id) {
            lockPlayerFields(payload.playerPatch.id, payload.playerPatch, 2500);
            const playerFound = playersRef.current.some((p) => p.id === payload.playerPatch.id);

            if (playerFound) {
              lastPlayersHashRef.current = '';
              setPlayers((prev) =>
                prev.map((p) => (p.id === payload.playerPatch.id ? { ...p, ...payload.playerPatch } : p))
              );
            }

            if (!playerFound || payload.fullSync) {
              loadRoomData();
            }
          } else if (payload.fullSync) {
            loadRoomData();
          }
        })
        .on('broadcast', { event: 'combat_sync' }, ({ payload }) => {
          if (!isCurrentChannel()) return;
          combatListenersRef.current.forEach((fn) => {
            fn({ type: 'broadcast', payload });
          });
        })
        .on('broadcast', { event: 'map_sync' }, ({ payload }) => {
          if (!isCurrentChannel() || !payload) return;
          mapListenersRef.current.forEach((fn) => {
            fn(payload);
          });
        })
        .on('broadcast', { event: 'room_activity' }, ({ payload }) => {
          if (!isCurrentChannel() || !payload?.entry) return;
          if (payload.senderId && payload.senderId === currentPlayerId) return;
          activityListenersRef.current.forEach((fn) => {
            fn(payload.entry);
          });
        })
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'players', filter: `room_id=eq.${roomId}` },
          (payload) => {
            if (!isCurrentChannel() || isSyncPausedRef.current) return;

            if (payload.eventType === 'INSERT' && payload.new) {
              if (payload.new.is_connected !== false || payload.new.in_match === true) {
                const row = mergeWithFieldLocks(payload.new);
                lastPlayersHashRef.current = '';
                setPlayers((prev) => {
                  const exists = prev.some((p) => p.id === row.id);
                  return exists ? prev.map((p) => (p.id === row.id ? { ...p, ...row } : p)) : [...prev, row];
                });
              }
            } else if (payload.eventType === 'UPDATE' && payload.new) {
              if (payload.new.is_connected === false && payload.new.in_match !== true) {
                if (payload.new.id === currentPlayerId) {
                  verifyOrReconnectCurrentPlayer();
                  return;
                }
                lastPlayersHashRef.current = '';
                setPlayers((prev) => prev.filter((p) => p.id !== payload.new.id));
                return;
              }

              if (payload.new.is_connected === false && payload.new.id === currentPlayerId) {
                verifyOrReconnectCurrentPlayer();
                return;
              }

              const row = mergeWithFieldLocks(payload.new);
              lastPlayersHashRef.current = '';
              setPlayers((prev) => {
                const exists = prev.some((p) => p.id === row.id);
                return !exists ? [...prev, row] : prev.map((p) => (p.id === row.id ? { ...p, ...row } : p));
              });
            } else if (payload.eventType === 'DELETE' && payload.old) {
              if (payload.old.id === currentPlayerId) {
                showToastRef.current?.(
                  localizationRef.current['UI.Room.RemovedFromRoom'] || 'Você foi removido da sala.',
                  'error'
                );
                onLeaveRoomRef.current?.();
                return;
              }
              lastPlayersHashRef.current = '';
              setPlayers((prev) => prev.filter((p) => p.id !== payload.old.id));
            }
          }
        )
        .on(
          'postgres_changes',
          { event: 'UPDATE', schema: 'public', table: 'rooms', filter: `id=eq.${roomId}` },
          (payload) => {
            if (!isCurrentChannel() || !payload.new) return;

            const prevMatchStatus = matchStatusRef.current;
            const nextMatchStatus = payload.new.match_status || null;
            const roomWasClosed = payload.new.is_active === false;

            if (prevMatchStatus === 'in_progress' && nextMatchStatus === null) {
              authService.clearLeaderboardCache();
              statsService.clearCache();
            }

            matchStatusRef.current = nextMatchStatus;
            lastRoomHashRef.current = '';
            setRoomData((prev) => ({ ...prev, ...payload.new }));

            if (nextMatchStatus !== prevMatchStatus || roomWasClosed) {
              loadRoomData();
            }
          }
        )
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'combat_notifications', filter: `room_id=eq.${roomId}` },
          (payload) => {
            if (!isCurrentChannel()) return;
            combatListenersRef.current.forEach((fn) => {
              fn({ type: 'postgres_changes', payload });
            });
          }
        )
        .subscribe((status) => {
          if (!isCurrentChannel()) return;
          if (status === 'SUBSCRIBED') {
            // Cancela qualquer reconexão agendada caso o Phoenix tenha recuperado o canal sozinho
            if (reconnectTimer) {
              clearTimeout(reconnectTimer);
              reconnectTimer = null;
            }
            const isReconnect = hasSubscribedOnce;
            hasSubscribedOnce = true;

            if (isReconnect) {
              mapListenersRef.current.forEach((fn) => {
                fn({ action: 'reconnected' });
              });
            }

            isChannelSubscribedRef.current = true;
            if (!hasAnnouncedJoinRef.current && currentPlayerId) {
              hasAnnouncedJoinRef.current = true;
              currentChannel.send({
                type: 'broadcast',
                event: 'room_sync',
                payload: {
                  senderId: currentPlayerId,
                  sessionId: sessionIdRef.current,
                  seq: ++broadcastSeqRef.current,
                  fullSync: true,
                  ts: Date.now()
                }
              });
            }

            // Faz o carregamento inicial dentro do SUBSCRIBED (garantindo zero janela de eventos perdidos)
            // ou recarrega caso seja uma reconexão / caso o fallback já tenha disparado antes do canal abrir.
            if (fallbackLoadTimer) {
              clearTimeout(fallbackLoadTimer);
              fallbackLoadTimer = null;
            }
            hasLoadedInitial = true;
            loadRoomData();

            combatListenersRef.current.forEach((fn) => {
              fn({ type: 'status', status });
            });
          } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
            isChannelSubscribedRef.current = false;
            combatListenersRef.current.forEach((fn) => {
              fn({ type: 'status', status });
            });
            scheduleReconnect();
          }
        });
    };

    reconnectChannelRef.current = setupChannel;
    setupChannel();
    fallbackLoadTimer = setTimeout(triggerInitialLoadIfNeeded, 900);

    const pollTimer = setInterval(() => {
      if (!isMounted || document.visibilityState !== 'visible' || isSyncPausedRef.current) return;
      const elapsed = Date.now() - lastSyncTimeRef.current;
      const targetInterval = isChannelSubscribedRef.current ? 45000 : 4000;
      if (elapsed >= targetInterval) {
        loadRoomData();
      }
    }, 4000);

    return () => {
      isMounted = false;
      isChannelSubscribedRef.current = false;
      reconnectChannelRef.current = null;
      clearTimeout(fallbackLoadTimer);
      clearTimeout(reconnectTimer);
      clearInterval(pollTimer);
      if (broadcastThrottleTimerRef.current) {
        clearTimeout(broadcastThrottleTimerRef.current);
        broadcastThrottleTimerRef.current = null;
      }
      pendingBroadcastRef.current = null;
      roomChannelRef.current = null;
      if (channel) supabase.removeChannel(channel);
    };
  }, [
    roomId,
    currentPlayerId,
    loadRoomData,
    lockPlayerFields,
    mergeWithFieldLocks,
    verifyOrReconnectCurrentPlayer
  ]);

  return {
    players,
    roomData,
    currentPlayerData,
    isAlive,
    isInMatch,
    matchStatus,
    roomRealtime,
    loadRoomData,
    applyLocalPlayerPatch,
    applyLocalRoomPatch,
    broadcastRoomSync,
    clearFieldLocks,
    setSyncPaused
  };
};
