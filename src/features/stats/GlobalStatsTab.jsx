import React, { useState, useMemo } from 'react';

const GlobalStatsTab = ({ data, onInspectPlayer }) => {
  const [searchChar, setSearchChar] = useState('');
  const [minMatches, setMinMatches] = useState(1);
  const [sortBy, setSortBy] = useState('times_picked');

  const overview = data?.overview || {};
  const records = data?.records || {};
  const characterMeta = useMemo(
    () => (Array.isArray(data?.character_meta) ? data.character_meta : []),
    [data?.character_meta]
  );

  const highlights = useMemo(() => {
    if (characterMeta.length === 0) return {};
    const mostPicked = [...characterMeta].sort((a, b) => b.times_picked - a.times_picked)[0];
    const deadliest = [...characterMeta].sort((a, b) => b.total_eliminations - a.total_eliminations)[0];
    const eligibleForWinRate = characterMeta.filter((c) => c.times_picked >= 3);
    const highestWinRate = (eligibleForWinRate.length > 0 ? eligibleForWinRate : characterMeta)
      .slice()
      .sort((a, b) => b.win_rate - a.win_rate || b.wins - a.wins)[0];

    return { mostPicked, deadliest, highestWinRate };
  }, [characterMeta]);

  const filteredCharacters = useMemo(() => {
    const q = searchChar.trim().toLowerCase();
    return characterMeta
      .filter((c) => c.times_picked >= minMatches)
      .filter((c) => !q || c.character_name.toLowerCase().includes(q))
      .sort((a, b) => {
        if (sortBy === 'win_rate') return b.win_rate - a.win_rate || b.times_picked - a.times_picked;
        if (sortBy === 'total_eliminations') return b.total_eliminations - a.total_eliminations;
        if (sortBy === 'avg_eliminations') return b.avg_eliminations - a.avg_eliminations;
        return b.times_picked - a.times_picked || b.win_rate - a.win_rate;
      });
  }, [characterMeta, searchChar, minMatches, sortBy]);

  return (
    <div className="space-y-4">
      {/* Cartões de Resumo */}
      <section className="grid grid-cols-2 md:grid-cols-4 gap-3" aria-label="Números gerais da comunidade">
        <article className="kod-card border-kod-primary/70 text-center p-4">
          <div className="text-2xl sm:text-3xl font-bold text-kod-primary">{overview.total_matches || 0}</div>
          <small className="text-xs text-kod-muted">Partidas Concluídas</small>
        </article>

        <article className="kod-card border-kod-success/70 text-center p-4">
          <div className="text-2xl sm:text-3xl font-bold text-kod-success">{overview.active_players || 0}</div>
          <small className="text-xs text-kod-muted">
            Jogadores Ativos <span className="opacity-75">({overview.total_registered_players || 0} contas)</span>
          </small>
        </article>

        <article className="kod-card border-kod-danger/70 text-center p-4">
          <div className="text-2xl sm:text-3xl font-bold text-kod-danger">{overview.total_eliminations || 0}</div>
          <small className="text-xs text-kod-muted">Eliminações Registradas</small>
        </article>

        <article className="kod-card border-kod-info/70 text-center p-4">
          <div className="text-2xl sm:text-3xl font-bold text-kod-info">{overview.avg_players_per_match || 0}</div>
          <small className="text-xs text-kod-muted">
            Média Jogadores/Sala
            {overview.avg_duration_minutes > 0 ? ` • ~${overview.avg_duration_minutes} min` : ''}
          </small>
        </article>
      </section>

      {/* Destaques e Recordes */}
      {(highlights.mostPicked || records.best_single_match_eliminations) && (
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3" aria-label="Destaques e recordes globais">
          {highlights.mostPicked && (
            <article className="kod-card p-3.5">
              <small className="block text-xs text-kod-muted mb-1">⭐ Mais Escolhido</small>
              <div className="font-bold text-white text-lg truncate">{highlights.mostPicked.character_name}</div>
              <small className="text-xs text-kod-info">
                {highlights.mostPicked.times_picked} partidas ({highlights.mostPicked.pick_rate}% das escolhas)
              </small>
            </article>
          )}

          {highlights.highestWinRate && (
            <article className="kod-card p-3.5">
              <small className="block text-xs text-kod-muted mb-1">🏆 Maior Win Rate</small>
              <div className="font-bold text-white text-lg truncate">{highlights.highestWinRate.character_name}</div>
              <small className="text-xs text-kod-success">
                {highlights.highestWinRate.win_rate}% de vitórias ({highlights.highestWinRate.wins}/
                {highlights.highestWinRate.times_picked})
              </small>
            </article>
          )}

          {records.best_single_match_eliminations && (
            <article className="kod-card p-3.5">
              <small className="block text-xs text-kod-muted mb-1">💀 Recorde em 1 Partida</small>
              <div className="font-bold text-white text-lg">
                {records.best_single_match_eliminations.eliminations} abates
              </div>
              <small className="text-xs text-kod-warning">
                {records.best_single_match_eliminations.user_id && onInspectPlayer ? (
                  <button
                    type="button"
                    className="bg-transparent border-0 p-0 font-bold text-kod-warning hover:underline"
                    onClick={() => onInspectPlayer(records.best_single_match_eliminations.user_id)}
                  >
                    {records.best_single_match_eliminations.player_name}
                  </button>
                ) : (
                  records.best_single_match_eliminations.player_name
                )}
                {records.best_single_match_eliminations.character_name
                  ? ` (${records.best_single_match_eliminations.character_name})`
                  : ''}
              </small>
            </article>
          )}

          {highlights.deadliest && (
            <article className="kod-card p-3.5">
              <small className="block text-xs text-kod-muted mb-1">🔥 Mais Letal</small>
              <div className="font-bold text-white text-lg truncate">{highlights.deadliest.character_name}</div>
              <small className="text-xs text-kod-danger">
                {highlights.deadliest.total_eliminations} abates ({highlights.deadliest.avg_eliminations}/part.)
              </small>
            </article>
          )}
        </section>
      )}

      {/* Tabela de Meta dos Personagens */}
      <section className="kod-card overflow-hidden" aria-label="Meta de personagens">
        <header className="kod-card-header px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-white m-0">🎭 Desempenho por Personagem</h2>
            <small className="text-xs text-kod-muted">
              Estatísticas acumuladas de todas as partidas concluídas
            </small>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              className="kod-input py-1.5 text-xs w-44"
              placeholder="Filtrar personagem..."
              value={searchChar}
              onChange={(e) => setSearchChar(e.target.value)}
            />

            <select
              className="kod-input py-1.5 text-xs w-auto"
              value={minMatches}
              onChange={(e) => setMinMatches(Number(e.target.value))}
              title="Mínimo de partidas"
            >
              <option value={1}>Mín. 1 partida</option>
              <option value={3}>Mín. 3 partidas</option>
              <option value={5}>Mín. 5 partidas</option>
              <option value={10}>Mín. 10 partidas</option>
            </select>

            <select
              className="kod-input py-1.5 text-xs w-auto"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              title="Ordenar por"
            >
              <option value="times_picked">Mais escolhidos</option>
              <option value="win_rate">Maior Win Rate</option>
              <option value="total_eliminations">Mais eliminações</option>
              <option value="avg_eliminations">Média de abates</option>
            </select>
          </div>
        </header>

        {filteredCharacters.length === 0 ? (
          <div className="text-center text-kod-muted py-8 text-sm">
            Nenhum personagem encontrado com esses filtros.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm border-collapse">
              <thead>
                <tr className="bg-kod-card-inner text-kod-accent border-b-2 border-kod-border">
                  <th className="py-2.5 px-4">Personagem</th>
                  <th className="py-2.5 px-2 text-center">Escolhas</th>
                  <th className="py-2.5 px-2 text-center">Pick Rate</th>
                  <th className="py-2.5 px-2 text-center">Vitórias</th>
                  <th className="py-2.5 px-2 text-center">Win Rate</th>
                  <th className="py-2.5 px-2 text-center">Abates</th>
                  <th className="py-2.5 px-4 text-center">Abates/Partida</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-kod-border">
                {filteredCharacters.map((char) => (
                  <tr key={char.character_name} className="hover:bg-kod-card-hover transition-colors">
                    <td className="py-2.5 px-4 font-bold text-white">{char.character_name}</td>
                    <td className="py-2.5 px-2 text-center">{char.times_picked}</td>
                    <td className="py-2.5 px-2 text-center text-kod-info">{char.pick_rate}%</td>
                    <td className="py-2.5 px-2 text-center font-bold text-kod-success">{char.wins}</td>
                    <td className="py-2.5 px-2 text-center">
                      <span
                        className={`kod-badge ${
                          char.win_rate >= 50
                            ? 'bg-kod-success text-white'
                            : char.win_rate >= 25
                            ? 'bg-kod-warning text-zinc-950'
                            : 'bg-kod-sec text-kod-main'
                        }`}
                      >
                        {char.win_rate}%
                      </span>
                    </td>
                    <td className="py-2.5 px-2 text-center font-bold text-kod-danger">{char.total_eliminations}</td>
                    <td className="py-2.5 px-4 text-center text-kod-muted">{char.avg_eliminations}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};

export default GlobalStatsTab;