import React, { useState, useEffect, useCallback } from "react"
import { adminService, formatAdminDate } from "../../services/adminService"

const ACTION_LABELS = {
  ban_user: "🚫 Banimento",
  unban_user: "✅ Desbanimento",
  kick_player: "👢 Expulsão",
  force_end_match: "⏹️ Fim Forçado",
  delete_room: "🗑️ Sala Deletada",
  clear_combats: "⚔️ Combates Limpos",
  change_master: "👑 Mestre Alterado",
  reset_stats: "🧹 Stats Zeradas",
  update_stats: "📊 Stats Editadas",
  recalculate_stats: "🔄 Stats Recalculadas",
  update_profile: "✏️ Perfil Editado",
  delete_match: "🗑️ Partida Removida",
  delete_match_participant: "👤➖ Participante Removido",
  create_match: "➕ Partida Criada",
  update_match: "✏️ Partida Editada",
  edit_full_match: "✏️ Partida Completa Editada",
  repair_matches: "🔧 Históricos Reparados",
  auto_merge_matches: "🔗 Merge Automático",
  delete_user: "🗑️ Conta Deletada",
  update_setting: "⚙️ Config Alterada",
  create_user: "➕ Conta Criada",
  change_password: "🔑 Senha Alterada"
}

const LOG_LIMIT = 30

