import React, { useState, useEffect, useCallback } from "react"
import { adminService, formatAdminDate } from "../../services/adminService"

const MEDALS = ["🥇", "🥈", "🥉"]

const AdminDashboardTab = ({ showToast }) => {
  const [data, setData] = useState(null)
  const [registrationOpen, setRegistrationOpen] = useState(true)
  const [loading, setLoading] = useState(true)
  const [togglingReg, setTogglingReg] = useState(false)

  const loadDashboard = useCallback(async () => {
    setLoading(true)
    try {
      const [dash, regVal] = await Promise.all([
        adminService.getDashboard(),
        adminService.getSetting("registration_open")
      ])
      setData(dash || {})
      setRegistrationOpen(regVal === "true")
    } catch (err) {
      showToast(`Erro ao carregar dashboard: ${err.message}`, "error")
    } finally {
      setLoading(false)
    }
  }, [showToast])

  useEffect(() => {
    loadDashboard()
  }, [loadDashboard])

  const handleToggleRegistration = async (e) => {
    const nextOpen = e.target.checked
    setTogglingReg(true)
    setRegistrationOpen(nextOpen)
    try {
      await adminService.updateSetting("registration_open", nextOpen ? "true" : "false")
      showToast(nextOpen ? "Cadastros abertos!" : "Cadastros fechados!", "success")
    } catch (err) {
      setRegistrationOpen(!nextOpen)
      showToast(`Erro ao alterar cadastros: ${err.message}`, "error")
    } finally {
      setTogglingReg(false)
    }
  }

  return (
    <section aria-label="Dashboard administrativo">
      <header className="d-flex justify-content-between align-items-center mb-3 flex-wrap gap-2">
        <h2 className="h4 text-white mb-0">📊 Dashboard</h2>
        <button
          type="button"
          className="btn btn-sm btn-outline-light"
          disabled={loading}
          onClick={loadDashboard}
        >
          {loading ? "⏳ Atualizando..." : "🔄 Atualizar"}
        </button>
      </header>

      <section className="row g-3 mb-3" aria-label="Resumo geral do sistema">
        <article className="col-6 lg:col-3">
          <div className="card p-3 text-center h-100">
            <div className="fs-2 fw-bold text-primary">{data?.total_users ?? "—"}</div>
            <small className="text-muted">Usuários</small>
          </div>
        </article>
        <article className="col-6 lg:col-3">
          <div className="card p-3 text-center h-100">
            <div className="fs-2 fw-bold text-success">{data?.active_rooms ?? "—"}</div>
            <small className="text-muted">Salas Ativas</small>
          </div>
        </article>
        <article className="col-6 lg:col-3">
          <div className="card p-3 text-center h-100">
            <div className="fs-2 fw-bold text-warning">{data?.total_matches ?? "—"}</div>
            <small className="text-muted">Partidas Concluídas</small>
          </div>
        </article>
        <article className="col-6 lg:col-3">
          <div className="card p-3 text-center h-100">
            <div className="fs-2 fw-bold text-info">{data?.connected_players ?? "—"}</div>
            <small className="text-muted">Conectados Agora</small>
          </div>
        </article>
      </section>

      <section className="card mb-3" aria-label="Controle de cadastros">
        <div className="card-body d-flex flex-row justify-content-between align-items-center gap-3">
          <div>
            <h3 className="h6 text-white mb-1">📝 Novos Cadastros</h3>
            <small className={registrationOpen ? "text-success" : "text-danger"}>
              {registrationOpen
                ? "✅ Cadastros abertos — novos usuários podem criar conta."
                : "🚫 Cadastros fechados — apenas contas existentes podem entrar."}
            </small>
          </div>
          <div className="form-check form-switch m-0">
            <input
              id="admin-reg-toggle"
              className="form-check-input"
              type="checkbox"
              checked={registrationOpen}
              disabled={loading || togglingReg}
              onChange={handleToggleRegistration}
              aria-label="Permitir novos cadastros"
            />
          </div>
        </div>
      </section>

      <div className="row g-3">
        <section className="col-12 md:col-6" aria-label="Top jogadores">
          <div className="card h-100">
            <header className="card-header">
              <h3 className="h6 text-white mb-0">🏆 Top Jogadores</h3>
            </header>
            <div className="card-body p-2">
              {!data?.top_players?.length ? (
                <p className="text-muted small mb-0 p-2">Nenhum jogador no ranking ainda.</p>
              ) : (
                <ul className="list-group list-group-flush">
                  {data.top_players.slice(0, 5).map((p, idx) => (
                    <li
                      key={`${p.display_name}-${idx}`}
                      className="list-group-item d-flex justify-content-between align-items-center"
                    >
                      <span>
                        {MEDALS[idx] || "•"} {p.display_name || "?"}
                      </span>
                      <span className="badge bg-primary">{p.composite_score || 0} pts</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </section>

        <section className="col-12 md:col-6" aria-label="Partidas recentes">
          <div className="card h-100">
            <header className="card-header">
              <h3 className="h6 text-white mb-0">⚡ Partidas Recentes</h3>
            </header>
            <div className="card-body p-2">
              {!data?.recent_matches?.length ? (
                <p className="text-muted small mb-0 p-2">Nenhuma partida recente.</p>
              ) : (
                <ul className="list-group list-group-flush">
                  {data.recent_matches.slice(0, 5).map((m) => (
                    <li
                      key={m.id}
                      className="list-group-item d-flex justify-content-between align-items-center gap-2"
                    >
                      <span className="text-truncate">
                        🎮 {m.room_name || "Sala"}
                        {m.winner_player_name ? ` (🏆 ${m.winner_player_name})` : ""}
                      </span>
                      <time className="text-muted small flex-shrink-0" dateTime={m.ended_at}>
                        {formatAdminDate(m.ended_at)}
                      </time>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </section>
      </div>
    </section>
  )
}

export default AdminDashboardTab