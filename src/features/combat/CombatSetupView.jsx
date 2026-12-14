import React from 'react';
import WeaponSelectorList from './WeaponSelectorList';

const CombatSetupView = ({
  matchStatus,
  currentPlayerData,
  combatMode,
  onChangeCombatMode,
  availableAttacks,
  selectedAttack,
  onSelectAttack,
  customAttack,
  onChangeCustomAttack,
  availableTargets,
  selectedDefenders,
  onToggleDefender,
  allowCounterAttack,
  onChangeAllowCounterAttack,
  allowOpportunityAttacks,
  onChangeAllowOpportunityAttacks,
  loading,
  onStartCombat,
  localization = {}
}) => {
  if (matchStatus !== 'in_progress') {
    return (
      <div className="p-3">
        <div className="rounded-kod-btn border border-kod-info/60 bg-kod-info/15 p-3 text-sm text-kod-main">
          {localization?.['UI.Combat.StartMatchRequired'] || '🏁 Inicie uma partida antes de iniciar combates!'}
        </div>
      </div>
    );
  }

  if (currentPlayerData?.in_match !== true || currentPlayerData?.is_alive === false) {
    return (
      <div className="p-3">
        <div className="rounded-kod-btn border border-kod-border bg-kod-card-inner p-3 text-sm text-kod-main">
          {currentPlayerData?.in_match !== true
            ? '👁️ Você está assistindo a partida atual. Aguarde a próxima partida para iniciar combates.'
            : '💀 Você foi eliminado nesta partida e não pode iniciar combates.'}
        </div>
      </div>
    );
  }

  const hasCharacter = Boolean(
    currentPlayerData?.character?.selections ||
      currentPlayerData?.selections ||
      currentPlayerData?.status === 'ready' ||
      currentPlayerData?.status === 'playing'
  );

  if (!hasCharacter) {
    return (
      <div className="p-3">
        <div className="rounded-kod-btn border border-kod-warning/60 bg-kod-warning/15 p-3 text-sm text-kod-main">
          {localization?.['UI.Combat.CreateCharacterRequired'] ||
            '⚠️ Você precisa criar um personagem antes de iniciar combates!'}
        </div>
      </div>
    );
  }

  const actor = currentPlayerData?.character?.actor;
  const hasModes = Boolean(actor?.mode1 && actor?.mode2);
  const mode1Name = localization?.[actor?.mode1] || actor?.mode1 || 'Modo 1';
  const mode2Name = localization?.[actor?.mode2] || actor?.mode2 || 'Modo 2';

  return (
    <div className="flex-1 min-h-0 flex flex-col">
      <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain p-3 space-y-4">
        {hasModes && (
          <section className="kod-card p-3" aria-label="Modo de combate">
            <div className="text-xs font-bold text-kod-accent mb-2">
              {localization?.['UI.Combat.CombatMode'] || '🔀 Modo de Combate'}
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                className={`kod-btn kod-btn-sm ${combatMode === 'mode1' ? 'kod-btn-primary' : 'kod-btn-secondary'}`}
                onClick={() => onChangeCombatMode('mode1')}
              >
                {mode1Name}
              </button>
              <button
                type="button"
                className={`kod-btn kod-btn-sm ${combatMode === 'mode2' ? 'kod-btn-primary' : 'kod-btn-secondary'}`}
                onClick={() => onChangeCombatMode('mode2')}
              >
                {mode2Name}
              </button>
            </div>
            <div className="text-[11px] text-kod-muted text-center mt-1.5">
              {localization?.['UI.Combat.ModeDefinesHint'] || '✨ Define ataques/armas e estatísticas disponíveis'}
            </div>
          </section>
        )}

        <section aria-label="Selecionar ataque ou arma">
          <h3 className="text-sm font-bold text-white pb-1.5 mb-2 border-b border-kod-border">
            {localization?.['UI.Combat.SelectAttackSection'] || '1️⃣ Selecione seu Ataque/Arma'}
          </h3>
          <WeaponSelectorList
            weapons={availableAttacks}
            selectedWeapon={selectedAttack}
            onSelectWeapon={onSelectAttack}
            customAttack={customAttack}
            onChangeCustomAttack={onChangeCustomAttack}
            actor={actor}
            combatMode={combatMode}
            localization={localization}
            accentColor="success"
          />
        </section>

        <section aria-label="Selecionar alvos">
          <h3 className="text-sm font-bold text-white pb-1.5 mb-2 border-b border-kod-border">
            {localization?.['UI.Combat.SelectTargetSection'] || '2️⃣ Selecione o(s) Alvo(s)'}
          </h3>

          {availableTargets.length === 0 ? (
            <div className="rounded-kod-btn border border-kod-info/50 bg-kod-info/10 p-2.5 text-xs text-kod-main">
              {localization?.['UI.Combat.NoTargetsAvailable'] || 'Nenhum jogador disponível para combate no momento.'}
            </div>
          ) : (
            <ul className="list-none p-0 m-0 space-y-2">
              {availableTargets.map((player) => {
                const isSelected = selectedDefenders.includes(player.id);
                const charName =
                  player.character_name ||
                  player.character?.actor?.Name ||
                  player.character?.actor?.ID ||
                  localization?.['UI.Combat.CharacterFallback'] ||
                  'Personagem';

                return (
                  <li key={player.id}>
                    <button
                      type="button"
                      aria-pressed={isSelected}
                      className={`kod-card w-full text-left px-3 py-2 flex items-center justify-between gap-2 transition-colors ${
                        isSelected
                          ? 'border-2 border-kod-primary bg-kod-primary/20'
                          : 'hover:bg-kod-card-hover'
                      }`}
                      onClick={() => onToggleDefender(player.id)}
                    >
                      <span className="min-w-0">
                        <span className="block text-sm font-semibold text-white truncate">{player.name}</span>
                        <span className="block text-[11px] text-kod-muted truncate">{charName}</span>
                      </span>
                      {isSelected && (
                        <span className="text-kod-primary font-bold shrink-0" aria-hidden="true">
                          ✓
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section aria-label="Opções de combate" className="space-y-2.5">
          <h3 className="text-sm font-bold text-white pb-1.5 mb-2 border-b border-kod-border">
            {localization?.['UI.Combat.OptionsSection'] || '3️⃣ Opções de Combate'}
          </h3>

          <label className="flex items-center justify-between gap-3 cursor-pointer">
            <span className="text-xs text-white">
              {localization?.['UI.Combat.SingleAttack'] || 'Ataque único (não pode revidar)'}
            </span>
            <input
              type="checkbox"
              className="w-4 h-4 accent-kod-warning cursor-pointer"
              checked={!allowCounterAttack}
              onChange={(e) => onChangeAllowCounterAttack(!e.target.checked)}
            />
          </label>

          {!allowCounterAttack && (
            <div className="rounded-kod-btn border border-kod-warning/50 bg-kod-warning/15 px-2.5 py-1.5 text-[11px] text-kod-main">
              {localization?.['UI.Combat.SingleAttackHint'] ||
                '⚡ Apenas 1 rodada de ataque sem possibilidade de contra-ataque'}
            </div>
          )}

          <label className="flex items-center justify-between gap-3 cursor-pointer">
            <span className="text-xs text-white">
              {localization?.['UI.Combat.AllowOpportunity'] || 'Permitir ataques de oportunidade'}
            </span>
            <input
              type="checkbox"
              className="w-4 h-4 accent-kod-info cursor-pointer"
              checked={allowOpportunityAttacks}
              onChange={(e) => onChangeAllowOpportunityAttacks(e.target.checked)}
            />
          </label>

          {allowOpportunityAttacks && (
            <div className="rounded-kod-btn border border-kod-info/50 bg-kod-info/15 px-2.5 py-1.5 text-[11px] text-kod-main">
              {localization?.['UI.Combat.AllowOpportunityHint'] ||
                '👁️ Espectadores podem dar 1 ataque de oportunidade'}
            </div>
          )}
        </section>
      </div>

      <footer className="shrink-0 p-3 border-t border-kod-border bg-kod-surface space-y-2">
        {selectedAttack && selectedDefenders.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] text-kod-main">
            <span>
              🎯 <strong>{selectedAttack.Name}</strong>
            </span>
            <span>
              👥 {selectedDefenders.length} •{' '}
              {allowCounterAttack
                ? localization?.['UI.Combat.FullCombat'] || 'Combate Completo'
                : localization?.['UI.Combat.SingleAttackType'] || 'Ataque Único'}
            </span>
          </div>
        )}

        <button
          type="button"
          className="kod-btn kod-btn-danger w-full font-bold"
          onClick={onStartCombat}
          disabled={loading || !selectedAttack || selectedDefenders.length === 0}
        >
          {loading ? (
            <>
              <span className="kod-spinner w-4 h-4" aria-hidden="true" />
              <span>{localization?.['UI.Combat.Starting'] || 'Iniciando...'}</span>
            </>
          ) : (
            <>
              {localization?.['UI.Combat.StartCombat'] || '⚔️ Iniciar Combate'}
              {selectedDefenders.length > 0 && ` (${selectedDefenders.length})`}
            </>
          )}
        </button>
      </footer>
    </div>
  );
};

export default CombatSetupView;
