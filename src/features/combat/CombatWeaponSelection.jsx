import React from 'react';
import CombatantCard from './CombatantCard';
import { parseAttackDices } from '../../utils/combatHelpers';
import WeaponSelectorList from './WeaponSelectorList';
import SwapDefenderControl from './SwapDefenderControl';

const renderWithBoldName = (template, name) => {
  const safeTemplate = String(template || '');
  const safeName = name || '';

  if (!safeTemplate.includes('{name}')) {
    return (
      <>
        {safeTemplate} <strong>{safeName}</strong>
      </>
    );
  }

  const parts = safeTemplate.split('{name}');
  let cursor = 0;
  return parts.map((part, idx) => {
    const segmentStart = cursor;
    cursor += part.length + 6;
    return (
      <React.Fragment key={`seg-${segmentStart}`}>
        {part}
        {idx < parts.length - 1 && <strong>{safeName}</strong>}
      </React.Fragment>
    );
  });
};

const CombatWeaponSelection = ({
  combat,
  combatGroup = [],
  currentPlayer,
  currentPlayerData,
  combatMode,
  availableWeapons = [],
  selectedWeapon,
  onSelectWeapon,
  customAttack,
  onChangeCustomAttack,
  onConfirmDefenseWeapon,
  swapTargets = [],
  onSwapDefender,
  onEndCombat,
  localization = {},
  rolling = false,
  diceAnimation = [],
  onRollDice,
  onAdjustDiceResult
}) => {
  if (!combat) return null;

  const activeGroup = combatGroup.filter((gc) => gc.status !== 'cancelled');
  const isMultiDefender = activeGroup.length > 1;
  const myDefenderRow = activeGroup.find((gc) => gc.defender_id === currentPlayer?.id) || null;
  const isAttacker = Boolean(currentPlayer?.id && currentPlayer.id === combat.attacker_id);
  const isDefenderChoosing = Boolean(
    myDefenderRow
      ? myDefenderRow.combat_phase === 'weapon_selection'
      : currentPlayer?.id &&
          currentPlayer.id === combat.defender_id &&
          combat.combat_phase === 'weapon_selection'
  );
  const isGroupParticipant = isAttacker || Boolean(myDefenderRow);

  if (!combat.allow_counter_attack) {
    return (
      <div className="p-4 text-sm text-white text-center">
        {localization?.['UI.Combat.Initiating'] || 'Iniciando combate...'}
      </div>
    );
  }

  // 1. DEFENSOR ESCOLHENDO ARMA
  if (isDefenderChoosing) {
    const actor = currentPlayerData?.character?.actor;
    return (
      <div className="flex-1 min-h-0 flex flex-col">
        <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain p-3 space-y-3">
          <section
            className="rounded-kod-btn border border-kod-warning/60 bg-kod-warning/15 p-3 text-xs text-kod-main"
            aria-label="Aviso de ataque recebido"
          >
            <h6 className="text-sm font-bold text-kod-warning m-0 mb-1">
              {localization?.['UI.Combat.CombatStartedTitle'] || '⚔️ Combate Iniciado!'}
            </h6>
            <p className="m-0">
              <strong>{combat.attacker_name}</strong>{' '}
              {localization?.['UI.Combat.AttackingYouWith'] || 'está atacando você com'}{' '}
              <strong>{combat.attack_data?.Name}</strong>!
            </p>
          </section>

          <section aria-label="Escolha de arma para revidar">
            <h6 className="text-xs font-bold text-white mb-2">
              {localization?.['UI.Combat.ChooseWeapon'] || '✓ Escolha sua arma para revidar:'}
            </h6>
            <WeaponSelectorList
              weapons={availableWeapons}
              selectedWeapon={selectedWeapon}
              onSelectWeapon={onSelectWeapon}
              customAttack={customAttack}
              onChangeCustomAttack={onChangeCustomAttack}
              actor={actor}
              combatMode={combatMode}
              localization={localization}
              accentColor="success"
            />
          </section>
        </div>

        <footer className="shrink-0 p-3 border-t border-kod-border bg-kod-surface space-y-2">
          <button
            type="button"
            className="kod-btn kod-btn-success w-full font-bold"
            onClick={() => onConfirmDefenseWeapon(false)}
            disabled={!selectedWeapon}
          >
            {localization?.['UI.Combat.ConfirmWeapon'] || 'Confirmar Arma'}
          </button>

          <button
            type="button"
            className="kod-btn kod-btn-warning w-full"
            onClick={() => onConfirmDefenseWeapon(true)}
          >
            {localization?.['UI.Combat.NoRetaliation'] || '❌ Não Retaliar'}
          </button>

          {!isMultiDefender && (
            <SwapDefenderControl
              swapTargets={swapTargets}
              onSwapDefender={onSwapDefender}
              localization={localization}
              variant="warning"
            />
          )}

          <button
            type="button"
            className="kod-btn kod-btn-sm kod-btn-outline border-kod-danger text-kod-danger hover:bg-kod-danger/15 w-full"
            onClick={onEndCombat}
          >
            {localization?.['UI.Combat.EndCombat'] || 'Encerrar Combate'}
          </button>
        </footer>
      </div>
    );
  }

  // 2. MULTI-ALVO: ESPERA UNIFICADA COM ROLAGEM ANTECIPADA DO ATACANTE
  if (isMultiDefender) {
    const primaryCombat = activeGroup[0];
    const sharedRoll = primaryCombat.attacker_shared_roll || primaryCombat.round_data?.[0]?.attacker;
    const attackerHasRolled = Boolean(sharedRoll?.rolled);
    const attackerDiceArr = sharedRoll?.roll || [];
    const atkExpectedDices = parseAttackDices(primaryCombat.attack_data?.Dices, 0);

    return (
      <div className="flex-1 min-h-0 flex flex-col">
        <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain p-3 space-y-3">
          <section
            className="rounded-kod-btn border border-kod-info/60 bg-kod-info/15 p-3 text-xs text-kod-main"
            aria-label="Informações do combate multi-alvo"
          >
            <h6 className="text-sm font-bold text-kod-info m-0 mb-1">
              {localization?.['UI.Combat.MultiTarget'] || '⚔️ Combate Multi-Alvo'}
            </h6>
            <p className="m-0">
              {isAttacker
                ? localization?.['UI.Combat.RollAllHint'] ||
                  'Você pode rolar seu ataque a qualquer momento. A rolagem será aplicada a todos os defensores.'
                : `${primaryCombat.attacker_name} usando ${primaryCombat.attack_data?.Name} contra ${activeGroup.length} defensores. Aguardando todos escolherem a reação...`}
            </p>
          </section>

          {(isAttacker || attackerHasRolled) && (
            <CombatantCard
              side="attacker"
              icon="⚔️"
              name={primaryCombat.attacker_name}
              weaponName={primaryCombat.attack_data?.Name}
              stats={
                <div className="flex flex-wrap gap-1.5 mt-1.5 p-1.5 rounded-md bg-emerald-500/15 border border-emerald-500/30 text-[11px] font-semibold">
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
              onAdjust={(newDice) => onAdjustDiceResult?.(newDice, true, primaryCombat)}
              canRoll={isAttacker && !attackerHasRolled}
              rollLabel={localization?.['UI.Combat.RollAttackAll'] || 'Rolar Ataque (Todos)'}
              onRoll={() => onRollDice?.(primaryCombat)}
              waitingText={localization?.['UI.Combat.Waiting'] || 'Aguardando...'}
              localization={localization}
            />
          )}

          <section className="space-y-2" aria-label="Status dos defensores">
            {activeGroup.map((gc) => {
              const isReady = gc.combat_phase !== 'weapon_selection';
              const weaponLabel = gc.defender_weapon?.Name || 'Não retaliar';

              return (
                <article
                  key={gc.id}
                  className={`kod-card p-2.5 ${isReady ? 'border-kod-success bg-kod-success/15' : ''}`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-white">🛡️ {gc.defender_name}</span>
                    <span className="text-kod-muted">
                      {isReady
                        ? '✅ Pronto'
                        : `⏳ ${localization?.['UI.Combat.StatusChoosing'] || 'Escolhendo arma...'}`}
                    </span>
                  </div>
                  {isReady && (
                    <small className="block text-[11px] text-kod-warning mt-1">
                      {localization?.['UI.Combat.WeaponLabel'] || 'Arma:'} {weaponLabel}
                    </small>
                  )}
                </article>
              );
            })}
          </section>
        </div>

        {isGroupParticipant && (
          <footer className="shrink-0 p-3 border-t border-kod-border bg-kod-surface">
            <button
              type="button"
              className="kod-btn kod-btn-sm kod-btn-outline border-kod-danger text-kod-danger hover:bg-kod-danger/15 w-full"
              onClick={onEndCombat}
            >
              {localization?.['UI.Combat.EndCombat'] || 'Encerrar Combate'}
            </button>
          </footer>
        )}
      </div>
    );
  }

  // 3. 1v1: ATACANTE AGUARDANDO
  if (isAttacker) {
    const waitingChoiceTemplate =
      localization?.['UI.Combat.WaitingWeaponChoice'] || 'Aguardando {name} escolher sua arma...';

    return (
      <div className="flex-1 min-h-0 flex flex-col">
        <div className="flex-1 min-h-0 overflow-y-auto p-3">
          <section
            className="rounded-kod-btn border border-kod-info/60 bg-kod-info/15 p-3 text-sm text-kod-main"
            aria-label="Aguardando defensor"
          >
            <h6 className="text-sm font-bold text-kod-info m-0 mb-1">
              {localization?.['UI.Combat.WaitingDefender'] || '⚔️ Aguardando Defensor...'}
            </h6>
            <p className="m-0 text-xs">{renderWithBoldName(waitingChoiceTemplate, combat.defender_name)}</p>
            <div className="text-center mt-2 text-lg">⏳</div>
          </section>
        </div>

        <footer className="shrink-0 p-3 border-t border-kod-border bg-kod-surface space-y-2">
          <SwapDefenderControl
            swapTargets={swapTargets}
            onSwapDefender={onSwapDefender}
            localization={localization}
            variant="warning"
          />

          <button
            type="button"
            className="kod-btn kod-btn-sm kod-btn-outline border-kod-danger text-kod-danger hover:bg-kod-danger/15 w-full"
            onClick={onEndCombat}
          >
            {localization?.['UI.Combat.EndCombat'] || 'Encerrar Combate'}
          </button>
        </footer>
      </div>
    );
  }

  // 4. 1v1: ESPECTADOR
  const waitingRetaliateTemplate =
    localization?.['UI.Combat.WaitingWeaponRetaliate'] ||
    'Aguardando {name} escolher uma arma para revidar...';

  return (
    <div className="p-3">
      <section
        className="rounded-kod-btn border border-kod-border bg-kod-card-inner p-3 text-xs text-kod-main space-y-1.5"
        aria-label="Combate em andamento (espectador)"
      >
        <h6 className="text-sm font-bold text-white m-0">
          {localization?.['UI.Combat.InProgressSpectator'] || '⚔️ Combate em Andamento'}
        </h6>
        <p className="m-0">
          <strong>{combat.attacker_name}</strong> {localization?.['UI.Combat.AttackedWith'] || 'atacou'}{' '}
          <strong>{combat.defender_name}</strong> {localization?.['UI.Combat.With'] || 'com'}{' '}
          <strong>{combat.attack_data?.Name}</strong>!
        </p>
        <p className="m-0 text-kod-muted">{renderWithBoldName(waitingRetaliateTemplate, combat.defender_name)}</p>
        <div className="text-center pt-1 text-base">👀 ⏳</div>
      </section>
    </div>
  );
};

export default CombatWeaponSelection;
