import { useState, useEffect, useCallback } from 'react';
import { adminService, formatAdminDate, toDatetimeLocalValue } from '../../services/adminService';
import BaseModal from '../../components/BaseModal';

const createEmptyParticipant = () => ({
  _key: `p_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
  user_id: '',
  player_name: '',
  character_name: '',
  eliminations_made: 0,
  survival_points: 0,
  elimination_order: '',
  killed_by_player_name: '',
  is_winner: false
});

const AdminMatchesTab = ({ showToast, requestConfirm, characterNames = [] }) => {
  const [matches, setMatches] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [allUsers, setAllUsers] = useState([]);
  const [fullMatch, setFullMatch] = useState(null);
  const [saving, setSaving] = useState(false);

  const loadMatches = useCallback(async () => {
    setLoading(true);
    try {
      const data = await adminService.getMatchHistory({ limit: 100, offset: 0 });
      setMatches(data?.matches || []);
      setTotal(data?.total || 0);
    } catch (err) {
      showToast(`Erro ao carregar partidas: ${err.message}`, 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadMatches();
  }, [loadMatches]);

  const ensureUsersLoaded = useCallback(async () => {
    if (allUsers.length > 0) return;
    try {
      const res = await adminService.listUsers({ limit: 500 });
      setAllUsers(res?.users || []);
    } catch (err) {
      showToast(`Aviso ao carregar lista de contas: ${err.message}`, 'warning');
    }
  }, [allUsers.length, showToast]);

  const openFullEditor = async (m) => {
    await ensureUsersLoaded();
    const parts = (m.participants || []).map((p, idx) => ({
      _key: p.id || `part_${idx}`,
      user_id: p.user_id || '',
      player_name: p.player_name || '',
      character_name: p.character_name || '',
      eliminations_made: p.eliminations_made ?? 0,
      survival_points: p.survival_points ?? 0,
      elimination_order: p.elimination_order ?? '',
      killed_by_player_name: p.killed_by_player_name || '',
      is_winner: Boolean(p.is_winner)
    }));

    if (parts.length === 0 && m.winner_player_name) {
      parts.push({
        ...createEmptyParticipant(),
        user_id: m.winner_user_id || '',
        player_name: m.winner_player_name,
        survival_points: Math.max((m.total_players || 2) - 1, 0),
        is_winner: true
      });
    }

    setFullMatch({
      id: m.id,
      room_name: m.room_name || '',
      total_players: m.total_players || 2,
      ended_at: toDatetimeLocalValue(m.ended_at),
      participants: parts
    });
  };

  const updateParticipantField = (idx, field, value) => {
    setFullMatch((prev) => {
      if (!prev) return prev;
      const nextParts = prev.participants.map((p, i) => {
        if (i !== idx) return p;
        const updated = { ...p, [field]: value };
        if (field === 'user_id' && value && (!p.player_name || p.player_name.startsWith('Jogador'))) {
          const found = allUsers.find((u) => u.id === value);
          if (found?.display_name) updated.player_name = found.display_name;
        }
        return updated;
      });
      return { ...prev, participants: nextParts };
    });
  };

  const handleSaveFullMatch = async () => {
    if (!fullMatch?.id) return;
    setSaving(true);
    try {
      const participants = fullMatch.participants.map((p) => ({
        user_id: p.user_id || null,
        player_name: p.player_name.trim() || 'Jogador',
        character_name: p.character_name || null,
        eliminations_made: parseInt(p.eliminations_made, 10) || 0,
        survival_points: parseInt(p.survival_points, 10) || 0,
        elimination_order:
          !p.is_winner && p.elimination_order !== '' ? parseInt(p.elimination_order, 10) : null,
        killed_by_player_name:
          !p.is_winner && p.killed_by_player_name.trim() ? p.killed_by_player_name.trim() : null,
        is_winner: Boolean(p.is_winner)
      }));

      await adminService.saveFullMatch({
        p_match_id: fullMatch.id,
        p_room_name: fullMatch.room_name.trim() || 'Sala',
        p_total_players: parseInt(fullMatch.total_players, 10) || Math.max(participants.length, 2),
        p_ended_at: fullMatch.ended_at ? new Date(fullMatch.ended_at).toISOString() : null,
        p_participants: participants
      });

      setFullMatch(null);
      showToast('Partida salva e estatísticas atualizadas!', 'success');
      loadMatches();
    } catch (err) {
      showToast(`Erro ao salvar partida: ${err.message}`, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleRepairMatches = () => {
    requestConfirm({
      title: '🔧 Reparar e Vincular Históricos',
      message:
        'Vincular automaticamente participantes às contas de nome único e restaurar vencedores ausentes?',
      confirmLabel: 'Reparar Agora',
      confirmVariant: 'success',
      onConfirm: async () => {
        try {
          const d = await adminService.repairAndLinkMatches();
          showToast(
            `Sincronizado! Vinculados: ${d?.linked_participants || 0} | Vencedores restaurados: ${d?.created_winners || 0}`,
            'success'
          );
          loadMatches();
        } catch (err) {
          showToast(err.message, 'error');
        }
      }
    });
  };

  const handleAutoMerge = async () => {
    try {
      const preview = await adminService.autoMergeMatches(true);
      const found = preview?.groups_found || 0;
      if (found === 0) {
        showToast('Nenhuma partida duplicada encontrada!', 'info');
        return;
      }
      requestConfirm({
        title: '🔗 Unificar Partidas Duplicadas',
        message: `Foram encontrados ${found} grupo(s) de partidas duplicadas. Deseja unificá-las e recalcular os pontos?`,
        confirmLabel: 'Unificar',
        confirmVariant: 'warning',
        onConfirm: async () => {
          try {
            const res = await adminService.autoMergeMatches(false);
            showToast(`Unificadas ${res?.groups_merged || 0} partidas!`, 'success');
            loadMatches();
          } catch (err) {
            showToast(err.message, 'error');
          }
        }
      });
    } catch (err) {
      showToast(`Erro ao verificar duplicadas: ${err.message}`, 'error');
    }
  };

  const handleDeleteMatch = (matchId, roomName) => {
    requestConfirm({
      title: '🗑️ Apagar Partida',
      message: `Remover partida "${roomName}" do histórico? Isso recalcula as estatísticas de TODOS os participantes.`,
      confirmLabel: 'Apagar',
      confirmVariant: 'danger',
      onConfirm: async () => {
        try {
          await adminService.deleteMatch(matchId);
          showToast('Partida removida!', 'success');
          loadMatches();
        } catch (err) {
          showToast(err.message, 'error');
        }
      }
    });
  };

  return (
    <>
      <section className="space-y-3" aria-label="Histórico geral de partidas">
        <header className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-white m-0 flex items-center gap-2">
              <span>🎮 Histórico Geral de Partidas</span>
              <span className="kod-badge bg-kod-sec text-kod-main">{total}</span>
            </h2>
            <small className="text-xs text-kod-muted">
              🔗 vinculado à conta | ⚠️ sem conta vinculada (clique em ✏️ para vincular)
            </small>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="kod-btn kod-btn-sm kod-btn-success" onClick={handleRepairMatches}>
              🔧 Reparar e Vincular
            </button>
            <button
              type="button"
              className="kod-btn kod-btn-sm kod-btn-outline border-kod-warning text-kod-warning"
              onClick={handleAutoMerge}
            >
              🔗 Unificar Duplicadas
            </button>
            <button type="button" className="kod-btn kod-btn-sm kod-btn-outline" onClick={loadMatches}>
              🔄 Atualizar
            </button>
          </div>
        </header>

        <div className="kod-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm border-collapse">
              <thead>
                <tr className="bg-kod-card-inner text-kod-accent border-b-2 border-kod-border">
                  <th className="py-2.5 px-4">ID</th>
                  <th className="py-2.5 px-2">Sala</th>
                  <th className="py-2.5 px-2">Vencedor</th>
                  <th className="py-2.5 px-2">Jogadores</th>
                  <th className="py-2.5 px-2">Participantes</th>
                  <th className="py-2.5 px-2">Concluída em</th>
                  <th className="py-2.5 px-4">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-kod-border">
                {loading ? (
                  <tr>
                    <td colSpan={7} className="text-center text-kod-muted py-8">
                      Carregando partidas...
                    </td>
                  </tr>
                ) : matches.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="text-center text-kod-muted py-8">
                      Nenhuma partida registrada.
                    </td>
                  </tr>
                ) : (
                  matches.map((m) => (
                    <tr key={m.id} className="hover:bg-kod-card-hover transition-colors">
                      <td className="py-2.5 px-4">
                        <code className="text-kod-info">{String(m.id || '').slice(0, 8)}…</code>
                      </td>
                      <td className="py-2.5 px-2">{m.room_name || '—'}</td>
                      <td className="py-2.5 px-2 font-bold text-kod-success">{m.winner_player_name || '—'}</td>
                      <td className="py-2.5 px-2">{m.total_players || 0}</td>
                      <td className="py-2.5 px-2 min-w-60">
                        <small className="text-xs text-kod-main">
                          {m.participants?.length ? (
                            m.participants
                              .map(
                                (p) =>
                                  `${p.user_id ? '🔗' : '⚠️'} ${p.is_winner ? '🏆' : '💀'} ${p.player_name}${
                                    p.character_name ? ` (${p.character_name})` : ''
                                  }`
                              )
                              .join(' | ')
                          ) : (
                            <span className="text-kod-warning">⚠️ Sem participantes (clique em ✏️)</span>
                          )}
                        </small>
                      </td>
                      <td className="py-2.5 px-2 whitespace-nowrap">
                        <time className="text-xs text-kod-muted" dateTime={m.ended_at}>
                          {formatAdminDate(m.ended_at)}
                        </time>
                      </td>
                      <td className="py-2.5 px-4">
                        <div className="flex gap-1">
                          <button
                            type="button"
                            className="kod-btn kod-btn-outline border-kod-primary text-kod-primary py-0.5 px-2 text-xs"
                            title="Editar partida e participantes"
                            onClick={() => openFullEditor(m)}
                          >
                            ✏️
                          </button>
                          <button
                            type="button"
                            className="kod-btn kod-btn-outline border-kod-danger text-kod-danger py-0.5 px-2 text-xs"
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
      </section>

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
              className="kod-btn kod-btn-sm kod-btn-secondary"
              disabled={saving}
              onClick={() => setFullMatch(null)}
            >
              Cancelar
            </button>
            <button
              type="button"
              className="kod-btn kod-btn-sm kod-btn-primary font-bold"
              disabled={saving}
              onClick={handleSaveFullMatch}
            >
              {saving ? '⏳ Salvando...' : '💾 Salvar Partida e Atualizar Stats'}
            </button>
          </>
        }
      >
        {fullMatch && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 pb-3 border-b border-kod-border">
              <div className="md:col-span-5">
                <label htmlFor="admin-match-room-name" className="block text-xs text-kod-main mb-1">
                  Nome da Sala
                </label>
                <input
                  id="admin-match-room-name"
                  type="text"
                  className="kod-input py-1.5 text-sm"
                  value={fullMatch.room_name}
                  onChange={(e) => setFullMatch((m) => ({ ...m, room_name: e.target.value }))}
                />
              </div>
              <div className="md:col-span-3">
                <label htmlFor="admin-match-total-players" className="block text-xs text-kod-main mb-1">
                  Total de Jogadores
                </label>
                <input
                  id="admin-match-total-players"
                  type="number"
                  className="kod-input py-1.5 text-sm"
                  min={1}
                  max={30}
                  value={fullMatch.total_players}
                  onChange={(e) => setFullMatch((m) => ({ ...m, total_players: e.target.value }))}
                />
              </div>
              <div className="md:col-span-4">
                <label htmlFor="admin-match-ended-at" className="block text-xs text-kod-main mb-1">
                  Concluída em
                </label>
                <input
                  id="admin-match-ended-at"
                  type="datetime-local"
                  className="kod-input py-1.5 text-sm"
                  value={fullMatch.ended_at}
                  onChange={(e) => setFullMatch((m) => ({ ...m, ended_at: e.target.value }))}
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-white m-0">
                👥 Participantes ({fullMatch.participants.length})
              </h3>
              <button
                type="button"
                className="kod-btn kod-btn-sm kod-btn-outline border-kod-success text-kod-success"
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

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-kod-card-inner text-kod-accent border-b border-kod-border">
                    <th className="py-2 px-2 min-w-42.5">Conta</th>
                    <th className="py-2 px-2 min-w-32.5">Nome na Sala</th>
                    <th className="py-2 px-2 min-w-35">Personagem</th>
                    <th className="py-2 px-1 w-17.5">Kills</th>
                    <th className="py-2 px-1 w-20">Sobr.</th>
                    <th className="py-2 px-1 w-18.75">Elim.</th>
                    <th className="py-2 px-2 min-w-30">Morto por</th>
                    <th className="py-2 px-1 w-12.5 text-center">🏆</th>
                    <th className="py-2 px-1 w-10" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-kod-border">
                  {fullMatch.participants.map((p, idx) => (
                    <tr key={p._key}>
                      <td className="py-1.5 px-1">
                        <select
                          aria-label={`Conta vinculada do participante ${idx + 1}`}
                          className="kod-input py-1 px-2 text-xs"
                          value={p.user_id}
                          onChange={(e) => updateParticipantField(idx, 'user_id', e.target.value)}
                        >
                          <option value="">⚠️ Sem conta</option>
                          {allUsers.map((u) => (
                            <option key={u.id} value={u.id}>
                              🔗 {u.display_name}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-1.5 px-1">
                        <input
                          type="text"
                          aria-label={`Nome do participante ${idx + 1}`}
                          className="kod-input py-1 px-2 text-xs"
                          value={p.player_name}
                          onChange={(e) => updateParticipantField(idx, 'player_name', e.target.value)}
                        />
                      </td>
                      <td className="py-1.5 px-1">
                        <select
                          aria-label={`Personagem do participante ${idx + 1}`}
                          className="kod-input py-1 px-2 text-xs"
                          value={p.character_name}
                          onChange={(e) => updateParticipantField(idx, 'character_name', e.target.value)}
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
                      <td className="py-1.5 px-1">
                        <input
                          type="number"
                          aria-label={`Eliminações do participante ${idx + 1}`}
                          className="kod-input py-1 px-2 text-xs"
                          min={0}
                          value={p.eliminations_made}
                          onChange={(e) => updateParticipantField(idx, 'eliminations_made', e.target.value)}
                        />
                      </td>
                      <td className="py-1.5 px-1">
                        <input
                          type="number"
                          aria-label={`Pontos de sobrevivência do participante ${idx + 1}`}
                          className="kod-input py-1 px-2 text-xs"
                          min={0}
                          value={p.survival_points}
                          onChange={(e) => updateParticipantField(idx, 'survival_points', e.target.value)}
                        />
                      </td>
                      <td className="py-1.5 px-1">
                        <input
                          type="number"
                          aria-label={`Ordem de eliminação do participante ${idx + 1}`}
                          className="kod-input py-1 px-2 text-xs"
                          min={1}
                          disabled={p.is_winner}
                          value={p.is_winner ? '' : p.elimination_order}
                          onChange={(e) => updateParticipantField(idx, 'elimination_order', e.target.value)}
                        />
                      </td>
                      <td className="py-1.5 px-1">
                        <input
                          type="text"
                          aria-label={`Quem eliminou o participante ${idx + 1}`}
                          className="kod-input py-1 px-2 text-xs"
                          disabled={p.is_winner}
                          value={p.is_winner ? '' : p.killed_by_player_name}
                          onChange={(e) => updateParticipantField(idx, 'killed_by_player_name', e.target.value)}
                        />
                      </td>
                      <td className="py-1.5 px-1 text-center">
                        <input
                          type="checkbox"
                          aria-label={`Marcar participante ${idx + 1} como vencedor`}
                          className="w-4 h-4 accent-kod-success cursor-pointer"
                          checked={p.is_winner}
                          onChange={(e) => updateParticipantField(idx, 'is_winner', e.target.checked)}
                        />
                      </td>
                      <td className="py-1.5 px-1">
                        <button
                          type="button"
                          className="kod-btn kod-btn-outline border-kod-danger text-kod-danger py-0.5 px-2 text-xs"
                          title="Remover participante"
                          aria-label={`Remover participante ${p.player_name || idx + 1}`}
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
          </div>
        )}
      </BaseModal>
    </>
  );
};

export default AdminMatchesTab;
