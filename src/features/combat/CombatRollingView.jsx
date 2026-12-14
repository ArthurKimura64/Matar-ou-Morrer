import React from 'react';
import CombatantCard, { TurnStatusBanner } from './CombatantCard';
import MultiTargetRollingView from './MultiTargetRollingView';
import SwapDefenderControl from './SwapDefenderControl';
import { parseAttackDices, parseDefenseDices } from '../../utils/combatHelpers';

const ROUND_DOT_BG = {
  attack: 'bg-red-500',
  counter: 'bg-blue-500',
  opportunity: 'bg-amber-500'
};

const CombatRollingView = ({
  combat,
  combatGroup = [],
  activeCombatId,
  onSelectGroupCombat,
  currentPlayer,
  currentPlayerData,
  players = [],
  combatMode,
  onChangeCombatMode,
  tempWeapon,
  onOpenWeaponChange,
  currentDefenseDices,
  onDefenseDicesChange,
  onAdjustDefenseDices,
  rolling,
  diceAnimation,
  onRollDice,
  onAdjustDiceResult,
  onAdvanceRound,
  rollingCombatId,
  onAdvanceMultiRound1,
  onAdvanceSingleGroupDuel,
  onShowGroupResults,
  onAddRound,
  onRemoveRound,
  onMoveRoundLeft,
  onMoveRoundRight,
  swapTargets = [],
  onSwapDefender,
  availableAttacks = [],
  onOpenOpportunityModal,
  onEndCombat,
  localization = {}
}) => {
  const isAttacker = currentPlayer?.id === combat?.attacker_id;
  const isDefender = currentPlayer?.id === combat?.defender_id;
  const canDoOpportunity = currentPlayerData?.in_match === true && currentPlayerData?.is_alive !== false;
  const isSpectator = !isAttacker && !isDefender;

  const currentRound = combat.current_round;
  const totalRounds = combat.total_rounds;
  const roundData = combat.round_data || [];
  const roundIndex = currentRound - 1;
  const roundInfo = roundData[roundIndex] || {};

  const attackerRolled = roundInfo.attacker?.rolled || false;
  const defenderRolled = roundInfo.defender?.rolled || false;
  const isAttackerActing = roundInfo.action_type === 'attack';
  const isOpportunityRound = roundInfo.action_type === 'opportunity';
  const isOpportunityAttacker = isOpportunityRound && currentPlayer?.id === roundInfo.opportunity_attacker_id;

  const attackingPlayerRolled = isAttackerActing ? attackerRolled : defenderRolled;
  const isCurrentPlayerAttacking = isAttackerActing ? isAttacker : !isAttacker;
  const hasCurrentPlayerRolled = isAttacker ? attackerRolled : defenderRolled;
  const waitingForAttacker = !hasCurrentPlayerRolled && !isCurrentPlayerAttacking && !attackingPlayerRolled;

  const canChangeEquipment = !isSpectator || isOpportunityAttacker;
  const actor = currentPlayerData?.character?.actor;
  const hasCombatModes = Boolean(actor?.mode1 && actor?.mode2);
  const defaultActorDefense = parseDefenseDices(actor?.NumberOfDefenseDices, 0);

  const activeGroup = combatGroup.filter((gc) => gc.status !== 'cancelled');
  if (activeGroup.length > 1) {
    return (
      <MultiTargetRollingView
        combat={combat}
        combatGroup={combatGroup}
        activeCombatId={activeCombatId}
        onSelectGroupCombat={onSelectGroupCombat}
        currentPlayer={currentPlayer}
        currentPlayerData={currentPlayerData}
        players={players}
        combatMode={combatMode}
        onChangeCombatMode={onChangeCombatMode}
        tempWeapon={tempWeapon}
        onOpenWeaponChange={onOpenWeaponChange}
        currentDefenseDices={currentDefenseDices}
        onDefenseDicesChange={onDefenseDicesChange}
        onAdjustDefenseDices={onAdjustDefenseDices}
        rolling={rolling}
        rollingCombatId={rollingCombatId}
        diceAnimation={diceAnimation}
        onRollDice={onRollDice}
        onAdjustDiceResult={onAdjustDiceResult}
        onAdvanceMultiRound1={onAdvanceMultiRound1}
        onAdvanceSingleGroupDuel={onAdvanceSingleGroupDuel}
        onShowGroupResults={onShowGroupResults}
        onEndCombat={onEndCombat}
        localization={localization}
        availableAttacks={availableAttacks}
        onOpenOpportunityModal={onOpenOpportunityModal}
      />
    );
  }

  let leftPlayer;
  let rightPlayer;

  if (isOpportunityRound) {
    leftPlayer = {
      name: roundInfo.opportunity_attacker_name || localization?.['UI.Combat.Spectator'] || 'Espectador',
      weapon: roundInfo.opportunity_weapon?.Name || 'Arma',
      rolled: roundInfo.attacker?.rolled || false,
      data: roundInfo.attacker,
      icon: '⚡'
    };
    const targetIsAttacker = roundInfo.opportunity_target === 'attacker';
    rightPlayer = {
      name: targetIsAttacker ? combat.attacker_name : combat.defender_name,
      weapon: localization?.['UI.Combat.Defense'] || 'Defesa',
      rolled: roundInfo.defender?.rolled || false,
      data: roundInfo.defender,
      icon: '🛡️'
    };
  } else if (isAttackerActing) {
    leftPlayer = {
      name: combat.attacker_name,
      weapon: combat.attack_data?.Name,
      rolled: attackerRolled,
      data: roundInfo.attacker,
      icon: '⚔️'
    };
    rightPlayer = {
      name: combat.defender_name,
      weapon: localization?.['UI.Combat.Defense'] || 'Defesa',
      rolled: defenderRolled,
      data: roundInfo.defender,
      icon: '🛡️'
    };
  } else {
    leftPlayer = {
      name: combat.defender_name,
      weapon: combat.defender_weapon?.Name || 'Arma',
      rolled: defenderRolled,
      data: roundInfo.defender,
      icon: '⚔️'
    };
    rightPlayer = {
      name: combat.attacker_name,
      weapon: localization?.['UI.Combat.Defense'] || 'Defesa',
      rolled: attackerRolled,
      data: roundInfo.attacker,
      icon: '🛡️'
    };
  }

  const offensePlayerId = isOpportunityRound
    ? roundInfo.opportunity_attacker_id
    : isAttackerActing
    ? combat.attacker_id
    : combat.defender_id;

  const defensePlayerId = isOpportunityRound
    ? roundInfo.opportunity_target === 'attacker'
      ? combat.attacker_id
      : combat.defender_id
    : isAttackerActing
    ? combat.defender_id
    : combat.attacker_id;

  const isMyOffenseTurn = Boolean(currentPlayer?.id && currentPlayer.id === offensePlayerId);
  const isMyDefenseTurn = Boolean(currentPlayer?.id && currentPlayer.id === defensePlayerId);
  const bothSidesRolled = leftPlayer.rolled && rightPlayer.rolled;

  let turnBanner;
  if (bothSidesRolled) {
    turnBanner = isSpectator
      ? { variant: 'secondary', icon: '✅', title: 'Rodada concluída — aguardando avançar' }
      : {
          variant: 'success',
          icon: '✅',
          title:
            currentRound >= totalRounds
              ? 'Combate concluído! Clique em "Ver Resultados".'
              : 'Rodada concluída! Clique em "Avançar Rodada".',
          highlight: true
        };
  } else if (isMyOffenseTurn && !leftPlayer.rolled) {
    turnBanner = isOpportunityRound
      ? { variant: 'warning', icon: '⚡', title: 'SUA VEZ: Role seu ATAQUE DE OPORTUNIDADE!', highlight: true }
      : {
          variant: 'danger',
          icon: '🎲',
          title: isAttackerActing
            ? 'SUA VEZ: Role seus dados de ATAQUE!'
            : 'SUA VEZ: Role seus dados de CONTRA-ATAQUE!',
          highlight: true
        };
  } else if (isMyDefenseTurn && leftPlayer.rolled && !rightPlayer.rolled) {
    turnBanner = { variant: 'info', icon: '🛡️', title: 'SUA VEZ: Role seus dados de DEFESA!', highlight: true };
  } else if (!leftPlayer.rolled) {
    turnBanner = { variant: 'secondary', icon: '⏳', title: `Aguardando ${leftPlayer.name} rolar o ataque...` };
  } else {
    turnBanner = { variant: 'secondary', icon: '⏳', title: `Aguardando ${rightPlayer.name} rolar a defesa...` };
  }

  const activeOffensiveWeapon = isOpportunityRound
    ? roundInfo.opportunity_weapon
    : isAttackerActing
    ? combat.attack_data
    : combat.defender_weapon;

  const getDefenderDiceDisplay = () => {
    let defenderId = combat.defender_id;
    let dbDefenseField = combat.defender_defense_dices;

    if (isOpportunityRound) {
      const targetIsAttacker = roundInfo.opportunity_target === 'attacker';
      defenderId = targetIsAttacker ? combat.attacker_id : combat.defender_id;
      dbDefenseField = targetIsAttacker ? combat.attacker_defense_dices : combat.defender_defense_dices;
    } else if (!isAttackerActing) {
      defenderId = combat.attacker_id;
      dbDefenseField = combat.attacker_defense_dices;
    }

    if (defenderId === currentPlayer?.id) return currentDefenseDices;
    if (dbDefenseField !== null && dbDefenseField !== undefined) return dbDefenseField;

    const targetPlayer = players.find((p) => p.id === defenderId);
    return parseDefenseDices(
      targetPlayer?.defense_dice_count ?? targetPlayer?.character?.actor?.NumberOfDefenseDices,
      0
    );
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col">
      {/* Zona 1 (Fixa): Banner de vez + Indicadores de rodada */}
      <section className="shrink-0 px-3 pt-2.5" aria-label="Status da rodada atual">
        <TurnStatusBanner {...turnBanner} />

        <div className="kod-card px-3 py-2 text-center">
          <div className="text-xs font-bold uppercase tracking-wider text-kod-main mb-1.5">
            {localization?.['UI.Combat.Round'] || 'Rodada'} {currentRound}/{totalRounds}
          </div>
          <div className="flex flex-wrap items-center justify-center gap-1.5">
            {roundData.map((r, idx) => {
              const bgClass = ROUND_DOT_BG[r.action_type] || ROUND_DOT_BG.attack;
              const actionLabel =
                r.action_type === 'opportunity'
                  ? localization?.['UI.Combat.RoundType.Opportunity'] || 'Oportunidade'
                  : r.action_type === 'counter'
                  ? localization?.['UI.Combat.RoundType.Counter'] || 'Contra'
                  : localization?.['UI.Combat.RoundType.Attack'] || 'Ataque';

              const isCompleted = r.completed;
              const isCurrent = idx + 1 === currentRound;

              return (
                <div
                  key={idx}
                  className={`w-7 h-7 rounded-md flex items-center justify-center text-[11px] font-bold text-white border-2 transition-transform ${bgClass} ${
                    isCurrent
                      ? 'opacity-100 border-amber-400 scale-110'
                      : isCompleted
                      ? 'opacity-30 border-transparent'
                      : 'opacity-50 border-transparent'
                  }`}
                  title={`${idx + 1}: ${actionLabel}`}
                >
                  {idx + 1}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Zona 2 (Rolável) */}
      <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain p-3 space-y-2.5">
        {isSpectator && (
          <section className="space-y-2" aria-label="Opções de espectador">
            <div className="rounded-kod-btn border border-kod-warning/60 bg-kod-warning/15 px-3 py-2 text-xs text-kod-main">
              <strong>{localization?.['UI.Combat.SpectatorMode'] || '👁️ Modo Espectador'}</strong>
              <span className="block opacity-90">
                {localization?.['UI.Combat.SpectatorWatching'] || 'Você está assistindo este combate.'}
              </span>
            </div>

            {canDoOpportunity &&
              combat.allow_opportunity_attacks &&
              !combat.opportunity_attacks_used?.includes(currentPlayer?.id) &&
              availableAttacks.length > 0 && (
                <button type="button" className="kod-btn kod-btn-warning w-full" onClick={onOpenOpportunityModal}>
                  {localization?.['UI.Combat.OpportunityAttack'] || '⚡ Dar Ataque de Oportunidade'}
                </button>
              )}

            {combat.opportunity_attacks_used?.includes(currentPlayer?.id) && (
              <div className="rounded-kod-btn border border-kod-border bg-kod-card-inner px-2.5 py-1.5 text-[11px] text-kod-muted">
                {localization?.['UI.Combat.OpportunityUsed'] || '✅ Você já usou seu ataque de oportunidade'}
              </div>
            )}
          </section>
        )}

        {canChangeEquipment && (
          <section className="space-y-2" aria-label="Ajustes de equipamento e rodadas">
            {/* Barra 1 toque */}
            <div className="kod-card p-2 flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                className="kod-btn kod-btn-sm kod-btn-outline border-kod-warning text-kod-warning hover:bg-kod-warning/15 flex-1"
                onClick={onOpenWeaponChange}
              >
                {localization?.['UI.Combat.ChangeWeapon'] || '⚔️ Trocar Arma'}{' '}
                {tempWeapon && (localization?.['UI.Combat.Changed'] || '(Alterada)')}
              </button>

              {!isSpectator && (
                <div className="flex items-center gap-1">
                  <small className="text-kod-muted" aria-hidden="true">
                    🛡️
                  </small>
                  <button
                    type="button"
                    className="kod-btn kod-btn-secondary w-7 h-7 p-0 text-sm"
                    onClick={() => onAdjustDefenseDices(-1)}
                    disabled={currentDefenseDices <= 0}
                    title="Diminuir 1 dado de defesa"
                    aria-label="Diminuir 1 dado de defesa"
                  >
                    −
                  </button>
                  <span className="kod-badge bg-kod-primary text-white min-w-[26px]">{currentDefenseDices}</span>
                  <button
                    type="button"
                    className="kod-btn kod-btn-secondary w-7 h-7 p-0 text-sm"
                    onClick={() => onAdjustDefenseDices(1)}
                    disabled={currentDefenseDices >= 8}
                    title="Aumentar 1 dado de defesa"
                    aria-label="Aumentar 1 dado de defesa"
                  >
                    +
                  </button>
                </div>
              )}
            </div>

            {(!isSpectator || hasCombatModes) && (
              <details className="kod-card overflow-hidden group">
                <summary className="list-none cursor-pointer select-none px-3 py-2.5 bg-kod-card-inner hover:bg-kod-card-hover flex items-center justify-between gap-2 text-xs font-bold text-kod-warning">
                  <span className="flex items-center gap-1.5 min-w-0">
                    <span>⚙️</span>
                    <span className="truncate">
                      {isSpectator ? 'Modo de Combate' : 'Opções avançadas (Rodadas e Defensor)'}
                    </span>
                    {hasCombatModes && (
                      <span className="px-1.5 py-0.5 rounded bg-blue-600 text-white text-[10px]">
                        {localization?.[actor[combatMode]] || actor[combatMode] || combatMode}
                      </span>
                    )}
                  </span>
                  <span className="text-kod-muted transition-transform group-open:rotate-180">▼</span>
                </summary>

                <div className="p-3 bg-kod-surface border-t border-kod-border space-y-3">
                  {hasCombatModes && (
                    <div>
                      <div className="text-xs font-bold text-kod-accent mb-1.5">
                        {localization?.['UI.Combat.CombatMode'] || '🔀 Modo de Combate'}
                      </div>
                      <div className="grid grid-cols-2 gap-1.5">
                        <button
                          type="button"
                          className={`kod-btn kod-btn-sm ${
                            combatMode === 'mode1' ? 'kod-btn-primary' : 'kod-btn-secondary'
                          }`}
                          onClick={() => onChangeCombatMode('mode1')}
                        >
                          {localization?.[actor.mode1] || actor.mode1 || 'Modo 1'}
                        </button>
                        <button
                          type="button"
                          className={`kod-btn kod-btn-sm ${
                            combatMode === 'mode2' ? 'kod-btn-primary' : 'kod-btn-secondary'
                          }`}
                          onClick={() => onChangeCombatMode('mode2')}
                        >
                          {localization?.[actor.mode2] || actor.mode2 || 'Modo 2'}
                        </button>
                      </div>
                    </div>
                  )}

                  {!isSpectator && (
                    <>
                      <div>
                        <div className="flex items-center justify-between mb-1.5">
                          <label className="text-xs font-semibold text-white">
                            {localization?.['UI.Combat.DefenseDice'] || '🛡️ Dados de Defesa'}
                          </label>
                          <span className="kod-badge bg-kod-primary text-white text-sm px-2.5">
                            {currentDefenseDices}
                          </span>
                        </div>

                        <input
                          type="range"
                          className="w-full accent-kod-primary cursor-pointer"
                          min="0"
                          max="8"
                          value={currentDefenseDices}
                          onChange={(e) => onDefenseDicesChange(parseInt(e.target.value, 10))}
                        />

                        <div className="flex justify-between text-[10px] text-kod-muted mt-0.5">
                          <span>0</span>
                          <span>2</span>
                          <span>4</span>
                          <span>6</span>
                          <span>8</span>
                        </div>

                        <div className="grid grid-cols-3 gap-1.5 mt-2">
                          <button
                            type="button"
                            className="kod-btn kod-btn-sm kod-btn-secondary"
                            onClick={() => onDefenseDicesChange(defaultActorDefense)}
                          >
                            {localization?.['UI.Combat.ResetDefense'] || '↺ Resetar'}
                          </button>
                          <button
                            type="button"
                            className="kod-btn kod-btn-sm kod-btn-outline border-kod-primary text-kod-primary"
                            onClick={() => onAdjustDefenseDices(-2)}
                          >
                            −2
                          </button>
                          <button
                            type="button"
                            className="kod-btn kod-btn-sm kod-btn-outline border-kod-primary text-kod-primary"
                            onClick={() => onAdjustDefenseDices(2)}
                          >
                            +2
                          </button>
                        </div>
                      </div>

                      {roundData.length > currentRound + 1 && (
                        <div className="pt-2 border-t border-kod-border">
                          <label className="block text-xs font-semibold text-white mb-2">
                            {localization?.['UI.Combat.ReorderRounds'] || '🔀 Reordenar Rodadas Futuras'}
                          </label>
                          <div className="flex flex-wrap items-center justify-center gap-2">
                            {roundData.map((r, idx) => {
                              const bgClass = ROUND_DOT_BG[r.action_type] || ROUND_DOT_BG.attack;
                              const isCompleted = r.completed;
                              const isCurrent = idx + 1 === currentRound;
                              const canMove = !isCompleted && !isCurrent && idx >= currentRound;
                              const canMoveLeft = canMove && idx > currentRound && !roundData[idx - 1]?.completed;
                              const canMoveRight = canMove && idx < roundData.length - 1;

                              return (
                                <div key={idx} className="inline-flex items-center gap-0.5">
                                  {canMoveLeft && (
                                    <button
                                      type="button"
                                      className="w-5 h-5 rounded bg-amber-400 text-zinc-950 text-[10px] font-bold flex items-center justify-center"
                                      onClick={() => onMoveRoundLeft(idx)}
                                      aria-label={`Mover rodada ${idx + 1} para esquerda`}
                                    >
                                      ◀
                                    </button>
                                  )}
                                  <div
                                    className={`w-7 h-7 rounded-md flex items-center justify-center text-[11px] font-bold text-white border-2 ${bgClass} ${
                                      isCurrent
                                        ? 'opacity-100 border-amber-400'
                                        : isCompleted
                                        ? 'opacity-30 border-transparent'
                                        : 'opacity-80 border-transparent'
                                    }`}
                                  >
                                    {idx + 1}
                                  </div>
                                  {canMoveRight && (
                                    <button
                                      type="button"
                                      className="w-5 h-5 rounded bg-amber-400 text-zinc-950 text-[10px] font-bold flex items-center justify-center"
                                      onClick={() => onMoveRoundRight(idx)}
                                      aria-label={`Mover rodada ${idx + 1} para direita`}
                                    >
                                      ▶
                                    </button>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      <div className="pt-2 border-t border-kod-border space-y-2">
                        <div className="flex items-center justify-between">
                          <label className="text-xs font-semibold text-white">
                            {localization?.['UI.Combat.ManageRounds'] || '⚔️ Gerenciar Rodadas'}
                          </label>
                          <span className="kod-badge bg-kod-warning text-zinc-950">
                            {totalRounds} {localization?.['UI.Combat.RoundsCount'] || 'rodadas'}
                          </span>
                        </div>

                        <div className="grid grid-cols-2 gap-1.5">
                          <button
                            type="button"
                            className="kod-btn kod-btn-sm kod-btn-outline border-kod-primary text-kod-primary"
                            onClick={() => onAddRound('attacker')}
                          >
                            {localization?.['UI.Combat.AddAttackRound'] || '⚔️ + Ataque'}
                          </button>
                          <button
                            type="button"
                            className="kod-btn kod-btn-sm kod-btn-outline border-kod-info text-kod-info"
                            onClick={() => onAddRound('defender')}
                          >
                            {localization?.['UI.Combat.AddCounterRound'] || '🛡️ + Contra'}
                          </button>
                        </div>

                        <button
                          type="button"
                          className="kod-btn kod-btn-sm kod-btn-outline border-kod-danger text-kod-danger w-full"
                          onClick={onRemoveRound}
                          disabled={totalRounds <= 1}
                        >
                          {localization?.['UI.Combat.RemoveLastRound'] || '− Remover Última Rodada'}
                        </button>
                      </div>

                      <div className="pt-2 border-t border-kod-border">
                        <SwapDefenderControl
                          swapTargets={swapTargets}
                          onSwapDefender={onSwapDefender}
                          localization={localization}
                          variant="danger"
                        />
                      </div>
                    </>
                  )}
                </div>
              </details>
            )}
          </section>
        )}

        {/* Cards dos Combatentes */}
        <section className="space-y-2" aria-label="Combatentes da rodada">
          <CombatantCard
            role="attacker"
            icon={leftPlayer.icon}
            name={leftPlayer.name}
            weaponName={leftPlayer.weapon}
            stats={
              <div className="flex flex-wrap gap-1.5 mt-1 p-1.5 rounded-md bg-emerald-500/15 border border-emerald-500/30 text-[11px] font-semibold">
                <span className="px-1.5 py-0.5 rounded bg-white/10">🎲 {activeOffensiveWeapon?.Dices ?? '?'}</span>
                <span className="px-1.5 py-0.5 rounded bg-white/10">⚡ {activeOffensiveWeapon?.LoadTime ?? '?'}</span>
                <span className="px-1.5 py-0.5 rounded bg-white/10">💥 {activeOffensiveWeapon?.Damage ?? '0'}</span>
              </div>
            }
            isRolling={rolling && isMyOffenseTurn}
            diceAnimation={diceAnimation}
            minDieValue={parseAttackDices(activeOffensiveWeapon?.Dices, 0) === 0 ? 0 : 1}
            rolled={Boolean(leftPlayer.rolled && leftPlayer.data)}
            diceArray={leftPlayer.data?.roll || []}
            canAdjust={isMyOffenseTurn}
            onAdjust={(newDice) => onAdjustDiceResult(newDice, isOpportunityRound ? true : isAttackerActing)}
            canRoll={isMyOffenseTurn}
            rollDisabled={isOpportunityRound ? false : waitingForAttacker}
            rollLabel={localization?.['UI.Combat.Roll'] || 'Rolar'}
            onRoll={() => onRollDice(combat)}
            waitingText={
              isSpectator
                ? localization?.['UI.Combat.Spectator'] || 'Espectador'
                : localization?.['UI.Combat.Waiting'] || 'Aguardando...'
            }
            localization={localization}
          />

          <div className="flex justify-center">
            <span className="px-3.5 py-0.5 rounded-full bg-kod-card border border-amber-400 text-amber-400 text-xs font-extrabold">
              VS
            </span>
          </div>

          <CombatantCard
            role="defender"
            icon={rightPlayer.icon}
            name={rightPlayer.name}
            weaponName={rightPlayer.weapon}
            stats={
              <div className="flex flex-wrap gap-1.5 mt-1 p-1.5 rounded-md bg-blue-500/15 border border-blue-500/30 text-[11px] font-semibold">
                <span
                  className="px-1.5 py-0.5 rounded bg-white/10"
                  title={localization?.['UI.Combat.DefenseDiceTitle'] || 'Dados de Defesa'}
                >
                  🛡️ {getDefenderDiceDisplay()}
                </span>
              </div>
            }
            isRolling={rolling && isMyDefenseTurn}
            diceAnimation={diceAnimation}
            minDieValue={getDefenderDiceDisplay() === 0 ? 0 : 1}
            rolled={Boolean(rightPlayer.rolled && rightPlayer.data)}
            diceArray={rightPlayer.data?.roll || []}
            canAdjust={isMyDefenseTurn}
            onAdjust={(newDice) => onAdjustDiceResult(newDice, isOpportunityRound ? false : !isAttackerActing)}
            canRoll={isMyDefenseTurn && leftPlayer.rolled}
            rollLabel={localization?.['UI.Combat.Roll'] || 'Rolar'}
            onRoll={() => onRollDice(combat)}
            waitingText={
              isSpectator
                ? localization?.['UI.Combat.Spectator'] || 'Espectador'
                : waitingForAttacker || (isOpportunityRound && !roundInfo.attacker?.rolled)
                ? localization?.['UI.Combat.WaitForAttacker'] || 'Aguarde atacante...'
                : localization?.['UI.Combat.Waiting'] || 'Aguardando...'
            }
            localization={localization}
          />
        </section>
      </div>

      {/* Zona 3 (Fixa no rodapé) */}
      {!isSpectator && (
        <footer className="shrink-0 p-3 border-t border-kod-border bg-kod-surface space-y-2">
          {attackerRolled && defenderRolled && !rolling && (
            <button type="button" className="kod-btn kod-btn-warning w-full py-2.5 font-bold" onClick={onAdvanceRound}>
              <span>{currentRound >= totalRounds ? '✅' : '➡️'}</span>
              <span>
                {currentRound >= totalRounds
                  ? localization?.['UI.Combat.ViewResults'] || 'Ver Resultados'
                  : localization?.['UI.Combat.AdvanceRound'] || 'Avançar Rodada'}
              </span>
            </button>
          )}

          <button
            type="button"
            className="kod-btn kod-btn-sm kod-btn-outline border-kod-danger text-kod-danger hover:bg-kod-danger/15 w-full"
            onClick={onEndCombat}
          >
            🚫 {localization?.['UI.Combat.EndCombat'] || 'Encerrar Combate'}
          </button>
        </footer>
      )}
    </div>
  );
};

export default CombatRollingView;
