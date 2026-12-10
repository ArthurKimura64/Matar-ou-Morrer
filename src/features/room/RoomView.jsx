import React, { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import BaseModal from '../../components/BaseModal';
import ConfirmModal from '../../components/ConfirmModal';
import ViewLoader from '../../components/ViewLoader';
import { RoomProvider } from '../../context/RoomContext';
import { useEscapeKey } from '../../hooks/useEscapeKey';
import { useRoomSync } from '../../hooks/useRoomSync';
import { useToast } from '../../hooks/useToast';
import {
  createRoomActivityEntry,
  EMPTY_COMBAT_SNAPSHOT,
  getTurnState,
  MAX_ROOM_ACTIVITY_ENTRIES,
  rollDice
} from '../../rules';
import { CombatService } from '../../services/combatService';
import { RoomService } from '../../services/roomService';
import {
  buildPublicCharacteristicsSummary,
  hydrateSelections,
  serializeSelections
} from '../../utils/playerStateCodec';
import CharacterBuilder from '../character/CharacterBuilder';
import CharacterSelection from '../character/CharacterSelection';
import CharacterSheet from '../character/CharacterSheet';
import CombatPanel from '../combat/CombatPanel';
import MatchBar from './MatchBar';
import PlayersSidebar from './PlayersSidebar';
import RoomActivitySidebar from './RoomActivitySidebar';
import TableCards from './TableCards';
import TurnTrackerBar from './TurnTrackerBar';
import './RoomHud.css';

const RoomMapView = lazy(() => import('../map/RoomMapView'));

const RoomView = ({
  room,
  currentPlayer,
  gameData,
  localization = {},
  onLeaveRoom,
  initialInternalView = 'selection',
  initialActor = null,
  initialSelections = null,
  initialPrivateState = null,
  onStateChange = null,
  backInterceptRef = null
}) => {
  const roomId = room?.id;
  const currentPlayerId = currentPlayer?.id;
  const normalizedInitialView =
    initialInternalView === 'lobby' ? 'selection' : initialInternalView || 'selection';

  const { showToast } = useToast();

  const [internalView, setInternalView] = useState(normalizedInitialView);
  const [selectedActor, setSelectedActor] = useState(initialActor || null);
  const [characterSelections, setCharacterSelections] = useState(initialSelections || null);
  const [privateState, setPrivateState] = useState(() => ({
    used_items: initialPrivateState?.used_items || [],
    unlocked_items: initialPrivateState?.unlocked_items || [],
    notes: initialPrivateState?.notes || {}
  }));
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const [openSidebar, setOpenSidebar] = useState(null);
  const [characterMode, setCharacterMode] = useState('mode1');
  const [playerToKick, setPlayerToKick] = useState(null);
  const [playerToEliminate, setPlayerToEliminate] = useState(null);
  const [masterElimKillerId, setMasterElimKillerId] = useState('');
  const [masterElimLoading, setMasterElimLoading] = useState(false);
  const [showLeaveConfirm, setShowLeaveConfirm] = useState(false);
  const [preselectedAttack, setPreselectedAttack] = useState(null);
  const [activeMainTab, setActiveMainTab] = useState('character'); // 'character' | 'map'
  const [hasOpenedMap, setHasOpenedMap] = useState(false);
  const [combatSnapshot, setCombatSnapshot] = useState(EMPTY_COMBAT_SNAPSHOT);

  const [roomActivities, setRoomActivities] = useState([]);
  const [unreadActivityCount, setUnreadActivityCount] = useState(0);
  const [lastTableRoll, setLastTableRoll] = useState(null);

  const openSidebarRef = useRef(openSidebar);
  openSidebarRef.current = openSidebar;
  const onStateChangeRef = useRef(onStateChange);
  const hasRestoredInitialSheetRef = useRef(false);
  const prevCombatActiveRef = useRef(false);

  useEffect(() => {
    onStateChangeRef.current = onStateChange;
  }, [onStateChange]);

  // Sincronização em tempo real da sala
  const {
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
  } = useRoomSync({
    room,
    currentPlayer,
    onLeaveRoom,
    showToast,
    localization
  });

  const turnState = useMemo(
    () => getTurnState({ roomData, players, currentPlayerId }),
    [roomData, players, currentPlayerId]
  );
  const isRoomMaster = Boolean(currentPlayerId && roomData?.master_player_id === currentPlayerId);
  const connectedPlayersCount = useMemo(
    () => players.filter((p) => p.is_connected !== false).length,
    [players]
  );

  const handleSelectMainTab = useCallback((tab) => {
    if (tab === 'map') setHasOpenedMap(true);
    setActiveMainTab(tab);
  }, []);

  const pushRoomActivity = useCallback(
    (entryData, { broadcast = true } = {}) => {
      const entry = entryData?.id ? entryData : createRoomActivityEntry(entryData);

      setRoomActivities((prev) => {
        if (prev.some((item) => item.id === entry.id)) return prev;
        return [entry, ...prev].slice(0, MAX_ROOM_ACTIVITY_ENTRIES);
      });

      if (openSidebarRef.current !== 'activity') {
        setUnreadActivityCount((prev) => prev + 1);
      }

      if (broadcast) {
        roomRealtime?.sendActivityBroadcast?.(entry);
      }
    },
    [roomRealtime]
  );

  const handleRollTableDice = useCallback(
    ({ sides, count = 1, label = '' }) => {
      const result = rollDice({ sides, count });
      const enriched = { ...result, label };
      setLastTableRoll(enriched);

      const rollsDetail =
        result.count > 1
          ? `Dados: [${result.rolls.join(', ')}] • Soma: ${result.total}`
          : result.isCriticalMax
            ? `Resultado máximo em ${result.notation}!`
            : result.isCriticalMin
              ? `Resultado mínimo em ${result.notation}.`
              : `Dado: ${result.notation}`;

      const labelPrefix = label ? `${label} (${result.notation})` : result.notation;

      pushRoomActivity({
        category: 'dice',
        icon: '🎲',
        actorId: currentPlayerData?.id || currentPlayerId,
        actorName: currentPlayerData?.name || currentPlayer?.name || 'Jogador',
        title: `rolou ${labelPrefix}: ${result.total}`,
        detail: rollsDetail
      });

      showToast?.(`🎲 ${labelPrefix}: ${result.total}`, 'info');
      return enriched;
    },
    [
      currentPlayerData?.id,
      currentPlayerData?.name,
      currentPlayerId,
      currentPlayer?.name,
      pushRoomActivity,
      showToast
    ]
  );

  const handleRollTerrain = useCallback(
    ({ terrainLabel, sides, count = 1 }) => {
      handleRollTableDice({
        sides,
        count,
        label: `Terreno — ${terrainLabel}`
      });
    },
    [handleRollTableDice]
  );

  const handleAbilityUsed = useCallback(
    ({ itemLabel, forced }) => {
      if (!forced) return;
      const actorName = currentPlayerData?.name || currentPlayer?.name || 'Jogador';
      pushRoomActivity({
        category: 'table',
        icon: '⚠️',
        actorId: currentPlayerData?.id || currentPlayerId,
        actorName,
        title: `usou "${itemLabel}" fora da janela P/A/D`,
        detail: 'Uso forçado confirmado pelo jogador.'
      });
    },
    [currentPlayerData?.id, currentPlayerData?.name, currentPlayerId, currentPlayer?.name, pushRoomActivity]
  );

  // Escuta eventos remotos da sala (rolagens, turnos, combates e uso forçado)
  useEffect(() => {
    const unsubscribe = roomRealtime?.subscribeActivity?.((entry) => {
      pushRoomActivity(entry, { broadcast: false });
      if (entry.category === 'dice') {
        showToast?.(`🎲 ${entry.actorName} ${entry.title}`, 'info');
      }
    });
    return () => unsubscribe?.();
  }, [roomRealtime, pushRoomActivity, showToast]);

  // Zera contador de não lidos ao abrir a 4ª barra lateral
  useEffect(() => {
    if (openSidebar === 'activity') {
      setUnreadActivityCount(0);
    }
  }, [openSidebar]);

  // Registra início e fim de combate no histórico local
  useEffect(() => {
    const wasActive = prevCombatActiveRef.current;
    const isNowActive = Boolean(combatSnapshot?.hasActiveCombat);
    prevCombatActiveRef.current = isNowActive;

    if (!wasActive && isNowActive) {
      pushRoomActivity(
        {
          category: 'combat',
          icon: '⚔️',
          actorName: 'Combate',
          title: 'iniciado na sala',
          detail: 'Abra o painel de Combate para acompanhar as rolagens.'
        },
        { broadcast: false }
      );
    } else if (wasActive && !isNowActive) {
      pushRoomActivity(
        {
          category: 'combat',
          icon: '🏁',
          actorName: 'Combate',
          title: 'encerrado'
        },
        { broadcast: false }
      );
    }
  }, [combatSnapshot?.hasActiveCombat, pushRoomActivity]);

  const closeSimpleSidebar = useCallback(() => setOpenSidebar(null), []);
  useEscapeKey(
    (openSidebar === 'players' || openSidebar === 'table' || openSidebar === 'activity') &&
      !playerToKick &&
      !playerToEliminate &&
      !showLeaveConfirm,
    closeSimpleSidebar
  );

  useEffect(() => {
    if (!backInterceptRef) return;
    backInterceptRef.current = () => {
      if (playerToKick) {
        setPlayerToKick(null);
        return true;
      }
      if (playerToEliminate && !masterElimLoading) {
        setPlayerToEliminate(null);
        return true;
      }
      if (showLeaveConfirm) {
        setShowLeaveConfirm(false);
        return true;
      }
      if (openSidebar) {
        setOpenSidebar(null);
        return true;
      }
      if (activeMainTab === 'map') {
        setActiveMainTab('character');
        return true;
      }
      return false;
    };
    return () => {
      if (backInterceptRef) backInterceptRef.current = null;
    };
  }, [
    backInterceptRef,
    openSidebar,
    playerToKick,
    playerToEliminate,
    masterElimLoading,
    showLeaveConfirm,
    activeMainTab
  ]);

  const handlePrivateStatePatch = useCallback((patch) => {
    if (!patch) return;
    if (patch.selections) {
      setCharacterSelections(patch.selections);
    }
    setPrivateState((prev) => ({
      ...prev,
      ...(patch.used_items !== undefined ? { used_items: patch.used_items } : {}),
      ...(patch.unlocked_items !== undefined ? { unlocked_items: patch.unlocked_items } : {}),
      ...(patch.notes !== undefined ? { notes: patch.notes } : {})
    }));
  }, []);

  // Mescla dados públicos + cofre privado APENAS em memória local (para a Ficha e o Combate)
  const effectiveCurrentPlayer = useMemo(() => {
    const base = currentPlayerData || currentPlayer;
    if (!base) return null;

    const resolvedActor =
      selectedActor ||
      (base.actor_id && gameData?.ActorDefinitions
        ? gameData.ActorDefinitions.find((a) => a.ID === base.actor_id)
        : null) ||
      base.character?.actor ||
      null;

    const resolvedSelections =
      characterSelections ||
      (base.selections && Object.keys(base.selections).length > 0 ? base.selections : null) ||
      base.character?.selections ||
      null;

    return {
      ...base,
      id: base.id || currentPlayer?.id,
      actor_id: resolvedActor?.ID || base.actor_id || null,
      character: resolvedActor
        ? {
            ID: resolvedActor.ID,
            id: resolvedActor.ID,
            actor: resolvedActor,
            selections: resolvedSelections
          }
        : base.character,
      selections: resolvedSelections,
      used_items: privateState.used_items,
      unlocked_items: privateState.unlocked_items,
      _privateNotes: privateState.notes
    };
  }, [currentPlayerData, currentPlayer, selectedActor, characterSelections, privateState, gameData]);

  // Mantém o App.jsx atualizado para restaurar a tela após F5
  useEffect(() => {
    onStateChangeRef.current?.({
      roomInternalView: internalView,
      selectedActor,
      characterSelections
    });
  }, [internalView, selectedActor, characterSelections]);

  // Na carga inicial (F5), restaura ficha ou montagem lendo o cofre privado
  useEffect(() => {
    if (hasRestoredInitialSheetRef.current || players.length === 0) return;

    const myRecord = players.find((p) => p.id === currentPlayerId);
    if (!myRecord) return;

    hasRestoredInitialSheetRef.current = true;

    const restoreFromPrivate = async () => {
      let priv = initialPrivateState;
      if (!priv && currentPlayerId) {
        const res = await RoomService.getPrivateState(currentPlayerId);
        if (res.success && res.data) priv = res.data;
      }

      if (priv) {
        setPrivateState({
          used_items: priv.used_items || [],
          unlocked_items: priv.unlocked_items || [],
          notes: priv.notes || {}
        });
      }

      const actorId = priv?.actor_id || myRecord.actor_id || myRecord.character?.actor?.ID;
      const foundActor =
        actorId && gameData?.ActorDefinitions
          ? gameData.ActorDefinitions.find((a) => a.ID === actorId)
          : null;

      if (myRecord.status === 'ready' || myRecord.status === 'playing') {
        if (foundActor) setSelectedActor(foundActor);
        const rawSel = priv?.selections || myRecord.selections || myRecord.character?.selections;
        if (rawSel) setCharacterSelections(hydrateSelections(rawSel, gameData));
        setInternalView('sheet');
      } else if (myRecord.status === 'creating' && foundActor) {
        setSelectedActor((prev) => prev || foundActor);
        setInternalView('building');
      }
    };

    restoreFromPrivate();
  }, [players, currentPlayerId, gameData, initialPrivateState]);

  const handleTogglePlayers = useCallback(() => {
    setOpenSidebar((prev) => (prev === 'players' ? null : 'players'));
  }, []);

  const handleToggleTableCards = useCallback(() => {
    setOpenSidebar((prev) => (prev === 'table' ? null : 'table'));
  }, []);

  const handleToggleCombat = useCallback(() => {
    setOpenSidebar((prev) => (prev === 'combat' ? null : 'combat'));
  }, []);

  const handleToggleActivity = useCallback(() => {
    setOpenSidebar((prev) => (prev === 'activity' ? null : 'activity'));
  }, []);

  const handleQuickAttack = useCallback((item) => {
    if (!item?.ID) return;
    setPreselectedAttack({ id: item.ID, ts: Date.now() });
    setOpenSidebar('combat');
  }, []);

  const handleConsumePreselectedAttack = useCallback(() => {
    setPreselectedAttack(null);
  }, []);

  const handleHideTableCard = useCallback(
    async (itemId) => {
      if (!currentPlayerId) return;
      const currentExposed = Array.isArray(currentPlayerData?.exposed_cards)
        ? currentPlayerData.exposed_cards
        : [];
      const nextExposed = currentExposed.filter((id) => id !== itemId);

      applyLocalPlayerPatch({ exposed_cards: nextExposed });
      await RoomService.updatePlayerFields(currentPlayerId, {
        exposed_cards: nextExposed
      });
    },
    [currentPlayerId, currentPlayerData?.exposed_cards, applyLocalPlayerPatch]
  );

  // 1. Escolher personagem (bloqueia na sala sem vazar cartas)
  const handleActorSelect = async (actor) => {
    const characterName = String(localization[`Character.Name.${actor.ID}`] ?? actor.ID ?? '').trim();

    const takenBy = players.find((p) => {
      if (p.id === currentPlayerId || p.is_connected === false) return false;
      if (!['creating', 'ready', 'playing'].includes(p.status)) return false;
      const pActorId = p.actor_id ?? p.character?.actor?.ID ?? p.character?.ID;
      const pCharName = String(p.character_name ?? '').trim();
      return (
        (pActorId !== undefined && pActorId !== null && String(pActorId) === String(actor.ID)) ||
        (pCharName !== '' && pCharName === characterName)
      );
    });

    if (takenBy) {
      showToast(`🔒 ${characterName} já está sendo usado por ${takenBy.name}!`, 'warning');
      return;
    }

    hasRestoredInitialSheetRef.current = true;
    setSelectedActor(actor);
    setCharacterSelections({});
    setPrivateState({ used_items: [], unlocked_items: [], notes: {} });
    setInternalView('building');
    setCharacterMode('mode1');

    if (currentPlayerId) {
      const publicPatch = {
        status: 'creating',
        actor_id: actor.ID,
        character_name: characterName,
        character: null,
        selections: {}
      };

      applyLocalPlayerPatch(publicPatch);
      const [pubRes] = await Promise.all([
        RoomService.updatePlayerFields(currentPlayerId, publicPatch),
        RoomService.savePrivateState(currentPlayerId, {
          actor_id: actor.ID,
          selections: {},
          used_items: [],
          unlocked_items: [],
          notes: {}
        })
      ]);
      if (!pubRes.success) {
        showToast('Erro ao sincronizar escolha do personagem.', 'error');
      }
    }
  };

  // 2. Salvar rascunho durante a montagem
  const handleDraftChange = useCallback((draftSelections) => {
    setCharacterSelections(draftSelections);
  }, []);

  // 3. Confirmar personagem pronto
  const handleCharacterCreate = async (selections) => {
    hasRestoredInitialSheetRef.current = true;
    setCharacterSelections(selections);
    setPrivateState({ used_items: [], unlocked_items: [], notes: {} });
    setInternalView('sheet');

    const characterName = String(
      localization[`Character.Name.${selectedActor.ID}`] ?? selectedActor.ID ?? ''
    ).trim();

    if (currentPlayerId) {
      const publicSummary = buildPublicCharacteristicsSummary({
        actor: selectedActor,
        selections
      })

      const initialCounters = {
        vida: 20,
        vida_max: 20,
        esquiva: 0,
        esquiva_max: selectedActor.DodgePoints || 0,
        oport: 0,
        oport_max: selectedActor.OportunityAttacks || 0,
        item: 0,
        item_max: selectedActor.ExplorationItens || 0
      }

      const publicPatch = {
        status: "ready",
        actor_id: selectedActor.ID,
        character_name: characterName,
        defense_dice_count: selectedActor.defenseDices ?? 0,
        counters: initialCounters,
        characteristics: publicSummary,
        character: null,
        selections: {},
        used_items: [],
        unlocked_items: []
      }

      applyLocalPlayerPatch(publicPatch);
      const [pubRes, privRes] = await Promise.all([
        RoomService.updatePlayerFields(currentPlayerId, publicPatch),
        RoomService.savePrivateState(currentPlayerId, {
          actor_id: selectedActor.ID,
          selections: serializeSelections(selections),
          used_items: [],
          unlocked_items: [],
          notes: {}
        })
      ]);
      if (!pubRes.success || !privRes.success) {
        showToast('Erro ao salvar personagem na sala.', 'error');
      }
    }
  };

  // Voltar da montagem para a seleção
  const handleBackToSelection = async () => {
    hasRestoredInitialSheetRef.current = true;
    setSelectedActor(null);
    setCharacterSelections(null);
    setPrivateState({ used_items: [], unlocked_items: [], notes: {} });
    setInternalView('selection');
    setCharacterMode('mode1');

    if (currentPlayerId) {
      const patch = {
        status: 'selecting',
        actor_id: null,
        character: null,
        character_name: null,
        defense_dice_count: null
      };
      applyLocalPlayerPatch(patch);
      await Promise.all([
        RoomService.updatePlayerFields(currentPlayerId, patch),
        RoomService.savePrivateState(currentPlayerId, { actor_id: null, selections: {} })
      ]);
    }
  };

  // Reiniciar ficha
  const handleBackToLobby = useCallback(async () => {
    hasRestoredInitialSheetRef.current = true;
    setSyncPaused(true);
    clearFieldLocks();

    setSelectedActor(null);
    setCharacterSelections(null);
    setPrivateState({ used_items: [], unlocked_items: [], notes: {} });
    setInternalView('selection');
    setCharacterMode('mode1');

    if (currentPlayerId) {
      const localPatch = {
        status: 'selecting',
        actor_id: null,
        character: null,
        character_name: null,
        defense_dice_count: null,
        selections: {},
        counters: {},
        characteristics: {},
        additional_counters: {},
        used_items: [],
        unlocked_items: [],
        exposed_cards: []
      };

      applyLocalPlayerPatch(localPatch);

      try {
        await RoomService.resetPlayerForLobby(currentPlayerId);
      } finally {
        setSyncPaused(false);
      }
    } else {
      setSyncPaused(false);
    }
  }, [currentPlayerId, applyLocalPlayerPatch, clearFieldLocks, setSyncPaused]);

  const handleLeaveRoom = async () => {
    if (currentPlayerId) {
      try {
        await CombatService.cancelPlayerCombats(currentPlayerId);
      } catch (e) {
        console.warn('Aviso ao limpar combates na saída:', e);
      }
      await RoomService.flushPlayerUpdates(currentPlayerId);

      const preserveForMatch = matchStatus === 'in_progress' && isInMatch;

      await RoomService.leaveRoom(currentPlayerId, { preserveForMatch });
      broadcastRoomSync(null, { fullSync: true });
    }
    onLeaveRoom();
  };

  const handleConfirmKickPlayer = useCallback(async () => {
    if (!playerToKick) return;
    const target = playerToKick;
    setPlayerToKick(null);

    try {
      const result = await RoomService.kickPlayer(roomId, target.id, currentPlayerId);
      if (!result.success) {
        showToast(
          (localization['UI.Room.KickError'] || 'Erro ao expulsar jogador: ') + result.error,
          'error'
        );
      } else {
        showToast(`${target.name} foi removido da sala.`, 'info');
        loadRoomData();
        broadcastRoomSync(null, { fullSync: true });
      }
    } catch (error) {
      console.error('Erro ao expulsar jogador:', error);
    }
  }, [playerToKick, roomId, currentPlayerId, localization, showToast, loadRoomData, broadcastRoomSync]);

  const handleConfirmMasterEliminate = useCallback(async () => {
    if (!playerToEliminate || masterElimLoading) return;
    setMasterElimLoading(true);
    try {
      const res = await RoomService.masterEliminatePlayer(
        roomId,
        playerToEliminate.id,
        masterElimKillerId || null
      );
      if (!res.success) {
        showToast('Erro ao eliminar jogador: ' + res.error, 'error');
      } else {
        showToast(`☠️ ${playerToEliminate.name} foi marcado como eliminado.`, 'info');
        setPlayerToEliminate(null);
        setMasterElimKillerId('');
        clearFieldLocks();
        broadcastRoomSync(null, { fullSync: true, clearLocks: true });
        loadRoomData();
      }
    } finally {
      setMasterElimLoading(false);
    }
  }, [
    playerToEliminate,
    masterElimKillerId,
    masterElimLoading,
    roomId,
    showToast,
    clearFieldLocks,
    broadcastRoomSync,
    loadRoomData
  ]);

  const handleMatchSync = useCallback(
    (roomPatch = null) => {
      clearFieldLocks();
      if (roomPatch) {
        applyLocalRoomPatch(roomPatch, { fullSync: true, clearLocks: true });
      } else {
        broadcastRoomSync(null, { fullSync: true, clearLocks: true });
      }
      loadRoomData();
    },
    [clearFieldLocks, applyLocalRoomPatch, broadcastRoomSync, loadRoomData]
  );

  const handleCopyRoomId = () => {
    if (!roomId) return;
    if (!navigator.clipboard?.writeText) {
      showToast(`Copie o código manualmente: ${roomId}`, 'info');
      return;
    }
    navigator.clipboard
      .writeText(roomId)
      .then(() => {
        setCopiedCode(true);
        showToast(`Código ${roomId} copiado!`, 'success');
        setTimeout(() => setCopiedCode(false), 2000);
      })
      .catch(() => {
        showToast(`Não foi possível copiar. Código da sala: ${roomId}`, 'warning');
      });
  };

  const handleCopyInviteLink = () => {
    if (!roomId) return;
    const inviteUrl = `${window.location.origin}/sala/${roomId}`;
    if (!navigator.clipboard?.writeText) {
      showToast(`Copie o link manualmente: ${inviteUrl}`, 'info');
      return;
    }
    navigator.clipboard
      .writeText(inviteUrl)
      .then(() => {
        setCopiedLink(true);
        showToast('🔗 Link de convite copiado! Envie para seus amigos.', 'success');
        setTimeout(() => setCopiedLink(false), 2000);
      })
      .catch(() => {
        showToast('Não foi possível copiar o link automaticamente.', 'warning');
      });
  };

  const canConfirmCharacter = !(matchStatus === 'in_progress' && isInMatch && isAlive);

  const hudStatusClass =
    matchStatus === 'in_progress'
      ? turnState.isMyTurn
        ? 'border-success is-my-turn'
        : 'border-danger'
      : 'border-light';

  const roomStaticValue = useMemo(
    () => ({
      roomId,
      currentPlayerId,
      gameData,
      localization,
      roomRealtime,
      showToast
    }),
    [roomId, currentPlayerId, gameData, localization, roomRealtime, showToast]
  );

  const roomLiveValue = useMemo(
    () => ({
      roomData,
      players,
      currentPlayerData,
      isAlive,
      isInMatch,
      isMaster: isRoomMaster,
      matchStatus,
      combatSnapshot
    }),
    [roomData, players, currentPlayerData, isAlive, isInMatch, isRoomMaster, matchStatus, combatSnapshot]
  );

  const handleOpenMasterEliminate = useCallback((target) => {
    setMasterElimKillerId('');
    setPlayerToEliminate(target);
  }, []);

  return (
    <RoomProvider staticValue={roomStaticValue} liveValue={roomLiveValue}>
      <div className="container py-3 room-view-container">
        {/* HUD Unificado da Sala (Identidade + Partida + Turnos) */}
        <header className={`card bg-dark room-hud mb-3 ${hudStatusClass}`}>
          <div className="room-hud-row d-flex flex-row justify-content-between align-items-center flex-wrap gap-2">
            <div className="text-start">
              <h1 className="h5 text-white fw-bold mb-0" style={{ lineHeight: 1.25 }}>
                {roomData?.name || room?.name}
              </h1>
              <small className="text-muted">
                {localization['UI.Room.Master'] || 'Anfitrião'}: {roomData?.master_name || room?.master_name}{' '}
                • {localization['UI.Room.Players'] || 'Jogadores'}: {connectedPlayersCount}
              </small>
            </div>

            <nav className="d-flex align-items-center gap-2 ms-auto flex-wrap" aria-label="Ações da sala">
              <button
                type="button"
                onClick={handleCopyRoomId}
                className="btn btn-outline-light btn-sm fw-bold px-3"
                style={{ borderWidth: '1.5px' }}
                title={localization['UI.Room.CopyRoomId'] || 'Clique para copiar o código da sala'}
              >
                {copiedCode ? '✅' : '📋'} {roomId}
              </button>
              <button
                type="button"
                onClick={handleCopyInviteLink}
                className="btn btn-outline-info btn-sm fw-bold px-3"
                title="Copiar link direto para entrar nesta sala"
              >
                {copiedLink ? '✅ Link' : '🔗 Convidar'}
              </button>
              <button
                type="button"
                onClick={() => setShowLeaveConfirm(true)}
                className="btn btn-outline-danger btn-sm px-3"
              >
                {localization['UI.Room.LeaveRoom'] || 'Sair da Sala'}
              </button>
            </nav>
          </div>

          <MatchBar onMatchUpdate={handleMatchSync} />

          <TurnTrackerBar
            onTurnUpdated={(turnPatch) => {
              applyLocalRoomPatch(turnPatch, { fullSync: false });
              const nextPlayer = players.find((p) => p.id === turnPatch.current_turn_player_id);
              if (nextPlayer) {
                pushRoomActivity({
                  category: 'table',
                  icon: '🎯',
                  actorName: 'Turno',
                  title: `Rodada ${turnPatch.turn_number} — vez de ${nextPlayer.name}`
                });
              }
            }}
          />
        </header>

        {/* Abas Principais da Sala: Personagem | Mapa */}
        <nav className="d-flex justify-content-center gap-2 mb-3" aria-label="Navegação principal da sala">
          <button
            type="button"
            className={`btn btn-sm px-4 fw-bold ${
              activeMainTab === 'character' ? 'btn-primary' : 'btn-outline-secondary'
            }`}
            onClick={() => handleSelectMainTab('character')}
            aria-pressed={activeMainTab === 'character'}
          >
            🎭 {internalView === 'sheet' ? 'Minha Ficha' : 'Personagem'}
          </button>
          <button
            type="button"
            className={`btn btn-sm px-4 fw-bold ${
              activeMainTab === 'map' ? 'btn-primary' : 'btn-outline-secondary'
            }`}
            onClick={() => handleSelectMainTab('map')}
            aria-pressed={activeMainTab === 'map'}
          >
            🗺️ Mapa
          </button>
        </nav>

        {/* Área Principal: Personagem / Ficha */}
        <section
          className={`row justify-content-center ${activeMainTab === 'character' ? '' : 'd-none'}`}
          aria-label="Área da sala"
        >
          <div className="col-12">
            {internalView === 'selection' && gameData && (
              <CharacterSelection
                gameData={gameData}
                players={players}
                currentPlayerId={currentPlayerId}
                currentPlayer={currentPlayerData}
                localization={localization}
                onCharacterSelect={handleActorSelect}
              />
            )}

            {internalView === 'building' && selectedActor && (
              <CharacterBuilder
                key={selectedActor.ID}
                actor={selectedActor}
                gameData={gameData}
                localization={localization}
                initialSelections={characterSelections}
                onDraftChange={handleDraftChange}
                onCharacterCreate={handleCharacterCreate}
                onBack={handleBackToSelection}
                matchStatus={matchStatus}
                canConfirmCharacter={canConfirmCharacter}
              />
            )}

            {internalView === 'sheet' && selectedActor && characterSelections && (
              <CharacterSheet
                actor={selectedActor}
                selections={characterSelections}
                gameData={gameData}
                localization={localization}
                onReset={handleBackToLobby}
                onPlayerPatch={applyLocalPlayerPatch}
                onPrivateStatePatch={handlePrivateStatePatch}
                currentPlayer={effectiveCurrentPlayer}
                players={players}
                matchStatus={matchStatus}
                isAlive={isAlive}
                isInMatch={isInMatch}
                currentMode={characterMode}
                onChangeMode={setCharacterMode}
                onQuickAttack={handleQuickAttack}
                matchStartedAt={roomData?.match_started_at}
                isMyTurn={turnState.isMyTurn}
                combatSnapshot={combatSnapshot}
                onRollTerrain={handleRollTerrain}
                onAbilityUsed={handleAbilityUsed}
              />
            )}
          </div>
        </section>

        {/* Área Principal: Mapa Interativo */}
        {hasOpenedMap && (
          <section className={activeMainTab === 'map' ? '' : 'd-none'} aria-label="Mapa da sala">
            <Suspense fallback={<ViewLoader label="Carregando mapa..." />}>
              <RoomMapView isActive={activeMainTab === 'map'} />
            </Suspense>
          </section>
        )}

        {/* 1. Gaveta Lateral: Cartas na Mesa (👁️) */}
        <TableCards
          onHideCard={handleHideTableCard}
          isOpen={openSidebar === 'table'}
          onToggle={handleToggleTableCards}
        />

        {/* 2. Gaveta Lateral: Painel de Combate (⚔️) */}
        <CombatPanel
          currentPlayer={effectiveCurrentPlayer}
          currentPlayerData={effectiveCurrentPlayer}
          isOpen={openSidebar === 'combat'}
          onToggle={handleToggleCombat}
          combatMode={characterMode}
          onChangeCombatMode={setCharacterMode}
          preselectedAttack={preselectedAttack}
          onConsumePreselectedAttack={handleConsumePreselectedAttack}
          onCombatStateChange={setCombatSnapshot}
        />

        {/* 3. Gaveta Lateral: Jogadores Conectados (👥) */}
        <PlayersSidebar
          onKickPlayer={setPlayerToKick}
          onEliminatePlayer={handleOpenMasterEliminate}
          isOpen={openSidebar === 'players'}
          onToggle={handleTogglePlayers}
        />

        {/* 4. Gaveta Lateral: Dados d4–d20 e Histórico (🎲) */}
        <RoomActivitySidebar
          isOpen={openSidebar === 'activity'}
          onToggle={handleToggleActivity}
          entries={roomActivities}
          unreadCount={unreadActivityCount}
          onRollTableDice={handleRollTableDice}
          onClearEntries={() => setRoomActivities([])}
          lastRollResult={lastTableRoll}
        />

        <ConfirmModal
          show={Boolean(playerToKick)}
          title={`👢 ${localization['UI.Room.KickPlayer'] || 'Expulsar jogador'}`}
          message={playerToKick ? `Tem certeza que deseja expulsar ${playerToKick.name} da sala?` : ''}
          confirmLabel={localization['UI.Room.KickPlayer'] || 'Expulsar'}
          cancelLabel={localization['UI.Common.Cancel'] || 'Cancelar'}
          confirmVariant="danger"
          onConfirm={handleConfirmKickPlayer}
          onCancel={() => setPlayerToKick(null)}
        />

        <ConfirmModal
          show={showLeaveConfirm}
          title={`🚪 ${localization['UI.Room.LeaveRoom'] || 'Sair da Sala'}`}
          message={
            matchStatus === 'in_progress' && isInMatch && isAlive
              ? 'Há uma partida em andamento. Tem certeza que deseja sair da sala agora?'
              : 'Tem certeza que deseja sair desta sala?'
          }
          confirmLabel={localization['UI.Room.LeaveRoom'] || 'Sair da Sala'}
          cancelLabel={localization['UI.Common.Cancel'] || 'Cancelar'}
          confirmVariant="danger"
          onConfirm={() => {
            setShowLeaveConfirm(false);
            handleLeaveRoom();
          }}
          onCancel={() => setShowLeaveConfirm(false)}
        />

        <BaseModal
          show={Boolean(playerToEliminate)}
          onClose={() => !masterElimLoading && setPlayerToEliminate(null)}
          title="☠️ Eliminar Jogador da Partida"
          subtitle={
            playerToEliminate ? `Marcar ${playerToEliminate.name} como eliminado (ação de Anfitrião)` : ''
          }
          borderVariant="warning"
          maxWidth="460px"
          disableClose={masterElimLoading}
          footer={
            <>
              <button
                type="button"
                className="btn btn-secondary btn-sm px-3"
                disabled={masterElimLoading}
                onClick={() => setPlayerToEliminate(null)}
              >
                {localization['UI.Common.Cancel'] || 'Cancelar'}
              </button>
              <button
                type="button"
                className="btn btn-danger btn-sm fw-bold px-3"
                disabled={masterElimLoading}
                onClick={handleConfirmMasterEliminate}
              >
                {masterElimLoading ? '⏳ Eliminando...' : '☠️ Confirmar Eliminação'}
              </button>
            </>
          }
        >
          <p className="text-light small mb-3">
            Use esta opção caso <strong>{playerToEliminate?.name}</strong> tenha perdido conexão ou saído da
            sala sem declarar eliminação.
          </p>
          <label htmlFor="master-elim-killer" className="form-label text-light small">
            Quem eliminou este jogador? (opcional)
          </label>
          <select
            id="master-elim-killer"
            className="form-select form-select-sm"
            value={masterElimKillerId}
            disabled={masterElimLoading}
            onChange={(e) => setMasterElimKillerId(e.target.value)}
          >
            <option value="">🚫 Ninguém / Desconexão</option>
            {players
              .filter((p) => p.in_match === true && p.id !== playerToEliminate?.id)
              .map((p) => (
                <option key={p.id} value={p.id}>
                  ⚔️ {p.name}{' '}
                  {p.match_character_name || p.character_name
                    ? `(${p.match_character_name || p.character_name})`
                    : ''}
                </option>
              ))}
          </select>
        </BaseModal>
      </div>
    </RoomProvider>
  );
};

export default RoomView;
