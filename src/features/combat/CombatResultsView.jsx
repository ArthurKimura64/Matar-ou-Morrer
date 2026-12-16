
const sortDiceDesc = (diceArray) =>
  Array.isArray(diceArray) ? [...diceArray].sort((a, b) => Number(b) - Number(a)) : [];

const tagRoundsWithKeys = (rounds, prefix) => {
  const seen = new Map();
  return (rounds || []).map((round) => {
    const base = `${prefix}-r${round?.round ?? 'x'}-${round?.action_type || 'attack'}`;
    const count = (seen.get(base) || 0) + 1;
    seen.set(base, count);
    return { roundKey: `${base}-${count}`, round };
  });
};

const ResultDiceRow = ({ icon, name, dice, variant = 'attacker' }) => {
  const seen = new Map();
  const taggedDice = (dice || []).map((die) => {
    const count = (seen.get(die) || 0) + 1;
    seen.set(die, count);
    return { key: `${variant}-${die}-${count}`, die };
  });

  return (
    <div
      className={`p-2.5 rounded-lg bg-kod-card-inner border-l-[3px] ${
        variant === 'attacker' ? 'border-l-red-500' : 'border-l-blue-500'
      }`}
    >
      <div className="flex items-center gap-2 text-xs font-bold text-kod-main mb-2">
        <span>{icon}</span>
        <span>{name}</span>
      </div>
      <div className="flex flex-wrap justify-center gap-1.5">
        {taggedDice.map(({ key, die }) => (
          <span
            key={key}
            className="min-w-8.5 min-h-8.5 rounded-md bg-white text-zinc-950 text-base font-extrabold inline-flex items-center justify-center shadow"
          >
            {die}
          </span>
        ))}
      </div>
    </div>
  );
};

