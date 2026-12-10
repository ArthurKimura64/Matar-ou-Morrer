import React, { useState, useEffect, useCallback } from "react"
import { adminService, formatAdminDate } from "../../services/adminService"

const AdminRoomsTab = ({ showToast, requestConfirm, onOpenUser }) => {
  const [rooms, setRooms] = useState([])
  const [total, setTotal] = useState(0)
  const [includeInactive, setIncludeInactive] = useState(false)
  const [loading, setLoading] = useState(true)

  const [selectedRoomId, setSelectedRoomId] = useState(null)
  const [roomDetail, setRoomDetail] = useState(null)
  const [loadingDetail, setLoadingDetail] = useState(false)

  const loadRooms = useCallback(async () => {
    setLoading(true)
    try {
      const data = await adminService.listRooms({ includeInactive, limit: 100 })
      setRooms(data?.rooms || [])
      setTotal(data?.total || 0)
    } catch (err) {
      showToast(`Erro ao carregar salas: ${err.message}`, "error")
    } finally {
      setLoading(false)
    }
  }, [includeInactive, showToast])

  useEffect(() => {
    loadRooms()
  }, [loadRooms])

  const openRoomDetail = useCallback(
    async (roomId) => {
      setSelectedRoomId(roomId)
      setLoadingDetail(true)
      try {
        const data = await adminService.getRoomDetail(roomId)
        setRoomDetail(data)
      } catch (err) {
        showToast(`Erro ao carregar sala: ${err.message}`, "error")
        setSelectedRoomId(null)
        setRoomDetail(null)
      } finally {
        setLoadingDetail(false)
      }
    },
    [showToast]
  )

  const handleForceEndMatch = (roomId, roomName) => {
    requestConfirm({
      title: "⏹️ Forçar Fim da Partida",
      message: `Forçar encerramento da partida na sala "${roomName}"? Nenhum histórico será salvo.`,
      confirmLabel: "Forçar Encerramento",
      confirmVariant: "warning",
      onConfirm: async () => {
        try {
          await adminService.forceEndMatch(roomId)
          showToast(`Partida encerrada em "${roomName}".`, "success")
          if (selectedRoomId === roomId) openRoomDetail(roomId)
          else loadRooms()
        } catch (err) {
          showToast(err.message, "error")
        }
      }
    })
  }

  const handleDeleteRoom = (roomId, roomName) => {
    requestConfirm({
      title: "🗑️ Deletar Sala",
      message: `Deletar permanentemente a sala "${roomName}" (${roomId}) e desconectar seus jogadores?`,
      confirmLabel: "Deletar Sala",
      confirmVariant: "danger",
      onConfirm: async () => {
        try {
          await adminService.deleteRoom(roomId)
          showToast(`Sala "${roomName}" deletada.`, "success")
          if (selectedRoomId === roomId) {
            setSelectedRoomId(null)
            setRoomDetail(null)
          }
          loadRooms()
        } catch (err) {
          showToast(err.message, "error")
        }
      }
    })
  }

  const handleClearCombats = (roomId) => {
    requestConfirm({
      title: "⚔️ Limpar Combates Travados",
      message: "Remover todos os combates ativos ou pendentes desta sala?",
      confirmLabel: "Limpar Combates",
      confirmVariant: "warning",
      onConfirm: async () => {
        try {
          const res = await adminService.clearRoomCombats(roomId)
          showToast(`Combates removidos: ${res?.combats_removed || 0}`, "success")
        } catch (err) {
          showToast(err.message, "error")
        }
      }
    })
  }

  const handleSetMaster = (roomId, playerId, playerName) => {
    requestConfirm({
      title: "👑 Alterar Anfitrião",
      message: `Tornar "${playerName}" o novo Anfitrião desta sala?`,
      confirmLabel: "Definir Anfitrião",
      confirmVariant: "warning",
      onConfirm: async () => {
        try {
          await adminService.setRoomMaster(roomId, playerId)
          showToast(`"${playerName}" agora é o Anfitrião da sala!`, "success")
          openRoomDetail(roomId)
        } catch (err) {
          showToast(err.message, "error")
        }
      }
    })
  }

  const handleKickPlayer = (roomId, playerId, playerName) => {
    requestConfirm({
      title: "👢 Expulsar Jogador",
      message: `Expulsar "${playerName}" desta sala?`,
      confirmLabel: "Expulsar",
      confirmVariant: "danger",
      onConfirm: async () => {
        try {
          await adminService.kickFromRoom(roomId, playerId)
          showToast(`"${playerName}" expulso da sala.`, "success")
          openRoomDetail(roomId)
        } catch (err) {
          showToast(err.message, "error")
        }
      }
    })
  }

  // Visão detalhada de uma sala
  if (selectedRoomId) {
    const r = roomDetail?.room
    const players = roomDetail?.players || []

    return (
      <section aria-label="Detalhes da sala">
        <button
          type="button"
          className="btn btn-sm btn-outline-light mb-3"
          onClick={() => {
            setSelectedRoomId(null)
            setRoomDetail(null)
          }}
        >
          ← Voltar à lista de salas
        </button>

        {loadingDetail || !r ?
          <div className="text-center py-5 text-muted">
            <div className="spinner-border spinner-border-sm text-primary me-2" role="status" />
            Carregando sala...
          </div>
        : <>
            <article className="card mb-3">
              <header className="card-header d-flex justify-content-between align-items-center flex-wrap gap-2">
                <div>
                  <h2 className="h5 text-white mb-0">{r.name || "—"}</h2>
                  <small className="text-muted">Código: {r.id}</small>
                </div>
                <div className="d-flex gap-2 flex-wrap">
                  <button type="button" className="btn btn-sm btn-outline-info" onClick={() => handleClearCombats(r.id)}>
                    ⚔️ Limpar Combates
                  </button>
                  {r.match_status && (
                    <button type="button" className="btn btn-sm btn-outline-warning" onClick={() => handleForceEndMatch(r.id, r.name)}>
                      ⏹️ Forçar Fim da Partida
                    </button>
                  )}
                  <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => handleDeleteRoom(r.id, r.name)}>
                    🗑️ Deletar Sala
                  </button>
                </div>
              </header>

              <div className="card-body">
                <div className="row g-3 text-center">
                  <div className="col-6 md:col-3">
                    <small className="text-muted d-block">Anfitrião</small>
                    <strong className="text-light">{r.master_name || "—"}</strong>
                  </div>
                  <div className="col-6 md:col-3">
                    <small className="text-muted d-block">Status</small>
                    {r.match_status ?
                      <span className="badge bg-warning text-dark">Em Partida</span>
                    : r.is_active ?
                      <span className="badge bg-success">Ativa</span>
                    : <span className="badge bg-secondary">Inativa</span>}
                  </div>
                  <div className="col-6 md:col-3">
                    <small className="text-muted d-block">Criada em</small>
                    <time className="text-light small" dateTime={r.created_at}>
                      {formatAdminDate(r.created_at)}
                    </time>
                  </div>
                  <div className="col-6 md:col-3">
                    <small className="text-muted d-block">Última atividade</small>
                    <time className="text-light small" dateTime={r.last_activity}>
                      {formatAdminDate(r.last_activity)}
                    </time>
                  </div>
                </div>
              </div>
            </article>

            <section className="card" aria-label="Jogadores na sala">
              <header className="card-header">
                <h3 className="h6 text-white mb-0">👥 Jogadores na Sala ({players.length})</h3>
              </header>
              <div className="card-body p-0">
                <div className="table-responsive">
                  <table className="table table-dark table-hover table-sm mb-0">
                    <thead>
                      <tr>
                        <th className="ps-3">Nome</th>
                        <th>Conta</th>
                        <th>Personagem</th>
                        <th>Status</th>
                        <th>Conectado</th>
                        <th>Entrou em</th>
                        <th className="pe-3">Ações</th>
                      </tr>
                    </thead>
                    <tbody>
                      {players.length === 0 ?
                        <tr>
                          <td colSpan={7} className="text-center text-muted py-4">
                            Nenhum jogador nesta sala.
                          </td>
                        </tr>
                      : players.map((p) => (
                          <tr key={p.id}>
                            <td className="ps-3">{p.name}</td>
                            <td>
                              {p.display_name ?
                                <>
                                  {p.display_name}
                                  {p.banned_at && <span className="badge bg-danger ms-1">Banido</span>}
                                </>
                              : <span className="text-muted">Sem conta</span>}
                            </td>
                            <td>{p.character_name || "—"}</td>
                            <td>
                              {p.status === "ready" || p.status === "playing" ?
                                <span className="badge bg-primary">Pronto</span>
                              : p.status === "creating" ?
                                <span className="badge bg-info text-dark">Criando</span>
                              : <span className="badge bg-secondary">Selecionando</span>}
                            </td>
                            <td>
                              {p.is_connected ?
                                <span className="badge bg-success">🟢 Sim</span>
                              : <span className="badge bg-secondary">🔴 Não</span>}
                            </td>
                            <td>
                              <time className="small" dateTime={p.joined_at}>
                                {formatAdminDate(p.joined_at)}
                              </time>
                            </td>
                            <td className="pe-3">
                              <div className="d-flex gap-1">
                                <button
                                  type="button"
                                  className="btn btn-sm btn-outline-warning py-0 px-2"
                                  title="Tornar Anfitrião"
                                  onClick={() => handleSetMaster(r.id, p.id, p.name)}
                                >
                                  👑
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-sm btn-outline-danger py-0 px-2"
                                  title="Expulsar da sala"
                                  onClick={() => handleKickPlayer(r.id, p.id, p.name)}
                                >
                                  👢
                                </button>
                                {p.user_id && onOpenUser && (
                                  <button
                                    type="button"
                                    className="btn btn-sm btn-outline-primary py-0 px-2"
                                    title="Abrir conta do jogador"
                                    onClick={() => onOpenUser(p.user_id)}
                                  >
                                    👁️
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))
                      }
                    </tbody>
                  </table>
                </div>
              </div>
            </section>
          </>
        }
      </section>
    )
  }

  // Lista geral de salas
  return (
    <section aria-label="Lista de salas">
      <header className="d-flex justify-content-between align-items-center mb-3 flex-wrap gap-2">
        <h2 className="h4 text-white mb-0">
          🚪 Salas <span className="badge bg-secondary">{total}</span>
        </h2>
        <div className="d-flex gap-3 align-items-center">
          <div className="form-check form-switch m-0">
            <input
              id="admin-show-inactive-rooms"
              className="form-check-input"
              type="checkbox"
              checked={includeInactive}
              onChange={(e) => setIncludeInactive(e.target.checked)}
            />
            <label className="form-check-label text-light small" htmlFor="admin-show-inactive-rooms">
              Mostrar inativas
            </label>
          </div>
          <button type="button" className="btn btn-sm btn-outline-light" disabled={loading} onClick={loadRooms}>
            🔄
          </button>
        </div>
      </header>

      <div className="card">
        <div className="card-body p-0">
          <div className="table-responsive">
            <table className="table table-dark table-hover align-middle mb-0">
              <thead>
                <tr>
                  <th className="ps-3">ID</th>
                  <th>Nome</th>
                  <th>Anfitrião</th>
                  <th>Jogadores</th>
                  <th>Status</th>
                  <th>Criada em</th>
                  <th className="pe-3">Ações</th>
                </tr>
              </thead>
              <tbody>
                {loading ?
                  <tr>
                    <td colSpan={7} className="text-center text-muted py-4">
                      Carregando salas...
                    </td>
                  </tr>
                : rooms.length === 0 ?
                  <tr>
                    <td colSpan={7} className="text-center text-muted py-4">
                      Nenhuma sala encontrada.
                    </td>
                  </tr>
                : rooms.map((r) => (
                    <tr key={r.id} style={{ cursor: "pointer" }} onClick={() => openRoomDetail(r.id)}>
                      <td className="ps-3">
                        <code className="text-info">{r.id}</code>
                      </td>
                      <td>
                        <button
                          type="button"
                          className="btn btn-link p-0 text-start text-white fw-bold text-decoration-none"
                          onClick={(e) => {
                            e.stopPropagation()
                            openRoomDetail(r.id)
                          }}
                        >
                          {r.name}
                        </button>
                      </td>
                      <td>{r.master_name || "—"}</td>
                      <td>
                        <span className="badge bg-info text-dark">{r.connected_players || 0}</span>
                        <small className="text-muted">/{r.total_players || 0}</small>
                      </td>
                      <td>
                        {r.match_status ?
                          <span className="badge bg-warning text-dark">Em Partida</span>
                        : r.is_active ?
                          <span className="badge bg-success">Ativa</span>
                        : <span className="badge bg-secondary">Inativa</span>}
                      </td>
                      <td>
                        <time className="small" dateTime={r.created_at}>
                          {formatAdminDate(r.created_at)}
                        </time>
                      </td>
                      <td className="pe-3" onClick={(e) => e.stopPropagation()}>
                        <div className="d-flex gap-1">
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-primary py-0 px-2"
                            title="Gerenciar sala"
                            onClick={() => openRoomDetail(r.id)}
                          >
                            👁️
                          </button>
                          {r.match_status && (
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-warning py-0 px-2"
                              title="Forçar fim da partida"
                              onClick={() => handleForceEndMatch(r.id, r.name)}
                            >
                              ⏹️
                            </button>
                          )}
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-danger py-0 px-2"
                            title="Deletar sala"
                            onClick={() => handleDeleteRoom(r.id, r.name)}
                          >
                            🗑️
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                }
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  )
}

export default AdminRoomsTab
