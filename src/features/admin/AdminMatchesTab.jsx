import React, { useState, useEffect, useCallback } from "react"
import { adminService, formatAdminDate, toDatetimeLocalValue } from "../../services/adminService"
import BaseModal from "../../components/BaseModal"

const createEmptyParticipant = () => ({
  _key: `p_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
  user_id: "",
  player_name: "",
  character_name: "",
  eliminations_made: 0,
  survival_points: 0,
  elimination_order: "",
  killed_by_player_name: "",
  is_winner: false
})

const AdminMatchesTab = ({ showToast, requestConfirm, characterNames = [] }) => {
  const [matches, setMatches] = useState([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [allUsers, setAllUsers] = useState([])
  const [fullMatch, setFullMatch] = useState(null)
  const [saving, setSaving] = useState(false)

  const loadMatches = useCallback(async () => {
    setLoading(true)
    try {
      const data = await adminService.getMatchHistory({ limit: 100, offset: 0 })
      setMatches(data?.matches || [])
      setTotal(data?.total || 0)
    } catch (err) {
      showToast(`Erro ao carregar partidas: ${err.message}`, "error")
    } finally {
      setLoading(false)
    }
  }, [showToast])

  useEffect(() => {
    loadMatches()
  }, [loadMatches])

  const ensureUsersLoaded = useCallback(async () => {
    if (allUsers.length > 0) return
    try {
      const res = await adminService.listUsers({ limit: 500 })
      setAllUsers(res?.users || [])
    } catch (err) {
      showToast(`Aviso ao carregar lista de contas: ${err.message}`, "warning")
    }
  }, [allUsers.length, showToast])

  const openFullEditor = async (m) => {
    await ensureUsersLoaded()
    const parts = (m.participants || []).map((p, idx) => ({
      _key: p.id || `part_${idx}`,
      user_id: p.user_id || "",
      player_name: p.player_name || "",
      character_name: p.character_name || "",
      eliminations_made: p.eliminations_made ?? 0,
      survival_points: p.survival_points ?? 0,
      elimination_order: p.elimination_order ?? "",
      killed_by_player_name: p.killed_by_player_name || "",
      is_winner: Boolean(p.is_winner)
    }))

    if (parts.length === 0 && m.winner_player_name) {
      parts.push({
        ...createEmptyParticipant(),
        user_id: m.winner_user_id || "",
        player_name: m.winner_player_name,
        survival_points: Math.max((m.total_players || 2) - 1, 0),
        is_winner: true
      })
    }

    setFullMatch({
      id: m.id,
      room_name: m.room_name || "",
      total_players: m.total_players || 2,
      ended_at: toDatetimeLocalValue(m.ended_at),
      participants: parts
    })
  }

  const updateParticipantField = (idx, field, value) => {
    setFullMatch((prev) => {
      if (!prev) return prev
      const nextParts = prev.participants.map((p, i) => {
        if (i !== idx) return p
        const updated = { ...p, [field]: value }
        if (field === "user_id" && value && (!p.player_name || p.player_name.startsWith("Jogador"))) {
          const found = allUsers.find((u) => u.id === value)
          if (found?.display_name) updated.player_name = found.display_name
        }
        return updated
      })
      return { ...prev, participants: nextParts }
    })
  }

  const handleSaveFullMatch = async () => {
    if (!fullMatch?.id) return
    setSaving(true)
    try {
      const participants = fullMatch.participants.map((p) => ({
        user_id: p.user_id || null,
        player_name: p.player_name.trim() || "Jogador",
        character_name: p.character_name || null,
        eliminations_made: parseInt(p.eliminations_made, 10) || 0,
        survival_points: parseInt(p.survival_points, 10) || 0,
        elimination_order:
          !p.is_winner && p.elimination_order !== "" ? parseInt(p.elimination_order, 10) : null,
        killed_by_player_name:
          !p.is_winner && p.killed_by_player_name.trim() ? p.killed_by_player_name.trim() : null,
        is_winner: Boolean(p.is_winner)
      }))

      await adminService.saveFullMatch({
        p_match_id: fullMatch.id,
        p_room_name: fullMatch.room_name.trim() || "Sala",
        p_total_players:
          parseInt(fullMatch.total_players, 10) || Math.max(participants.length, 2),
        p_ended_at: fullMatch.ended_at ? new Date(fullMatch.ended_at).toISOString() : null,
        p_participants: participants
      })

      setFullMatch(null)
      showToast("Partida salva e estatísticas atualizadas!", "success")
      loadMatches()
    } catch (err) {
      showToast(`Erro ao salvar partida: ${err.message}`, "error")
    } finally {
      setSaving(false)
    }
  }

  const handleRepairMatches = () => {
    requestConfirm({
      title: "🔧 Reparar e Vincular Históricos",
      message:
        "Vincular automaticamente participantes às contas de nome único e restaurar vencedores ausentes?",
      confirmLabel: "Reparar Agora",
      confirmVariant: "success",
      onConfirm: async () => {
        try {
          const d = await adminService.repairAndLinkMatches()
          showToast(
            `Sincronizado! Vinculados: ${d?.linked_participants || 0} | Vencedores restaurados: ${d?.created_winners || 0}`,
            "success"
          )
          loadMatches()
        } catch (err) {
          showToast(err.message, "error")
        }
      }
    })
  }

  const handleAutoMerge = async () => {
    try {
      const preview = await adminService.autoMergeMatches(true)
      const found = preview?.groups_found || 0
      if (found === 0) {
        showToast("Nenhuma partida duplicada encontrada!", "info")
        return
      }
      requestConfirm({
        title: "🔗 Unificar Partidas Duplicadas",
        message: `Foram encontrados ${found} grupo(s) de partidas duplicadas. Deseja unificá-las e recalcular os pontos?`,
        confirmLabel: "Unificar",
        confirmVariant: "warning",
        onConfirm: async () => {
          try {
            const res = await adminService.autoMergeMatches(false)
            showToast(`Unificadas ${res?.groups_merged || 0} partidas!`, "success")
            loadMatches()
          } catch (err) {
            showToast(err.message, "error")
          }
        }
      })
    } catch (err) {
      showToast(`Erro ao verificar duplicadas: ${err.message}`, "error")
    }
  }

  const handleDeleteMatch = (matchId, roomName) => {
    requestConfirm({
      title: "🗑️ Apagar Partida",
      message: `Remover partida "${roomName}" do histórico? Isso recalcula as estatísticas de TODOS os participantes.`,
      confirmLabel: "Apagar",
      confirmVariant: "danger",
      onConfirm: async () => {
        try {
          await adminService.deleteMatch(matchId)
          showToast("Partida removida!", "success")
          loadMatches()
        } catch (err) {
          showToast(err.message, "error")
        }
      }
    })
  }

  return (
    <>
      <section aria-label="Histórico geral de partidas">
        <header className="d-flex justify-content-between align-items-center mb-3 flex-wrap gap-2">
          <div>
            <h2 className="h4 text-white mb-0">
              🎮 Histórico Geral de Partidas <span className="badge bg-secondary">{total}</span>
            </h2>
            <small className="text-muted">
              🔗 vinculado à conta | ⚠️ sem conta vinculada (clique em ✏️ para vincular)
            </small>
          </div>
          <div className="d-flex gap-2 flex-wrap">
            <button type="button" className="btn btn-sm btn-success" onClick={handleRepairMatches}>
              🔧 Reparar e Vincular
            </button>
            <button type="button" className="btn btn-sm btn-outline-warning" onClick={handleAutoMerge}>
              🔗 Unificar Duplicadas
            </button>
            <button type="button" className="btn btn-sm btn-outline-light" onClick={loadMatches}>
              🔄 Atualizar
            </button>
          </div>
        </header>

        <div className="card">
          <div className="card-body p-0">
            <div className="table-responsive">
              <table className="table table-dark table-hover table-sm align-middle mb-0">
                <thead>
                  <tr>
                    <th className="ps-3">ID</th>
                    <th>Sala</th>
                    <th>Vencedor</th>
                    <th>Jogadores</th>
                    <th>Participantes</th>
                    <th>Concluída em</th>
                    <th className="pe-3">Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr>
                      <td colSpan={7} className="text-center text-muted py-4">
                        Carregando partidas...
                      </td>
                    </tr>
                  ) : matches.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="text-center text-muted py-4">
                        Nenhuma partida registrada.
                      </td>
                    </tr>
                  ) : (
                    matches.map((m) => (
                      <tr key={m.id}>
                        <td className="ps-3">
                          <code className="text-info">{String(m.id || "").slice(0, 8)}…</code>
                        </td>
                        <td>{m.room_name || "—"}</td>
                        <td className="text-success fw-bold">{m.winner_player_name || "—"}</td>
                        <td>{m.total_players || 0}</td>
                        <td style={{ whiteSpace: "normal", minWidth: "240px" }}>
                          <small className="text-light">
                            {m.participants?.length ? (
                              m.participants
                                .map(
                                  (p) =>
                                    `${p.user_id ? "🔗" : "⚠️"} ${p.is_winner ? "🏆" : "💀"} ${p.player_name}${
                                      p.character_name ? ` (${p.character_name})` : ""
                                    }`
                                )
                                .join(" | ")
                            ) : (
                              <span className="text-warning">⚠️ Sem participantes (clique em ✏️)</span>
                            )}
                          </small>
                        </td>
                        <td>
                          <time className="small" dateTime={m.ended_at}>
                            {formatAdminDate(m.ended_at)}
                          </time>
                        </td>
                        <td className="pe-3">
                          <div className="d-flex gap-1">
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-primary py-0 px-2"
                              title="Editar partida e participantes"
                              onClick={() => openFullEditor(m)}
                            >
                              ✏️
                            </button>
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-danger py-0 px-2"
                              title="Deletar partida"
                              onClick={() => handleDeleteMatch(m.id, m.room_name)}
                            >
                              🗑️
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>

      {/* Modal: Editor Completo de Partida */}
      <BaseModal
        show={Boolean(fullMatch)}
        onClose={() => !saving && setFullMatch(null)}
        title="✏️ Editar Partida e Vincular Participantes"
        borderVariant="primary"
        size="xl"
        disableClose={saving}
        footer={
          <>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={saving}
              onClick={() => setFullMatch(null)}
            >
              Cancelar
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm fw-bold"
              disabled={saving}
              onClick={handleSaveFullMatch}
            >
              {saving ? "⏳ Salvando..." : "💾 Salvar Partida e Atualizar Stats"}
            </button>
          </>
        }
      >
        {fullMatch && (
          <>
            <div className="row g-2 mb-3 pb-3 border-bottom border-secondary">
              <div className="col-12 md:col-5">
                <label className="form-label text-light small">Nome da Sala</label>
                <input
                  type="text"
                  className="form-control form-control-sm"
                  value={fullMatch.room_name}
                  onChange={(e) => setFullMatch((m) => ({ ...m, room_name: e.target.value }))}
                />
              </div>
              <div className="col-6 md:col-3">
                <label className="form-label text-light small">Total de Jogadores</label>
                <input
                  type="number"
                  className="form-control form-control-sm"
                  min={1}
                  max={30}
                  value={fullMatch.total_players}
                  onChange={(e) => setFullMatch((m) => ({ ...m, total_players: e.target.value }))}
                />
              </div>
              <div className="col-6 md:col-4">
                <label className="form-label text-light small">Concluída em</label>
                <input
                  type="datetime-local"
                  className="form-control form-control-sm"
                  value={fullMatch.ended_at}
                  onChange={(e) => setFullMatch((m) => ({ ...m, ended_at: e.target.value }))}
                />
              </div>
            </div>

            <div className="d-flex justify-content-between align-items-center mb-2 flex-wrap gap-2">
              <h3 className="h6 text-white mb-0">👥 Participantes ({fullMatch.participants.length})</h3>
              <button
                type="button"
                className="btn btn-sm btn-outline-success"
                onClick={() =>
                  setFullMatch((m) => ({
                    ...m,
                    participants: [...m.participants, createEmptyParticipant()]
                  }))
                }
              >
                ➕ Adicionar Participante
              </button>
            </div>

            <div className="table-responsive">
              <table className="table table-dark table-sm align-middle mb-0">
                <thead>
                  <tr>
                    <th style={{ minWidth: "170px" }}>Conta</th>
                    <th style={{ minWidth: "130px" }}>Nome na Sala</th>
                    <th style={{ minWidth: "140px" }}>Personagem</th>
                    <th style={{ width: "70px" }}>Kills</th>
                    <th style={{ width: "80px" }}>Sobr.</th>
                    <th style={{ width: "75px" }}>Elim.</th>
                    <th style={{ minWidth: "120px" }}>Morto por</th>
                    <th style={{ width: "60px" }} className="text-center">🏆</th>
                    <th style={{ width: "40px" }} />
                  </tr>
                </thead>
                <tbody>
                  {fullMatch.participants.map((p, idx) => (
                    <tr key={p._key}>
                      <td>
                        <select
                          className="form-select form-select-sm"
                          value={p.user_id}
                          onChange={(e) => updateParticipantField(idx, "user_id", e.target.value)}
                        >
                          <option value="">⚠️ Sem conta</option>
                          {allUsers.map((u) => (
                            <option key={u.id} value={u.id}>
                              🔗 {u.display_name}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td>
                        <input
                          type="text"
                          className="form-control form-control-sm"
                          value={p.player_name}
                          onChange={(e) => updateParticipantField(idx, "player_name", e.target.value)}
                        />
                      </td>
                      <td>
                        <select
                          className="form-select form-select-sm"
                          value={p.character_name}
                          onChange={(e) =>
                            updateParticipantField(idx, "character_name", e.target.value)
                          }
                        >
                          <option value="">— Nenhum —</option>
                          {characterNames.map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                          {p.character_name && !characterNames.includes(p.character_name) && (
                            <option value={p.character_name}>{p.character_name}</option>
                          )}
                        </select>
                      </td>
                      <td>
                        <input
                          type="number"
                          className="form-control form-control-sm"
                          min={0}
                          value={p.eliminations_made}
                          onChange={(e) =>
                            updateParticipantField(idx, "eliminations_made", e.target.value)
                          }
                        />
                      </td>
                      <td>
                        <input
                          type="number"
                          className="form-control form-control-sm"
                          min={0}
                          value={p.survival_points}
                          onChange={(e) =>
                            updateParticipantField(idx, "survival_points", e.target.value)
                          }
                        />
                      </td>
                      <td>
                        <input
                          type="number"
                          className="form-control form-control-sm"
                          min={1}
                          value={p.elimination_order}
                          onChange={(e) =>
                            updateParticipantField(idx, "elimination_order", e.target.value)
                          }
                        />
                      </td>
                      <td>
                        <input
                          type="text"
                          className="form-control form-control-sm"
                          value={p.killed_by_player_name}
                          onChange={(e) =>
                            updateParticipantField(idx, "killed_by_player_name", e.target.value)
                          }
                        />
                      </td>
                      <td className="text-center">
                        <input
                          type="checkbox"
                          className="form-check-input"
                          checked={p.is_winner}
                          onChange={(e) => updateParticipantField(idx, "is_winner", e.target.checked)}
                        />
                      </td>
                      <td>
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-danger py-0 px-2"
                          title="Remover participante"
                          onClick={() =>
                            setFullMatch((m) => ({
                              ...m,
                              participants: m.participants.filter((_, i) => i !== idx)
                            }))
                          }
                        >
                          ✕
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </BaseModal>
    </>
  )
}

export default AdminMatchesTab