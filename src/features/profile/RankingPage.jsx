import { useCallback, useEffect, useRef, useState } from 'react';
import authService from '../../services/authService';

const LEADERBOARD_TYPES = [
  { key: 'composite', labelKey: 'UI.Ranking.CompositeScore', fallback: '🏅 Score Composto', column: 'composite_score' },
  { key: 'wins', labelKey: 'UI.Ranking.Wins', fallback: '🏆 Vitórias', column: 'total_wins' },
  { key: 'eliminations', labelKey: 'UI.Ranking.Eliminations', fallback: '☠️ Eliminações', column: 'total_eliminations' },
  { key: 'survival', labelKey: 'UI.Ranking.Survival', fallback: '💪 Sobrevivência', column: 'total_survival_points' }
];

const RankingPage = ({ user, onBack, onInspectPlayer, localization }) => {
  const [activeTab, setActiveTab] = useState('composite');
  const [leaderboard, setLeaderboard] = useState([]);
  const [loading, setLoading] = useState(true);
  const [userRank, setUserRank] = useState(null);
  const [showFormula, setShowFormula] = useState(false);
  const loadSeqRef = useRef(0);

  const loadLeaderboard = useCallback(
    async (type, forceRefresh = false) => {
      const seq = ++loadSeqRef.current;
      setLoading(true);
      try {
        const data = await authService.getLeaderboard(type, 50, forceRefresh);
        if (seq !== loadSeqRef.current) return;
        setLeaderboard(data || []);

        if (user) {
          const inList = (data || []).some((e) => e.user_id === user.id);
          if (!inList) {
            const rank = await authService.getUserRankPosition(user.id, type, forceRefresh);
            if (seq !== loadSeqRef.current) return;
            setUserRank(rank);
          } else {
            setUserRank(null);
          }
        }
      } catch (err) {
        if (seq !== loadSeqRef.current) return;
        console.error('Erro ao carregar ranking:', err);
        setLeaderboard([]);
      } finally {
        if (seq === loadSeqRef.current) {
          setLoading(false);
        }
      }
    },
    [user]
  );

  useEffect(() => {
    loadLeaderboard(activeTab);
  }, [activeTab, loadLeaderboard]);

  const getStatValue = (entry) => {
    const type = LEADERBOARD_TYPES.find((t) => t.key === activeTab);
    const val = entry?.[type?.column] || 0;
    return activeTab === 'composite' ? Number(val).toFixed(0) : val;
  };

  const getUserRankUnit = () => {
    if (activeTab === 'wins') return localization?.['UI.Ranking.Stats.Wins'] || 'vitórias';
    if (activeTab === 'eliminations') return 'eliminações';
    if (activeTab === 'survival') return 'pts sobrev.';
    return localization?.['UI.Common.Points'] || 'pts';
  };

  const getMedalEmoji = (index) => {
    if (index === 0) return '🥇';
    if (index === 1) return '🥈';
    if (index === 2) return '🥉';
    return `#${index + 1}`;
  };

  const avgStat = (entry, field) => {
    if (!entry.total_matches || entry.total_matches === 0) return '0.0';
    return (entry[field] / entry.total_matches).toFixed(1);
  };

  const activeTypeObj = LEADERBOARD_TYPES.find((item) => item.key === activeTab);

  return (
    <section className="max-w-5xl mx-auto py-4 pb-10" aria-label="Ranking global">
      <header className="text-center mb-5">
        <img
          src="/KillOrDieLogo.webp"
          alt="Kill or Die"
          width={760}
          height={264}
          decoding="async"
          className="mx-auto block rounded-xl my-2 max-h-30 w-auto"
        />
        <div className="flex justify-center gap-2 mb-3">
          <button type="button" className="kod-btn kod-btn-sm kod-btn-outline" onClick={onBack}>
            {localization?.['UI.Menu.BackToMenu'] || '← Voltar ao Menu'}
          </button>
          <button
            type="button"
            className="kod-btn kod-btn-sm kod-btn-outline border-kod-info text-kod-info hover:bg-kod-info/15"
            disabled={loading}
            onClick={() => loadLeaderboard(activeTab, true)}
            title="Atualizar dados do ranking"
          >
            🔄 Atualizar
          </button>
        </div>
        <h2 className="text-xl sm:text-2xl font-bold text-white m-0">
          {localization?.['UI.Ranking.Title'] || '🏆 Ranking Global'}
        </h2>
      </header>

      {/* Tabs */}
      <nav className="flex flex-wrap justify-center gap-2 mb-4" aria-label="Critério do ranking">
        {LEADERBOARD_TYPES.map((type) => (
          <button
            key={type.key}
            type="button"
            className={`kod-btn kod-btn-sm ${activeTab === type.key ? 'kod-btn-primary' : 'kod-btn-secondary'}`}
            onClick={() => setActiveTab(type.key)}
          >
            {localization?.[type.labelKey] || type.fallback}
          </button>
        ))}
      </nav>

      {/* Explicação da Fórmula */}
      <div className="mb-4">
        <button
          type="button"
          className="kod-btn kod-btn-sm kod-btn-outline border-dashed border-kod-info/70 text-kod-info w-full"
          onClick={() => setShowFormula((prev) => !prev)}
        >
          {showFormula ? '▲' : '▼'} {localization?.['UI.Ranking.HowItWorks'] || 'Como funciona a pontuação?'}
        </button>

        {showFormula && (
          <div className="kod-card border-kod-info/60 mt-2 p-4 space-y-3">
            <h3 className="text-sm font-bold text-kod-info m-0">
              {localization?.['UI.Ranking.FormulaTitle'] || '📊 Fórmula do Score Composto'}
            </h3>

            <div className="p-2.5 rounded-kod-btn bg-kod-primary/10 border border-kod-primary/30">
              <code className="text-xs sm:text-sm text-kod-main wrap-break-word">
                {localization?.['UI.Ranking.Formula'] ||
                  'Score = [(Win Rate × 4) + (Méd. Eliminações × 45) + (Méd. Sobrevivência × 20)] × Fator de Volume + (Vitórias × 15)'}
              </code>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm border-collapse">
                <thead>
                  <tr className="bg-kod-card-inner text-kod-accent border-b border-kod-border">
                    <th className="py-2 px-3">{localization?.['UI.Ranking.Table.Component'] || 'Componente'}</th>
                    <th className="py-2 px-3 text-center">{localization?.['UI.Ranking.Table.Weight'] || 'Peso'}</th>
                    <th className="py-2 px-3">{localization?.['UI.Ranking.Table.Description'] || 'Descrição'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-kod-border">
                  <tr>
                    <td className="py-2 px-3 font-semibold text-kod-info">
                      {localization?.['UI.Ranking.WinRateLabel'] || '📈 Win Rate'}
                    </td>
                    <td className="py-2 px-3 text-center font-bold">×4</td>
                    <td className="py-2 px-3 text-kod-muted">
                      {localization?.['UI.Ranking.Desc.WinRate'] ||
                        'Porcentagem de vitórias (0 a 100%). Principal indicador de consistência.'}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2 px-3 font-semibold text-kod-danger">
                      ☠️ {localization?.['UI.Ranking.Table.AvgElim'] || 'Méd. Elim'}
                    </td>
                    <td className="py-2 px-3 text-center font-bold">×45</td>
                    <td className="py-2 px-3 text-kod-muted">
                      {localization?.['UI.Ranking.Desc.Eliminations'] ||
                        'Média de eliminações por partida. Recompensa agressividade constante.'}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2 px-3 font-semibold text-kod-warning">
                      💪 {localization?.['UI.Ranking.Table.AvgSurv'] || 'Méd. Sobrev'}
                    </td>
                    <td className="py-2 px-3 text-center font-bold">×20</td>
                    <td className="py-2 px-3 text-kod-muted">
                      {localization?.['UI.Ranking.Desc.Survival'] ||
                        'Média de pontos de sobrevivência por partida. Recompensa chegar longe na mesa.'}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2 px-3 font-semibold text-kod-success">
                      🏆 {localization?.['UI.Profile.Stat.Wins'] || 'Vitórias'}
                    </td>
                    <td className="py-2 px-3 text-center font-bold">+15</td>
                    <td className="py-2 px-3 text-kod-muted">
                      {localization?.['UI.Ranking.Desc.Wins'] ||
                        'Bônus fixo de 15 pontos por cada vitória acumulada na conta.'}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="p-2.5 rounded-kod-btn bg-kod-warning/10 border border-kod-warning/30 text-xs text-kod-warning">
              <strong>{localization?.['UI.Ranking.VolumeLabel'] || '⚖️ Fator de Volume:'}</strong>{' '}
              {localization?.['UI.Ranking.VolumeText'] ||
                'A base de desempenho (Win Rate, Méd. Eliminações e Méd. Sobrevivência) escala progressivamente de 10% a 100% até você completar 10 partidas. Isso impede que contas com poucas partidas dominem o ranking por médias infladas.'}
            </div>
          </div>
        )}
      </div>

      {/* Card da posição do usuário caso esteja fora do top 50 */}
      {userRank && !loading && (
        <div className="kod-card border-kod-primary px-4 py-3 mb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <small className="block text-xs text-kod-muted">
              {localization?.['UI.Ranking.YourPosition'] || 'Sua posição'}
            </small>
            <div className="flex flex-wrap items-baseline gap-2">
              <span className="text-lg font-bold text-kod-primary">#{userRank.position}</span>
              <span className="text-xs text-kod-muted">
                {userRank.stats.total_matches} {localization?.['UI.Ranking.Stats.Matches'] || 'partidas'} ·{' '}
                {userRank.stats.total_wins} {localization?.['UI.Ranking.Stats.Wins'] || 'vitórias'} ·{' '}
                {Number(userRank.stats.win_rate || 0).toFixed(1)}% WR
              </span>
            </div>
          </div>
          <span className="text-base font-bold text-kod-warning">
            {getStatValue(userRank.stats)} {getUserRankUnit()}
          </span>
        </div>
      )}

      {/* Tabela do Ranking */}
      <div className="kod-card overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center gap-2 py-10 text-kod-muted text-sm">
            <span className="kod-spinner text-kod-primary" aria-hidden="true" />
            <span>{localization?.['UI.Ranking.Loading'] || 'Carregando ranking...'}</span>
          </div>
        ) : leaderboard.length === 0 ? (
          <div className="text-center text-kod-muted py-10 text-sm">
            {localization?.['UI.Ranking.NoPlayers'] || 'Nenhum jogador com partidas registradas ainda.'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm border-collapse">
              <thead>
                <tr className="bg-kod-card-inner text-kod-accent border-b-2 border-kod-border">
                  <th className="py-2.5 px-3 w-12">#</th>
                  <th className="py-2.5 px-3">{localization?.['UI.Ranking.Table.Player'] || 'Jogador'}</th>
                  <th className="py-2.5 px-2 text-center hidden sm:table-cell">
                    {localization?.['UI.Ranking.Table.Matches'] || 'Partidas'}
                  </th>
                  <th className="py-2.5 px-2 text-center">
                    {localization?.['UI.Ranking.Table.WinsCol'] || 'Vitórias'}
                  </th>
                  <th className="py-2.5 px-2 text-center hidden sm:table-cell">
                    {localization?.['UI.Ranking.Table.Elim'] || 'Elim.'}
                  </th>
                  <th className="py-2.5 px-2 text-center hidden lg:table-cell">
                    {localization?.['UI.Ranking.Table.AvgElim'] || 'Méd. Elim'}
                  </th>
                  <th className="py-2.5 px-2 text-center hidden lg:table-cell">
                    {localization?.['UI.Ranking.Table.AvgSurv'] || 'Méd. Sobrev'}
                  </th>
                  <th className="py-2.5 px-2 text-center hidden sm:table-cell">WR</th>
                  <th className="py-2.5 px-3 text-right">
                    {localization?.[activeTypeObj?.labelKey] || activeTypeObj?.fallback}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-kod-border">
                {leaderboard.map((entry, idx) => {
                  const isCurrentUser = user && entry.user_id === user.id;
                  const canInspect = Boolean(onInspectPlayer && entry.user_id);
                  const playerName =
                    entry.profile?.display_name || localization?.['UI.Common.DefaultPlayer'] || 'Jogador';
                  return (
                    <tr
                      key={entry.user_id}
                      className={`transition-colors hover:bg-kod-card-hover ${
                        isCurrentUser ? 'bg-kod-primary/15' : ''
                      }`}
                    >
                      <td className="py-2.5 px-3 font-semibold">
                        <span className={idx < 3 ? 'text-lg' : 'text-xs text-kod-muted'}>{getMedalEmoji(idx)}</span>
                      </td>
                      <td className="py-2.5 px-3">
                        {canInspect ? (
                          <button
                            type="button"
                            className="flex items-center gap-2 text-left bg-transparent border-0 p-0 w-full cursor-pointer group focus-visible:outline-2 focus-visible:outline-kod-accent rounded"
                            onClick={() => onInspectPlayer(entry.user_id)}
                            aria-label={`Ver estatísticas completas de ${playerName}`}
                          >
                            {entry.profile?.avatar_url ? (
                              <img
                                src={entry.profile.avatar_url}
                                alt=""
                                width="28"
                                height="28"
                                className="rounded-full object-cover shrink-0"
                              />
                            ) : (
                              <span className="text-base shrink-0" aria-hidden="true">
                                👤
                              </span>
                            )}
                            <span
                              className={`text-kod-main group-hover:text-white group-hover:underline ${
                                isCurrentUser ? 'font-bold' : ''
                              }`}
                            >
                              {playerName}
                              {isCurrentUser && (
                                <small className="text-kod-primary ml-1">
                                  {localization?.['UI.Ranking.YouIndicator'] || '(você)'}
                                </small>
                              )}
                            </span>
                            <small className="text-kod-info opacity-75" aria-hidden="true">
                              ↗
                            </small>
                          </button>
                        ) : (
                          <div className="flex items-center gap-2">
                            {entry.profile?.avatar_url ? (
                              <img
                                src={entry.profile.avatar_url}
                                alt=""
                                width="28"
                                height="28"
                                className="rounded-full object-cover shrink-0"
                              />
                            ) : (
                              <span className="text-base shrink-0" aria-hidden="true">
                                👤
                              </span>
                            )}
                            <span className={`text-kod-main ${isCurrentUser ? 'font-bold' : ''}`}>
                              {playerName}
                              {isCurrentUser && (
                                <small className="text-kod-primary ml-1">
                                  {localization?.['UI.Ranking.YouIndicator'] || '(você)'}
                                </small>
                              )}
                            </span>
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-2 text-center text-kod-muted hidden sm:table-cell">
                        {entry.total_matches}
                      </td>
                      <td className="py-2.5 px-2 text-center font-semibold text-kod-success">{entry.total_wins}</td>
                      <td className="py-2.5 px-2 text-center font-semibold text-kod-danger hidden sm:table-cell">
                        {entry.total_eliminations}
                      </td>
                      <td className="py-2.5 px-2 text-center text-kod-muted hidden lg:table-cell">
                        {avgStat(entry, 'total_eliminations')}
                      </td>
                      <td className="py-2.5 px-2 text-center text-kod-muted hidden lg:table-cell">
                        {avgStat(entry, 'total_survival_points')}
                      </td>
                      <td className="py-2.5 px-2 text-center text-kod-muted hidden sm:table-cell">
                        {entry.win_rate ? Number(entry.win_rate).toFixed(1) : '0.0'}%
                      </td>
                      <td className="py-2.5 px-3 text-right font-bold text-kod-warning">{getStatValue(entry)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {user && !loading && leaderboard.length > 0 && !leaderboard.some((e) => e.user_id === user.id) && !userRank && (
        <p className="text-center text-xs text-kod-muted mt-4">
          {localization?.['UI.Ranking.PlayToAppear'] || 'Jogue partidas para aparecer no ranking!'}
        </p>
      )}
    </section>
  );
};

export default RankingPage;