/**
 * Controles compartilhados de equipamento em combate:
 * - Barra 1-toque: Trocar Arma + ajuste rápido de dados de defesa (+ / -)
 * - Seletor visível de Modo de Combate (quando o personagem possui transformação)
 * - Painel avançado recolhível: slider de dados de defesa + slot `children` (ex: rodadas/trocar defensor no 1v1)
 */
const CombatEquipmentControls = ({
  canChangeEquipment = false,
  isSpectator = false,
  actor = null,
  combatMode = 'mode1',
  onChangeCombatMode,
  tempWeapon = null,
  onOpenWeaponChange,
  currentDefenseDices = 0,
  defaultActorDefense = 0,
  onDefenseDicesChange,
  onAdjustDefenseDices,
  rangeId = 'combat-defense-dice-range',
  advancedSummaryLabel = null,
  localization = {},
  children = null
}) => {
  if (!canChangeEquipment) return null;

  const hasCombatModes = Boolean(actor?.mode1 && actor?.mode2);
  const showAdvancedDetails = !isSpectator || Boolean(children);

  return (
    <section className="space-y-2" aria-label="Ajustes de equipamento e combate">
      {/* Barra 1 toque: Trocar Arma + Dados de Defesa */}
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
            <span className="kod-badge bg-kod-primary text-white min-w-6.5">{currentDefenseDices}</span>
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

      {/* Modo de Combate visível fora do <details> para troca rápida em 1 toque */}
      {hasCombatModes && (
        <div className="kod-card p-2">
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <span className="text-[11px] font-bold text-kod-accent">
              {localization?.['UI.Combat.CombatMode'] || '🔀 Modo de Combate'}
            </span>
            <span className="px-1.5 py-0.5 rounded bg-kod-primary text-white text-[10px] font-semibold">
              {localization?.[actor[combatMode]] || actor[combatMode] || combatMode}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              aria-pressed={combatMode === 'mode1'}
              className={`kod-btn kod-btn-sm ${
                combatMode === 'mode1' ? 'kod-btn-primary' : 'kod-btn-secondary'
              }`}
              onClick={() => onChangeCombatMode('mode1')}
            >
              {localization?.[actor.mode1] || actor.mode1 || 'Modo 1'}
            </button>
            <button
              type="button"
              aria-pressed={combatMode === 'mode2'}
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

      {/* Opções avançadas recolhíveis (Slider de Defesa + Rodadas/Defensor no 1v1) */}
      {showAdvancedDetails && (
        <details className="kod-card overflow-hidden group">
          <summary className="list-none cursor-pointer select-none px-3 py-2.5 bg-kod-card-inner hover:bg-kod-card-hover flex items-center justify-between gap-2 text-xs font-bold text-kod-warning">
            <span className="flex items-center gap-1.5 min-w-0">
              <span aria-hidden="true">⚙️</span>
              <span className="truncate">
                {advancedSummaryLabel ||
                  localization?.['UI.Combat.ChangeEquipment'] ||
                  'Opções avançadas de equipamento'}
              </span>
            </span>
            <span className="text-kod-muted transition-transform group-open:rotate-180" aria-hidden="true">
              ▼
            </span>
          </summary>

          <div className="p-3 bg-kod-surface border-t border-kod-border space-y-3">
            {!isSpectator && (
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor={rangeId} className="text-xs font-semibold text-white">
                    {localization?.['UI.Combat.DefenseDice'] || '🛡️ Dados de Defesa'}
                  </label>
                  <span className="kod-badge bg-kod-primary text-white text-sm px-2.5">
                    {currentDefenseDices}
                  </span>
                </div>

                <input
                  id={rangeId}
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
            )}

            {children}
          </div>
        </details>
      )}
    </section>
  );
};

export default CombatEquipmentControls;
