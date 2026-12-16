import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import ErrorBoundary from '../../components/ErrorBoundary';
import ViewLoader from '../../components/ViewLoader';
import { RoomProvider } from '../../context/RoomContext';
import { useEscapeKey } from '../../hooks/useEscapeKey';
import { useRoomSync } from '../../hooks/useRoomSync';
import { useToast } from '../../hooks/useToast';
import {
  canAdvanceTurn,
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
import CombatPanel from '../combat/CombatPanel';
import PlayersSidebar from './PlayersSidebar';
import QuickDiceControl from './QuickDiceControl';
import RoomActivitySidebar from './RoomActivitySidebar';
import RoomHeaderHud from './RoomHeaderHud';
import RoomModals from './RoomModals';
import { hasSeenRoomGuide, markRoomGuideSeen } from './RoomQuickGuideModal';
import TableCards from './TableCards';

const CharacterSelection = lazy(() => import('../character/CharacterSelection'));
const CharacterBuilder = lazy(() => import('../character/CharacterBuilder'));
const CharacterSheet = lazy(() => import('../character/CharacterSheet'));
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
  const [showQuickDiceTray, setShowQuickDiceTray] = useState(false);
  // No mobile, o HUD começa recolhido em 1 linha fina para liberar espaço à ficha/mapa
  const [mobileHudExpanded, setMobileHudExpanded] = useState(false);
  const [quickTurnBusy, setQuickTurnBusy] = useState(false);

  const [characterMode, setCharacterMode] = useState('mode1');
  const [playerToKick, setPlayerToKick] = useState(null);
  const [playerToEliminate, setPlayerToEliminate] = useState(null);
  const [masterElimKillerId, setMasterElimKillerId] = useState('');
  const [masterElimLoading, setMasterElimLoading] = useState(false);
  const [playerToRevive, setPlayerToRevive] = useState(null);
  const [masterReviveHp, setMasterReviveHp] = useState(20);
  const [masterReviveLoading, setMasterReviveLoading] = useState(false);
  const [showLeaveConfirm, setShowLeaveConfirm] = useState(false);
  const [showQuickGuide, setShowQuickGuide] = useState(false);
  const [hasSeenGuide, setHasSeenGuide] = useState(() => hasSeenRoomGuide());
  const [preselectedAttack, setPreselectedAttack] = useState(null);

  const openQuickGuide = useCallback(() => {
    setShowQuickGuide(true);
    if (!hasSeenGuide) {
      markRoomGuideSeen();
      setHasSeenGuide(true);
    }
  }, [hasSeenGuide]);

  const [activeMainTab, setActiveMainTab] = useState('character'); // 'character' | 'map' | 'split'
  const [hasOpenedMap, setHasOpenedMap] = useState(false);
  const [combatSnapshot, setCombatSnapshot] = useState(EMPTY_COMBAT_SNAPSHOT);

  const [roomActivities, setRoomActivities] = useState([]);
  const [unreadActivityCount, setUnreadActivityCount] = useState(0);

  const openSidebarRef = useRef(openSidebar);
  openSidebarRef.current = openSidebar;
  const onStateChangeRef = useRef(onStateChange);
  const hasRestoredInitialSheetRef = useRef(false);
  const prevCombatActiveRef = useRef(false);

  useEffect(() => {
    onStateChangeRef.current = onStateChange;
  }, [onStateChange]);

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
  const connectedPlayers = useMemo(() => players.filter((p) => p.is_connected !== false), [players]);
  const readyPlayersCount = useMemo(
    () => connectedPlayers.filter((p) => p.status === 'ready' || p.status === 'playing').length,
    [connectedPlayers]
  );
  const alivePlayers = useMemo(
    () => players.filter((p) => p.in_match === true && p.is_alive !== false),
    [players]
  );
  const isLastSurvivor =
    matchStatus === 'in_progress' &&
    isInMatch &&
    isAlive &&
    alivePlayers.length === 1 &&
    alivePlayers[0]?.id === currentPlayerId;

  // Se o jogador virar o último sobrevivente no mobile, expande o HUD para expor o botão de Vitória
  useEffect(() => {
    if (isLastSurvivor) {
      setMobileHudExpanded(true);
    }
  }, [isLastSurvivor]);

  // Ao iniciar a partida, recolhe automaticamente o HUD no mobile para maximizar a área de jogo
  const prevMatchStatusRef = useRef(matchStatus);
  useEffect(() => {
    if (prevMatchStatusRef.current !== 'in_progress' && matchStatus === 'in_progress') {
      setMobileHudExpanded(false);
    }
    prevMatchStatusRef.current = matchStatus;
  }, [matchStatus]);

  const exposedPlayersCount = useMemo(
    () =>
      players.filter(
        (p) => p.is_connected !== false && Array.isArray(p.exposed_cards) && p.exposed_cards.length > 0
      ).length,
    [players]
  );

  const drawerCounts = useMemo(
    () => ({
      table: exposedPlayersCount,
      players: connectedPlayers.length,
      activity: unreadActivityCount,
      hasActiveCombat: Boolean(combatSnapshot?.hasActiveCombat)
    }),
    [exposedPlayersCount, connectedPlayers.length, unreadActivityCount, combatSnapshot?.hasActiveCombat]
  );

  const handleSelectMainTab = useCallback((tab) => {
    if (tab === 'map' || tab === 'split') setHasOpenedMap(true);
    setActiveMainTab(tab);
  }, []);

  const handleSelectSidebar = useCallback((sidebarId) => {
    setShowQuickDiceTray(false);
    setOpenSidebar(sidebarId);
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
      return result;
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

  const handleTurnUpdated = useCallback(
    (turnPatch) => {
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
    },
    [applyLocalRoomPatch, players, pushRoomActivity]
  );

  const handleQuickPassTurn = useCallback(async () => {
    if (!roomId || quickTurnBusy) return;
    setQuickTurnBusy(true);
    try {
      const res = await RoomService.manageRoomTurn(roomId, 'next');
      if (!res.success) {
        showToast?.(res.error || 'Não foi possível passar o turno', 'warning');
        return;
      }
      handleTurnUpdated({
        turn_order: res.data.turn_order,
        current_turn_player_id: res.data.current_turn_player_id,
        turn_number: res.data.turn_number
      });
    } finally {
      setQuickTurnBusy(false);
    }
  }, [roomId, quickTurnBusy, showToast, handleTurnUpdated]);

  useEffect(() => {
    const unsubscribe = roomRealtime?.subscribeActivity?.((entry) => {
      pushRoomActivity(entry, { broadcast: false });
      if (entry.category === 'dice') {
        showToast?.(`🎲 ${entry.actorName} ${entry.title}`, 'info');
      }
    });
    return () => unsubscribe?.();
  }, [roomRealtime, pushRoomActivity, showToast]);

  useEffect(() => {
    if (openSidebar === 'activity') {
      setUnreadActivityCount(0);
    }
  }, [openSidebar]);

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

  const closeSimpleSidebar = useCallback(() => {
    setOpenSidebar(null);
    setShowQuickDiceTray(false);
  }, []);

  useEscapeKey(Boolean(openSidebar || showQuickDiceTray), closeSimpleSidebar);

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
      if (playerToRevive && !masterReviveLoading) {
        setPlayerToRevive(null);
        return true;
      }
      if (showQuickGuide) {
        setShowQuickGuide(false);
        return true;
      }
      if (showLeaveConfirm) {
        setShowLeaveConfirm(false);
        return true;
      }
      if (showQuickDiceTray) {
        setShowQuickDiceTray(false);
        return true;
      }
      if (openSidebar) {
        setOpenSidebar(null);
        return true;
      }
      if (activeMainTab === 'map' || activeMainTab === 'split') {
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
    showQuickDiceTray,
    playerToKick,
    playerToEliminate,
    masterElimLoading,
    playerToRevive,
    masterReviveLoading,
    showQuickGuide,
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

  useEffect(() => {
    onStateChangeRef.current?.({
      roomInternalView: internalView,
      selectedActor,
      characterSelections
    });
  }, [internalView, selectedActor, characterSelections]);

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
    setShowQuickDiceTray(false);
    setOpenSidebar((prev) => (prev === 'players' ? null : 'players'));
  }, []);

  const handleToggleTableCards = useCallback(() => {
    setShowQuickDiceTray(false);
    setOpenSidebar((prev) => (prev === 'table' ? null : 'table'));
  }, []);

  const handleToggleCombat = useCallback(() => {
    setShowQuickDiceTray(false);
    setOpenSidebar((prev) => (prev === 'combat' ? null : 'combat'));
  }, []);

  const handleToggleActivity = useCallback(() => {
    setShowQuickDiceTray(false);
    setOpenSidebar((prev) => (prev === 'activity' ? null : 'activity'));
  }, []);

  const handleToggleQuickDiceTray = useCallback(() => {
    setOpenSidebar(null);
    setShowQuickDiceTray((prev) => !prev);
  }, []);

  const handleQuickAttack = useCallback((item) => {
    if (!item?.ID) return;
    setShowQuickDiceTray(false);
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

  const handleDraftChange = useCallback((draftSelections) => {
    setCharacterSelections(draftSelections);
  }, []);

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
      });

      const initialCounters = {
        vida: 20,
        vida_max: 20,
        esquiva: 0,
        esquiva_max: selectedActor.DodgePoints || 0,
        oport: 0,
        oport_max: selectedActor.OportunityAttacks || 0,
        item: 0,
        item_max: selectedActor.ExplorationItens || 0
      };

      const publicPatch = {
        status: 'ready',
        actor_id: selectedActor.ID,
        character_name: characterName,
        defense_dice_count: selectedActor.defenseDices ?? 0,
        counters: initialCounters,
        characteristics: publicSummary,
        character: null,
        selections: {},
        used_items: [],
        unlocked_items: []
      };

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
    setSyncPaused(true);
    try {
      if (currentPlayerId) {
        try {
          await CombatService.cancelPlayerCombats(currentPlayerId);
        } catch (e) {
          console.warn('Aviso ao limpar combates na saída:', e);
        }
        await RoomService.flushPlayerUpdates(currentPlayerId);

        const preserveForMatch = matchStatus === 'in_progress' && isInMatch;
        await RoomService.leaveRoom(currentPlayerId, { preserveForMatch, roomId });
        broadcastRoomSync(null, { fullSync: true });
      }
      onLeaveRoom();
    } catch (err) {
      setSyncPaused(false);
      console.error('Erro ao sair da sala:', err);
      onLeaveRoom();
    }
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
        showToast(`Erro ao eliminar jogador: ${res.error}`, 'error');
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
  const canQuickPass = canAdvanceTurn({ roomData, currentPlayerId, isMaster: isRoomMaster });
  const isSplitMode = activeMainTab === 'split';
  const showCharacterArea = activeMainTab === 'character' || isSplitMode;
  const showMapArea = activeMainTab === 'map' || isSplitMode;
  const allReadyInLobby = connectedPlayers.length >= 2 && readyPlayersCount === connectedPlayers.length;

  const hudBorderClass =
    matchStatus === 'in_progress'
      ? turnState.isMyTurn
        ? 'border-kod-success shadow-[0_0_0_1px_rgba(34,197,94,0.25),0_6px_18px_rgba(0,0,0,0.45)]'
        : 'border-kod-danger/80'
      : 'border-kod-border';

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

  const handleOpenMasterRevive = useCallback((target) => {
    setMasterReviveHp(20);
    setPlayerToRevive(target);
  }, []);

  const handleLogPlayerRevived = useCallback(
    ({ playerName, reviveHp, byMaster = false }) => {
      pushRoomActivity({
        category: 'table',
        icon: '✨',
        actorName: playerName || 'Jogador',
        title: `ressuscitou com ${reviveHp} de vida`,
        detail: byMaster ? 'Ressuscitado pelo Anfitrião (abate mantido).' : 'Abate do eliminador mantido.'
      });
    },
    [pushRoomActivity]
  );

  const handleConfirmMasterRevive = useCallback(
    async (e) => {
      e?.preventDefault();
      if (!playerToRevive || masterReviveLoading) return;
      const safeHp = Math.max(1, Math.min(999, Math.floor(Number(masterReviveHp) || 20)));
      setMasterReviveLoading(true);
      try {
        const res = await RoomService.revivePlayer(roomId, playerToRevive.id, safeHp);
        if (!res.success) {
          showToast(`Erro ao ressuscitar jogador: ${res.error}`, 'error');
        } else {
          showToast(`✨ ${playerToRevive.name} ressuscitou com ${safeHp} de vida!`, 'success');
          handleLogPlayerRevived({ playerName: playerToRevive.name, reviveHp: safeHp, byMaster: true });
          setPlayerToRevive(null);
          clearFieldLocks();
          broadcastRoomSync(null, { fullSync: true, clearLocks: true });
          loadRoomData();
        }
      } finally {
        setMasterReviveLoading(false);
      }
    },
    [
      playerToRevive,
      masterReviveHp,
      masterReviveLoading,
      roomId,
      showToast,
      handleLogPlayerRevived,
      clearFieldLocks,
      broadcastRoomSync,
      loadRoomData
    ]
  );

  const characterPanelContent = (
    <Suspense fallback={<ViewLoader label="Carregando ficha..." />}>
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
          compactColumns={isSplitMode}
        />
      )}
    </Suspense>
  );

  return (
    <RoomProvider staticValue={roomStaticValue} liveValue={roomLiveValue}>
      <div
        className={`kod-room-container mx-auto py-2 md:pb-20 ${isSplitMode ? 'max-w-[1600px]' : 'max-w-7xl'}`}
      >
        {/* HUD UNIFICADO DA SALA + SELETOR DE MODO */}
        <RoomHeaderHud
          roomId={roomId}
          roomName={roomData?.name || room?.name}
          masterName={roomData?.master_name || room?.master_name}
          hudBorderClass={hudBorderClass}
          matchStatus={matchStatus}
          turnState={turnState}
          alivePlayersCount={alivePlayers.length}
          readyPlayersCount={readyPlayersCount}
          connectedPlayersCount={connectedPlayers.length}
          allReadyInLobby={allReadyInLobby}
          isInMatch={isInMatch}
          isAlive={isAlive}
          canQuickPass={canQuickPass}
          quickTurnBusy={quickTurnBusy}
          mobileHudExpanded={mobileHudExpanded}
          onToggleMobileHud={() => setMobileHudExpanded((prev) => !prev)}
          onExpandMobileHud={() => setMobileHudExpanded(true)}
          onQuickPassTurn={handleQuickPassTurn}
          hasSeenGuide={hasSeenGuide}
          onOpenQuickGuide={openQuickGuide}
          copiedCode={copiedCode}
          onCopyRoomId={handleCopyRoomId}
          copiedLink={copiedLink}
          onCopyInviteLink={handleCopyInviteLink}
          onRequestLeave={() => setShowLeaveConfirm(true)}
          onMatchUpdate={handleMatchSync}
          onPlayerRevived={handleLogPlayerRevived}
          onTurnUpdated={handleTurnUpdated}
          activeMainTab={activeMainTab}
          internalView={internalView}
          onSelectMainTab={handleSelectMainTab}
          localization={localization}
        />

        {/* Área Principal (Tela Única ou Dividida) */}
        <div
          className={
            isSplitMode
              ? 'grid grid-cols-1 landscape:grid-cols-2 lg:grid-cols-2 gap-3 items-start'
              : 'w-full'
          }
        >
          {hasOpenedMap && (
            <section
              className={[showMapArea ? 'block' : 'hidden', isSplitMode ? 'kod-split-map' : 'w-full'].join(' ')}
              aria-label="Mapa da sala"
            >
              <ErrorBoundary scoped title="Erro ao exibir o Mapa">
                <Suspense fallback={<ViewLoader label="Carregando mapa..." />}>
                  <RoomMapView isActive={showMapArea} fillContainer={isSplitMode} />
                </Suspense>
              </ErrorBoundary>
            </section>
          )}

          <section
            className={[
              showCharacterArea ? 'block' : 'hidden',
              isSplitMode ? 'kod-split-sheet pr-0.5' : 'w-full'
            ].join(' ')}
            aria-label="Área do personagem"
          >
            <ErrorBoundary scoped title="Erro na área do personagem">
              {characterPanelContent}
            </ErrorBoundary>
          </section>
        </div>

        {/* 1. Gaveta: Cartas na Mesa */}
        <TableCards
          onHideCard={handleHideTableCard}
          isOpen={openSidebar === 'table'}
          anySidebarOpen={Boolean(openSidebar)}
          onToggle={handleToggleTableCards}
          onSelectSidebar={handleSelectSidebar}
          drawerCounts={drawerCounts}
        />

        {/* 2. Gaveta: Painel de Combate */}
        <ErrorBoundary scoped title="Erro no Painel de Combate">
          <CombatPanel
            currentPlayer={effectiveCurrentPlayer}
            currentPlayerData={effectiveCurrentPlayer}
            isOpen={openSidebar === 'combat'}
            anySidebarOpen={Boolean(openSidebar)}
            onToggle={handleToggleCombat}
            onSelectSidebar={handleSelectSidebar}
            drawerCounts={drawerCounts}
            combatMode={characterMode}
            onChangeCombatMode={setCharacterMode}
            preselectedAttack={preselectedAttack}
            onConsumePreselectedAttack={handleConsumePreselectedAttack}
            onCombatStateChange={setCombatSnapshot}
          />
        </ErrorBoundary>

        {/* 3. Gaveta: Jogadores Conectados */}
        <PlayersSidebar
          onKickPlayer={setPlayerToKick}
          onEliminatePlayer={handleOpenMasterEliminate}
          onRevivePlayer={handleOpenMasterRevive}
          isOpen={openSidebar === 'players'}
          anySidebarOpen={Boolean(openSidebar)}
          onToggle={handleTogglePlayers}
          onSelectSidebar={handleSelectSidebar}
          drawerCounts={drawerCounts}
        />

        {/* 4. Gaveta: Histórico da Sala */}
        <RoomActivitySidebar
          isOpen={openSidebar === 'activity'}
          anySidebarOpen={Boolean(openSidebar)}
          onToggle={handleToggleActivity}
          onSelectSidebar={handleSelectSidebar}
          drawerCounts={drawerCounts}
          entries={roomActivities}
          unreadCount={unreadActivityCount}
          onClearEntries={() => setRoomActivities([])}
          hideToggle={true}
        />

        {/* 4º Botão Mobile (Tirinha d4–d20 + 📜) e 4ª Aba Desktop (📜) */}
        <QuickDiceControl
          isTrayOpen={showQuickDiceTray}
          onToggleTray={handleToggleQuickDiceTray}
          onCloseTray={() => setShowQuickDiceTray(false)}
          isHistoryOpen={openSidebar === 'activity'}
          anySidebarOpen={Boolean(openSidebar)}
          onToggleHistory={handleToggleActivity}
          unreadCount={unreadActivityCount}
          onRollDice={handleRollTableDice}
        />

        <RoomModals
          showQuickGuide={showQuickGuide}
          onCloseQuickGuide={() => setShowQuickGuide(false)}
          playerToKick={playerToKick}
          onConfirmKickPlayer={handleConfirmKickPlayer}
          onCancelKickPlayer={() => setPlayerToKick(null)}
          showLeaveConfirm={showLeaveConfirm}
          matchStatus={matchStatus}
          isInMatch={isInMatch}
          isAlive={isAlive}
          onConfirmLeaveRoom={() => {
            setShowLeaveConfirm(false);
            handleLeaveRoom();
          }}
          onCancelLeaveRoom={() => setShowLeaveConfirm(false)}
          playerToEliminate={playerToEliminate}
          players={players}
          masterElimKillerId={masterElimKillerId}
          onChangeMasterElimKillerId={setMasterElimKillerId}
          masterElimLoading={masterElimLoading}
          onConfirmMasterEliminate={handleConfirmMasterEliminate}
          onCancelMasterEliminate={() => setPlayerToEliminate(null)}
          playerToRevive={playerToRevive}
          masterReviveHp={masterReviveHp}
          onChangeMasterReviveHp={setMasterReviveHp}
          masterReviveLoading={masterReviveLoading}
          onConfirmMasterRevive={handleConfirmMasterRevive}
          onCancelMasterRevive={() => setPlayerToRevive(null)}
          localization={localization}
        />
      </div>
    </RoomProvider>
  );
};

export default RoomView;
