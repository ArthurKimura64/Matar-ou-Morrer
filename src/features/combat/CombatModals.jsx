import React from 'react';
import BaseModal from '../../components/BaseModal';
import WeaponSelectorList from './WeaponSelectorList';

const CombatModals = ({
  showWeaponChange,
  onCloseWeaponChange,
  tempWeapon,
  onSelectTempWeapon,
  onConfirmWeaponChange,
  showOpportunityAttack,
  onCloseOpportunityAttack,
  opportunityTarget,
  onSelectOpportunityTarget,
  opportunityWeapon,
  onSelectOpportunityWeapon,
  onConfirmOpportunityAttack,
  combat,
  combatGroup = [],
  availableAttacks = [],
  customAttack,
  onChangeCustomAttack,
  actor,
  combatMode,
  localization = {}
}) => (
  <>
    <BaseModal
      show={showWeaponChange}
      onClose={onCloseWeaponChange}
      title={localization?.['UI.Combat.WeaponChangeTitle'] || '⚔️ Trocar Arma'}
      borderVariant="warning"
      maxWidth="420px"
      footer={
        <>
          <button type="button" className="kod-btn kod-btn-sm kod-btn-secondary" onClick={onCloseWeaponChange}>
            {localization?.['UI.Combat.Cancel'] || 'Cancelar'}
          </button>
          <button
            type="button"
            className="kod-btn kod-btn-sm kod-btn-warning font-bold"
            disabled={!tempWeapon}
            onClick={() => tempWeapon && onConfirmWeaponChange(tempWeapon)}
          >
            {localization?.['UI.Combat.ConfirmChange'] || 'Confirmar troca'}
          </button>
        </>
      }
    >
      <div className="rounded-kod-btn border border-kod-info/50 bg-kod-info/15 px-3 py-2 text-xs text-kod-main mb-3">
        {localization?.['UI.Combat.WeaponChangeHint'] || '💡 A alteração permanece até o fim do combate'}
      </div>

      <WeaponSelectorList
        weapons={availableAttacks}
        selectedWeapon={tempWeapon}
        onSelectWeapon={onSelectTempWeapon}
        customAttack={customAttack}
        onChangeCustomAttack={onChangeCustomAttack}
        actor={actor}
        combatMode={combatMode}
        localization={localization}
        accentColor="warning"
      />
    </BaseModal>

    <BaseModal
      show={Boolean(showOpportunityAttack && combat)}
      onClose={onCloseOpportunityAttack}
      title={localization?.['UI.Combat.OpportunityTitle'] || '⚡ Ataque de Oportunidade'}
      borderVariant="warning"
      maxWidth="420px"
      footer={
        <button
          type="button"
          className="kod-btn kod-btn-warning w-full font-bold"
          disabled={!opportunityWeapon || !opportunityTarget}
          onClick={onConfirmOpportunityAttack}
        >
          {localization?.['UI.Combat.ConfirmOpportunity'] || '⚡ Confirmar Ataque de Oportunidade'}
        </button>
      }
    >
      <div className="rounded-kod-btn border border-kod-info/50 bg-kod-info/15 px-3 py-2 text-xs text-kod-main mb-3">
        {localization?.['UI.Combat.OpportunityHint'] ||
          '💡 Escolha uma arma e um alvo (atacante ou defensor)'}
      </div>

      <section className="mb-3" aria-label="Escolha do alvo">
        <label className="block text-xs font-bold text-white mb-2">
          {localization?.['UI.Combat.ChooseTarget'] || '1️⃣ Escolha o Alvo:'}
        </label>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className={`kod-btn kod-btn-sm flex-1 ${
              opportunityTarget === 'attacker'
                ? 'kod-btn-primary'
                : 'kod-btn-outline border-kod-primary text-kod-primary'
            }`}
            onClick={() => onSelectOpportunityTarget('attacker')}
          >
            ⚔️ {combat?.attacker_name}
          </button>

          {combatGroup.length > 1 ? (
            combatGroup.map((gc) => {
              const targetKey = `defender::${gc.id}`;
              return (
                <button
                  key={gc.id}
                  type="button"
                  className={`kod-btn kod-btn-sm flex-1 ${
                    opportunityTarget === targetKey
                      ? 'kod-btn-primary'
                      : 'kod-btn-outline border-kod-primary text-kod-primary'
                  }`}
                  onClick={() => onSelectOpportunityTarget(targetKey)}
                >
                  🛡️ {gc.defender_name}
                </button>
              );
            })
          ) : (
            <button
              type="button"
              className={`kod-btn kod-btn-sm flex-1 ${
                opportunityTarget === 'defender'
                  ? 'kod-btn-primary'
                  : 'kod-btn-outline border-kod-primary text-kod-primary'
              }`}
              onClick={() => onSelectOpportunityTarget('defender')}
            >
              🛡️ {combat?.defender_name}
            </button>
          )}
        </div>
      </section>

      <section aria-label="Escolha da arma">
        <label className="block text-xs font-bold text-white mb-2">
          {localization?.['UI.Combat.ChooseWeaponLabel'] || '2️⃣ Escolha sua Arma:'}
        </label>
        <WeaponSelectorList
          weapons={availableAttacks}
          selectedWeapon={opportunityWeapon}
          onSelectWeapon={onSelectOpportunityWeapon}
          customAttack={customAttack}
          onChangeCustomAttack={onChangeCustomAttack}
          actor={actor}
          combatMode={combatMode}
          localization={localization}
          accentColor="warning"
        />
      </section>
    </BaseModal>
  </>
);

export default CombatModals;
