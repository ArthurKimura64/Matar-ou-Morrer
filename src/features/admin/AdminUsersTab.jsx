import React, { useState, useEffect, useCallback, useRef } from 'react';
import { adminService, formatAdminDate, toDatetimeLocalValue } from '../../services/adminService';
import BaseModal from '../../components/BaseModal';

const EMPTY_NEW_MATCH = () => ({
  existingId: '',
  roomName: 'Matar ou Morrer',
  characterName: '',
  totalPlayers: 4,
  survivalPoints: 0,
  kills: 0,
  eliminationOrder: '',
  killedBy: '',
  endedAt: toDatetimeLocalValue(),
  isWinner: false
});

const AdminUsersTab = ({
  showToast,
  requestConfirm,
  characterNames = [],
  initialUserId = null,
  onClearInitialUser = null
}) => {
  const [users, setUsers] = useState([]);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState('');
  const [bannedOnly, setBannedOnly] = useState(false);
  const [loading, setLoading] = useState(true);

  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newUser, setNewUser] = useState({ displayName: '', email: '', password: '' });
  const [creatingUser, setCreatingUser] = useState(false);

  const [selectedUserId, setSelectedUserId] = useState(null);
  const [detail, setDetail] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [editDisplayName, setEditDisplayName] = useState('');
  const [editStats, setEditStats] = useState({
    total_matches: 0,
    total_wins: 0,
    total_eliminations: 0,
    total_survival_points: 0,
    composite_score: 0
  });

  const [showCreateMatch, setShowCreateMatch] = useState(false);
  const [newMatch, setNewMatch] = useState(EMPTY_NEW_MATCH);
  const [editMatch, setEditMatch] = useState(null);

  const [banTarget, setBanTarget] = useState(null);
  const [banReason, setBanReason] = useState('Violação das regras');
  const [passTarget, setPassTarget] = useState(null);
  const [newPassword, setNewPassword] = useState('');
  const [savingAction, setSavingAction] = useState(false);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    try {
      const data = await adminService.listUsers({
        search: search.trim() || null,
        bannedOnly,
        limit: 200
      });
      setUsers(data?.users || []);
      setTotal(data?.total || 0);
    } catch (err) {
      showToast(`Erro ao carregar usuários: ${err.message}`, 'error');
    } finally {
      setLoading(false);
    }
  }, [search, bannedOnly, showToast]);

  const prevSearchRef = useRef(search);
  useEffect(() => {
    const searchChanged = prevSearchRef.current !== search;
    prevSearchRef.current = search;

    if (!searchChanged) {
      loadUsers();
      return;
    }

    const timer = setTimeout(loadUsers, 300);
    return () => clearTimeout(timer);
  }, [search, loadUsers]);

  const openUserDetail = useCallback(
    async (userId) => {
      setSelectedUserId(userId);
      setLoadingDetail(true);
      setShowCreateMatch(false);
      try {
        const data = await adminService.getUserDetails(userId);
        setDetail(data);
        setEditDisplayName(data?.profile?.display_name || '');
        setEditStats({
          total_matches: data?.stats?.total_matches || 0,
          total_wins: data?.stats?.total_wins || 0,
          total_eliminations: data?.stats?.total_eliminations || 0,
          total_survival_points: data?.stats?.total_survival_points || 0,
          composite_score: data?.stats?.composite_score || 0
        });
      } catch (err) {
        showToast(`Erro ao carregar detalhes: ${err.message}`, 'error');
        setSelectedUserId(null);
        setDetail(null);
      } finally {
        setLoadingDetail(false);
      }
    },
    [showToast]
  );

  useEffect(() => {
    if (initialUserId) {
      openUserDetail(initialUserId);
      onClearInitialUser?.();
    }
  }, [initialUserId, openUserDetail, onClearInitialUser]);

  const refreshCurrentView = () => {
    if (selectedUserId) openUserDetail(selectedUserId);
    else loadUsers();
  };

  const handleCreateUser = async (e) => {
    e.preventDefault();
    setCreatingUser(true);
    try {
      await adminService.createUser(newUser);
      showToast('Conta criada com sucesso!', 'success');
      setShowCreateForm(false);
      setNewUser({ displayName: '', email: '', password: '' });
      loadUsers();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setCreatingUser(false);
    }
  };

  const handleConfirmBan = async () => {
    if (!banTarget) return;
    setSavingAction(true);
    try {
      await adminService.banUser(banTarget.id, banReason);
      showToast(`Usuário "${banTarget.name}" banido.`, 'success');
      setBanTarget(null);
      refreshCurrentView();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSavingAction(false);
    }
  };

  const handleUnban = (id, name) => {
    requestConfirm({
      title: '✅ Desbanir Usuário',
      message: `Remover o banimento de "${name}"?`,
      confirmLabel: 'Desbanir',
      confirmVariant: 'success',
      onConfirm: async () => {
        try {
          await adminService.unbanUser(id);
          showToast(`"${name}" desbanido.`, 'success');
          refreshCurrentView();
        } catch (err) {
          showToast(err.message, 'error');
        }
      }
    });
  };

  const handleConfirmPassword = async () => {
    if (!passTarget || newPassword.length < 6) {
      showToast('A senha deve ter no mínimo 6 caracteres.', 'warning');
      return;
    }
    setSavingAction(true);
    try {
      await adminService.changeUserPassword({ userId: passTarget.id, newPassword });
      showToast('Senha alterada com sucesso!', 'success');
      setPassTarget(null);
      setNewPassword('');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSavingAction(false);
    }
  };

  const handleResetStats = (id, name) => {
    requestConfirm({
      title: '🧹 Zerar Estatísticas',
      message: `Zerar todas as estatísticas de "${name}"?`,
      confirmLabel: 'Zerar Stats',
      confirmVariant: 'warning',
      onConfirm: async () => {
        try {
          await adminService.resetUserStats(id);
          showToast(`Stats de "${name}" zeradas.`, 'success');
          refreshCurrentView();
        } catch (err) {
          showToast(err.message, 'error');
        }
      }
    });
  };

  const handleDeleteUser = (id, name) => {
    requestConfirm({
      title: '🗑️ Deletar Conta',
      message: `ATENÇÃO: Deletar permanentemente a conta "${name}"? Esta ação não pode ser desfeita.`,
      confirmLabel: 'Deletar Conta',
      confirmVariant: 'danger',
      onConfirm: async () => {
        try {
          await adminService.deleteUser(id);
          showToast(`Conta "${name}" deletada.`, 'success');
          if (selectedUserId === id) {
            setSelectedUserId(null);
            setDetail(null);
          }
          loadUsers();
        } catch (err) {
          showToast(err.message, 'error');
        }
      }
    });
  };

  const handleSaveManualStats = async () => {
    if (!selectedUserId) return;
    setSavingAction(true);
    try {
      await adminService.updateUserStats({
        p_user_id: selectedUserId,
        p_total_matches: parseInt(editStats.total_matches, 10) || 0,
        p_total_wins: parseInt(editStats.total_wins, 10) || 0,
        p_total_eliminations: parseInt(editStats.total_eliminations, 10) || 0,
        p_total_survival_points: parseInt(editStats.total_survival_points, 10) || 0,
        p_composite_score: parseFloat(editStats.composite_score) || 0
      });
      showToast('Estatísticas atualizadas manualmente!', 'success');
      openUserDetail(selectedUserId);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSavingAction(false);
    }
  };

  const handleRecalculateStats = async () => {
    if (!selectedUserId) return;
    setSavingAction(true);
    try {
      await adminService.recalculateUserStats(selectedUserId);
      showToast('Estatísticas sincronizadas com o histórico!', 'success');
      openUserDetail(selectedUserId);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSavingAction(false);
    }
  };

  const handleSaveProfileName = async (e) => {
    e.preventDefault();
    if (!selectedUserId || !editDisplayName.trim()) return;
    setSavingAction(true);
    try {
      await adminService.updateUserProfile(selectedUserId, editDisplayName.trim());
      showToast('Nome atualizado!', 'success');
      openUserDetail(selectedUserId);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSavingAction(false);
    }
  };

  const handleCreateMatch = async (e) => {
    e.preventDefault();
    if (!selectedUserId) return;
    setSavingAction(true);
    try {
      const res = await adminService.createMatch({
        p_user_id: selectedUserId,
        p_room_name: newMatch.roomName.trim() || 'Matar ou Morrer',
        p_character_name: newMatch.characterName.trim() || null,
        p_is_winner: Boolean(newMatch.isWinner),
        p_elimination_order:
          !newMatch.isWinner && newMatch.eliminationOrder !== '' ? parseInt(newMatch.eliminationOrder, 10) : null,
        p_killed_by: newMatch.killedBy.trim() || null,
        p_survival_points: parseInt(newMatch.survivalPoints, 10) || 0,
        p_eliminations: parseInt(newMatch.kills, 10) || 0,
        p_total_players: parseInt(newMatch.totalPlayers, 10) || 2,
        p_ended_at: newMatch.endedAt ? new Date(newMatch.endedAt).toISOString() : new Date().toISOString(),
        p_match_id: newMatch.existingId.trim() || null
      });
      showToast('Partida registrada e estatísticas atualizadas!', 'success');
      setNewMatch((prev) => ({ ...prev, existingId: res?.match_id || prev.existingId }));
      openUserDetail(selectedUserId);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSavingAction(false);
    }
  };

  const handleSaveEditMatch = async () => {
    if (!selectedUserId || !editMatch?.match_id) return;
    setSavingAction(true);
    try {
      await adminService.updateMatchParticipant({
        p_match_id: editMatch.match_id,
        p_user_id: selectedUserId,
        p_room_name: editMatch.room_name.trim() || null,
        p_character_name: editMatch.character_name.trim() || null,
        p_is_winner: Boolean(editMatch.is_winner),
        p_elimination_order:
          !editMatch.is_winner && editMatch.elimination_order !== ''
            ? parseInt(editMatch.elimination_order, 10)
            : null,
        p_killed_by: editMatch.killed_by_player_name.trim() || null,
        p_survival_points: parseInt(editMatch.survival_points, 10) || 0,
        p_eliminations: parseInt(editMatch.eliminations_made, 10) || 0,
        p_total_players: parseInt(editMatch.total_players, 10) || null,
        p_ended_at: editMatch.ended_at ? new Date(editMatch.ended_at).toISOString() : null
      });
      showToast('Partida atualizada e estatísticas recalculadas!', 'success');
      setEditMatch(null);
      openUserDetail(selectedUserId);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSavingAction(false);
    }
  };

  const handleRemoveParticipant = (matchId, roomName) => {
    requestConfirm({
      title: '👤➖ Remover Participação',
      message: `Remover apenas a participação deste jogador na partida "${roomName}"? As estatísticas serão recalculadas.`,
      confirmLabel: 'Remover',
      confirmVariant: 'warning',
      onConfirm: async () => {
        try {
          await adminService.deleteMatchParticipant(matchId, selectedUserId);
          showToast('Participação removida!', 'success');
          openUserDetail(selectedUserId);
        } catch (err) {
          showToast(err.message, 'error');
        }
      }
    });
  };

  const handleDeleteMatch = (matchId, roomName) => {
    requestConfirm({
      title: '🗑️ Apagar Partida',
      message: `Remover a partida "${roomName}" do histórico de TODOS os participantes?`,
      confirmLabel: 'Apagar Partida',
      confirmVariant: 'danger',
      onConfirm: async () => {
        try {
          await adminService.deleteMatch(matchId);
          showToast('Partida removida!', 'success');
          openUserDetail(selectedUserId);
        } catch (err) {
          showToast(err.message, 'error');
        }
      }
    });
  };

  const handleCopyMatchId = (matchId) => {
    navigator.clipboard
      ?.writeText(matchId)
      .then(() => showToast(`ID copiado: ${matchId.slice(0, 8)}…`, 'info'))
      .catch(() => showToast(`ID: ${matchId}`, 'info'));
  };

  const renderUserDetail = () => {
    const p = detail?.profile;
    const s = detail?.stats;
    const matches = detail?.matches || [];

    return (
      <section className="space-y-4" aria-label="Detalhes do usuário">
        <button
          type="button"
          className="kod-btn kod-btn-sm kod-btn-outline"
          onClick={() => {
            setSelectedUserId(null);
            setDetail(null);
          }}
        >
          ← Voltar à lista de usuários
        </button>

        {loadingDetail || !p ? (
          <div className="flex items-center justify-center gap-2 py-12 text-kod-muted text-sm">
            <span className="kod-spinner text-kod-primary" role="status" aria-hidden="true" />
            <span>Carregando detalhes...</span>
          </div>
        ) : (
          <>
            <article className="kod-card overflow-hidden">
              <header className="kod-card-header px-4 py-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-white m-0 flex items-center gap-2">
                    <span>{p.display_name || '—'}</span>
                    {p.is_admin && <span className="kod-badge bg-kod-warning text-zinc-950">👑 Admin</span>}
                  </h2>
                  <small className="text-xs text-kod-muted">ID: {p.id}</small>
                </div>

                {!p.is_admin && (
                  <div className="flex flex-wrap gap-1.5">
                    {p.banned_at ? (
                      <button
                        type="button"
                        className="kod-btn kod-btn-sm kod-btn-outline border-kod-success text-kod-success"
                        onClick={() => handleUnban(p.id, p.display_name)}
                      >
                        ✅ Desbanir
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="kod-btn kod-btn-sm kod-btn-outline border-kod-warning text-kod-warning"
                        onClick={() => {
                          setBanReason('Violação das regras');
                          setBanTarget({ id: p.id, name: p.display_name });
                        }}
                      >
                        🚫 Banir
                      </button>
                    )}
                    <button
                      type="button"
                      className="kod-btn kod-btn-sm kod-btn-secondary"
                      onClick={() => {
                        setNewPassword('');
                        setPassTarget({ id: p.id, name: p.display_name });
                      }}
                    >
                      🔑 Mudar Senha
                    </button>
                    <button
                      type="button"
                      className="kod-btn kod-btn-sm kod-btn-outline border-kod-warning text-kod-warning"
                      onClick={() => handleResetStats(p.id, p.display_name)}
                    >
                      🧹 Zerar Stats
                    </button>
                    <button
                      type="button"
                      className="kod-btn kod-btn-sm kod-btn-outline border-kod-danger text-kod-danger"
                      onClick={() => handleDeleteUser(p.id, p.display_name)}
                    >
                      🗑️ Deletar Conta
                    </button>
                  </div>
                )}
              </header>

              <div className="p-4 space-y-5">
                <div className="grid grid-cols-2 md:grid-cols-5 gap-3 text-center">
                  <div>
                    <small className="block text-xs text-kod-muted">Criado em</small>
                    <time className="text-xs text-kod-main" dateTime={p.created_at}>
                      {formatAdminDate(p.created_at)}
                    </time>
                  </div>
                  <div>
                    <small className="block text-xs text-kod-muted">Status</small>
                    {p.banned_at ? (
                      <span className="kod-badge bg-kod-danger text-white">Banido</span>
                    ) : (
                      <span className="kod-badge bg-kod-success text-white">Ativo</span>
                    )}
                  </div>
                  <div>
                    <small className="block text-xs text-kod-muted">Motivo do Ban</small>
                    <span className="text-xs text-kod-main">{p.ban_reason || '—'}</span>
                  </div>
                  <div>
                    <small className="block text-xs text-kod-muted">Personagem Favorito</small>
                    <span className="text-xs text-kod-main">{s?.favorite_character || '—'}</span>
                  </div>
                  <div>
                    <small className="block text-xs text-kod-muted">Win Rate</small>
                    <strong className="text-sm text-white">{s?.win_rate || 0}%</strong>
                  </div>
                </div>

                {/* Estatísticas */}
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-white m-0">📊 Estatísticas do Jogador</h3>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        className="kod-btn kod-btn-sm kod-btn-outline border-kod-info text-kod-info"
                        disabled={savingAction}
                        onClick={handleRecalculateStats}
                      >
                        🔄 Recalcular pelo Histórico
                      </button>
                      <button
                        type="button"
                        className="kod-btn kod-btn-sm kod-btn-secondary"
                        disabled={savingAction}
                        onClick={handleSaveManualStats}
                      >
                        💾 Sobrescrever Manualmente
                      </button>
                    </div>
                  </div>

                  <div className="rounded-kod-btn border border-kod-warning/50 bg-kod-warning/10 px-3 py-1.5 text-xs text-kod-warning">
                    ⚠️ Alterações manuais são recalculadas automaticamente quando uma partida do jogador é criada ou
                    editada.
                  </div>

                  <div className="grid grid-cols-2 md:grid-cols-5 gap-2.5">
                    {[
                      { key: 'total_matches', label: 'Partidas', step: 1 },
                      { key: 'total_wins', label: 'Vitórias', step: 1 },
                      { key: 'total_eliminations', label: 'Eliminações', step: 1 },
                      { key: 'total_survival_points', label: 'Pts Sobrev.', step: 1 },
                      { key: 'composite_score', label: 'Score', step: 0.01 }
                    ].map((field) => (
                      <div key={field.key} className="text-center">
                        <label className="block text-xs text-kod-muted mb-1">{field.label}</label>
                        <input
                          type="number"
                          step={field.step}
                          min="0"
                          className="kod-input py-1 text-center text-sm"
                          value={editStats[field.key]}
                          onChange={(e) => setEditStats((prev) => ({ ...prev, [field.key]: e.target.value }))}
                        />
                      </div>
                    ))}
                  </div>
                </div>

                {/* Editar Nome */}
                <form onSubmit={handleSaveProfileName} className="flex flex-wrap items-end gap-2">
                  <div className="w-full sm:w-64">
                    <label htmlFor="admin-edit-display-name" className="block text-xs text-kod-muted mb-1">
                      ✏️ Nome de Exibição
                    </label>
                    <input
                      id="admin-edit-display-name"
                      type="text"
                      className="kod-input py-1.5 text-sm"
                      value={editDisplayName}
                      onChange={(e) => setEditDisplayName(e.target.value)}
                      minLength={2}
                      maxLength={50}
                      required
                    />
                  </div>
                  <button type="submit" className="kod-btn kod-btn-sm kod-btn-primary" disabled={savingAction}>
                    💾 Salvar Nome
                  </button>
                </form>
              </div>
            </article>

            {/* Histórico de Partidas */}
            <section className="kod-card overflow-hidden" aria-label="Histórico de partidas do jogador">
              <header className="kod-card-header px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-white m-0">🎮 Histórico de Partidas ({matches.length})</h3>
                <button
                  type="button"
                  className="kod-btn kod-btn-sm kod-btn-success"
                  onClick={() => {
                    setNewMatch(EMPTY_NEW_MATCH());
                    setShowCreateMatch((prev) => !prev);
                  }}
                >
                  ➕ Adicionar Partida
                </button>
              </header>

              <div className="p-4 space-y-4">
                {showCreateMatch && (
                  <form
                    onSubmit={handleCreateMatch}
                    className="p-3.5 rounded-kod-card border border-kod-border bg-kod-surface space-y-3"
                  >
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                      <div>
                        <label className="block text-xs text-kod-muted mb-1">ID de Partida Existente (opcional)</label>
                        <input
                          type="text"
                          className="kod-input py-1.5 text-xs"
                          placeholder="Vazio = criar nova"
                          value={newMatch.existingId}
                          onChange={(e) => setNewMatch((m) => ({ ...m, existingId: e.target.value }))}
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-kod-muted mb-1">Nome da Sala</label>
                        <input
                          type="text"
                          className="kod-input py-1.5 text-xs"
                          value={newMatch.roomName}
                          onChange={(e) => setNewMatch((m) => ({ ...m, roomName: e.target.value }))}
                          required
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-kod-muted mb-1">Personagem</label>
                        <select
                          className="kod-input py-1.5 text-xs"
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

                    <div className="grid grid-cols-2 md:grid-cols-6 gap-2.5">
                      <div>
                        <label htmlFor="admin-new-match-players" className="block text-xs text-kod-muted mb-1">
                          Jogadores
                        </label>
                        <input
                          id="admin-new-match-players"
                          type="number"
                          className="kod-input py-1.5 text-xs"
                          min={1}
                          max={30}
                          value={newMatch.totalPlayers}
                          onChange={(e) => setNewMatch((m) => ({ ...m, totalPlayers: e.target.value }))}
                        />
                      </div>
                      <div>
                        <label htmlFor="admin-new-match-survival" className="block text-xs text-kod-muted mb-1">
                          Pts Sobrev.
                        </label>
                        <input
                          id="admin-new-match-survival"
                          type="number"
                          className="kod-input py-1.5 text-xs"
                          min={0}
                          value={newMatch.survivalPoints}
                          onChange={(e) => setNewMatch((m) => ({ ...m, survivalPoints: e.target.value }))}
                        />
                      </div>
                      <div>
                        <label htmlFor="admin-new-match-kills" className="block text-xs text-kod-muted mb-1">
                          Kills
                        </label>
                        <input
                          id="admin-new-match-kills"
                          type="number"
                          className="kod-input py-1.5 text-xs"
                          min={0}
                          value={newMatch.kills}
                          onChange={(e) => setNewMatch((m) => ({ ...m, kills: e.target.value }))}
                        />
                      </div>
                      <div>
                        <label htmlFor="admin-new-match-order" className="block text-xs text-kod-muted mb-1">
                          Ordem Elim.
                        </label>
                        <input
                          id="admin-new-match-order"
                          type="number"
                          className="kod-input py-1.5 text-xs"
                          min={1}
                          disabled={newMatch.isWinner}
                          value={newMatch.isWinner ? '' : newMatch.eliminationOrder}
                          onChange={(e) => setNewMatch((m) => ({ ...m, eliminationOrder: e.target.value }))}
                        />
                      </div>
                      <div>
                        <label htmlFor="admin-new-match-killer" className="block text-xs text-kod-muted mb-1">
                          Eliminado por
                        </label>
                        <input
                          id="admin-new-match-killer"
                          type="text"
                          className="kod-input py-1.5 text-xs"
                          placeholder="Opcional"
                          disabled={newMatch.isWinner}
                          value={newMatch.isWinner ? '' : newMatch.killedBy}
                          onChange={(e) => setNewMatch((m) => ({ ...m, killedBy: e.target.value }))}
                        />
                      </div>
                      <div>
                        <label htmlFor="admin-new-match-date" className="block text-xs text-kod-muted mb-1">
                          Data
                        </label>
                        <input
                          id="admin-new-match-date"
                          type="datetime-local"
                          className="kod-input py-1.5 text-xs"
                          value={newMatch.endedAt}
                          onChange={(e) => setNewMatch((m) => ({ ...m, endedAt: e.target.value }))}
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <label className="inline-flex items-center gap-2 text-xs font-bold text-white cursor-pointer">
                        <input
                          type="checkbox"
                          className="w-4 h-4 accent-kod-success"
                          checked={newMatch.isWinner}
                          onChange={(e) => setNewMatch((m) => ({ ...m, isWinner: e.target.checked }))}
                        />
                        <span>🏆 Vencedor da Partida</span>
                      </label>
                      <button type="submit" className="kod-btn kod-btn-sm kod-btn-success px-4" disabled={savingAction}>
                        ✓ Salvar e Atualizar Stats
                      </button>
                    </div>
                  </form>
                )}

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs sm:text-sm border-collapse">
                    <thead>
                      <tr className="bg-kod-card-inner text-kod-accent border-b-2 border-kod-border">
                        <th className="py-2 px-3">Sala</th>
                        <th className="py-2 px-2">Personagem</th>
                        <th className="py-2 px-2">Resultado</th>
                        <th className="py-2 px-2">Kills</th>
                        <th className="py-2 px-2">Sobrev.</th>
                        <th className="py-2 px-2">Data</th>
                        <th className="py-2 px-2">ID</th>
                        <th className="py-2 px-3">Ações</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-kod-border">
                      {matches.length === 0 ? (
                        <tr>
                          <td colSpan={8} className="text-center text-kod-muted py-6">
                            Nenhuma partida registrada para este jogador.
                          </td>
                        </tr>
                      ) : (
                        matches.map((m) => (
                          <tr key={m.match_id} className="hover:bg-kod-card-hover transition-colors">
                            <td className="py-2 px-3">{m.room_name || '—'}</td>
                            <td className="py-2 px-2">{m.character_name || '—'}</td>
                            <td className="py-2 px-2">
                              {m.is_winner ? (
                                <span className="kod-badge bg-kod-success text-white">🏆 Vitória</span>
                              ) : (
                                <span className="kod-badge bg-kod-danger text-white">
                                  💀 {m.elimination_order ? `#${m.elimination_order}` : 'Derrota'}
                                </span>
                              )}
                              {m.killed_by_player_name && (
                                <small className="text-kod-muted ml-1">(por {m.killed_by_player_name})</small>
                              )}
                            </td>
                            <td className="py-2 px-2">{m.eliminations_made || 0}</td>
                            <td className="py-2 px-2">{m.survival_points || 0}</td>
                            <td className="py-2 px-2 whitespace-nowrap">
                              <time className="text-xs text-kod-muted" dateTime={m.ended_at}>
                                {formatAdminDate(m.ended_at)}
                              </time>
                            </td>
                            <td className="py-2 px-2">
                              <button
                                type="button"
                                className="bg-transparent border-0 p-0 text-xs text-kod-info hover:underline"
                                title="Copiar ID da partida"
                                onClick={() => handleCopyMatchId(m.match_id)}
                              >
                                <code>{String(m.match_id || '').slice(0, 8)}…</code>
                              </button>
                            </td>
                            <td className="py-2 px-3">
                              <div className="flex gap-1">
                                <button
                                  type="button"
                                  className="kod-btn kod-btn-outline border-kod-primary text-kod-primary py-0.5 px-2 text-xs"
                                  title="Editar participação"
                                  onClick={() =>
                                    setEditMatch({
                                      match_id: m.match_id,
                                      room_name: m.room_name || '',
                                      character_name: m.character_name || '',
                                      total_players: m.total_players || 2,
                                      survival_points: m.survival_points ?? 0,
                                      eliminations_made: m.eliminations_made ?? 0,
                                      elimination_order: m.elimination_order ?? '',
                                      killed_by_player_name: m.killed_by_player_name || '',
                                      is_winner: Boolean(m.is_winner),
                                      ended_at: toDatetimeLocalValue(m.ended_at)
                                    })
                                  }
                                >
                                  ✏️
                                </button>
                                <button
                                  type="button"
                                  className="kod-btn kod-btn-outline border-kod-warning text-kod-warning py-0.5 px-2 text-xs"
                                  title="Remover apenas deste jogador"
                                  onClick={() => handleRemoveParticipant(m.match_id, m.room_name)}
                                >
                                  👤➖
                                </button>
                                <button
                                  type="button"
                                  className="kod-btn kod-btn-outline border-kod-danger text-kod-danger py-0.5 px-2 text-xs"
                                  title="Apagar partida inteira"
                                  onClick={() => handleDeleteMatch(m.match_id, m.room_name)}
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
            </section>
          </>
        )}
      </section>
    );
  };

  return (
    <>
      {selectedUserId ? (
        renderUserDetail()
      ) : (
        <section className="space-y-3" aria-label="Lista de usuários">
          <header className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-bold text-white m-0 flex items-center gap-2">
              <span>👥 Usuários</span>
              <span className="kod-badge bg-kod-sec text-kod-main">{total}</span>
            </h2>
            <div className="flex gap-2">
              <button
                type="button"
                className="kod-btn kod-btn-sm kod-btn-success"
                onClick={() => setShowCreateForm((prev) => !prev)}
              >
                ➕ Criar Conta
              </button>
              <button type="button" className="kod-btn kod-btn-sm kod-btn-outline" onClick={loadUsers}>
                🔄
              </button>
            </div>
          </header>

          {showCreateForm && (
            <form onSubmit={handleCreateUser} className="kod-card p-4 space-y-2.5">
              <h3 className="text-sm font-bold text-white m-0">Criar Nova Conta</h3>
              <div className="grid grid-cols-1 md:grid-cols-12 gap-2">
                <input
                  type="text"
                  className="kod-input py-1.5 text-sm md:col-span-4"
                  placeholder="Nome de exibição"
                  value={newUser.displayName}
                  onChange={(e) => setNewUser((u) => ({ ...u, displayName: e.target.value }))}
                  minLength={2}
                  maxLength={50}
                  required
                />
                <input
                  type="email"
                  className="kod-input py-1.5 text-sm md:col-span-4"
                  placeholder="Email"
                  value={newUser.email}
                  onChange={(e) => setNewUser((u) => ({ ...u, email: e.target.value }))}
                  required
                />
                <input
                  type="password"
                  className="kod-input py-1.5 text-sm md:col-span-3"
                  placeholder="Senha (mín. 6)"
                  value={newUser.password}
                  onChange={(e) => setNewUser((u) => ({ ...u, password: e.target.value }))}
                  minLength={6}
                  required
                />
                <button
                  type="submit"
                  className="kod-btn kod-btn-sm kod-btn-success md:col-span-1 w-full"
                  disabled={creatingUser}
                >
                  {creatingUser ? '⏳' : '✓'}
                </button>
              </div>
            </form>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <input
              type="text"
              className="kod-input py-1.5 text-sm flex-1 min-w-[200px]"
              placeholder="Buscar por nome..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <label className="inline-flex items-center gap-2 text-xs text-kod-main cursor-pointer shrink-0">
              <input
                id="admin-banned-only"
                type="checkbox"
                className="w-4 h-4 accent-kod-danger"
                checked={bannedOnly}
                onChange={(e) => setBannedOnly(e.target.checked)}
              />
              <span>Apenas banidos</span>
            </label>
          </div>

          <div className="kod-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm border-collapse">
                <thead>
                  <tr className="bg-kod-card-inner text-kod-accent border-b-2 border-kod-border">
                    <th className="py-2.5 px-4">Nome</th>
                    <th className="py-2.5 px-2">Partidas</th>
                    <th className="py-2.5 px-2">Vitórias</th>
                    <th className="py-2.5 px-2">Elim.</th>
                    <th className="py-2.5 px-2">Score</th>
                    <th className="py-2.5 px-2">Status</th>
                    <th className="py-2.5 px-2">Criado em</th>
                    <th className="py-2.5 px-4">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-kod-border">
                  {loading ? (
                    <tr>
                      <td colSpan={8} className="text-center text-kod-muted py-8">
                        Carregando usuários...
                      </td>
                    </tr>
                  ) : users.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="text-center text-kod-muted py-8">
                        Nenhum usuário encontrado.
                      </td>
                    </tr>
                  ) : (
                    users.map((u) => (
                      <tr
                        key={u.id}
                        className={`cursor-pointer transition-colors hover:bg-kod-card-hover ${
                          u.banned_at ? 'bg-kod-danger/10' : ''
                        }`}
                        onClick={() => openUserDetail(u.id)}
                      >
                        <td className="py-2.5 px-4">
                          <button
                            type="button"
                            className="bg-transparent border-0 p-0 text-left font-semibold text-white hover:underline"
                            onClick={(e) => {
                              e.stopPropagation();
                              openUserDetail(u.id);
                            }}
                          >
                            {u.display_name}
                          </button>
                          {u.is_admin && (
                            <span className="kod-badge bg-kod-warning text-zinc-950 ml-1.5 text-[10px]">
                              👑 Admin
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-2">{u.total_matches || 0}</td>
                        <td className="py-2.5 px-2">{u.total_wins || 0}</td>
                        <td className="py-2.5 px-2">{u.total_eliminations || 0}</td>
                        <td className="py-2.5 px-2">{u.composite_score || 0}</td>
                        <td className="py-2.5 px-2">
                          {u.banned_at ? (
                            <span className="kod-badge bg-kod-danger text-white">Banido</span>
                          ) : (
                            <span className="kod-badge bg-kod-success text-white">Ativo</span>
                          )}
                        </td>
                        <td className="py-2.5 px-2 whitespace-nowrap">
                          <time className="text-xs text-kod-muted" dateTime={u.created_at}>
                            {formatAdminDate(u.created_at)}
                          </time>
                        </td>
                        <td className="py-2.5 px-4" onClick={(e) => e.stopPropagation()}>
                          <div className="flex gap-1">
                            <button
                              type="button"
                              className="kod-btn kod-btn-outline border-kod-primary text-kod-primary py-0.5 px-2 text-xs"
                              title="Gerenciar"
                              onClick={() => openUserDetail(u.id)}
                            >
                              ✏️
                            </button>
                            {!u.is_admin && (
                              <>
                                {u.banned_at ? (
                                  <button
                                    type="button"
                                    className="kod-btn kod-btn-outline border-kod-success text-kod-success py-0.5 px-2 text-xs"
                                    title="Desbanir"
                                    onClick={() => handleUnban(u.id, u.display_name)}
                                  >
                                    ✅
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    className="kod-btn kod-btn-outline border-kod-warning text-kod-warning py-0.5 px-2 text-xs"
                                    title="Banir"
                                    onClick={() => {
                                      setBanReason('Violação das regras');
                                      setBanTarget({ id: u.id, name: u.display_name });
                                    }}
                                  >
                                    🚫
                                  </button>
                                )}
                                <button
                                  type="button"
                                  className="kod-btn kod-btn-secondary py-0.5 px-2 text-xs"
                                  title="Mudar senha"
                                  onClick={() => {
                                    setNewPassword('');
                                    setPassTarget({ id: u.id, name: u.display_name });
                                  }}
                                >
                                  🔑
                                </button>
                                <button
                                  type="button"
                                  className="kod-btn kod-btn-outline border-kod-danger text-kod-danger py-0.5 px-2 text-xs"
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
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}

      {/* Modal: Banir */}
      <BaseModal
        show={Boolean(banTarget)}
        onClose={() => !savingAction && setBanTarget(null)}
        title="🚫 Banir Usuário"
        borderVariant="danger"
        disableClose={savingAction}
        footer={
          <>
            <button
              type="button"
              className="kod-btn kod-btn-sm kod-btn-secondary"
              disabled={savingAction}
              onClick={() => setBanTarget(null)}
            >
              Cancelar
            </button>
            <button
              type="button"
              className="kod-btn kod-btn-sm kod-btn-danger font-bold"
              disabled={savingAction}
              onClick={handleConfirmBan}
            >
              {savingAction ? '⏳ Banindo...' : 'Banir'}
            </button>
          </>
        }
      >
        <p className="text-sm text-kod-main mb-3">
          Banir <strong>{banTarget?.name}</strong>?
        </p>
        <label htmlFor="admin-ban-reason" className="block text-xs font-semibold text-kod-main mb-1">
          Motivo:
        </label>
        <textarea
          id="admin-ban-reason"
          className="kod-input text-sm"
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
            <button
              type="button"
              className="kod-btn kod-btn-sm kod-btn-secondary"
              disabled={savingAction}
              onClick={() => setPassTarget(null)}
            >
              Cancelar
            </button>
            <button
              type="button"
              className="kod-btn kod-btn-sm kod-btn-primary font-bold"
              disabled={savingAction}
              onClick={handleConfirmPassword}
            >
              {savingAction ? '⏳ Alterando...' : 'Alterar Senha'}
            </button>
          </>
        }
      >
        <p className="text-sm text-kod-main mb-2">
          Nova senha para <strong>{passTarget?.name}</strong>:
        </p>
        <input
          type="password"
          className="kod-input text-sm"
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
            <button
              type="button"
              className="kod-btn kod-btn-sm kod-btn-secondary"
              disabled={savingAction}
              onClick={() => setEditMatch(null)}
            >
              Cancelar
            </button>
            <button
              type="button"
              className="kod-btn kod-btn-sm kod-btn-primary font-bold"
              disabled={savingAction}
              onClick={handleSaveEditMatch}
            >
              {savingAction ? '⏳ Salvando...' : '💾 Salvar e Recalcular'}
            </button>
          </>
        }
      >
        {editMatch && (
          <div className="space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs text-kod-main mb-1">Nome da Sala</label>
                <input
                  type="text"
                  className="kod-input py-1.5 text-sm"
                  value={editMatch.room_name}
                  onChange={(e) => setEditMatch((m) => ({ ...m, room_name: e.target.value }))}
                />
              </div>
              <div>
                <label className="block text-xs text-kod-main mb-1">Personagem</label>
                <select
                  className="kod-input py-1.5 text-sm"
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

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs text-kod-main mb-1">Ordem de Eliminação</label>
                <input
                  type="number"
                  className="kod-input py-1.5 text-sm"
                  min={1}
                  value={editMatch.elimination_order}
                  onChange={(e) => setEditMatch((m) => ({ ...m, elimination_order: e.target.value }))}
                />
              </div>
              <div>
                <label className="block text-xs text-kod-main mb-1">Eliminado por</label>
                <input
                  type="text"
                  className="kod-input py-1.5 text-sm"
                  value={editMatch.killed_by_player_name}
                  onChange={(e) => setEditMatch((m) => ({ ...m, killed_by_player_name: e.target.value }))}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
              <div>
                <label className="block text-xs text-kod-main mb-1">Jogadores</label>
                <input
                  type="number"
                  className="kod-input py-1.5 text-sm"
                  min={1}
                  max={30}
                  value={editMatch.total_players}
                  onChange={(e) => setEditMatch((m) => ({ ...m, total_players: e.target.value }))}
                />
              </div>
              <div>
                <label className="block text-xs text-kod-main mb-1">Pts Sobrev.</label>
                <input
                  type="number"
                  className="kod-input py-1.5 text-sm"
                  min={0}
                  value={editMatch.survival_points}
                  onChange={(e) => setEditMatch((m) => ({ ...m, survival_points: e.target.value }))}
                />
              </div>
              <div>
                <label className="block text-xs text-kod-main mb-1">Kills</label>
                <input
                  type="number"
                  className="kod-input py-1.5 text-sm"
                  min={0}
                  value={editMatch.eliminations_made}
                  onChange={(e) => setEditMatch((m) => ({ ...m, eliminations_made: e.target.value }))}
                />
              </div>
              <div>
                <label className="block text-xs text-kod-main mb-1">Data</label>
                <input
                  type="datetime-local"
                  className="kod-input py-1.5 text-xs"
                  value={editMatch.ended_at}
                  onChange={(e) => setEditMatch((m) => ({ ...m, ended_at: e.target.value }))}
                />
              </div>
            </div>

            <label className="inline-flex items-center gap-2 text-xs font-bold text-white cursor-pointer pt-1">
              <input
                id="admin-edit-match-winner"
                type="checkbox"
                className="w-4 h-4 accent-kod-success"
                checked={editMatch.is_winner}
                onChange={(e) => setEditMatch((m) => ({ ...m, is_winner: e.target.checked }))}
              />
              <span>🏆 Vencedor da Partida</span>
            </label>
          </div>
        )}
      </BaseModal>
    </>
  );
};

export default AdminUsersTab;
