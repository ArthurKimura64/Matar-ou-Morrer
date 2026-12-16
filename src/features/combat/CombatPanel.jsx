import { memo, useCallback, useEffect, useRef, useState } from 'react';
import ConfirmModal from '../../components/ConfirmModal';
import { useRoomLive, useRoomStatic } from '../../context/RoomContext';
import { useCombatSync } from '../../hooks/useCombatSync';
import { useToast } from '../../hooks/useToast';
import { deriveCombatTimingSnapshot } from '../../rules/abilityTiming';
import { playCombatAlert } from '../../utils/soundAlerts';
import SidebarDrawerShell from '../room/SidebarDrawerShell';
import CombatModals from './CombatModals';
import CombatResultsView from './CombatResultsView';
import CombatRollingView from './CombatRollingView';
import CombatSetupView from './CombatSetupView';
import CombatWeaponSelection from './CombatWeaponSelection';

const CombatPanel = ({
  currentPlayer,
  currentPlayerData,
  players: playersProp,
  roomId: roomIdProp,
  roomRealtime: roomRealtimeProp,
  localization: localizationProp,
  isOpen = false,
  anySidebarOpen = false,
  onToggle,
  onSelectSidebar = null,
  drawerCounts = {},
  matchStatus: matchStatusProp,
  combatMode = 'mode1',
  onChangeCombatMode,
  preselectedAttack,
  onConsumePreselectedAttack,
  onCombatStateChange
}) => {
  const staticCtx = useRoomStatic();
  const liveCtx = useRoomLive();
  const players = playersProp ?? liveCtx?.players ?? [];
  const roomId = roomIdProp ?? staticCtx?.roomId;
  const roomRealtime = roomRealtimeProp ?? staticCtx?.roomRealtime;
  const localization = localizationProp ?? staticCtx?.localization ?? {};
  const matchStatus = matchStatusProp !== undefined ? matchStatusProp : (liveCtx?.matchStatus ?? null);

  const handleCombatModeChange = useCallback(
    (mode) => {
      onChangeCombatMode?.(mode);
    },
    [onChangeCombatMode]
  );

  const toggleSidebar = useCallback(() => {
    onToggle?.();
  }, [onToggle]);

  const openPanelIfClosed = useCallback(() => {
    if (!isOpen) onToggle?.();
  }, [isOpen, onToggle]);

  const [showWeaponChange, setShowWeaponChange] = useState(false);
  const [showOpportunityAttack, setShowOpportunityAttack] = useState(false);
  const [opportunityWeapon, setOpportunityWeapon] = useState(null);
  const [opportunityTarget, setOpportunityTarget] = useState(null);
  const [showEndConfirm, setShowEndConfirm] = useState(false);
  const [endingCombat, setEndingCombat] = useState(false);

  const { showToast } = useToast();

  const {
    combat,
    combatGroup,
    activeCombatId,
    availableAttacks,
    availableTargets,
    swapTargets,
    selectedAttack,
    setSelectedAttack,
    selectedDefenders,
    handleToggleDefender,
    allowCounterAttack,
    setAllowCounterAttack,
    allowOpportunityAttacks,
    setAllowOpportunityAttacks,
    loading,
    customAttack,
    setCustomAttack,
    rolling,
    rollingCombatId,
    diceAnimation,
    selectedWeapon,
    setSelectedWeapon,
    tempWeapon,
    setTempWeapon,
    currentDefenseDices,
    handleDefenseDicesChange,
    handleStartCombat,
    handleConfirmDefenseWeapon,
    handleRollDice,
    handleAdjustDiceResult,
    handleAdvanceRound,
    handleAdvanceMultiRound1,
    handleAdvanceSingleGroupDuel,
    handleShowGroupResults,
    handleAddRound,
    handleRemoveRound,
    handleMoveRound,
    handleSwapDefender,
    handleConfirmWeaponChange,
    handleConfirmOpportunityAttack,
    handleEndCombat,
    handleSelectGroupCombat
  } = useCombatSync({
    roomId,
    roomRealtime,
    currentPlayer,
    currentPlayerData,
    players,
    matchStatus,
    combatMode,
    isOpen,
    onOpenPanel: openPanelIfClosed,
    localization,
    showToast
  });

  const lastCombatSigRef = useRef(null);
  const lastAlertedCombatIdRef = useRef(null);
  useEffect(() => {
    const alertKey = combat?.combat_group_id || combat?.id || null;
    if (!alertKey) {
      lastAlertedCombatIdRef.current = null;
      return;
    }
    const isDefenderTarget =
      combat.defender_id === currentPlayer?.id ||
      combatGroup.some((gc) => gc.defender_id === currentPlayer?.id && gc.status !== 'cancelled');
    if (isDefenderTarget && alertKey !== lastAlertedCombatIdRef.current) {
      lastAlertedCombatIdRef.current = alertKey;
      playCombatAlert();
    }
  }, [combat?.id, combat?.combat_group_id, combat?.defender_id, combatGroup, currentPlayer?.id]);

  useEffect(() => {
    if (typeof onCombatStateChange !== 'function') return;
    const snapshot = deriveCombatTimingSnapshot({
      combat,
      combatGroup,
      currentPlayerId: currentPlayer?.id || null
    });
    if (snapshot.signature !== lastCombatSigRef.current) {
      lastCombatSigRef.current = snapshot.signature;
      onCombatStateChange(snapshot);
    }
  }, [combat, combatGroup, currentPlayer?.id, onCombatStateChange]);

  useEffect(() => {
    if (!preselectedAttack?.id) return;

    if (combat) {
      showToast(
        localization?.['UI.Combat.CombatAlreadyActive'] ||
          '⚠️ Já existe um combate ativo na sala! Aguarde o término do combate atual.',
        'warning'
      );
      onConsumePreselectedAttack?.();
      return;
    }

    const foundWeapon = availableAttacks.find((w) => w.ID === preselectedAttack.id);
    if (foundWeapon) {
      setSelectedAttack({ ...foundWeapon });
    }
    onConsumePreselectedAttack?.();
  }, [preselectedAttack, combat, availableAttacks, setSelectedAttack, onConsumePreselectedAttack, showToast, localization]);

  const hasActiveCombat = Boolean(combat && (combat.status === 'pending' || combat.status === 'in_progress'));

  useEffect(() => {
    if (!combat && showEndConfirm) {
      setShowEndConfirm(false);
    }
  }, [combat, showEndConfirm]);

  const requestEndActiveCombat = useCallback(() => {
    setShowEndConfirm(true);
  }, []);

  const confirmEndActiveCombat = useCallback(async () => {
    setEndingCombat(true);
    try {
      const ok = await handleEndCombat();
      if (ok) {
        setShowEndConfirm(false);
      }
    } finally {
      setEndingCombat(false);
    }
  }, [handleEndCombat]);

  const activeGroup = combatGroup.filter((gc) => gc.status !== 'cancelled');
  const effectivePhase = !combat
    ? null
    : activeGroup.length > 1
    ? activeGroup.every((gc) => gc.combat_phase === 'results')
      ? 'results'
      : activeGroup.some((gc) => gc.combat_phase === 'weapon_selection')
      ? 'weapon_selection'
      : 'rolling'
    : combat.combat_phase;

  return (
    <>
      <SidebarDrawerShell
        id="combat"
        isOpen={isOpen}
        anySidebarOpen={anySidebarOpen}
        onToggle={toggleSidebar}
        onSelectSidebar={onSelectSidebar}
        drawerCounts={drawerCounts}
        title={localization?.['UI.Combat.PanelTitle'] || '⚔️ Painel de Combate'}
        subtitle={
          combat
            ? localization?.['UI.Combat.InProgress'] || 'Combate em andamento'
            : localization?.['UI.Combat.StartNew'] || 'Iniciar novo combate'
        }
        accentVariant="danger"
        toggleIcon="⚔️"
        toggleLabel="Combate"
        toggleTitle={
          isOpen
            ? localization?.['UI.Combat.ClosePanel'] || 'Fechar painel de combate'
            : localization?.['UI.Combat.OpenPanel'] || 'Abrir painel de combate'
        }
        badgeContent={hasActiveCombat ? '!' : null}
        badgeClass="bg-kod-warning text-zinc-950"
        pulseAlert={hasActiveCombat}
        bodyClassName="flex-1 min-h-0 flex flex-col overflow-hidden"
      >
        {!combat ? (
          <CombatSetupView
            matchStatus={matchStatus}
            currentPlayerData={currentPlayerData}
            combatMode={combatMode}
            onChangeCombatMode={handleCombatModeChange}
            availableAttacks={availableAttacks}
            selectedAttack={selectedAttack}
            onSelectAttack={setSelectedAttack}
            customAttack={customAttack}
            onChangeCustomAttack={setCustomAttack}
            availableTargets={availableTargets}
            selectedDefenders={selectedDefenders}
            onToggleDefender={handleToggleDefender}
            allowCounterAttack={allowCounterAttack}
            onChangeAllowCounterAttack={setAllowCounterAttack}
            allowOpportunityAttacks={allowOpportunityAttacks}
            onChangeAllowOpportunityAttacks={setAllowOpportunityAttacks}
            loading={loading}
            onStartCombat={handleStartCombat}
            localization={localization}
          />
        ) : effectivePhase === 'weapon_selection' ? (
          <CombatWeaponSelection
            combat={combat}
            combatGroup={combatGroup}
            currentPlayer={currentPlayer}
            currentPlayerData={currentPlayerData}
            combatMode={combatMode}
            availableWeapons={availableAttacks}
            selectedWeapon={selectedWeapon}
            onSelectWeapon={setSelectedWeapon}
            customAttack={customAttack}
            onChangeCustomAttack={setCustomAttack}
            onConfirmDefenseWeapon={handleConfirmDefenseWeapon}
            swapTargets={swapTargets}
            onSwapDefender={handleSwapDefender}
            onEndCombat={requestEndActiveCombat}
            localization={localization}
            rolling={rolling}
            diceAnimation={diceAnimation}
            onRollDice={handleRollDice}
            onAdjustDiceResult={handleAdjustDiceResult}
          />
        ) : effectivePhase === 'rolling' ? (
          <CombatRollingView
            combat={combat}
            combatGroup={combatGroup}
            activeCombatId={activeCombatId}
            onSelectGroupCombat={handleSelectGroupCombat}
            currentPlayer={currentPlayer}
            currentPlayerData={currentPlayerData}
            players={players}
            combatMode={combatMode}
            onChangeCombatMode={handleCombatModeChange}
            tempWeapon={tempWeapon}
            onOpenWeaponChange={() => setShowWeaponChange(true)}
            currentDefenseDices={currentDefenseDices}
            onDefenseDicesChange={handleDefenseDicesChange}
            onAdjustDefenseDices={(delta) => handleDefenseDicesChange(currentDefenseDices + delta)}
            rolling={rolling}
            rollingCombatId={rollingCombatId}
            diceAnimation={diceAnimation}
            onRollDice={handleRollDice}
            onAdjustDiceResult={handleAdjustDiceResult}
            onAdvanceRound={handleAdvanceRound}
            onAdvanceMultiRound1={handleAdvanceMultiRound1}
            onAdvanceSingleGroupDuel={handleAdvanceSingleGroupDuel}
            onShowGroupResults={handleShowGroupResults}
            onAddRound={handleAddRound}
            onRemoveRound={handleRemoveRound}
            onMoveRoundLeft={(idx) => handleMoveRound(idx, idx - 1)}
            onMoveRoundRight={(idx) => handleMoveRound(idx, idx + 1)}
            swapTargets={swapTargets}
            onSwapDefender={handleSwapDefender}
            availableAttacks={availableAttacks}
            onOpenOpportunityModal={() => setShowOpportunityAttack(true)}
            onEndCombat={requestEndActiveCombat}
            localization={localization}
          />
        ) : (
          <CombatResultsView
            combat={combat}
            combatGroup={combatGroup}
            currentPlayer={currentPlayer}
            onEndCombat={handleEndCombat}
            localization={localization}
          />
        )}
      </SidebarDrawerShell>

      {(showWeaponChange || showOpportunityAttack) && (
        <CombatModals
          showWeaponChange={showWeaponChange}
          onCloseWeaponChange={() => {
            setTempWeapon(null);
            setShowWeaponChange(false);
          }}
          tempWeapon={tempWeapon}
          onSelectTempWeapon={setTempWeapon}
          onConfirmWeaponChange={async (weapon) => {
            setShowWeaponChange(false);
            await handleConfirmWeaponChange(weapon);
          }}
          showOpportunityAttack={showOpportunityAttack}
          onCloseOpportunityAttack={() => {
            setShowOpportunityAttack(false);
            setOpportunityWeapon(null);
            setOpportunityTarget(null);
          }}
          opportunityTarget={opportunityTarget}
          onSelectOpportunityTarget={setOpportunityTarget}
          opportunityWeapon={opportunityWeapon}
          onSelectOpportunityWeapon={setOpportunityWeapon}
          combat={combat}
          combatGroup={activeGroup}
          onConfirmOpportunityAttack={async () => {
            let targetSide = opportunityTarget;
            let targetCombatId = null;

            if (typeof opportunityTarget === 'string' && opportunityTarget.startsWith('defender::')) {
              targetCombatId = opportunityTarget.replace('defender::', '');
              targetSide = 'defender';
            } else if (activeGroup.length > 1) {
              targetCombatId = activeGroup[0]?.id || null;
            }

            const ok = await handleConfirmOpportunityAttack(opportunityWeapon, targetSide, targetCombatId);
            if (ok) {
              setShowOpportunityAttack(false);
              setOpportunityWeapon(null);
              setOpportunityTarget(null);
            }
          }}
          availableAttacks={availableAttacks}
          customAttack={customAttack}
          onChangeCustomAttack={setCustomAttack}
          actor={currentPlayerData?.character?.actor}
          combatMode={combatMode}
          localization={localization}
        />
      )}

      <ConfirmModal
        show={showEndConfirm}
        title={localization?.['UI.Combat.EndConfirmTitle'] || '🚫 Encerrar Combate?'}
        message={
          localization?.['UI.Combat.EndConfirmMessage'] ||
          'Isso encerrará o combate em andamento para todos os jogadores na sala. Deseja continuar?'
        }
        confirmLabel={
          endingCombat
            ? localization?.['UI.Loading.Processing'] || 'Encerrando...'
            : localization?.['UI.Combat.EndCombat'] || 'Encerrar Combate'
        }
        cancelLabel={localization?.['UI.Common.Cancel'] || 'Cancelar'}
        confirmVariant="danger"
        loading={endingCombat}
        onConfirm={confirmEndActiveCombat}
        onCancel={() => {
          if (!endingCombat) setShowEndConfirm(false);
        }}
      />
    </>
  );
};

export default memo(CombatPanel);
