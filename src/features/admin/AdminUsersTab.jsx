import React, { useState, useEffect, useCallback, useRef } from "react"
import { adminService, formatAdminDate, toDatetimeLocalValue } from "../../services/adminService"
import BaseModal from "../../components/BaseModal"

const EMPTY_NEW_MATCH = () => ({
  existingId: "",
  roomName: "Matar ou Morrer",
  characterName: "",
  totalPlayers: 4,
  survivalPoints: 0,
  kills: 0,
  eliminationOrder: "",
  killedBy: "",
  endedAt: toDatetimeLocalValue(),
  isWinner: false
})

const AdminUsersTab = ({ showToast, requestConfirm, characterNames = [], initialUserId = null, onClearInitialUser = null }) => {
  const [users, setUsers] = useState([])
  const [total, setTotal] = useState(0)
  const [search, setSearch] = useState("")
  const [bannedOnly, setBannedOnly] = useState(false)
  const [loading, setLoading] = useState(true)

  // Criar conta
  const [showCreateForm, setShowCreateForm] = useState(false)
  const [newUser, setNewUser] = useState({ displayName: "", email: "", password: "" })
  const [creatingUser, setCreatingUser] = useState(false)

  // Detalhe do usuário
  const [selectedUserId, setSelectedUserId] = useState(null)
  const [detail, setDetail] = useState(null)
  const [loadingDetail, setLoadingDetail] = useState(false)
  const [editDisplayName, setEditDisplayName] = useState("")
  const [editStats, setEditStats] = useState({
    total_matches: 0,
    total_wins: 0,
    total_eliminations: 0,
    total_survival_points: 0,
    composite_score: 0
  })

  // Criar / Editar partida do usuário
  const [showCreateMatch, setShowCreateMatch] = useState(false)
  const [newMatch, setNewMatch] = useState(EMPTY_NEW_MATCH)
  const [editMatch, setEditMatch] = useState(null)

  // Modais de Banimento e Senha
  const [banTarget, setBanTarget] = useState(null)
  const [banReason, setBanReason] = useState("Violação das regras")
  const [passTarget, setPassTarget] = useState(null)
  const [newPassword, setNewPassword] = useState("")
  const [savingAction, setSavingAction] = useState(false)

  const loadUsers = useCallback(async () => {
    setLoading(true)
    try {
      const data = await adminService.listUsers({
        search: search.trim() || null,
        bannedOnly,
        limit: 200
      })
      setUsers(data?.users || [])
      setTotal(data?.total || 0)
    } catch (err) {
      showToast(`Erro ao carregar usuários: ${err.message}`, "error")
    } finally {
      setLoading(false)
    }
  }, [search, bannedOnly, showToast])

  const prevSearchRef = useRef(search)

  useEffect(() => {
    const searchChanged = prevSearchRef.current !== search
    prevSearchRef.current = search

    if (!searchChanged) {
      loadUsers()
      return
    }

    const timer = setTimeout(loadUsers, 300)
    return () => clearTimeout(timer)
  }, [search, loadUsers])

  const openUserDetail = useCallback(
    async (userId) => {
      setSelectedUserId(userId)
      setLoadingDetail(true)
      setShowCreateMatch(false)
      try {
        const data = await adminService.getUserDetails(userId)
        setDetail(data)
        setEditDisplayName(data?.profile?.display_name || "")
        setEditStats({
          total_matches: data?.stats?.total_matches || 0,
          total_wins: data?.stats?.total_wins || 0,
          total_eliminations: data?.stats?.total_eliminations || 0,
          total_survival_points: data?.stats?.total_survival_points || 0,
          composite_score: data?.stats?.composite_score || 0
        })
      } catch (err) {
        showToast(`Erro ao carregar detalhes: ${err.message}`, "error")
        setSelectedUserId(null)
        setDetail(null)
      } finally {
        setLoadingDetail(false)
      }
    },
    [showToast]
  )

  useEffect(() => {
    if (initialUserId) {
      openUserDetail(initialUserId)
      onClearInitialUser?.()
    }
  }, [initialUserId, openUserDetail, onClearInitialUser])

  const refreshCurrentView = () => {
    if (selectedUserId) openUserDetail(selectedUserId)
    else loadUsers()
  }

  const handleCreateUser = async (e) => {
    e.preventDefault()
    setCreatingUser(true)
    try {
      await adminService.createUser(newUser)
      showToast("Conta criada com sucesso!", "success")
      setShowCreateForm(false)
      setNewUser({ displayName: "", email: "", password: "" })
      loadUsers()
    } catch (err) {
      showToast(err.message, "error")
    } finally {
      setCreatingUser(false)
    }
  }

  const handleConfirmBan = async () => {
    if (!banTarget) return
    setSavingAction(true)
    try {
      await adminService.banUser(banTarget.id, banReason)
      showToast(`Usuário "${banTarget.name}" banido.`, "success")
      setBanTarget(null)
      refreshCurrentView()
    } catch (err) {
      showToast(err.message, "error")
    } finally {
      setSavingAction(false)
    }
  }

  const handleUnban = (id, name) => {
    requestConfirm({
      title: "✅ Desbanir Usuário",
      message: `Remover o banimento de "${name}"?`,
      confirmLabel: "Desbanir",
      confirmVariant: "success",
      onConfirm: async () => {
        try {
          await adminService.unbanUser(id)
          showToast(`"${name}" desbanido.`, "success")
          refreshCurrentView()
        } catch (err) {
          showToast(err.message, "error")
        }
      }
    })
  }

  const handleConfirmPassword = async () => {
    if (!passTarget || newPassword.length < 6) {
      showToast("A senha deve ter no mínimo 6 caracteres.", "warning")
      return
    }
    setSavingAction(true)
    try {
      await adminService.changeUserPassword({ userId: passTarget.id, newPassword })
      showToast("Senha alterada com sucesso!", "success")
      setPassTarget(null)
      setNewPassword("")
    } catch (err) {
      showToast(err.message, "error")
    } finally {
      setSavingAction(false)
    }
  }

  const handleResetStats = (id, name) => {
    requestConfirm({
      title: "🧹 Zerar Estatísticas",
      message: `Zerar todas as estatísticas de "${name}"?`,
      confirmLabel: "Zerar Stats",
      confirmVariant: "warning",
      onConfirm: async () => {
        try {
          await adminService.resetUserStats(id)
          showToast(`Stats de "${name}" zeradas.`, "success")
          refreshCurrentView()
        } catch (err) {
          showToast(err.message, "error")
        }
      }
    })
  }

  const handleDeleteUser = (id, name) => {
    requestConfirm({
      title: "🗑️ Deletar Conta",
      message: `ATENÇÃO: Deletar permanentemente a conta "${name}"? Esta ação não pode ser desfeita.`,
      confirmLabel: "Deletar Conta",
      confirmVariant: "danger",
      onConfirm: async () => {
        try {
          await adminService.deleteUser(id)
          showToast(`Conta "${name}" deletada.`, "success")
          if (selectedUserId === id) {
            setSelectedUserId(null)
            setDetail(null)
          }
          loadUsers()
        } catch (err) {
          showToast(err.message, "error")
        }
      }
    })
  }

  const handleSaveManualStats = async () => {
    if (!selectedUserId) return
    setSavingAction(true)
    try {
      await adminService.updateUserStats({
        p_user_id: selectedUserId,
        p_total_matches: parseInt(editStats.total_matches, 10) || 0,
        p_total_wins: parseInt(editStats.total_wins, 10) || 0,
        p_total_eliminations: parseInt(editStats.total_eliminations, 10) || 0,
        p_total_survival_points: parseInt(editStats.total_survival_points, 10) || 0,
        p_composite_score: parseFloat(editStats.composite_score) || 0
      })
      showToast("Estatísticas atualizadas manualmente!", "success")
      openUserDetail(selectedUserId)
    } catch (err) {
      showToast(err.message, "error")
    } finally {
      setSavingAction(false)
    }
  }

  const handleRecalculateStats = async () => {
    if (!selectedUserId) return
    setSavingAction(true)
    try {
      await adminService.recalculateUserStats(selectedUserId)
      showToast("Estatísticas sincronizadas com o histórico!", "success")
      openUserDetail(selectedUserId)
    } catch (err) {
      showToast(err.message, "error")
    } finally {
      setSavingAction(false)
    }
  }

  const handleSaveProfileName = async (e) => {
    e.preventDefault()
    if (!selectedUserId || !editDisplayName.trim()) return
    setSavingAction(true)
    try {
      await adminService.updateUserProfile(selectedUserId, editDisplayName.trim())
      showToast("Nome atualizado!", "success")
      openUserDetail(selectedUserId)
    } catch (err) {
      showToast(err.message, "error")
    } finally {
      setSavingAction(false)
    }
  }

  const handleCreateMatch = async (e) => {
    e.preventDefault()
    if (!selectedUserId) return
    setSavingAction(true)
    try {
      const res = await adminService.createMatch({
        p_user_id: selectedUserId,
        p_room_name: newMatch.roomName.trim() || "Matar ou Morrer",
        p_character_name: newMatch.characterName.trim() || null,
        p_is_winner: Boolean(newMatch.isWinner),
        p_elimination_order: !newMatch.isWinner && newMatch.eliminationOrder !== "" ? parseInt(newMatch.eliminationOrder, 10) : null,
        p_killed_by: newMatch.killedBy.trim() || null,
        p_survival_points: parseInt(newMatch.survivalPoints, 10) || 0,
        p_eliminations: parseInt(newMatch.kills, 10) || 0,
        p_total_players: parseInt(newMatch.totalPlayers, 10) || 2,
        p_ended_at: newMatch.endedAt ? new Date(newMatch.endedAt).toISOString() : new Date().toISOString(),
        p_match_id: newMatch.existingId.trim() || null
      })
      showToast("Partida registrada e estatísticas atualizadas!", "success")
      setNewMatch((prev) => ({ ...prev, existingId: res?.match_id || prev.existingId }))
      openUserDetail(selectedUserId)
    } catch (err) {
      showToast(err.message, "error")
    } finally {
      setSavingAction(false)
    }
  }

  const handleSaveEditMatch = async () => {
    if (!selectedUserId || !editMatch?.match_id) return
    setSavingAction(true)
    try {
      await adminService.updateMatchParticipant({
        p_match_id: editMatch.match_id,
        p_user_id: selectedUserId,
        p_room_name: editMatch.room_name.trim() || null,
        p_character_name: editMatch.character_name.trim() || null,
        p_is_winner: Boolean(editMatch.is_winner),
        p_elimination_order: !editMatch.is_winner && editMatch.elimination_order !== "" ? parseInt(editMatch.elimination_order, 10) : null,
        p_killed_by: editMatch.killed_by_player_name.trim() || null,
        p_survival_points: parseInt(editMatch.survival_points, 10) || 0,
        p_eliminations: parseInt(editMatch.eliminations_made, 10) || 0,
        p_total_players: parseInt(editMatch.total_players, 10) || null,
        p_ended_at: editMatch.ended_at ? new Date(editMatch.ended_at).toISOString() : null
      })
      showToast("Partida atualizada e estatísticas recalculadas!", "success")
      setEditMatch(null)
      openUserDetail(selectedUserId)
    } catch (err) {
      showToast(err.message, "error")
    } finally {
      setSavingAction(false)
    }
  }

  const handleRemoveParticipant = (matchId, roomName) => {
    requestConfirm({
      title: "👤➖ Remover Participação",
      message: `Remover apenas a participação deste jogador na partida "${roomName}"? As estatísticas serão recalculadas.`,
      confirmLabel: "Remover",
      confirmVariant: "warning",
      onConfirm: async () => {
        try {
          await adminService.deleteMatchParticipant(matchId, selectedUserId)
          showToast("Participação removida!", "success")
          openUserDetail(selectedUserId)
        } catch (err) {
          showToast(err.message, "error")
        }
      }
    })
  }

  const handleDeleteMatch = (matchId, roomName) => {
    requestConfirm({
      title: "🗑️ Apagar Partida",
      message: `Remover a partida "${roomName}" do histórico de TODOS os participantes?`,
      confirmLabel: "Apagar Partida",
      confirmVariant: "danger",
      onConfirm: async () => {
        try {
          await adminService.deleteMatch(matchId)
          showToast("Partida removida!", "success")
          openUserDetail(selectedUserId)
        } catch (err) {
          showToast(err.message, "error")
        }
      }
    })
  }

  const handleCopyMatchId = (matchId) => {
    navigator.clipboard
      ?.writeText(matchId)
      .then(() => showToast(`ID copiado: ${matchId.slice(0, 8)}…`, "info"))
      .catch(() => showToast(`ID: ${matchId}`, "info"))
  }

  // ==================== VISÃO DETALHADA DO USUÁRIO ====================
  const renderUserDetail = () => {
    const p = detail?.profile
    const s = detail?.stats
    const matches = detail?.matches || []

    return (
      <section aria-label="Detalhes do usuário">
        <button
          type="button"
          className="btn btn-sm btn-outline-light mb-3"
          onClick={() => {
            setSelectedUserId(null)
            setDetail(null)
          }}
        >
          ← Voltar à lista de usuários
        </button>

        {loadingDetail || !p ?
          <div className="text-center py-5 text-muted">
            <div className="spinner-border spinner-border-sm text-primary me-2" role="status" />
            Carregando detalhes...
          </div>
        : <>
            <article className="card mb-3">
              <header className="card-header d-flex justify-content-between align-items-center flex-wrap gap-2">
                <div>
                  <h2 className="h5 text-white mb-0">
                    {p.display_name || "—"}
                    {p.is_admin && <span className="badge bg-warning text-dark ms-2">👑 Admin</span>}
                  </h2>
                  <small className="text-muted">ID: {p.id}</small>
                </div>

                {!p.is_admin && (
                  <div className="d-flex gap-2 flex-wrap">
                    {p.banned_at ?
                      <button type="button" className="btn btn-sm btn-outline-success" onClick={() => handleUnban(p.id, p.display_name)}>
                        ✅ Desbanir
                      </button>
                    : <button
                        type="button"
                        className="btn btn-sm btn-outline-warning"
                        onClick={() => {
                          setBanReason("Violação das regras")
                          setBanTarget({ id: p.id, name: p.display_name })
                        }}
                      >
                        🚫 Banir
                      </button>
                    }
                    <button
                      type="button"
                      className="btn btn-sm btn-outline-secondary"
                      onClick={() => {
                        setNewPassword("")
                        setPassTarget({ id: p.id, name: p.display_name })
                      }}
                    >
                      🔑 Mudar Senha
                    </button>
                    <button type="button" className="btn btn-sm btn-outline-warning" onClick={() => handleResetStats(p.id, p.display_name)}>
                      🧹 Zerar Stats
                    </button>
                    <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => handleDeleteUser(p.id, p.display_name)}>
                      🗑️ Deletar Conta
                    </button>
                  </div>
                )}
              </header>

              <div className="card-body">
                <div className="row g-3 text-center mb-4">
                  <div className="col-6 md:col-2">
                    <small className="text-muted d-block">Criado em</small>
                    <time className="text-light small" dateTime={p.created_at}>
                      {formatAdminDate(p.created_at)}
                    </time>
                  </div>
                  <div className="col-6 md:col-2">
                    <small className="text-muted d-block">Status</small>
                    {p.banned_at ?
                      <span className="badge bg-danger">Banido</span>
                    : <span className="badge bg-success">Ativo</span>}
                  </div>
                  <div className="col-6 md:col-3">
                    <small className="text-muted d-block">Motivo do Ban</small>
                    <span className="text-light small">{p.ban_reason || "—"}</span>
                  </div>
                  <div className="col-6 md:col-3">
                    <small className="text-muted d-block">Personagem Favorito</small>
                    <span className="text-light small">{s?.favorite_character || "—"}</span>
                  </div>
                  <div className="col-6 md:col-2">
                    <small className="text-muted d-block">Win Rate</small>
                    <strong className="text-light">{s?.win_rate || 0}%</strong>
                  </div>
                </div>

                {/* Estatísticas */}
                <div className="d-flex justify-content-between align-items-center mb-2 flex-wrap gap-2">
                  <h3 className="h6 text-white mb-0">📊 Estatísticas do Jogador</h3>
                  <div className="d-flex gap-2 flex-wrap">
                    <button type="button" className="btn btn-sm btn-outline-info" disabled={savingAction} onClick={handleRecalculateStats}>
                      🔄 Recalcular pelo Histórico
                    </button>
                    <button type="button" className="btn btn-sm btn-outline-secondary" disabled={savingAction} onClick={handleSaveManualStats}>
                      💾 Sobrescrever Manualmente
                    </button>
                  </div>
                </div>

                <div className="alert alert-warning py-1 px-2 mb-3 small">
                  ⚠️ Alterações manuais são recalculadas automaticamente quando uma partida do jogador é criada ou editada.
                </div>

                <div className="row g-2 mb-4">
                  {[
                    { key: "total_matches", label: "Partidas", step: 1 },
                    { key: "total_wins", label: "Vitórias", step: 1 },
                    { key: "total_eliminations", label: "Eliminações", step: 1 },
                    { key: "total_survival_points", label: "Pts Sobrev.", step: 1 },
                    { key: "composite_score", label: "Score", step: 0.01 }
                  ].map((field) => (
                    <div key={field.key} className="col-6 md:col-2 text-center">
                      <label className="text-muted small d-block mb-1">{field.label}</label>
                      <input
                        type="number"
                        step={field.step}
                        min="0"
                        className="form-control form-control-sm text-center"
                        value={editStats[field.key]}
                        onChange={(e) => setEditStats((prev) => ({ ...prev, [field.key]: e.target.value }))}
                      />
                    </div>
                  ))}
                </div>

                <form onSubmit={handleSaveProfileName} className="d-flex gap-2 align-items-end flex-wrap">
                  <div>
                    <label htmlFor="admin-edit-display-name" className="text-muted small d-block mb-1">
                      ✏️ Nome de Exibição
                    </label>
                    <input
                      id="admin-edit-display-name"
                      type="text"
                      className="form-control form-control-sm"
                      style={{ width: "260px" }}
                      value={editDisplayName}
                      onChange={(e) => setEditDisplayName(e.target.value)}
                      minLength={2}
                      maxLength={50}
                      required
                    />
                  </div>
                  <button type="submit" className="btn btn-sm btn-primary" disabled={savingAction}>
                    💾 Salvar Nome
                  </button>
                </form>
              </div>
            </article>

            {/* Histórico de Partidas do Jogador */}
            <section className="card" aria-label="Histórico de partidas do jogador">
              <header className="card-header d-flex justify-content-between align-items-center flex-wrap gap-2">
                <h3 className="h6 text-white mb-0">🎮 Histórico de Partidas ({matches.length})</h3>
                <button
                  type="button"
                  className="btn btn-sm btn-success"
                  onClick={() => {
                    setNewMatch(EMPTY_NEW_MATCH())
                    setShowCreateMatch((prev) => !prev)
                  }}
                >
                  ➕ Adicionar Partida
                </button>
              </header>

              <div className="card-body">
                {showCreateMatch && (
                  <form onSubmit={handleCreateMatch} className="p-3 mb-3 rounded border border-secondary bg-dark">
                    <div className="row g-2 mb-2">
                      <div className="col-12 md:col-4">
                        <label className="text-muted small d-block">ID de Partida Existente (opcional)</label>
                        <input
                          type="text"
                          className="form-control form-control-sm"
                          placeholder="Vazio = criar nova"
                          value={newMatch.existingId}
                          onChange={(e) => setNewMatch((m) => ({ ...m, existingId: e.target.value }))}
                        />
                      </div>
                      <div className="col-12 md:col-4">
                        <label className="text-muted small d-block">Nome da Sala</label>
                        <input
                          type="text"
                          className="form-control form-control-sm"
                          value={newMatch.roomName}
                          onChange={(e) => setNewMatch((m) => ({ ...m, roomName: e.target.value }))}
                          required
                        />
                      </div>
                      <div className="col-12 md:col-4">
                        <label className="text-muted small d-block">Personagem</label>
                        <select
                          className="form-select form-select-sm"
                          value={newMatch.characterName}
                          onChange={(e) => setNewMatch((m) => ({ ...m, characterName: e.target.value }))}
                        >
                          <option value="">— Selecionar —</option>
                          {characterNames.map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="row g-2 mb-3">
                      <div className="col-6 md:col-2">
                        <label htmlFor="admin-new-match-players" className="text-muted small d-block">
                          Jogadores
                        </label>
                        <input
                          id="admin-new-match-players"
                          type="number"
                          className="form-control form-control-sm"
                          min={1}
                          max={30}
                          value={newMatch.totalPlayers}
                          onChange={(e) => setNewMatch((m) => ({ ...m, totalPlayers: e.target.value }))}
                        />
                      </div>
                      <div className="col-6 md:col-2">
                        <label htmlFor="admin-new-match-survival" className="text-muted small d-block">
                          Pts Sobrev.
                        </label>
                        <input
                          id="admin-new-match-survival"
                          type="number"
                          className="form-control form-control-sm"
                          min={0}
                          value={newMatch.survivalPoints}
                          onChange={(e) => setNewMatch((m) => ({ ...m, survivalPoints: e.target.value }))}
                        />
                      </div>
                      <div className="col-6 md:col-2">
                        <label htmlFor="admin-new-match-kills" className="text-muted small d-block">
                          Kills
                        </label>
                        <input
                          id="admin-new-match-kills"
                          type="number"
                          className="form-control form-control-sm"
                          min={0}
                          value={newMatch.kills}
                          onChange={(e) => setNewMatch((m) => ({ ...m, kills: e.target.value }))}
                        />
                      </div>
                      <div className="col-6 md:col-2">
                        <label htmlFor="admin-new-match-order" className="text-muted small d-block">
                          Ordem Elim.
                        </label>
                        <input
                          id="admin-new-match-order"
                          type="number"
                          className="form-control form-control-sm"
                          min={1}
                          disabled={newMatch.isWinner}
                          value={newMatch.isWinner ? "" : newMatch.eliminationOrder}
                          onChange={(e) => setNewMatch((m) => ({ ...m, eliminationOrder: e.target.value }))}
                        />
                      </div>
                      <div className="col-12 md:col-4">
                        <label htmlFor="admin-new-match-killer" className="text-muted small d-block">
                          Eliminado por (opcional)
                        </label>
                        <input
                          id="admin-new-match-killer"
                          type="text"
                          className="form-control form-control-sm"
                          placeholder="Nome do eliminador"
                          disabled={newMatch.isWinner}
                          value={newMatch.isWinner ? "" : newMatch.killedBy}
                          onChange={(e) => setNewMatch((m) => ({ ...m, killedBy: e.target.value }))}
                        />
                      </div>
                      <div className="col-12 md:col-4">
                        <label htmlFor="admin-new-match-date" className="text-muted small d-block">
                          Data
                        </label>
                        <input
                          id="admin-new-match-date"
                          type="datetime-local"
                          className="form-control form-control-sm"
                          value={newMatch.endedAt}
                          onChange={(e) => setNewMatch((m) => ({ ...m, endedAt: e.target.value }))}
                        />
                      </div>
                    </div>

                    <div className="d-flex justify-content-between align-items-center flex-wrap gap-2">
                      <div className="form-check m-0">
                        <input
                          id="admin-new-match-winner"
                          type="checkbox"
                          className="form-check-input"
                          checked={newMatch.isWinner}
                          onChange={(e) => setNewMatch((m) => ({ ...m, isWinner: e.target.checked }))}
                        />
                        <label htmlFor="admin-new-match-winner" className="form-check-label text-light small fw-bold">
                          🏆 Vencedor da Partida
                        </label>
                      </div>
                      <button type="submit" className="btn btn-success btn-sm px-3" disabled={savingAction}>
                        ✓ Salvar e Atualizar Stats
                      </button>
                    </div>
                  </form>
                )}

                <div className="table-responsive">
                  <table className="table table-dark table-hover table-sm align-middle mb-0">
                    <thead>
                      <tr>
                        <th>Sala</th>
                        <th>Personagem</th>
                        <th>Resultado</th>
                        <th>Kills</th>
                        <th>Sobrev.</th>
                        <th>Data</th>
                        <th>ID</th>
                        <th>Ações</th>
                      </tr>
                    </thead>
                    <tbody>
                      {matches.length === 0 ?
                        <tr>
                          <td colSpan={8} className="text-center text-muted py-3">
                            Nenhuma partida registrada para este jogador.
                          </td>
                        </tr>
                      : matches.map((m) => (
                          <tr key={m.match_id}>
                            <td>{m.room_name || "—"}</td>
                            <td>{m.character_name || "—"}</td>
                            <td>
                              {m.is_winner ?
                                <span className="badge bg-success">🏆 Vitória</span>
                              : <span className="badge bg-danger">💀 {m.elimination_order ? `#${m.elimination_order}` : "Derrota"}</span>}
                              {m.killed_by_player_name && <small className="text-muted ms-1">(por {m.killed_by_player_name})</small>}
                            </td>
                            <td>{m.eliminations_made || 0}</td>
                            <td>{m.survival_points || 0}</td>
                            <td>
                              <time className="small" dateTime={m.ended_at}>
                                {formatAdminDate(m.ended_at)}
                              </time>
                            </td>
                            <td>
                              <button
                                type="button"
                                className="btn btn-link btn-sm p-0 text-info text-decoration-none"
                                title="Copiar ID da partida"
                                onClick={() => handleCopyMatchId(m.match_id)}
                              >
                                <code>{String(m.match_id || "").slice(0, 8)}…</code>
                              </button>
                            </td>
                            <td>
                              <div className="d-flex gap-1">
                                <button
                                  type="button"
                                  className="btn btn-sm btn-outline-primary py-0 px-2"
                                  title="Editar participação"
                                  onClick={() =>
                                    setEditMatch({
                                      match_id: m.match_id,
                                      room_name: m.room_name || "",
                                      character_name: m.character_name || "",
                                      total_players: m.total_players || 2,
                                      survival_points: m.survival_points ?? 0,
                                      eliminations_made: m.eliminations_made ?? 0,
                                      elimination_order: m.elimination_order ?? "",
                                      killed_by_player_name: m.killed_by_player_name || "",
                                      is_winner: Boolean(m.is_winner),
                                      ended_at: toDatetimeLocalValue(m.ended_at)
                                    })
                                  }
                                >
                                  ✏️
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-sm btn-outline-warning py-0 px-2"
                                  title="Remover apenas deste jogador"
                                  onClick={() => handleRemoveParticipant(m.match_id, m.room_name)}
                                >
                                  👤➖
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-sm btn-outline-danger py-0 px-2"
                                  title="Apagar partida inteira"
                                  onClick={() => handleDeleteMatch(m.match_id, m.room_name)}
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
            </section>
          </>
        }
      </section>
    )
  }

  return (
    <>
      {selectedUserId ?
        renderUserDetail()
      : <section aria-label="Lista de usuários">
          <header className="d-flex justify-content-between align-items-center mb-3 flex-wrap gap-2">
            <h2 className="h4 text-white mb-0">
              👥 Usuários <span className="badge bg-secondary">{total}</span>
            </h2>
            <div className="d-flex gap-2">
              <button type="button" className="btn btn-sm btn-success" onClick={() => setShowCreateForm((prev) => !prev)}>
                ➕ Criar Conta
              </button>
              <button type="button" className="btn btn-sm btn-outline-light" onClick={loadUsers}>
                🔄
              </button>
            </div>
          </header>

          {showCreateForm && (
            <form onSubmit={handleCreateUser} className="card p-3 mb-3">
              <h3 className="h6 text-white mb-2">Criar Nova Conta</h3>
              <div className="row g-2">
                <div className="col-12 md:col-4">
                  <input
                    type="text"
                    className="form-control form-control-sm"
                    placeholder="Nome de exibição"
                    value={newUser.displayName}
                    onChange={(e) => setNewUser((u) => ({ ...u, displayName: e.target.value }))}
                    minLength={2}
                    maxLength={50}
                    required
                  />
                </div>
                <div className="col-12 md:col-4">
                  <input
                    type="email"
                    className="form-control form-control-sm"
                    placeholder="Email"
                    value={newUser.email}
                    onChange={(e) => setNewUser((u) => ({ ...u, email: e.target.value }))}
                    required
                  />
                </div>
                <div className="col-12 md:col-3">
                  <input
                    type="password"
                    className="form-control form-control-sm"
                    placeholder="Senha (mín. 6)"
                    value={newUser.password}
                    onChange={(e) => setNewUser((u) => ({ ...u, password: e.target.value }))}
                    minLength={6}
                    required
                  />
                </div>
                <div className="col-12 md:col-1">
                  <button type="submit" className="btn btn-success btn-sm w-100" disabled={creatingUser}>
                    {creatingUser ? "⏳" : "✓"}
                  </button>
                </div>
              </div>
            </form>
          )}

          <div className="row g-2 mb-3 align-items-center">
            <div className="col-12 md:col-8">
              <input
                type="text"
                className="form-control form-control-sm"
                placeholder="Buscar por nome..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <div className="col-12 md:col-4">
              <div className="form-check form-switch m-0">
                <input
                  id="admin-banned-only"
                  className="form-check-input"
                  type="checkbox"
                  checked={bannedOnly}
                  onChange={(e) => setBannedOnly(e.target.checked)}
                />
                <label className="form-check-label text-light small" htmlFor="admin-banned-only">
                  Apenas banidos
                </label>
              </div>
            </div>
          </div>

          <div className="card">
            <div className="card-body p-0">
              <div className="table-responsive">
                <table className="table table-dark table-hover align-middle mb-0">
                  <thead>
                    <tr>
                      <th className="ps-3">Nome</th>
                      <th>Partidas</th>
                      <th>Vitórias</th>
                      <th>Elim.</th>
                      <th>Score</th>
                      <th>Status</th>
                      <th>Criado em</th>
                      <th className="pe-3">Ações</th>
                    </tr>
                  </thead>
                  <tbody>
                    {loading ?
                      <tr>
                        <td colSpan={8} className="text-center text-muted py-4">
                          Carregando usuários...
                        </td>
                      </tr>
                    : users.length === 0 ?
                      <tr>
                        <td colSpan={8} className="text-center text-muted py-4">
                          Nenhum usuário encontrado.
                        </td>
                      </tr>
                    : users.map((u) => (
                        <tr
                          key={u.id}
                          className={u.banned_at ? "table-danger" : ""}
                          style={{ cursor: "pointer" }}
                          onClick={() => openUserDetail(u.id)}
                        >
                          <td className="ps-3">
                            <button
                              type="button"
                              className="btn btn-link p-0 text-start text-white fw-semibold text-decoration-none"
                              onClick={(e) => {
                                e.stopPropagation()
                                openUserDetail(u.id)
                              }}
                            >
                              {u.display_name}
                            </button>
                            {u.is_admin && <span className="badge bg-warning text-dark ms-1">👑 Admin</span>}
                          </td>
                          <td>{u.total_matches || 0}</td>
                          <td>{u.total_wins || 0}</td>
                          <td>{u.total_eliminations || 0}</td>
                          <td>{u.composite_score || 0}</td>
                          <td>
                            {u.banned_at ?
                              <span className="badge bg-danger">Banido</span>
                            : <span className="badge bg-success">Ativo</span>}
                          </td>
                          <td>
                            <time className="small" dateTime={u.created_at}>
                              {formatAdminDate(u.created_at)}
                            </time>
                          </td>
                          <td className="pe-3" onClick={(e) => e.stopPropagation()}>
                            <div className="d-flex gap-1">
                              <button
                                type="button"
                                className="btn btn-sm btn-outline-primary py-0 px-2"
                                title="Gerenciar"
                                onClick={() => openUserDetail(u.id)}
                              >
                                ✏️
                              </button>
                              {!u.is_admin && (
                                <>
                                  {u.banned_at ?
                                    <button
                                      type="button"
                                      className="btn btn-sm btn-outline-success py-0 px-2"
                                      title="Desbanir"
                                      onClick={() => handleUnban(u.id, u.display_name)}
                                    >
                                      ✅
                                    </button>
                                  : <button
                                      type="button"
                                      className="btn btn-sm btn-outline-warning py-0 px-2"
                                      title="Banir"
                                      onClick={() => {
                                        setBanReason("Violação das regras")
                                        setBanTarget({ id: u.id, name: u.display_name })
                                      }}
                                    >
                                      🚫
                                    </button>
                                  }
                                  <button
                                    type="button"
                                    className="btn btn-sm btn-outline-secondary py-0 px-2"
                                    title="Mudar senha"
                                    onClick={() => {
                                      setNewPassword("")
                                      setPassTarget({ id: u.id, name: u.display_name })
                                    }}
                                  >
                                    🔑
                                  </button>
                                  <button
                                    type="button"
                                    className="btn btn-sm btn-outline-danger py-0 px-2"
                                    title="Deletar"
                                    onClick={() => handleDeleteUser(u.id, u.display_name)}
                                  >
                                    🗑️
                                  </button>
                                </>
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
          </div>
        </section>
      }

      {/* Modal: Banir */}
      <BaseModal
        show={Boolean(banTarget)}
        onClose={() => !savingAction && setBanTarget(null)}
        title="🚫 Banir Usuário"
        borderVariant="danger"
        disableClose={savingAction}
        footer={
          <>
            <button type="button" className="btn btn-secondary btn-sm" disabled={savingAction} onClick={() => setBanTarget(null)}>
              Cancelar
            </button>
            <button type="button" className="btn btn-danger btn-sm fw-bold" disabled={savingAction} onClick={handleConfirmBan}>
              {savingAction ? "⏳ Banindo..." : "Banir"}
            </button>
          </>
        }
      >
        <p className="text-light small">
          Banir <strong>{banTarget?.name}</strong>?
        </p>
        <label htmlFor="admin-ban-reason" className="form-label text-light small">
          Motivo:
        </label>
        <textarea
          id="admin-ban-reason"
          className="form-control form-control-sm"
          rows={3}
          value={banReason}
          onChange={(e) => setBanReason(e.target.value)}
        />
      </BaseModal>

      {/* Modal: Mudar Senha */}
      <BaseModal
        show={Boolean(passTarget)}
        onClose={() => !savingAction && setPassTarget(null)}
        title="🔑 Mudar Senha"
        borderVariant="primary"
        disableClose={savingAction}
        footer={
          <>
            <button type="button" className="btn btn-secondary btn-sm" disabled={savingAction} onClick={() => setPassTarget(null)}>
              Cancelar
            </button>
            <button type="button" className="btn btn-primary btn-sm fw-bold" disabled={savingAction} onClick={handleConfirmPassword}>
              {savingAction ? "⏳ Alterando..." : "Alterar Senha"}
            </button>
          </>
        }
      >
        <p className="text-light small">
          Nova senha para <strong>{passTarget?.name}</strong>:
        </p>
        <input
          type="password"
          className="form-control form-control-sm"
          placeholder="Mínimo 6 caracteres"
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          minLength={6}
        />
      </BaseModal>

      {/* Modal: Editar Participação Individual */}
      <BaseModal
        show={Boolean(editMatch)}
        onClose={() => !savingAction && setEditMatch(null)}
        title="✏️ Editar Participação na Partida"
        borderVariant="primary"
        size="lg"
        disableClose={savingAction}
        footer={
          <>
            <button type="button" className="btn btn-secondary btn-sm" disabled={savingAction} onClick={() => setEditMatch(null)}>
              Cancelar
            </button>
            <button type="button" className="btn btn-primary btn-sm fw-bold" disabled={savingAction} onClick={handleSaveEditMatch}>
              {savingAction ? "⏳ Salvando..." : "💾 Salvar e Recalcular"}
            </button>
          </>
        }
      >
        {editMatch && (
          <div className="d-flex flex-column gap-2">
            <div className="row g-2">
              <div className="col-12 md:col-6">
                <label className="form-label text-light small">Nome da Sala</label>
                <input
                  type="text"
                  className="form-control form-control-sm"
                  value={editMatch.room_name}
                  onChange={(e) => setEditMatch((m) => ({ ...m, room_name: e.target.value }))}
                />
              </div>
              <div className="col-12 md:col-6">
                <label className="form-label text-light small">Personagem</label>
                <select
                  className="form-select form-select-sm"
                  value={editMatch.character_name}
                  onChange={(e) => setEditMatch((m) => ({ ...m, character_name: e.target.value }))}
                >
                  <option value="">— Selecionar —</option>
                  {characterNames.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                  {editMatch.character_name && !characterNames.includes(editMatch.character_name) && (
                    <option value={editMatch.character_name}>{editMatch.character_name}</option>
                  )}
                </select>
              </div>
            </div>

            <div className="row g-2">
              <div className="col-6">
                <label className="form-label text-light small">Ordem de Eliminação</label>
                <input
                  type="number"
                  className="form-control form-control-sm"
                  min={1}
                  value={editMatch.elimination_order}
                  onChange={(e) => setEditMatch((m) => ({ ...m, elimination_order: e.target.value }))}
                />
              </div>
              <div className="col-6">
                <label className="form-label text-light small">Eliminado por</label>
                <input
                  type="text"
                  className="form-control form-control-sm"
                  value={editMatch.killed_by_player_name}
                  onChange={(e) => setEditMatch((m) => ({ ...m, killed_by_player_name: e.target.value }))}
                />
              </div>
            </div>

            <div className="row g-2">
              <div className="col-6 md:col-3">
                <label className="form-label text-light small">Jogadores</label>
                <input
                  type="number"
                  className="form-control form-control-sm"
                  min={1}
                  max={30}
                  value={editMatch.total_players}
                  onChange={(e) => setEditMatch((m) => ({ ...m, total_players: e.target.value }))}
                />
              </div>
              <div className="col-6 md:col-3">
                <label className="form-label text-light small">Pts Sobrev.</label>
                <input
                  type="number"
                  className="form-control form-control-sm"
                  min={0}
                  value={editMatch.survival_points}
                  onChange={(e) => setEditMatch((m) => ({ ...m, survival_points: e.target.value }))}
                />
              </div>
              <div className="col-6 md:col-2">
                <label className="form-label text-light small">Kills</label>
                <input
                  type="number"
                  className="form-control form-control-sm"
                  min={0}
                  value={editMatch.eliminations_made}
                  onChange={(e) => setEditMatch((m) => ({ ...m, eliminations_made: e.target.value }))}
                />
              </div>
              <div className="col-6 md:col-4">
                <label className="form-label text-light small">Data</label>
                <input
                  type="datetime-local"
                  className="form-control form-control-sm"
                  value={editMatch.ended_at}
                  onChange={(e) => setEditMatch((m) => ({ ...m, ended_at: e.target.value }))}
                />
              </div>
            </div>

            <div className="form-check mt-1">
              <input
                id="admin-edit-match-winner"
                type="checkbox"
                className="form-check-input"
                checked={editMatch.is_winner}
                onChange={(e) => setEditMatch((m) => ({ ...m, is_winner: e.target.checked }))}
              />
              <label htmlFor="admin-edit-match-winner" className="form-check-label text-light small fw-bold">
                🏆 Vencedor da Partida
              </label>
            </div>
          </div>
        )}
      </BaseModal>
    </>
  )
}

export default AdminUsersTab