export const AdminLogsTab = ({ showToast }) => {
  const [logs, setLogs] = useState([])
  const [total, setTotal] = useState(0)
  const [offset, setOffset] = useState(0)
  const [loading, setLoading] = useState(true)

  const loadLogs = useCallback(
    async (targetOffset = 0) => {
      setLoading(true)
      try {
        const data = await adminService.getAuditLog({ limit: LOG_LIMIT, offset: targetOffset })
        setLogs(data?.logs || [])
        setTotal(data?.total || 0)
        setOffset(targetOffset)
      } catch (err) {
        showToast(`Erro ao carregar auditoria: ${err.message}`, "error")
      } finally {
        setLoading(false)
      }
    },
    [showToast]
  )

  useEffect(() => {
    loadLogs(0)
  }, [loadLogs])

  const page = Math.floor(offset / LOG_LIMIT) + 1
  const totalPages = Math.max(1, Math.ceil(total / LOG_LIMIT))

  return (
    <section aria-label="Log de auditoria administrativa">
      <header className="d-flex justify-content-between align-items-center mb-3">
        <h2 className="h4 text-white mb-0">📋 Log de Auditoria</h2>
        <button
          type="button"
          className="btn btn-sm btn-outline-light"
          disabled={loading}
          onClick={() => loadLogs(offset)}
        >
          🔄 Atualizar
        </button>
      </header>

      <div className="card">
        <div className="card-body p-0">
          <div className="table-responsive">
            <table className="table table-dark table-hover table-sm align-middle mb-0">
              <thead>
                <tr>
                  <th className="ps-3">Admin</th>
                  <th>Ação</th>
                  <th>Alvo</th>
                  <th>Detalhes</th>
                  <th className="pe-3">Data</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={5} className="text-center text-muted py-4">
                      Carregando auditoria...
                    </td>
                  </tr>
                ) : logs.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="text-center text-muted py-4">
                      Nenhum registro de auditoria.
                    </td>
                  </tr>
                ) : (
                  logs.map((l) => {
                    const details = l.details || {}
                    const targetText =
                      details.display_name ||
                      details.player_name ||
                      details.new_master_name ||
                      details.room_name ||
                      (details.new_display_name ? `→ ${details.new_display_name}` : "")

                    let detailText = "—"
                    if (details.reason) detailText = `Motivo: ${details.reason}`
                    else if (details.players_removed !== undefined)
                      detailText = `${details.players_removed} jogadores removidos`
                    else if (details.combats_removed !== undefined)
                      detailText = `${details.combats_removed} combates removidos`
                    else if (details.key !== undefined) detailText = `${details.key} = ${details.value}`

                    return (
                      <tr key={l.id}>
                        <td className="ps-3">{l.admin_name || "—"}</td>
                        <td>{ACTION_LABELS[l.action] || l.action}</td>
                        <td>
                          {targetText}
                          {l.target_room_id && (
                            <code className="text-info ms-1">{l.target_room_id}</code>
                          )}
                          {!targetText && !l.target_room_id && "—"}
                        </td>
                        <td>
                          <small className="text-muted">{detailText}</small>
                        </td>
                        <td className="pe-3">
                          <time className="small" dateTime={l.created_at}>
                            {formatAdminDate(l.created_at)}
                          </time>
                        </td>
                      </tr>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <nav className="d-flex justify-content-center align-items-center mt-3 gap-2" aria-label="Paginação de auditoria">
        <button
          type="button"
          className="btn btn-sm btn-outline-secondary"
          disabled={loading || offset === 0}
          onClick={() => loadLogs(Math.max(0, offset - LOG_LIMIT))}
        >
          ← Anterior
        </button>
        <span className="text-muted small">
          Página {page} de {totalPages} ({total} registros)
        </span>
        <button
          type="button"
          className="btn btn-sm btn-outline-secondary"
          disabled={loading || offset + LOG_LIMIT >= total}
          onClick={() => loadLogs(offset + LOG_LIMIT)}
        >
          Próximo →
        </button>
      </nav>
    </section>
  )
}

export const AdminToolsTab = ({ showToast, requestConfirm }) => {
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState(null)

  const handleCleanup = () => {
    requestConfirm({
      title: "🧹 Limpeza de Inativos",
      message: "Remover jogadores desconectados e desativar salas vazias inativas?",
      confirmLabel: "Executar Limpeza",
      confirmVariant: "danger",
      onConfirm: async () => {
        setBusy(true)
        try {
          const data = await adminService.cleanupInactiveData()
          setResult({ type: "cleanup", data })
          showToast("Limpeza executada!", "success")
        } catch (err) {
          showToast(err.message, "error")
        } finally {
          setBusy(false)
        }
      }
    })
  }

  const handleAutoEndStale = () => {
    requestConfirm({
      title: "⏱️ Encerrar Partidas Paradas",
      message: "Finalizar partidas sem atividade há mais de 2 horas salvando a pontuação?",
      confirmLabel: "Encerrar Paradas",
      confirmVariant: "warning",
      onConfirm: async () => {
        setBusy(true)
        try {
          const data = await adminService.autoEndStaleMatches()
          setResult({ type: "stale", data })
          showToast("Verificação concluída!", "success")
        } catch (err) {
          showToast(err.message, "error")
        } finally {
          setBusy(false)
        }
      }
    })
  }

  const handleTestSystem = async () => {
    setBusy(true)
    try {
      const data = await adminService.testCleanupSystem()
      setResult({ type: "diagnostic", data })
    } catch (err) {
      showToast(err.message, "error")
    } finally {
      setBusy(false)
    }
  }

  const handleDebugRooms = async () => {
    setBusy(true)
    try {
      const raw = await adminService.debugRoomCleanup()
      const list = Array.isArray(raw) ? raw : raw?.rooms_to_cleanup || []
      setResult({ type: "rooms", data: list })
    } catch (err) {
      showToast(err.message, "error")
    } finally {
      setBusy(false)
    }
  }

  return (
    <section aria-label="Ferramentas do sistema">
      <h2 className="h4 text-white mb-3">🧰 Ferramentas do Sistema</h2>

      <div className="row g-3 mb-3">
        <article className="col-12 md:col-6 lg:col-3">
          <div className="card text-center h-100 p-3 d-flex flex-column justify-content-between">
            <div>
              <div className="fs-2" aria-hidden="true">🧹</div>
              <h3 className="h6 text-white mt-2">Limpeza de Inativos</h3>
              <p className="text-muted small">Remove jogadores desconectados e desativa salas vazias</p>
            </div>
            <button type="button" className="btn btn-danger btn-sm" disabled={busy} onClick={handleCleanup}>
              Executar Limpeza
            </button>
          </div>
        </article>

        <article className="col-12 md:col-6 lg:col-3">
          <div className="card text-center h-100 p-3 d-flex flex-column justify-content-between">
            <div>
              <div className="fs-2" aria-hidden="true">⏱️</div>
              <h3 className="h6 text-white mt-2">Partidas Paradas</h3>
              <p className="text-muted small">Finaliza partidas paradas há mais de 2h salvando pontos</p>
            </div>
            <button type="button" className="btn btn-primary btn-sm" disabled={busy} onClick={handleAutoEndStale}>
              Encerrar Paradas
            </button>
          </div>
        </article>

        <article className="col-12 md:col-6 lg:col-3">
          <div className="card text-center h-100 p-3 d-flex flex-column justify-content-between">
            <div>
              <div className="fs-2" aria-hidden="true">🧪</div>
              <h3 className="h6 text-white mt-2">Diagnóstico Geral</h3>
              <p className="text-muted small">Inspeciona estatísticas de salas, jogadores e combates</p>
            </div>
            <button type="button" className="btn btn-warning btn-sm" disabled={busy} onClick={handleTestSystem}>
              Diagnosticar
            </button>
          </div>
        </article>

        <article className="col-12 md:col-6 lg:col-3">
          <div className="card text-center h-100 p-3 d-flex flex-column justify-content-between">
            <div>
              <div className="fs-2" aria-hidden="true">🔍</div>
              <h3 className="h6 text-white mt-2">Inspecionar Salas</h3>
              <p className="text-muted small">Verifica tempo de vida e elegibilidade de limpeza</p>
            </div>
            <button type="button" className="btn btn-info btn-sm" disabled={busy} onClick={handleDebugRooms}>
              Inspecionar
            </button>
          </div>
        </article>
      </div>

      {result && (
        <section className="card" aria-label="Resultado da ferramenta">
          <header className="card-header d-flex justify-content-between align-items-center">
            <h3 className="h6 text-white mb-0">📋 Resultado da Ferramenta</h3>
            <button
              type="button"
              className="btn btn-sm btn-outline-secondary py-0 px-2"
              aria-label="Fechar resultado"
              onClick={() => setResult(null)}
            >
              ✕
            </button>
          </header>
          <div className="card-body">
            {result.type === "cleanup" && (
              <div className="alert alert-success mb-0">
                ✅ Limpeza concluída! Jogadores removidos: <strong>{result.data?.players_deleted ?? 0}</strong> •
                Salas desativadas: <strong>{result.data?.rooms_deleted ?? 0}</strong>
              </div>
            )}

            {result.type === "stale" && (
              <div className="alert alert-info mb-0">
                ⏱️ Verificação concluída! Partidas encerradas automaticamente:{" "}
                <strong>{result.data?.matches_ended ?? 0}</strong>
              </div>
            )}

            {result.type === "diagnostic" && (
              <div className={`alert ${result.data?.test_passed !== false ? "alert-success" : "alert-warning"} mb-0`}>
                <strong>{result.data?.test_passed !== false ? "✅ SISTEMA OPERACIONAL" : "⚠️ ATENÇÃO"}</strong>
                <pre className="mt-2 mb-0 small text-light" style={{ maxHeight: "320px", overflow: "auto" }}>
                  {JSON.stringify(result.data, null, 2)}
                </pre>
              </div>
            )}

            {result.type === "rooms" && (
              result.data.length === 0 ? (
                <p className="text-muted mb-0">Nenhuma sala registrada no momento.</p>
              ) : (
                <div className="table-responsive">
                  <table className="table table-dark table-sm mb-0">
                    <thead>
                      <tr>
                        <th>Código</th>
                        <th>Nome</th>
                        <th>Jogadores</th>
                        <th>Conectados</th>
                        <th>Status</th>
                        <th>Diagnóstico</th>
                      </tr>
                    </thead>
                    <tbody>
                      {result.data.map((r) => (
                        <tr key={r.room_id || r.id} className={r.should_be_deleted ? "table-danger" : ""}>
                          <td>
                            <code>{r.room_id || r.id}</code>
                          </td>
                          <td>{r.room_name || r.name || "N/A"}</td>
                          <td>{r.players_count ?? 0}</td>
                          <td>{r.connected_players_count ?? r.connected_players ?? 0}</td>
                          <td>{r.should_be_deleted ? "🗑️ Elegível p/ Limpeza" : "✅ Saudável"}</td>
                          <td>
                            <small>{r.deletion_reason || ""}</small>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )
            )}
          </div>
        </section>
      )}
    </section>
  )
}