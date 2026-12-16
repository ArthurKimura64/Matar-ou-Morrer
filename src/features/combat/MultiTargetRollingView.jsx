import { parseAttackDices, parseDefenseDices } from '../../utils/combatHelpers';
import CombatantCard, { TurnStatusBanner } from './CombatantCard';
import CombatEquipmentControls from './CombatEquipmentControls';
import CombatSpectatorBanner from './CombatSpectatorBanner';

const isCombatFullyDone = (gc) => {
  if (!gc) return true;
  if (gc.combat_phase === 'results') return true;
  const lastRound = gc.round_data?.[gc.current_round - 1];
  return gc.current_round >= gc.total_rounds && Boolean(lastRound?.completed);
};

const MultiTargetRollingView = ({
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
  rollingCombatId,
  diceAnimation,
  onRollDice,
  onAdjustDiceResult,
  onAdvanceMultiRound1,
  onAdvanceSingleGroupDuel,
  onShowGroupResults,
  availableAttacks = [],
  onOpenOpportunityModal,
  onEndCombat,
  localization = {}
}) => {
  const activeGroup = combatGroup.filter((gc) => gc.status !== 'cancelled');
  if (activeGroup.length === 0) return null;

  const primaryCombat = activeGroup[0];
  const isAttacker = Boolean(currentPlayer?.id && currentPlayer.id === primaryCombat.attacker_id);
  const myDefenderCombat = activeGroup.find((gc) => gc.defender_id === currentPlayer?.id) || null;
  const isDefenderInGroup = Boolean(myDefenderCombat);
  const isParticipant = isAttacker || isDefenderInGroup;

  const canDoOpportunity =
    !isParticipant && currentPlayerData?.in_match === true && currentPlayerData?.is_alive !== false;

  const alreadyUsedOpportunity = activeGroup.some((gc) =>
    gc.opportunity_attacks_used?.includes(currentPlayer?.id)
  );

  const actor = currentPlayerData?.character?.actor;
  const defaultActorDefense = parseDefenseDices(actor?.NumberOfDefenseDices, 0);

  const getDefenseDiceFor = (gc) => {
    if (gc.defender_id === currentPlayer?.id) return currentDefenseDices;
    if (gc.defender_defense_dices !== null && gc.defender_defense_dices !== undefined) {
      return gc.defender_defense_dices;
    }
    const targetPlayer = players.find((p) => p.id === gc.defender_id);
    return parseDefenseDices(
      targetPlayer?.defense_dice_count ?? targetPlayer?.character?.actor?.NumberOfDefenseDices,
      0
    );
  };

  const getAttackerDefenseDice = () => {
    if (isAttacker) return currentDefenseDices;
    if (primaryCombat.attacker_defense_dices !== null && primaryCombat.attacker_defense_dices !== undefined) {
      return primaryCombat.attacker_defense_dices;
    }
    const atkPlayer = players.find((p) => p.id === primaryCombat.attacker_id);
    return parseDefenseDices(
      atkPlayer?.defense_dice_count ?? atkPlayer?.character?.actor?.NumberOfDefenseDices,
      0
    );
  };

  const renderSharedControls = (allowEquipmentOverride = false, rangeId = 'multi-combat-defense-dice-range') => (
    <>
      <CombatSpectatorBanner
        show={!isParticipant}
        canDoOpportunity={canDoOpportunity}
        allowOpportunityAttacks={Boolean(primaryCombat.allow_opportunity_attacks)}
        alreadyUsedOpportunity={alreadyUsedOpportunity}
        hasAvailableAttacks={availableAttacks.length > 0}
        onOpenOpportunityModal={onOpenOpportunityModal}
        localization={localization}
      />
      <CombatEquipmentControls
        canChangeEquipment={isParticipant || allowEquipmentOverride}
        isSpectator={!isParticipant}
        actor={actor}
        combatMode={combatMode}
        onChangeCombatMode={onChangeCombatMode}
        tempWeapon={tempWeapon}
        onOpenWeaponChange={onOpenWeaponChange}
        currentDefenseDices={currentDefenseDices}
        defaultActorDefense={defaultActorDefense}
        onDefenseDicesChange={onDefenseDicesChange}
        onAdjustDefenseDices={onAdjustDefenseDices}
        rangeId={rangeId}
        localization={localization}
      />
    </>
  );

  // 1. RODADA 1 UNIFICADA
  const isInUnifiedRound1 = activeGroup.every((gc) => gc.current_round === 1);

  if (isInUnifiedRound1) {
    const sharedRoll = primaryCombat.attacker_shared_roll || primaryCombat.round_data?.[0]?.attacker;
    const attackerHasRolled = Boolean(sharedRoll?.rolled);
    const attackerDiceArr = sharedRoll?.roll || [];
    const atkExpectedDices = parseAttackDices(primaryCombat.attack_data?.Dices, 0);

    const pendingDefenders = activeGroup.filter((gc) => !gc.round_data?.[0]?.defender?.rolled);
    const allDefendersRolled = pendingDefenders.length === 0;
    const myDefRolled = Boolean(myDefenderCombat?.round_data?.[0]?.defender?.rolled);
    const hasFollowUpRounds = activeGroup.some((gc) => gc.total_rounds > 1);

    let banner;
    if (!attackerHasRolled) {
      banner = isAttacker
        ? {
            variant: 'danger',
            icon: '🎲',
            title: 'SUA VEZ: Role seu ataque para todos os alvos!',
            subtitle: primaryCombat.attack_data?.Name,
            highlight: true
          }
        : {
            variant: 'secondary',
            icon: '⏳',
            title: `Aguardando ${primaryCombat.attacker_name} rolar o ataque...`,
            subtitle: primaryCombat.attack_data?.Name
          };
    } else if (!allDefendersRolled) {
      banner =
        isDefenderInGroup && !myDefRolled
          ? {
              variant: 'info',
              icon: '🛡️',
              title: 'SUA VEZ: Role seus dados de DEFESA!',
              subtitle: `Defendendo contra ${primaryCombat.attacker_name}`,
              highlight: true
            }
          : {
              variant: 'secondary',
              icon: '⏳',
              title: `Aguardando defesa: ${pendingDefenders.map((d) => d.defender_name).join(', ')}`
            };
    } else {
      banner = isParticipant
        ? {
            variant: 'success',
            icon: '✅',
            title: hasFollowUpRounds
              ? 'Rodada 1 concluída! Clique em "Avançar Rodada".'
              : 'Combate concluído! Clique em "Ver Resultados".',
            highlight: true
          }
        : { variant: 'secondary', icon: '✅', title: 'Rodada 1 concluída — aguardando avançar' };
    }

    return (
      <div className="flex-1 min-h-0 flex flex-col">
        <section className="shrink-0 px-3 pt-2.5" aria-label="Status da rodada 1">
          <TurnStatusBanner {...banner} />

          <header className="kod-card px-3 py-2 text-center">
            <span className="text-xs font-bold uppercase tracking-wider text-kod-main">
              ⚔️ Multi-Alvo — {localization?.['UI.Combat.Round'] || 'Rodada'} 1 ({activeGroup.length} defensores)
            </span>
          </header>
        </section>

        <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain p-3 space-y-2.5">
          {renderSharedControls(false, 'multi-r1-defense-dice-range')}

          <section className="space-y-2" aria-label="Combatentes da rodada 1">
            <CombatantCard
              side="attacker"
              icon="⚔️"
              name={primaryCombat.attacker_name}
              weaponName={primaryCombat.attack_data?.Name}
              stats={
                <div className="flex flex-wrap gap-1.5 mt-1 p-1.5 rounded-md bg-emerald-500/15 border border-emerald-500/30 text-[11px] font-semibold">
                  <span className="px-1.5 py-0.5 rounded bg-white/10">🎲 {primaryCombat.attack_data?.Dices ?? '?'}</span>
                  <span className="px-1.5 py-0.5 rounded bg-white/10">⚡ {primaryCombat.attack_data?.LoadTime ?? '?'}</span>
                  <span className="px-1.5 py-0.5 rounded bg-white/10">💥 {primaryCombat.attack_data?.Damage ?? '0'}</span>
                </div>
              }
              isRolling={rolling && isAttacker}
              diceAnimation={diceAnimation}
              rolled={attackerHasRolled}
              diceArray={attackerDiceArr}
              minDieValue={atkExpectedDices === 0 ? 0 : 1}
              canAdjust={isAttacker}
              onAdjust={(newDice) => onAdjustDiceResult(newDice, true, primaryCombat)}
              canRoll={isAttacker && !attackerHasRolled}
              rollLabel={localization?.['UI.Combat.RollAttackAll'] || 'Rolar Ataque (Todos)'}
              onRoll={() => onRollDice(primaryCombat)}
              waitingText={localization?.['UI.Combat.Waiting'] || 'Aguardando...'}
              localization={localization}
            />

            <div className="flex justify-center">
              <span className="px-3.5 py-0.5 rounded-full bg-kod-card border border-amber-400 text-amber-400 text-xs font-extrabold">
                VS
              </span>
            </div>

            {activeGroup.map((gc) => {
              const defRound = gc.round_data?.[0]?.defender;
              const defRolled = Boolean(defRound?.rolled);
              const defDiceArr = defRound?.roll || [];
              const isThisMe = gc.defender_id === currentPlayer?.id;
              const defDiceCount = getDefenseDiceFor(gc);

              return (
                <CombatantCard
                  key={gc.id}
                  side="defender"
                  icon="🛡️"
                  name={`${gc.defender_name}${isThisMe ? ' (Você)' : ''}`}
                  weaponName={
                    gc.defender_weapon?.Name
                      ? `${localization?.['UI.Combat.Defense'] || 'Defesa'} • ${gc.defender_weapon.Name}`
                      : localization?.['UI.Combat.Defense'] || 'Defesa'
                  }
                  stats={
                    <div className="flex flex-wrap gap-1.5 mt-1 p-1.5 rounded-md bg-blue-500/15 border border-blue-500/30 text-[11px] font-semibold">
                      <span className="px-1.5 py-0.5 rounded bg-white/10" title="Dados de Defesa">
                        🛡️ {defDiceCount}
                      </span>
                    </div>
                  }
                  isRolling={rolling && rollingCombatId === gc.id && isThisMe}
                  diceAnimation={diceAnimation}
                  rolled={defRolled}
                  diceArray={defDiceArr}
                  minDieValue={defDiceCount === 0 ? 0 : 1}
                  canAdjust={isThisMe}
                  onAdjust={(newDice) => onAdjustDiceResult(newDice, false, gc)}
                  canRoll={isThisMe && attackerHasRolled && !defRolled}
                  rollLabel={localization?.['UI.Combat.RollDefense'] || 'Rolar Defesa'}
                  onRoll={() => onRollDice(gc)}
                  waitingText={
                    !attackerHasRolled
                      ? localization?.['UI.Combat.WaitForAttacker'] || 'Aguarde atacante...'
                      : localization?.['UI.Combat.Waiting'] || 'Aguardando...'
                  }
                  localization={localization}
                />
              );
            })}
          </section>
        </div>

        {isParticipant && (
          <footer className="shrink-0 p-3 border-t border-kod-border bg-kod-surface space-y-2">
            {attackerHasRolled && allDefendersRolled && !rolling && (
              <button
                type="button"
                className="kod-btn kod-btn-warning w-full py-2.5 font-bold"
                onClick={hasFollowUpRounds ? onAdvanceMultiRound1 : onShowGroupResults}
              >
                <span>{hasFollowUpRounds ? '➡️' : '✅'}</span>
                <span>
                  {hasFollowUpRounds
                    ? localization?.['UI.Combat.AdvanceRound'] || 'Avançar Rodada'
                    : localization?.['UI.Combat.ViewResults'] || 'Ver Resultados'}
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
  }

  // 2. RODADAS 2+
  const duelCombats = activeGroup.filter((gc) => gc.total_rounds > 1);
  const allDuelsDone = activeGroup.every(isCombatFullyDone);

  const selectedDuel =
    (activeCombatId && duelCombats.find((gc) => gc.id === activeCombatId)) ||
    duelCombats.find((gc) => !isCombatFullyDone(gc)) ||
    duelCombats[0] ||
    primaryCombat;

  const scRound = selectedDuel.round_data?.[selectedDuel.current_round - 1] || {};
  const isCounter = scRound.action_type === 'counter';
  const isOpportunity = scRound.action_type === 'opportunity';
  const scAtkRolled = Boolean(scRound.attacker?.rolled);
  const scDefRolled = Boolean(scRound.defender?.rolled);

  const leftSide = isOpportunity
    ? {
        playerId: scRound.opportunity_attacker_id,
        name: scRound.opportunity_attacker_name || 'Espectador',
        weapon: scRound.opportunity_weapon?.Name || 'Arma',
        weaponObj: scRound.opportunity_weapon,
        rolled: scAtkRolled,
        dice: scRound.attacker?.roll || [],
        icon: '⚡',
        adjustAsAttacker: true
      }
    : isCounter
    ? {
        playerId: selectedDuel.defender_id,
        name: selectedDuel.defender_name,
        weapon: selectedDuel.defender_weapon?.Name || 'Arma',
        weaponObj: selectedDuel.defender_weapon,
        rolled: scDefRolled,
        dice: scRound.defender?.roll || [],
        icon: '⚔️',
        adjustAsAttacker: false
      }
    : {
        playerId: selectedDuel.attacker_id,
        name: selectedDuel.attacker_name,
        weapon: selectedDuel.attack_data?.Name || 'Ataque',
        weaponObj: selectedDuel.attack_data,
        rolled: scAtkRolled,
        dice: scRound.attacker?.roll || [],
        icon: '⚔️',
        adjustAsAttacker: true
      };

  const rightSide = isOpportunity
    ? {
        playerId: scRound.opportunity_target === 'attacker' ? selectedDuel.attacker_id : selectedDuel.defender_id,
        name: scRound.opportunity_target === 'attacker' ? selectedDuel.attacker_name : selectedDuel.defender_name,
        rolled: scDefRolled,
        dice: scRound.defender?.roll || [],
        defenseDices:
          scRound.opportunity_target === 'attacker' ? getAttackerDefenseDice() : getDefenseDiceFor(selectedDuel),
        adjustAsAttacker: false
      }
    : isCounter
    ? {
        playerId: selectedDuel.attacker_id,
        name: selectedDuel.attacker_name,
        rolled: scAtkRolled,
        dice: scRound.attacker?.roll || [],
        defenseDices: getAttackerDefenseDice(),
        adjustAsAttacker: true
      }
    : {
        playerId: selectedDuel.defender_id,
        name: selectedDuel.defender_name,
        rolled: scDefRolled,
        dice: scRound.defender?.roll || [],
        defenseDices: getDefenseDiceFor(selectedDuel),
        adjustAsAttacker: false
      };

  const isMyOffense = Boolean(currentPlayer?.id && currentPlayer.id === leftSide.playerId);
  const isMyDefense = Boolean(currentPlayer?.id && currentPlayer.id === rightSide.playerId);
  const duelBothRolled = leftSide.rolled && rightSide.rolled;
  const duelHasMoreRounds = selectedDuel.current_round < selectedDuel.total_rounds;
  const canAdvanceSelectedDuel = isAttacker || selectedDuel.defender_id === currentPlayer?.id;
  const nextPendingDuel = duelCombats.find((gc) => gc.id !== selectedDuel.id && !isCombatFullyDone(gc));

  let duelBanner;
  if (allDuelsDone) {
    duelBanner = isParticipant
      ? { variant: 'success', icon: '✅', title: 'Todas as rodadas concluídas! Clique em "Ver Resultados".', highlight: true }
      : { variant: 'secondary', icon: '✅', title: 'Todas as rodadas concluídas' };
  } else if (duelBothRolled) {
    duelBanner = {
      variant: 'success',
      icon: '✅',
      title: duelHasMoreRounds
        ? canAdvanceSelectedDuel
          ? 'Rodada concluída! Clique em "Avançar Rodada".'
          : 'Rodada concluída — aguardando avançar.'
        : `Contra-ataque com ${selectedDuel.defender_name} concluído!`,
      highlight: duelHasMoreRounds ? canAdvanceSelectedDuel : isParticipant
    };
  } else if (isMyOffense && !leftSide.rolled) {
    duelBanner = isOpportunity
      ? { variant: 'warning', icon: '⚡', title: 'SUA VEZ: Role seu ATAQUE DE OPORTUNIDADE!', highlight: true }
      : {
          variant: 'danger',
          icon: '🎲',
          title: isCounter ? 'SUA VEZ: Role seu CONTRA-ATAQUE!' : 'SUA VEZ: Role seu ATAQUE!',
          highlight: true
        };
  } else if (isMyDefense && leftSide.rolled && !rightSide.rolled) {
    duelBanner = { variant: 'info', icon: '🛡️', title: 'SUA VEZ: Role seus dados de DEFESA!', highlight: true };
  } else if (!leftSide.rolled) {
    duelBanner = { variant: 'secondary', icon: '⏳', title: `Aguardando ${leftSide.name} rolar o ataque...` };
  } else {
    duelBanner = { variant: 'secondary', icon: '⏳', title: `Aguardando ${rightSide.name} rolar a defesa...` };
  }

  const leftExpectedDices = parseAttackDices(leftSide.weaponObj?.Dices, 0);

  return (
    <div className="flex-1 min-h-0 flex flex-col">
      <section className="shrink-0 px-3 pt-2.5 space-y-2" aria-label="Status do duelo atual">
        <TurnStatusBanner {...duelBanner} />

        <nav className="flex flex-wrap gap-1.5" aria-label="Duelos do combate">
          {duelCombats.map((gc) => {
            const isSelected = selectedDuel.id === gc.id;
            const done = isCombatFullyDone(gc);
            const btnClass = isSelected
              ? 'kod-btn-primary'
              : done
              ? 'kod-btn-outline border-kod-success text-kod-success'
              : 'kod-btn-outline border-kod-warning text-kod-warning';

            return (
              <button
                key={gc.id}
                type="button"
                className={`kod-btn kod-btn-sm py-1 px-2 text-xs ${btnClass}`}
                aria-pressed={isSelected}
                onClick={() => onSelectGroupCombat(gc, isAttacker)}
              >
                {gc.defender_name} {done ? '✅' : `R${gc.current_round}/${gc.total_rounds}`}
              </button>
            );
          })}
        </nav>

        <header className="kod-card px-3 py-2 text-center">
          <span className="text-xs font-bold uppercase tracking-wider text-kod-main">
            {selectedDuel.attacker_name} vs {selectedDuel.defender_name} —{' '}
            {localization?.['UI.Combat.Round'] || 'Rodada'} {selectedDuel.current_round}/{selectedDuel.total_rounds}
          </span>
        </header>
      </section>

      <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain p-3 space-y-2.5">
        {renderSharedControls(isOpportunity && isMyOffense, 'multi-duel-defense-dice-range')}

        <section className="space-y-2" aria-label="Duelo atual">
          <CombatantCard
            side="attacker"
            icon={leftSide.icon}
            name={leftSide.name}
            weaponName={leftSide.weapon}
            stats={
              <div className="flex flex-wrap gap-1.5 mt-1 p-1.5 rounded-md bg-emerald-500/15 border border-emerald-500/30 text-[11px] font-semibold">
                <span className="px-1.5 py-0.5 rounded bg-white/10">🎲 {leftSide.weaponObj?.Dices ?? '?'}</span>
                <span className="px-1.5 py-0.5 rounded bg-white/10">⚡ {leftSide.weaponObj?.LoadTime ?? '?'}</span>
                <span className="px-1.5 py-0.5 rounded bg-white/10">💥 {leftSide.weaponObj?.Damage ?? '0'}</span>
              </div>
            }
            isRolling={rolling && rollingCombatId === selectedDuel.id && isMyOffense}
            diceAnimation={diceAnimation}
            rolled={leftSide.rolled}
            diceArray={leftSide.dice}
            minDieValue={leftExpectedDices === 0 ? 0 : 1}
            canAdjust={isMyOffense}
            onAdjust={(newDice) => onAdjustDiceResult(newDice, leftSide.adjustAsAttacker, selectedDuel)}
            canRoll={isMyOffense && !leftSide.rolled}
            rollLabel={localization?.['UI.Combat.Roll'] || 'Rolar'}
            onRoll={() => onRollDice(selectedDuel)}
            waitingText={localization?.['UI.Combat.Waiting'] || 'Aguardando...'}
            localization={localization}
          />

          <div className="flex justify-center">
            <span className="px-3.5 py-0.5 rounded-full bg-kod-card border border-amber-400 text-amber-400 text-xs font-extrabold">
              VS
            </span>
          </div>

          <CombatantCard
            side="defender"
            icon="🛡️"
            name={rightSide.name}
            weaponName={localization?.['UI.Combat.Defense'] || 'Defesa'}
            stats={
              <div className="flex flex-wrap gap-1.5 mt-1 p-1.5 rounded-md bg-blue-500/15 border border-blue-500/30 text-[11px] font-semibold">
                <span className="px-1.5 py-0.5 rounded bg-white/10">🛡️ {rightSide.defenseDices}</span>
              </div>
            }
            isRolling={rolling && rollingCombatId === selectedDuel.id && isMyDefense}
            diceAnimation={diceAnimation}
            rolled={rightSide.rolled}
            diceArray={rightSide.dice}
            minDieValue={rightSide.defenseDices === 0 ? 0 : 1}
            canAdjust={isMyDefense}
            onAdjust={(newDice) => onAdjustDiceResult(newDice, rightSide.adjustAsAttacker, selectedDuel)}
            canRoll={isMyDefense && leftSide.rolled && !rightSide.rolled}
            rollLabel={localization?.['UI.Combat.RollDefense'] || 'Rolar Defesa'}
            onRoll={() => onRollDice(selectedDuel)}
            waitingText={
              isMyDefense && !leftSide.rolled
                ? localization?.['UI.Combat.WaitForAttacker'] || 'Aguarde atacante...'
                : localization?.['UI.Combat.Waiting'] || 'Aguardando...'
            }
            localization={localization}
          />
        </section>
      </div>

      {isParticipant && (
        <footer className="shrink-0 p-3 border-t border-kod-border bg-kod-surface space-y-2">
          {!rolling &&
            (allDuelsDone ? (
              <button type="button" className="kod-btn kod-btn-warning w-full py-2.5 font-bold" onClick={onShowGroupResults}>
                <span>✅</span>
                <span>{localization?.['UI.Combat.ViewResults'] || 'Ver Resultados'}</span>
              </button>
            ) : duelBothRolled && duelHasMoreRounds && canAdvanceSelectedDuel ? (
              <button
                type="button"
                className="kod-btn kod-btn-warning w-full py-2.5 font-bold"
                onClick={() => onAdvanceSingleGroupDuel(selectedDuel)}
              >
                <span>➡️</span>
                <span>{localization?.['UI.Combat.AdvanceRound'] || 'Avançar Rodada'}</span>
              </button>
            ) : duelBothRolled && !duelHasMoreRounds && nextPendingDuel ? (
              <button
                type="button"
                className="kod-btn kod-btn-warning w-full py-2.5 font-bold"
                onClick={() => onSelectGroupCombat(nextPendingDuel, isAttacker)}
              >
                <span>➡️</span>
                <span>Próximo: {nextPendingDuel.defender_name}</span>
              </button>
            ) : null)}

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

export default MultiTargetRollingView;