const CombatResultsView = ({
  combat,
  combatGroup = [],
  currentPlayer,
  onEndCombat,
  localization = {}
}) => {
  const activeGroup = combatGroup.filter((gc) => gc.status !== 'cancelled');
  const isMultiGroup = activeGroup.length > 1;
  const isParticipant = isMultiGroup
    ? activeGroup.some((gc) => gc.attacker_id === currentPlayer?.id || gc.defender_id === currentPlayer?.id)
    : currentPlayer?.id === combat?.attacker_id || currentPlayer?.id === combat?.defender_id;

  // 1. MULTI-ALVO
  if (isMultiGroup) {
    const primary = activeGroup[0];
    const sharedAtkRoll = sortDiceDesc(
      primary.attacker_shared_roll?.roll || primary.round_data?.[0]?.attacker?.roll
    );
    const followUpCombats = activeGroup.filter((gc) => (gc.round_data || []).length > 1);

    return (
      <div className="flex-1 min-h-0 flex flex-col">
        <section className="shrink-0 px-3 pt-3" aria-label="Cabeçalho dos resultados">
          <header className="rounded-xl p-3 text-center text-white bg-linear-to-br from-emerald-600 to-teal-700 shadow">
            <h5 className="text-sm font-bold m-0 mb-2">
              {localization?.['UI.Combat.ResultsMultiTarget'] || '📊 Resultados — Multi-Alvo'}
            </h5>
            <div className="flex flex-wrap items-center justify-center gap-2 text-xs">
              <span className="font-bold px-2.5 py-1 rounded-md bg-black/35">{primary.attacker_name}</span>
              <span className="font-bold opacity-85">VS</span>
              <span className="font-bold px-2.5 py-1 rounded-md bg-black/35">
                {activeGroup.map((gc) => gc.defender_name).join(', ')}
              </span>
            </div>
            <small className="block mt-1.5 text-[11px] opacity-80">Dados ordenados do maior para o menor</small>
          </header>
        </section>

        <section
          className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain p-3 space-y-3"
          aria-label="Resultados por rodada"
        >
          <article className="kod-card overflow-hidden">
            <header className="kod-card-header px-3 py-2 text-xs font-bold text-kod-warning">
              {localization?.['UI.Combat.Round'] || 'Rodada'} 1 -{' '}
              {localization?.['UI.Combat.RoundType.Attack'] || 'Ataque'} ({primary.attack_data?.Name})
            </header>
            <div className="p-3 space-y-2.5">
              <ResultDiceRow icon="⚔️" name={primary.attacker_name} dice={sharedAtkRoll} variant="attacker" />
              {activeGroup.map((gc) => (
                <ResultDiceRow
                  key={gc.id}
                  icon="🛡️"
                  name={gc.defender_name}
                  dice={sortDiceDesc(gc.round_data?.[0]?.defender?.roll)}
                  variant="defender"
                />
              ))}
            </div>
          </article>

          {followUpCombats.map((gc) =>
            tagRoundsWithKeys((gc.round_data || []).slice(1), gc.id).map(({ roundKey, round }) => {
              const isCounterAttack = round.action_type === 'counter';
              const isOpportunityRound = round.action_type === 'opportunity';

              const offenseRoll = sortDiceDesc(isCounterAttack ? round.defender?.roll : round.attacker?.roll);
              const defenseRoll = sortDiceDesc(isCounterAttack ? round.attacker?.roll : round.defender?.roll);

              const offenseName = isOpportunityRound
                ? round.opportunity_attacker_name || 'Espectador'
                : isCounterAttack
                ? gc.defender_name
                : gc.attacker_name;

              const defenseName = isOpportunityRound
                ? round.opportunity_target === 'attacker'
                  ? gc.attacker_name
                  : gc.defender_name
                : isCounterAttack
                ? gc.attacker_name
                : gc.defender_name;

              const roundLabel = isOpportunityRound
                ? `${localization?.['UI.Combat.Round'] || 'Rodada'} ${round.round} - Oportunidade`
                : isCounterAttack
                ? `${localization?.['UI.Combat.Round'] || 'Rodada'} ${round.round} - Contra-Ataque (${gc.defender_name})`
                : `${localization?.['UI.Combat.Round'] || 'Rodada'} ${round.round} - Ataque (vs ${gc.defender_name})`;

              return (
                <article key={roundKey} className="kod-card overflow-hidden">
                  <header className="kod-card-header px-3 py-2 text-xs font-bold text-kod-warning">
                    {roundLabel}
                  </header>
                  <div className="p-3 space-y-2.5">
                    <ResultDiceRow
                      icon={isOpportunityRound ? '⚡' : '⚔️'}
                      name={offenseName}
                      dice={offenseRoll}
                      variant="attacker"
                    />
                    <ResultDiceRow icon="🛡️" name={defenseName} dice={defenseRoll} variant="defender" />
                  </div>
                </article>
              );
            })
          )}
        </section>

        {isParticipant && (
          <footer className="shrink-0 p-3 border-t border-kod-border bg-kod-surface">
            <button type="button" className="kod-btn kod-btn-danger w-full font-bold" onClick={onEndCombat}>
              <span>✅</span>
              <span>{localization?.['UI.Combat.EndCombat'] || 'Encerrar Combate'}</span>
            </button>
          </footer>
        )}
      </div>
    );
  }

  // 2. 1v1 PADRÃO
  const roundData = combat.round_data || [];

  return (
    <div className="flex-1 min-h-0 flex flex-col">
      <section className="shrink-0 px-3 pt-3" aria-label="Cabeçalho dos resultados">
        <header className="rounded-xl p-3 text-center text-white bg-linear-to-br from-emerald-600 to-teal-700 shadow">
          <h5 className="text-sm font-bold m-0 mb-2">
            {localization?.['UI.Combat.ResultsTitle'] || '📊 Resultado do Combate'}
          </h5>
          <div className="flex flex-wrap items-center justify-center gap-2 text-xs">
            <span className="font-bold px-2.5 py-1 rounded-md bg-black/35">{combat.attacker_name}</span>
            <span className="font-bold opacity-85">VS</span>
            <span className="font-bold px-2.5 py-1 rounded-md bg-black/35">{combat.defender_name}</span>
          </div>
          <small className="block mt-1.5 text-[11px] opacity-80">Dados ordenados do maior para o menor</small>
        </header>
      </section>

      <section
        className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain p-3 space-y-3"
        aria-label="Resultados por rodada"
      >
        {tagRoundsWithKeys(roundData, combat.id || 'combat').map(({ roundKey, round }) => {
          const isCounterAttack = round.action_type === 'counter';
          const isOpportunityRound = round.action_type === 'opportunity';

          const offenseRoll = sortDiceDesc(isCounterAttack ? round.defender?.roll : round.attacker?.roll);
          const defenseRoll = sortDiceDesc(isCounterAttack ? round.attacker?.roll : round.defender?.roll);

          let displayAttackerName = combat.attacker_name;
          let displayDefenderName = combat.defender_name;
          let attackerIcon = '⚔️';
          let roundLabel = `${localization?.['UI.Combat.Round'] || 'Rodada'} ${round.round} - ${
            localization?.['UI.Combat.RoundType.Attack'] || 'Ataque'
          }`;

          if (isOpportunityRound) {
            displayAttackerName =
              round.opportunity_attacker_name || localization?.['UI.Combat.Spectator'] || 'Espectador';
            displayDefenderName =
              round.opportunity_target === 'attacker' ? combat.attacker_name : combat.defender_name;
            attackerIcon = '⚡';
            roundLabel = `${localization?.['UI.Combat.Round'] || 'Rodada'} ${round.round} - ${
              localization?.['UI.Combat.RoundType.OpportunityAttack'] || 'Ataque de Oportunidade'
            }`;
          } else if (isCounterAttack) {
            displayAttackerName = combat.defender_name;
            displayDefenderName = combat.attacker_name;
            roundLabel = `${localization?.['UI.Combat.Round'] || 'Rodada'} ${round.round} - ${
              localization?.['UI.Combat.RoundType.CounterAttack'] || 'Contra-Ataque'
            }`;
          }

          return (
            <article key={roundKey} className="kod-card overflow-hidden">
              <header className="kod-card-header px-3 py-2 text-xs font-bold text-kod-warning">
                {roundLabel}
              </header>
              <div className="p-3 space-y-2.5">
                <ResultDiceRow icon={attackerIcon} name={displayAttackerName} dice={offenseRoll} variant="attacker" />
                <ResultDiceRow icon="🛡️" name={displayDefenderName} dice={defenseRoll} variant="defender" />
              </div>
            </article>
          );
        })}
      </section>

      {isParticipant && (
        <footer className="shrink-0 p-3 border-t border-kod-border bg-kod-surface">
          <button type="button" className="kod-btn kod-btn-danger w-full font-bold" onClick={onEndCombat}>
            <span>✅</span>
            <span>{localization?.['UI.Combat.EndCombat'] || 'Encerrar Combate'}</span>
          </button>
        </footer>
      )}
    </div>
  );
};

export default CombatResultsView;
