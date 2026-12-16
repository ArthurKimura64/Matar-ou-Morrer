import { useState, useEffect, useCallback } from 'react';
import { adminService, formatAdminDate } from '../../services/adminService';

const MEDALS = ['🥇', '🥈', '🥉'];

const AdminDashboardTab = ({ showToast }) => {
  const [data, setData] = useState(null);
  const [registrationOpen, setRegistrationOpen] = useState(true);
  const [loading, setLoading] = useState(true);
  const [togglingReg, setTogglingReg] = useState(false);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    try {
      const [dash, regVal] = await Promise.all([
        adminService.getDashboard(),
        adminService.getSetting('registration_open')
      ]);
      setData(dash || {});
      setRegistrationOpen(regVal === 'true');
    } catch (err) {
      showToast(`Erro ao carregar dashboard: ${err.message}`, 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handleToggleRegistration = async (e) => {
    const nextOpen = e.target.checked;
    setTogglingReg(true);
    setRegistrationOpen(nextOpen);
    try {
      await adminService.updateSetting('registration_open', nextOpen ? 'true' : 'false');
      showToast(nextOpen ? 'Cadastros abertos!' : 'Cadastros fechados!', 'success');
    } catch (err) {
      setRegistrationOpen(!nextOpen);
      showToast(`Erro ao alterar cadastros: ${err.message}`, 'error');
    } finally {
      setTogglingReg(false);
    }
  };

  return (
    <section className="space-y-4" aria-label="Dashboard administrativo">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-bold text-white m-0">📊 Dashboard</h2>
        <button
          type="button"
          className="kod-btn kod-btn-sm kod-btn-outline"
          disabled={loading}
          onClick={loadDashboard}
        >
          {loading ? '⏳ Atualizando...' : '🔄 Atualizar'}
        </button>
      </header>

      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3" aria-label="Resumo geral do sistema">
        <article className="kod-card p-4 text-center">
          <div className="text-3xl font-bold text-kod-primary">{data?.total_users ?? '—'}</div>
          <small className="text-xs text-kod-muted">Usuários</small>
        </article>
        <article className="kod-card p-4 text-center">
          <div className="text-3xl font-bold text-kod-success">{data?.active_rooms ?? '—'}</div>
          <small className="text-xs text-kod-muted">Salas Ativas</small>
        </article>
        <article className="kod-card p-4 text-center">
          <div className="text-3xl font-bold text-kod-warning">{data?.total_matches ?? '—'}</div>
          <small className="text-xs text-kod-muted">Partidas Concluídas</small>
        </article>
        <article className="kod-card p-4 text-center">
          <div className="text-3xl font-bold text-kod-info">{data?.connected_players ?? '—'}</div>
          <small className="text-xs text-kod-muted">Conectados Agora</small>
        </article>
      </section>

      <section
        className="kod-card px-4 py-3 flex items-center justify-between gap-4"
        aria-label="Controle de cadastros"
      >
        <div>
          <h3 className="text-sm font-bold text-white m-0 mb-0.5">📝 Novos Cadastros</h3>
          <small className={`text-xs ${registrationOpen ? 'text-kod-success' : 'text-kod-danger'}`}>
            {registrationOpen
              ? '✅ Cadastros abertos — novos usuários podem criar conta.'
              : '🚫 Cadastros fechados — apenas contas existentes podem entrar.'}
          </small>
        </div>

        <label className="relative inline-flex items-center cursor-pointer shrink-0">
          <input
            id="admin-reg-toggle"
            className="sr-only peer"
            type="checkbox"
            checked={registrationOpen}
            disabled={loading || togglingReg}
            onChange={handleToggleRegistration}
            aria-label="Permitir novos cadastros"
          />
          <span className="w-11 h-6 rounded-full bg-kod-input border border-kod-border-strong peer-checked:bg-kod-success peer-checked:border-kod-success peer-disabled:opacity-50 transition-colors after:content-[''] after:absolute after:top-0.5 after:left-0.5 after:w-5 after:h-5 after:rounded-full after:bg-white after:transition-transform peer-checked:after:translate-x-5" />
        </label>
      </section>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <section className="kod-card overflow-hidden" aria-label="Top jogadores">
          <header className="kod-card-header px-4 py-2.5">
            <h3 className="text-sm font-bold text-white m-0">🏆 Top Jogadores</h3>
          </header>
          <div className="p-2">
            {!data?.top_players?.length ? (
              <p className="text-xs text-kod-muted p-2 m-0">Nenhum jogador no ranking ainda.</p>
            ) : (
              <ul className="list-none p-0 m-0 divide-y divide-kod-border">
                {data.top_players.slice(0, 5).map((p, idx) => (
                  <li
                    key={p.id || p.user_id || `${p.display_name || 'player'}-${p.composite_score || 0}`}
                    className="flex items-center justify-between gap-2 px-2.5 py-2 text-sm"
                  >
                    <span className="text-kod-main truncate">
                      {MEDALS[idx] || '•'} {p.display_name || '?'}
                    </span>
                    <span className="kod-badge bg-kod-primary text-white shrink-0">
                      {p.composite_score || 0} pts
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        <section className="kod-card overflow-hidden" aria-label="Partidas recentes">
          <header className="kod-card-header px-4 py-2.5">
            <h3 className="text-sm font-bold text-white m-0">⚡ Partidas Recentes</h3>
          </header>
          <div className="p-2">
            {!data?.recent_matches?.length ? (
              <p className="text-xs text-kod-muted p-2 m-0">Nenhuma partida recente.</p>
            ) : (
              <ul className="list-none p-0 m-0 divide-y divide-kod-border">
                {data.recent_matches.slice(0, 5).map((m) => (
                  <li
                    key={m.id}
                    className="flex items-center justify-between gap-2 px-2.5 py-2 text-sm"
                  >
                    <span className="text-kod-main truncate">
                      🎮 {m.room_name || 'Sala'}
                      {m.winner_player_name ? ` (🏆 ${m.winner_player_name})` : ''}
                    </span>
                    <time className="text-xs text-kod-muted shrink-0" dateTime={m.ended_at}>
                      {formatAdminDate(m.ended_at)}
                    </time>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>
    </section>
  );
};

export default AdminDashboardTab;
