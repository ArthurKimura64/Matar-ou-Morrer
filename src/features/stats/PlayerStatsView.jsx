import { useState } from 'react';
import authService from '../../services/authService';
import { statsService } from '../../services/statsService';
import { validatePlayerName } from '../../utils/validation';

const formatDate = (isoString) => {
  if (!isoString) return '—';
  try {
    return new Date(isoString).toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: '2-digit'
    });
  } catch {
    return '—';
  }
};

const PlayerStatsView = ({
  data,
  user = null,
  isOwnProfile = false,
  onInspectPlayer,
  onProfileUpdated,
  onClose
}) => {
  const profile = data?.profile || {};
  const summary = data?.summary || {};
  const characters = Array.isArray(data?.characters) ? data.characters : [];
  const rivalries = data?.rivalries || {};
  const recentMatches = Array.isArray(data?.recent_matches) ? data.recent_matches : [];

  const [editingName, setEditingName] = useState(false);
  const [newDisplayName, setNewDisplayName] = useState(profile.display_name || '');
  const [savingName, setSavingName] = useState(false);
  const [nameError, setNameError] = useState('');

  const profileIdentity = `${profile.user_id ?? ''}:${profile.display_name ?? ''}`;
  const [lastProfileIdentity, setLastProfileIdentity] = useState(profileIdentity);
  if (profileIdentity !== lastProfileIdentity) {
    setLastProfileIdentity(profileIdentity);
    setNewDisplayName(profile.display_name || '');
    setEditingName(false);
    setNameError('');
  }

  const handleSaveName = async (e) => {
    e?.preventDefault();
    if (!isOwnProfile || !user?.id || savingName) return;

    setNameError('');
    const check = validatePlayerName(newDisplayName, 50);
    if (!check.valid) {
      setNameError(check.error);
      return;
    }

    if (check.sanitized === profile.display_name) {
      setEditingName(false);
      return;
    }

    setSavingName(true);
    try {
      const updated = await authService.updateProfile(user.id, {
        display_name: check.sanitized
      });
      statsService.clearCache();
      setEditingName(false);
      onProfileUpdated?.(updated);
    } catch (err) {
      setNameError('Erro ao atualizar nome. Tente novamente.');
      console.error('Erro ao atualizar nome:', err);
    } finally {
      setSavingName(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Cabeçalho do Jogador */}
      <header className="kod-card border-kod-info/70 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 flex-1 min-w-0">
          {profile.avatar_url ? (
            <img
              src={profile.avatar_url}
              alt=""
              width="52"
              height="52"
              className="rounded-full border-2 border-kod-info shrink-0 object-cover"
            />
          ) : (
            <div
              className="w-13 h-13 rounded-full bg-kod-sec flex items-center justify-center text-2xl shrink-0"
              aria-hidden="true"
            >
              👤
            </div>
          )}

          <div className="flex-1 min-w-0">
            {isOwnProfile && editingName ? (
              <form onSubmit={handleSaveName} className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    className="kod-input py-1 text-sm max-w-60"
                    value={newDisplayName}
                    onChange={(e) => {
                      setNewDisplayName(e.target.value);
                      if (nameError) setNameError('');
                    }}
                    maxLength={50}
                    autoFocus
                    disabled={savingName}
                  />
                  <button type="submit" className="kod-btn kod-btn-sm kod-btn-success" disabled={savingName}>
                    {savingName ? '⏳' : '✓ Salvar'}
                  </button>
                  <button
                    type="button"
                    className="kod-btn kod-btn-sm kod-btn-secondary"
                    disabled={savingName}
                    onClick={() => {
                      setNewDisplayName(profile.display_name || '');
                      setNameError('');
                      setEditingName(false);
                    }}
                  >
                    ✕
                  </button>
                </div>
                {nameError && <small className="block text-xs text-kod-danger">{nameError}</small>}
              </form>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg sm:text-xl font-bold text-white m-0 truncate">{profile.display_name}</h2>
                {isOwnProfile && (
                  <>
                    <button
                      type="button"
                      className="kod-btn kod-btn-sm kod-btn-secondary py-0.5 px-2"
                      title="Editar nome de exibição"
                      onClick={() => setEditingName(true)}
                    >
                      ✏️
                    </button>
                    <span className="kod-badge bg-kod-primary text-white">Você</span>
                  </>
                )}
                {summary.rank_position && (
                  <span className="kod-badge bg-kod-warning text-zinc-950">
                    🏆 #{summary.rank_position} no Ranking
                  </span>
                )}
              </div>
            )}

            {isOwnProfile && user?.email && (
              <small className="block text-xs text-kod-muted">{user.email}</small>
            )}

            <small className="block text-xs text-kod-muted mt-0.5">
              Conta criada em {formatDate(profile.created_at)}
              {summary.favorite_character ? ` • Favorito: ${summary.favorite_character}` : ''}
            </small>
          </div>
        </div>

        {onClose && (
          <button type="button" className="kod-btn kod-btn-sm kod-btn-secondary" onClick={onClose}>
            ← Voltar à Busca
          </button>
        )}
      </header>

      {/* Indicadores Principais */}
      <section className="grid grid-cols-2 md:grid-cols-4 gap-3" aria-label="Resumo de estatísticas do jogador">
        <article className="kod-card border-kod-info/70 text-center p-4">
          <div className="text-2xl font-bold text-kod-info">{summary.composite_score || 0}</div>
          <small className="text-xs text-kod-muted">Pontuação Composta</small>
        </article>

        <article className="kod-card border-kod-success/70 text-center p-4">
          <div className="text-2xl font-bold text-kod-success">
            {summary.total_wins || 0} / {summary.total_matches || 0}
          </div>
          <small className="text-xs text-kod-muted">Vitórias ({summary.win_rate || 0}%)</small>
        </article>

        <article className="kod-card border-kod-danger/70 text-center p-4">
          <div className="text-2xl font-bold text-kod-danger">{summary.total_eliminations || 0}</div>
          <small className="text-xs text-kod-muted">
            Abates ({summary.avg_eliminations || 0}/part. • Máx {summary.best_match_eliminations || 0})
          </small>
        </article>

        <article className="kod-card border-kod-warning/70 text-center p-4">
          <div className="text-2xl font-bold text-kod-warning">{summary.total_survival_points || 0}</div>
          <small className="text-xs text-kod-muted">
            Sobrevivência (Média {summary.avg_survival_points || 0})
          </small>
        </article>
      </section>

      {/* Rivalidades */}
      {(rivalries.nemesis || rivalries.favorite_victim) && (
        <section className="grid grid-cols-1 md:grid-cols-2 gap-3" aria-label="Rivalidades do jogador">
          <article className="kod-card border-kod-danger/70 p-4">
            <small className="block text-xs text-kod-muted mb-1.5">☠️ Maior Carrasco (quem mais o eliminou)</small>
            {rivalries.nemesis ? (
              <div className="flex items-center justify-between gap-2">
                {rivalries.nemesis.user_id && onInspectPlayer ? (
                  <button
                    type="button"
                    className="bg-transparent border-0 p-0 text-lg font-bold text-kod-danger hover:underline"
                    onClick={() => onInspectPlayer(rivalries.nemesis.user_id)}
                  >
                    {rivalries.nemesis.name} →
                  </button>
                ) : (
                  <span className="text-lg font-bold text-kod-danger">{rivalries.nemesis.name}</span>
                )}
                <span className="kod-badge bg-kod-danger text-white">
                  {rivalries.nemesis.times} {rivalries.nemesis.times === 1 ? 'vez' : 'vezes'}
                </span>
              </div>
            ) : (
              <small className="text-xs text-kod-muted">Sem eliminações registradas.</small>
            )}
          </article>

          <article className="kod-card border-kod-success/70 p-4">
            <small className="block text-xs text-kod-muted mb-1.5">🎯 Vítima Favorita (quem ele mais eliminou)</small>
            {rivalries.favorite_victim ? (
              <div className="flex items-center justify-between gap-2">
                {rivalries.favorite_victim.user_id && onInspectPlayer ? (
                  <button
                    type="button"
                    className="bg-transparent border-0 p-0 text-lg font-bold text-kod-success hover:underline"
                    onClick={() => onInspectPlayer(rivalries.favorite_victim.user_id)}
                  >
                    {rivalries.favorite_victim.name} →
                  </button>
                ) : (
                  <span className="text-lg font-bold text-kod-success">{rivalries.favorite_victim.name}</span>
                )}
                <span className="kod-badge bg-kod-success text-white">
                  {rivalries.favorite_victim.times}{' '}
                  {rivalries.favorite_victim.times === 1 ? 'eliminação' : 'eliminações'}
                </span>
              </div>
            ) : (
              <small className="text-xs text-kod-muted">Sem vítimas registradas ainda.</small>
            )}
          </article>
        </section>
      )}

      {/* Personagens Jogados */}
      <section className="kod-card overflow-hidden" aria-label="Personagens jogados">
        <header className="kod-card-header px-4 py-2.5">
          <h3 className="text-sm font-bold text-white m-0">🎭 Personagens Jogados ({characters.length})</h3>
        </header>
        {characters.length === 0 ? (
          <div className="text-center text-kod-muted py-6 text-xs">
            Nenhuma partida registrada com personagem ainda.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm border-collapse">
              <thead>
                <tr className="bg-kod-card-inner text-kod-accent border-b-2 border-kod-border">
                  <th className="py-2 px-4">Personagem</th>
                  <th className="py-2 px-2 text-center">Partidas</th>
                  <th className="py-2 px-2 text-center">Vitórias</th>
                  <th className="py-2 px-2 text-center">Win Rate</th>
                  <th className="py-2 px-2 text-center">Abates</th>
                  <th className="py-2 px-4 text-center">Sobrevivência</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-kod-border">
                {characters.map((c) => (
                  <tr key={c.character_name} className="hover:bg-kod-card-hover transition-colors">
                    <td className="py-2 px-4 font-bold text-white">{c.character_name}</td>
                    <td className="py-2 px-2 text-center">{c.matches}</td>
                    <td className="py-2 px-2 text-center font-bold text-kod-success">{c.wins}</td>
                    <td className="py-2 px-2 text-center">
                      <span
                        className={`kod-badge ${
                          c.win_rate >= 50 ? 'bg-kod-success text-white' : 'bg-kod-sec text-kod-main'
                        }`}
                      >
                        {c.win_rate}%
                      </span>
                    </td>
                    <td className="py-2 px-2 text-center font-bold text-kod-danger">
                      {c.eliminations} <small className="text-kod-muted font-normal">({c.avg_eliminations}/p)</small>
                    </td>
                    <td className="py-2 px-4 text-center text-kod-warning font-semibold">{c.survival_points}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Últimas 20 Partidas */}
      <section className="kod-card overflow-hidden" aria-label="Histórico recente de partidas">
        <header className="kod-card-header px-4 py-2.5">
          <h3 className="text-sm font-bold text-white m-0">📜 Últimas Partidas ({recentMatches.length})</h3>
        </header>
        {recentMatches.length === 0 ? (
          <div className="text-center text-kod-muted py-6 text-xs">Nenhuma partida concluída encontrada.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm border-collapse">
              <thead>
                <tr className="bg-kod-card-inner text-kod-accent border-b-2 border-kod-border">
                  <th className="py-2 px-4">Data</th>
                  <th className="py-2 px-2">Sala</th>
                  <th className="py-2 px-2">Personagem</th>
                  <th className="py-2 px-2 text-center">Resultado</th>
                  <th className="py-2 px-2 text-center">Abates</th>
                  <th className="py-2 px-4">Eliminado por</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-kod-border">
                {recentMatches.map((m) => (
                  <tr key={m.match_id} className="hover:bg-kod-card-hover transition-colors">
                    <td className="py-2 px-4 text-kod-muted whitespace-nowrap">{formatDate(m.ended_at)}</td>
                    <td className="py-2 px-2 text-white">{m.room_name || 'Sala'}</td>
                    <td className="py-2 px-2 text-kod-info">{m.character_name || '—'}</td>
                    <td className="py-2 px-2 text-center">
                      {m.is_winner ? (
                        <span className="kod-badge bg-kod-success text-white">🏆 Vitória</span>
                      ) : (
                        <span className="kod-badge bg-kod-sec text-kod-main">
                          {m.elimination_order ? `${m.elimination_order}º eliminado` : 'Derrota'}
                        </span>
                      )}
                    </td>
                    <td className="py-2 px-2 text-center font-bold text-kod-danger">{m.eliminations_made}</td>
                    <td className="py-2 px-4 text-kod-muted">
                      {m.is_winner ? '—' : m.killed_by_player_name || '—'}
                    </td>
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

export default PlayerStatsView;