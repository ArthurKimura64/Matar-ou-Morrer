import { useState, useEffect, useCallback } from 'react';
import { adminService, formatAdminDate } from '../../services/adminService';

const AdminRoomsTab = ({ showToast, requestConfirm, onOpenUser }) => {
  const [rooms, setRooms] = useState([]);
  const [total, setTotal] = useState(0);
  const [includeInactive, setIncludeInactive] = useState(false);
  const [loading, setLoading] = useState(true);

  const [selectedRoomId, setSelectedRoomId] = useState(null);
  const [roomDetail, setRoomDetail] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  const loadRooms = useCallback(async () => {
    setLoading(true);
    try {
      const data = await adminService.listRooms({ includeInactive, limit: 100 });
      setRooms(data?.rooms || []);
      setTotal(data?.total || 0);
    } catch (err) {
      showToast(`Erro ao carregar salas: ${err.message}`, 'error');
    } finally {
      setLoading(false);
    }
  }, [includeInactive, showToast]);

  useEffect(() => {
    loadRooms();
  }, [loadRooms]);

  const openRoomDetail = useCallback(
    async (roomId) => {
      setSelectedRoomId(roomId);
      setLoadingDetail(true);
      try {
        const data = await adminService.getRoomDetail(roomId);
        setRoomDetail(data);
      } catch (err) {
        showToast(`Erro ao carregar sala: ${err.message}`, 'error');
        setSelectedRoomId(null);
        setRoomDetail(null);
      } finally {
        setLoadingDetail(false);
      }
    },
    [showToast]
  );

  const handleForceEndMatch = (roomId, roomName) => {
    requestConfirm({
      title: '⏹️ Forçar Fim da Partida',
      message: `Forçar encerramento da partida na sala "${roomName}"? Nenhum histórico será salvo.`,
      confirmLabel: 'Forçar Encerramento',
      confirmVariant: 'warning',
      onConfirm: async () => {
        try {
          await adminService.forceEndMatch(roomId);
          showToast(`Partida encerrada em "${roomName}".`, 'success');
          if (selectedRoomId === roomId) openRoomDetail(roomId);
          else loadRooms();
        } catch (err) {
          showToast(err.message, 'error');
        }
      }
    });
  };

  const handleDeleteRoom = (roomId, roomName) => {
    requestConfirm({
      title: '🗑️ Deletar Sala',
      message: `Deletar permanentemente a sala "${roomName}" (${roomId}) e desconectar seus jogadores?`,
      confirmLabel: 'Deletar Sala',
      confirmVariant: 'danger',
      onConfirm: async () => {
        try {
          await adminService.deleteRoom(roomId);
          showToast(`Sala "${roomName}" deletada.`, 'success');
          if (selectedRoomId === roomId) {
            setSelectedRoomId(null);
            setRoomDetail(null);
          }
          loadRooms();
        } catch (err) {
          showToast(err.message, 'error');
        }
      }
    });
  };

  const handleClearCombats = (roomId) => {
    requestConfirm({
      title: '⚔️ Limpar Combates Travados',
      message: 'Remover todos os combates ativos ou pendentes desta sala?',
      confirmLabel: 'Limpar Combates',
      confirmVariant: 'warning',
      onConfirm: async () => {
        try {
          const res = await adminService.clearRoomCombats(roomId);
          showToast(`Combates removidos: ${res?.combats_removed || 0}`, 'success');
        } catch (err) {
          showToast(err.message, 'error');
        }
      }
    });
  };

  const handleSetMaster = (roomId, playerId, playerName) => {
    requestConfirm({
      title: '👑 Alterar Anfitrião',
      message: `Tornar "${playerName}" o novo Anfitrião desta sala?`,
      confirmLabel: 'Definir Anfitrião',
      confirmVariant: 'warning',
      onConfirm: async () => {
        try {
          await adminService.setRoomMaster(roomId, playerId);
          showToast(`"${playerName}" agora é o Anfitrião da sala!`, 'success');
          openRoomDetail(roomId);
        } catch (err) {
          showToast(err.message, 'error');
        }
      }
    });
  };

  const handleKickPlayer = (roomId, playerId, playerName) => {
    requestConfirm({
      title: '👢 Expulsar Jogador',
      message: `Expulsar "${playerName}" desta sala?`,
      confirmLabel: 'Expulsar',
      confirmVariant: 'danger',
      onConfirm: async () => {
        try {
          await adminService.kickFromRoom(roomId, playerId);
          showToast(`"${playerName}" expulso da sala.`, 'success');
          openRoomDetail(roomId);
        } catch (err) {
          showToast(err.message, 'error');
        }
      }
    });
  };

  if (selectedRoomId) {
    const r = roomDetail?.room;
    const players = roomDetail?.players || [];

    return (
      <section className="space-y-4" aria-label="Detalhes da sala">
        <button
          type="button"
          className="kod-btn kod-btn-sm kod-btn-outline"
          onClick={() => {
            setSelectedRoomId(null);
            setRoomDetail(null);
          }}
        >
          ← Voltar à lista de salas
        </button>

        {loadingDetail || !r ? (
          <div className="flex items-center justify-center gap-2 py-12 text-kod-muted text-sm">
            <span className="kod-spinner text-kod-primary" role="status" aria-hidden="true" />
            <span>Carregando sala...</span>
          </div>
        ) : (
          <>
            <article className="kod-card overflow-hidden">
              <header className="kod-card-header px-4 py-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-white m-0">{r.name || '—'}</h2>
                  <small className="text-xs text-kod-muted">Código: {r.id}</small>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    className="kod-btn kod-btn-sm kod-btn-outline border-kod-info text-kod-info"
                    onClick={() => handleClearCombats(r.id)}
                  >
                    ⚔️ Limpar Combates
                  </button>
                  {r.match_status && (
                    <button
                      type="button"
                      className="kod-btn kod-btn-sm kod-btn-outline border-kod-warning text-kod-warning"
                      onClick={() => handleForceEndMatch(r.id, r.name)}
                    >
                      ⏹️ Forçar Fim da Partida
                    </button>
                  )}
                  <button
                    type="button"
                    className="kod-btn kod-btn-sm kod-btn-outline border-kod-danger text-kod-danger"
                    onClick={() => handleDeleteRoom(r.id, r.name)}
                  >
                    🗑️ Deletar Sala
                  </button>
                </div>
              </header>

              <div className="p-4 grid grid-cols-2 md:grid-cols-4 gap-3 text-center">
                <div>
                  <small className="block text-xs text-kod-muted">Anfitrião</small>
                  <strong className="text-sm text-white">{r.master_name || '—'}</strong>
                </div>
                <div>
                  <small className="block text-xs text-kod-muted">Status</small>
                  {r.match_status ? (
                    <span className="kod-badge bg-kod-warning text-zinc-950">Em Partida</span>
                  ) : r.is_active ? (
                    <span className="kod-badge bg-kod-success text-white">Ativa</span>
                  ) : (
                    <span className="kod-badge bg-kod-sec text-kod-main">Inativa</span>
                  )}
                </div>
                <div>
                  <small className="block text-xs text-kod-muted">Criada em</small>
                  <time className="text-xs text-kod-main" dateTime={r.created_at}>
                    {formatAdminDate(r.created_at)}
                  </time>
                </div>
                <div>
                  <small className="block text-xs text-kod-muted">Última atividade</small>
                  <time className="text-xs text-kod-main" dateTime={r.last_activity}>
                    {formatAdminDate(r.last_activity)}
                  </time>
                </div>
              </div>
            </article>

            <section className="kod-card overflow-hidden" aria-label="Jogadores na sala">
              <header className="kod-card-header px-4 py-2.5">
                <h3 className="text-sm font-bold text-white m-0">👥 Jogadores na Sala ({players.length})</h3>
              </header>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs sm:text-sm border-collapse">
                  <thead>
                    <tr className="bg-kod-card-inner text-kod-accent border-b-2 border-kod-border">
                      <th className="py-2 px-4">Nome</th>
                      <th className="py-2 px-2">Conta</th>
                      <th className="py-2 px-2">Personagem</th>
                      <th className="py-2 px-2">Status</th>
                      <th className="py-2 px-2">Conectado</th>
                      <th className="py-2 px-2">Entrou em</th>
                      <th className="py-2 px-4">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-kod-border">
                    {players.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="text-center text-kod-muted py-6">
                          Nenhum jogador nesta sala.
                        </td>
                      </tr>
                    ) : (
                      players.map((p) => (
                        <tr key={p.id} className="hover:bg-kod-card-hover transition-colors">
                          <td className="py-2 px-4 font-semibold text-white">{p.name}</td>
                          <td className="py-2 px-2">
                            {p.display_name ? (
                              <>
                                {p.display_name}
                                {p.banned_at && (
                                  <span className="kod-badge bg-kod-danger text-white ml-1.5 text-[10px]">Banido</span>
                                )}
                              </>
                            ) : (
                              <span className="text-kod-muted">Sem conta</span>
                            )}
                          </td>
                          <td className="py-2 px-2">{p.character_name || '—'}</td>
                          <td className="py-2 px-2">
                            {p.status === 'ready' || p.status === 'playing' ? (
                              <span className="kod-badge bg-kod-primary text-white">Pronto</span>
                            ) : p.status === 'creating' ? (
                              <span className="kod-badge bg-kod-info text-zinc-950">Criando</span>
                            ) : (
                              <span className="kod-badge bg-kod-sec text-kod-main">Selecionando</span>
                            )}
                          </td>
                          <td className="py-2 px-2">
                            {p.is_connected ? (
                              <span className="kod-badge bg-kod-success text-white">🟢 Sim</span>
                            ) : (
                              <span className="kod-badge bg-kod-sec text-kod-main">🔴 Não</span>
                            )}
                          </td>
                          <td className="py-2 px-2 whitespace-nowrap">
                            <time className="text-xs text-kod-muted" dateTime={p.joined_at}>
                              {formatAdminDate(p.joined_at)}
                            </time>
                          </td>
                          <td className="py-2 px-4">
                            <div className="flex gap-1">
                              <button
                                type="button"
                                className="kod-btn kod-btn-outline border-kod-warning text-kod-warning py-0.5 px-2 text-xs"
                                title="Tornar Anfitrião"
                                onClick={() => handleSetMaster(r.id, p.id, p.name)}
                              >
                                👑
                              </button>
                              <button
                                type="button"
                                className="kod-btn kod-btn-outline border-kod-danger text-kod-danger py-0.5 px-2 text-xs"
                                title="Expulsar da sala"
                                onClick={() => handleKickPlayer(r.id, p.id, p.name)}
                              >
                                👢
                              </button>
                              {p.user_id && onOpenUser && (
                                <button
                                  type="button"
                                  className="kod-btn kod-btn-outline border-kod-primary text-kod-primary py-0.5 px-2 text-xs"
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
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}
      </section>
    );
  }

  return (
    <section className="space-y-3" aria-label="Lista de salas">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-bold text-white m-0 flex items-center gap-2">
          <span>🚪 Salas</span>
          <span className="kod-badge bg-kod-sec text-kod-main">{total}</span>
        </h2>
        <div className="flex items-center gap-3">
          <label className="inline-flex items-center gap-2 text-xs text-kod-main cursor-pointer">
            <input
              id="admin-show-inactive-rooms"
              type="checkbox"
              className="w-4 h-4 accent-kod-primary"
              checked={includeInactive}
              onChange={(e) => setIncludeInactive(e.target.checked)}
            />
            <span>Mostrar inativas</span>
          </label>
          <button
            type="button"
            className="kod-btn kod-btn-sm kod-btn-outline"
            disabled={loading}
            onClick={loadRooms}
          >
            🔄
          </button>
        </div>
      </header>

      <div className="kod-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm border-collapse">
            <thead>
              <tr className="bg-kod-card-inner text-kod-accent border-b-2 border-kod-border">
                <th className="py-2.5 px-4">ID</th>
                <th className="py-2.5 px-2">Nome</th>
                <th className="py-2.5 px-2">Anfitrião</th>
                <th className="py-2.5 px-2">Jogadores</th>
                <th className="py-2.5 px-2">Status</th>
                <th className="py-2.5 px-2">Criada em</th>
                <th className="py-2.5 px-4">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-kod-border">
              {loading ? (
                <tr>
                  <td colSpan={7} className="text-center text-kod-muted py-8">
                    Carregando salas...
                  </td>
                </tr>
              ) : rooms.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center text-kod-muted py-8">
                    Nenhuma sala encontrada.
                  </td>
                </tr>
              ) : (
                rooms.map((r) => (
                  <tr
                    key={r.id}
                    className="cursor-pointer hover:bg-kod-card-hover transition-colors"
                    onClick={() => openRoomDetail(r.id)}
                  >
                    <td className="py-2.5 px-4">
                      <code className="text-kod-info">{r.id}</code>
                    </td>
                    <td className="py-2.5 px-2">
                      <button
                        type="button"
                        className="bg-transparent border-0 p-0 text-left text-white font-bold hover:underline"
                        onClick={(e) => {
                          e.stopPropagation();
                          openRoomDetail(r.id);
                        }}
                      >
                        {r.name}
                      </button>
                    </td>
                    <td className="py-2.5 px-2">{r.master_name || '—'}</td>
                    <td className="py-2.5 px-2">
                      <span className="kod-badge bg-kod-info text-zinc-950">{r.connected_players || 0}</span>
                      <small className="text-kod-muted ml-1">/{r.total_players || 0}</small>
                    </td>
                    <td className="py-2.5 px-2">
                      {r.match_status ? (
                        <span className="kod-badge bg-kod-warning text-zinc-950">Em Partida</span>
                      ) : r.is_active ? (
                        <span className="kod-badge bg-kod-success text-white">Ativa</span>
                      ) : (
                        <span className="kod-badge bg-kod-sec text-kod-main">Inativa</span>
                      )}
                    </td>
                    <td className="py-2.5 px-2 whitespace-nowrap">
                      <time className="text-xs text-kod-muted" dateTime={r.created_at}>
                        {formatAdminDate(r.created_at)}
                      </time>
                    </td>
                    <td className="py-2.5 px-4">
                      <div className="flex gap-1">
                        <button
                          type="button"
                          className="kod-btn kod-btn-outline border-kod-primary text-kod-primary py-0.5 px-2 text-xs"
                          title="Gerenciar sala"
                          aria-label={`Gerenciar sala ${r.name}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            openRoomDetail(r.id);
                          }}
                        >
                          👁️
                        </button>
                        {r.match_status && (
                          <button
                            type="button"
                            className="kod-btn kod-btn-outline border-kod-warning text-kod-warning py-0.5 px-2 text-xs"
                            title="Forçar fim da partida"
                            aria-label={`Forçar fim da partida em ${r.name}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleForceEndMatch(r.id, r.name);
                            }}
                          >
                            ⏹️
                          </button>
                        )}
                        <button
                          type="button"
                          className="kod-btn kod-btn-outline border-kod-danger text-kod-danger py-0.5 px-2 text-xs"
                          title="Deletar sala"
                          aria-label={`Deletar sala ${r.name}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteRoom(r.id, r.name);
                          }}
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
  );
};

export default AdminRoomsTab;
