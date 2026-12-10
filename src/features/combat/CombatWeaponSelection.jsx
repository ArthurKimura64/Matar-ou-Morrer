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
  return parts.map((part, idx) => (
    <React.Fragment key={idx}>
      {part}
      {idx < parts.length - 1 && <strong>{safeName}</strong>}
    </React.Fragment>
  ));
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
      <div className="p-3 text-white text-center">
        {localization?.['UI.Combat.Initiating'] || 'Iniciando combate...'}
      </div>
    );
  }

  // 1. VISÃO DO DEFENSOR QUE AINDA PRECISA ESCOLHER ARMA
  if (isDefenderChoosing) {
    const actor = currentPlayerData?.character?.actor;
    return (
      <div className="combat-view-layout">
        <div className="combat-view-scroll">
          <section className="alert alert-warning mb-3" aria-label="Aviso de ataque recebido">
            <h6 className="mb-1">
              {localization?.['UI.Combat.CombatStartedTitle'] || '⚔️ Combate Iniciado!'}
            </h6>
            <p className="mb-0">
              <strong>{combat.attacker_name}</strong>{' '}
              {localization?.['UI.Combat.AttackingYouWith'] || 'está atacando você com'}{' '}
              <strong>{combat.attack_data?.Name}</strong>!
            </p>
          </section>

          <section className="mb-2" aria-label="Escolha de arma para revidar">
            <h6 className="text-white mb-2">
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

        <footer className="combat-view-footer">
          <button
            type="button"
            className="btn btn-success w-100 fw-bold"
            onClick={() => onConfirmDefenseWeapon(false)}
            disabled={!selectedWeapon}
          >
            {localization?.['UI.Combat.ConfirmWeapon'] || 'Confirmar Arma'}
          </button>

          <button
            type="button"
            className="btn btn-warning w-100"
            onClick={() => onConfirmDefenseWeapon(true)}
          >
            {localization?.['UI.Combat.NoRetaliation'] || '❌ Não Retaliar'}
          </button>

          {!isMultiDefender && (
            <SwapDefenderControl
              swapTargets={swapTargets}
              onSwapDefender={onSwapDefender}
              localization={localization}
            />
          )}

          <button type="button" className="btn btn-outline-danger btn-sm w-100" onClick={onEndCombat}>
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
      <div className="combat-view-layout">
        <div className="combat-view-scroll">
          <section className="alert alert-info mb-3" aria-label="Informações do combate multi-alvo">
            <h6 className="mb-1">
              {localization?.['UI.Combat.MultiTarget'] || '⚔️ Combate Multi-Alvo'}
            </h6>
            <p className="mb-0 small">
              {isAttacker
                ? localization?.['UI.Combat.RollAllHint'] ||
                  'Você pode rolar seu ataque a qualquer momento. A rolagem será aplicada a todos os defensores.'
                : `${primaryCombat.attacker_name} usando ${primaryCombat.attack_data?.Name} contra ${activeGroup.length} defensores. Aguardando todos escolherem a reação...`}
            </p>
          </section>

          {/* Card de rolagem antecipada do atacante */}
          {(isAttacker || attackerHasRolled) && (
            <section className="mb-3" aria-label="Rolagem antecipada do atacante">
              <CombatantCard
                role="attacker"
                icon="⚔️"
                name={primaryCombat.attacker_name}
                weaponName={primaryCombat.attack_data?.Name}
                stats={
                  <div className="weapon-stats-compact">
                    <span className="stat-compact">🎲 {primaryCombat.attack_data?.Dices ?? '?'}</span>
                    <span className="stat-compact">⚡ {primaryCombat.attack_data?.LoadTime ?? '?'}</span>
                    <span className="stat-compact">💥 {primaryCombat.attack_data?.Damage ?? '0'}</span>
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
            </section>
          )}

          <section className="d-flex flex-column gap-2" aria-label="Status dos defensores">
            {activeGroup.map((gc) => {
              const isReady = gc.combat_phase !== 'weapon_selection';
              const weaponLabel = gc.defender_weapon?.Name || 'Não retaliar';

              return (
                <article
                  key={gc.id}
                  className={`card border-secondary ${isReady ? 'bg-success bg-opacity-25' : 'bg-dark'}`}
                >
                  <div className="card-body p-2">
                    <div className="d-flex justify-content-between align-items-center gap-2">
                      <span className="text-white small fw-bold">🛡️ {gc.defender_name}</span>
                      <span className="text-muted small">
                        {isReady
                          ? '✅ Pronto'
                          : `⏳ ${localization?.['UI.Combat.StatusChoosing'] || 'Escolhendo arma...'}`}
                      </span>
                    </div>
                    {isReady && (
                      <small className="text-warning d-block mt-1">
                        {localization?.['UI.Combat.WeaponLabel'] || 'Arma:'} {weaponLabel}
                      </small>
                    )}
                  </div>
                </article>
              );
            })}
          </section>
        </div>

        {isGroupParticipant && (
          <footer className="combat-view-footer">
            <button type="button" className="btn btn-outline-danger btn-sm w-100" onClick={onEndCombat}>
              {localization?.['UI.Combat.EndCombat'] || 'Encerrar Combate'}
            </button>
          </footer>
        )}
      </div>
    );
  }

  // 3. 1v1: VISÃO DO ATACANTE
  if (isAttacker) {
    const waitingChoiceTemplate =
      localization?.['UI.Combat.WaitingWeaponChoice'] || 'Aguardando {name} escolher sua arma...';

    return (
      <div className="combat-view-layout">
        <div className="combat-view-scroll">
          <section className="alert alert-info mb-0" aria-label="Aguardando defensor">
            <h6 className="mb-1">
              {localization?.['UI.Combat.WaitingDefender'] || '⚔️ Aguardando Defensor...'}
            </h6>
            <p className="mb-0">{renderWithBoldName(waitingChoiceTemplate, combat.defender_name)}</p>
            <div className="text-center mt-2">⏳</div>
          </section>
        </div>

        <footer className="combat-view-footer">
          <SwapDefenderControl
            swapTargets={swapTargets}
            onSwapDefender={onSwapDefender}
            localization={localization}
          />

          <button type="button" className="btn btn-outline-danger btn-sm w-100" onClick={onEndCombat}>
            {localization?.['UI.Combat.EndCombat'] || 'Encerrar Combate'}
          </button>
        </footer>
      </div>
    );
  }

  // 4. 1v1: VISÃO DO ESPECTADOR
  const waitingRetaliateTemplate =
    localization?.['UI.Combat.WaitingWeaponRetaliate'] ||
    'Aguardando {name} escolher uma arma para revidar...';

  return (
    <div className="p-3">
      <section className="alert alert-secondary mb-0" aria-label="Combate em andamento (espectador)">
        <h6 className="mb-2">
          {localization?.['UI.Combat.InProgressSpectator'] || '⚔️ Combate em Andamento'}
        </h6>
        <p className="mb-2">
          <strong>{combat.attacker_name}</strong>{' '}
          {localization?.['UI.Combat.AttackedWith'] || 'atacou'}{' '}
          <strong>{combat.defender_name}</strong>{' '}
          {localization?.['UI.Combat.With'] || 'com'}{' '}
          <strong>{combat.attack_data?.Name}</strong>!
        </p>
        <p className="mb-0 text-muted">
          <small>{renderWithBoldName(waitingRetaliateTemplate, combat.defender_name)}</small>
        </p>
        <div className="text-center mt-2">👀 ⏳</div>
      </section>
    </div>
  );
};

export default CombatWeaponSelection;