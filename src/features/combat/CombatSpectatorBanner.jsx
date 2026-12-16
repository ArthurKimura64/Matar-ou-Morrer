/**
 * Banner compartilhado de Modo Espectador + botão de Ataque de Oportunidade
 * (usado tanto no Combate 1v1 quanto no Combate Multi-Alvo).
 */
const CombatSpectatorBanner = ({
  show = false,
  canDoOpportunity = false,
  allowOpportunityAttacks = false,
  alreadyUsedOpportunity = false,
  hasAvailableAttacks = false,
  onOpenOpportunityModal = null,
  localization = {}
}) => {
  if (!show) return null;

  return (
    <section className="space-y-2" aria-label="Opções de espectador">
      <div className="rounded-kod-btn border border-kod-warning/60 bg-kod-warning/15 px-3 py-2 text-xs text-kod-main">
        <strong>{localization?.['UI.Combat.SpectatorMode'] || '👁️ Modo Espectador'}</strong>
        <span className="block opacity-90">
          {localization?.['UI.Combat.SpectatorWatching'] || 'Você está assistindo este combate.'}
        </span>
      </div>

      {canDoOpportunity &&
        allowOpportunityAttacks &&
        !alreadyUsedOpportunity &&
        hasAvailableAttacks &&
        typeof onOpenOpportunityModal === 'function' && (
          <button type="button" className="kod-btn kod-btn-warning w-full" onClick={onOpenOpportunityModal}>
            {localization?.['UI.Combat.OpportunityAttack'] || '⚡ Dar Ataque de Oportunidade'}
          </button>
        )}

      {alreadyUsedOpportunity && (
        <div className="rounded-kod-btn border border-kod-border bg-kod-card-inner px-2.5 py-1.5 text-[11px] text-kod-muted">
          {localization?.['UI.Combat.OpportunityUsed'] || '✅ Você já usou seu ataque de oportunidade'}
        </div>
      )}
    </section>
  );
};

export default CombatSpectatorBanner;
