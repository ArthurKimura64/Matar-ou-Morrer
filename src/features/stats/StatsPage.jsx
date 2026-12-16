import { useCallback, useEffect, useRef, useState } from 'react';
import { statsService } from '../../services/statsService';
import GlobalStatsTab from './GlobalStatsTab';
import PlayerStatsView from './PlayerStatsView';

const StatsPage = ({ user, initialTargetUserId = null, backLabel = '← Voltar ao Menu', onProfileUpdated, onBack }) => {
  const [activeTab, setActiveTab] = useState(initialTargetUserId ? 'player' : 'global');

  const [globalData, setGlobalData] = useState(null);
  const [loadingGlobal, setLoadingGlobal] = useState(false);
  const [globalError, setGlobalError] = useState('');

  const [searchTerm, setSearchTerm] = useState('');
  const [hasSearched, setHasSearched] = useState(false);
  const [searching, setSearching] = useState(false);
  const [searchResults, setSearchResults] = useState([]);

  const [selectedPlayerData, setSelectedPlayerData] = useState(null);
  const [loadingPlayer, setLoadingPlayer] = useState(false);
  const [playerError, setPlayerError] = useState('');
  const inspectSeqRef = useRef(0);

  const loadGlobalStats = useCallback(async (forceRefresh = false) => {
    setLoadingGlobal(true);
    setGlobalError('');
    const res = await statsService.getGlobalStats(forceRefresh);
    if (res.success) {
      setGlobalData(res.data);
    } else {
      setGlobalError(res.error || 'Erro ao carregar estatísticas globais.');
    }
    setLoadingGlobal(false);
  }, []);

  const handleInspectPlayer = useCallback(async (targetUserId) => {
    if (!targetUserId) return;
    const seq = ++inspectSeqRef.current;
    setActiveTab('player');
    setLoadingPlayer(true);
    setPlayerError('');
    const res = await statsService.getPlayerPublicStats(targetUserId);
    if (seq !== inspectSeqRef.current) return;
    if (res.success) {
      setSelectedPlayerData(res.data);
    } else {
      setSelectedPlayerData(null);
      setPlayerError(res.error || 'Não foi possível carregar este jogador.');
    }
    setLoadingPlayer(false);
  }, []);

  useEffect(() => {
    if (activeTab === 'global' && !globalData && !loadingGlobal) {
      loadGlobalStats();
    }
  }, [activeTab, globalData, loadingGlobal, loadGlobalStats]);

  useEffect(() => {
    if (initialTargetUserId) {
      handleInspectPlayer(initialTargetUserId);
    } else {
      setActiveTab('global');
      setSelectedPlayerData(null);
    }
  }, [initialTargetUserId, handleInspectPlayer]);

  const handleProfileUpdated = useCallback(
    (updatedProfile) => {
      if (updatedProfile?.display_name) {
        setSelectedPlayerData((prev) =>
          prev
            ? {
                ...prev,
                profile: {
                  ...prev.profile,
                  display_name: updatedProfile.display_name
                }
              }
            : prev
        );
      }
      onProfileUpdated?.(updatedProfile);
    },
    [onProfileUpdated]
  );

  const handleSearchSubmit = async (e) => {
    e.preventDefault();
    const clean = searchTerm.trim();
    if (clean.length < 2) return;

    setSearching(true);
    setHasSearched(true);
    setSelectedPlayerData(null);
    setPlayerError('');

    const res = await statsService.searchPlayers(clean);
    if (res.success) {
      setSearchResults(res.players);
    } else {
      setSearchResults([]);
      setPlayerError(res.error || 'Erro ao buscar jogadores.');
    }
    setSearching(false);
  };

  return (
    <section className="max-w-5xl mx-auto py-4 pb-10" aria-label="Central de Estatísticas">
      <header className="kod-card px-4 py-3 mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg sm:text-xl font-bold text-white m-0">📈 Central de Estatísticas</h1>
          <small className="text-xs text-kod-muted">
            Consulte o panorama geral do jogo, seu perfil ou procure as estatísticas de qualquer jogador
          </small>
        </div>
        <button type="button" className="kod-btn kod-btn-sm kod-btn-outline" onClick={onBack}>
          {backLabel}
        </button>
      </header>

      <nav className="flex flex-wrap items-center gap-2 mb-4" aria-label="Seções de estatísticas">
        <button
          type="button"
          className={`kod-btn kod-btn-sm ${activeTab === 'global' ? 'kod-btn-primary' : 'kod-btn-secondary'}`}
          onClick={() => setActiveTab('global')}
        >
          🌍 Estatísticas Globais
        </button>
        <button
          type="button"
          className={`kod-btn kod-btn-sm ${activeTab === 'player' ? 'kod-btn-primary' : 'kod-btn-secondary'}`}
          onClick={() => setActiveTab('player')}
        >
          🔍 Buscar Jogador
        </button>
        {user?.id && (
          <button
            type="button"
            className="kod-btn kod-btn-sm kod-btn-outline border-kod-info text-kod-info hover:bg-kod-info/15 sm:ml-auto"
            onClick={() => handleInspectPlayer(user.id)}
          >
            👤 Meu Perfil / Stats
          </button>
        )}
      </nav>

      {/* ABA 1: GLOBAL */}
      {activeTab === 'global' &&
        (loadingGlobal ? (
          <div className="text-center py-12" role="status" aria-live="polite">
            <span className="kod-spinner w-7 h-7 text-kod-primary" aria-hidden="true" />
            <p className="text-kod-muted mt-2 text-xs">Carregando estatísticas da comunidade...</p>
          </div>
        ) : globalError ? (
          <div className="rounded-kod-btn border border-kod-danger/60 bg-kod-danger/15 p-3 flex flex-wrap items-center justify-between gap-2 text-sm">
            <span>{globalError}</span>
            <button type="button" className="kod-btn kod-btn-sm kod-btn-outline" onClick={() => loadGlobalStats(true)}>
              Tentar novamente
            </button>
          </div>
        ) : (
          globalData && <GlobalStatsTab data={globalData} onInspectPlayer={handleInspectPlayer} />
        ))}

      {/* ABA 2: BUSCA E PERFIL */}
      {activeTab === 'player' && (
        <div className="space-y-4">
          <section className="kod-card p-3.5" aria-label="Pesquisar jogador">
            <form onSubmit={handleSearchSubmit} className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                className="kod-input flex-1 min-w-50"
                aria-label="Nome do jogador para pesquisar"
                placeholder="Digite pelo menos 2 letras do nome do jogador..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                maxLength={50}
              />
              <button
                type="submit"
                className="kod-btn kod-btn-primary"
                disabled={searching || searchTerm.trim().length < 2}
              >
                {searching ? '⏳ Buscando...' : '🔍 Procurar'}
              </button>
            </form>
          </section>

          {loadingPlayer && (
            <div className="text-center py-12" role="status" aria-live="polite">
              <span className="kod-spinner w-7 h-7 text-kod-info" aria-hidden="true" />
              <p className="text-kod-muted mt-2 text-xs">Carregando estatísticas do jogador...</p>
            </div>
          )}

          {playerError && !loadingPlayer && (
            <div className="rounded-kod-btn border border-kod-danger/60 bg-kod-danger/15 px-4 py-3 text-sm text-kod-main">
              {playerError}
            </div>
          )}

          {!loadingPlayer && selectedPlayerData && (
            <PlayerStatsView
              data={selectedPlayerData}
              user={user}
              isOwnProfile={selectedPlayerData.profile?.user_id === user?.id}
              onInspectPlayer={handleInspectPlayer}
              onProfileUpdated={handleProfileUpdated}
              onClose={() => setSelectedPlayerData(null)}
            />
          )}

          {!loadingPlayer && !selectedPlayerData && hasSearched && (
            <section className="kod-card overflow-hidden" aria-label="Resultados da busca">
              <header className="kod-card-header px-4 py-2.5">
                <h2 className="text-sm font-bold text-white m-0">Resultados encontrados ({searchResults.length})</h2>
              </header>
              <div className="p-3.5">
                {searchResults.length === 0 ? (
                  <p className="text-center text-kod-muted py-4 text-sm m-0">
                    Nenhum jogador encontrado com "{searchTerm}".
                  </p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {searchResults.map((p) => (
                      <article key={p.user_id}>
                        <button
                          type="button"
                          className="kod-card w-full h-full text-left px-4 py-3 flex items-center justify-between gap-2 hover:bg-kod-card-hover hover:border-kod-accent"
                          onClick={() => handleInspectPlayer(p.user_id)}
                        >
                          <span className="min-w-0">
                            <span className="block font-bold text-white text-sm truncate">{p.display_name}</span>
                            <span className="block text-xs text-kod-muted mt-0.5">
                              {p.total_matches} partidas • {p.total_wins} vitórias ({p.win_rate}%)
                              {p.favorite_character ? ` • ${p.favorite_character}` : ''}
                            </span>
                          </span>
                          <span className="kod-badge bg-kod-info text-zinc-950 shrink-0">
                            ⭐ {p.composite_score} pts
                          </span>
                        </button>
                      </article>
                    ))}
                  </div>
                )}
              </div>
            </section>
          )}

          {!loadingPlayer && !selectedPlayerData && !hasSearched && (
            <div className="text-center text-kod-muted py-12">
              <div className="text-4xl opacity-40" aria-hidden="true">
                🔍
              </div>
              <p className="mt-2 mb-0 text-sm">
                Pesquise o nome de um jogador acima ou clique em <strong>Meu Perfil / Stats</strong> para consultar os
                detalhes.
              </p>
            </div>
          )}
        </div>
      )}
    </section>
  );
};

export default StatsPage;