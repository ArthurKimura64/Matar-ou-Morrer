import React, { useState, useEffect, useCallback } from 'react';
import { adminService, formatAdminDate } from '../../services/adminService';

const ACTION_LABELS = {
  ban_user: '🚫 Banimento',
  unban_user: '✅ Desbanimento',
  kick_player: '👢 Expulsão',
  force_end_match: '⏹️ Fim Forçado',
  delete_room: '🗑️ Sala Deletada',
  clear_combats: '⚔️ Combates Limpos',
  change_master: '👑 Mestre Alterado',
  reset_stats: '🧹 Stats Zeradas',
  update_stats: '📊 Stats Editadas',
  recalculate_stats: '🔄 Stats Recalculadas',
  update_profile: '✏️ Perfil Editado',
  delete_match: '🗑️ Partida Removida',
  delete_match_participant: '👤➖ Participante Removido',
  create_match: '➕ Partida Criada',
  update_match: '✏️ Partida Editada',
  edit_full_match: '✏️ Partida Completa Editada',
  repair_matches: '🔧 Históricos Reparados',
  auto_merge_matches: '🔗 Merge Automático',
  delete_user: '🗑️ Conta Deletada',
  update_setting: '⚙️ Config Alterada',
  create_user: '➕ Conta Criada',
  change_password: '🔑 Senha Alterada'
};

const LOG_LIMIT = 30;

export const AdminLogsTab = ({ showToast }) => {
  const [logs, setLogs] = useState([]);
  const [total, setTotal] = useState(0);
  const [offset, setOffset] = useState(0);
  const [loading, setLoading] = useState(true);

  const loadLogs = useCallback(
    async (targetOffset = 0) => {
      setLoading(true);
      try {
        const data = await adminService.getAuditLog({ limit: LOG_LIMIT, offset: targetOffset });
        setLogs(data?.logs || []);
        setTotal(data?.total || 0);
        setOffset(targetOffset);
      } catch (err) {
        showToast(`Erro ao carregar auditoria: ${err.message}`, 'error');
      } finally {
        setLoading(false);
      }
    },
    [showToast]
  );

  useEffect(() => {
    loadLogs(0);
  }, [loadLogs]);

  const page = Math.floor(offset / LOG_LIMIT) + 1;
  const totalPages = Math.max(1, Math.ceil(total / LOG_LIMIT));

  return (
    <section className="space-y-3" aria-label="Log de auditoria administrativa">
      <header className="flex items-center justify-between gap-2">
        <h2 className="text-lg font-bold text-white m-0">📋 Log de Auditoria</h2>
        <button
          type="button"
          className="kod-btn kod-btn-sm kod-btn-outline"
          disabled={loading}
          onClick={() => loadLogs(offset)}
        >
          🔄 Atualizar
        </button>
      </header>

      <div className="kod-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm border-collapse">
            <thead>
              <tr className="bg-kod-card-inner text-kod-accent border-b-2 border-kod-border">
                <th className="py-2.5 px-4">Admin</th>
                <th className="py-2.5 px-2">Ação</th>
                <th className="py-2.5 px-2">Alvo</th>
                <th className="py-2.5 px-2">Detalhes</th>
                <th className="py-2.5 px-4">Data</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-kod-border">
              {loading ? (
                <tr>
                  <td colSpan={5} className="text-center text-kod-muted py-8">
                    Carregando auditoria...
                  </td>
                </tr>
              ) : logs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="text-center text-kod-muted py-8">
                    Nenhum registro de auditoria.
                  </td>
                </tr>
              ) : (
                logs.map((l) => {
                  const details = l.details || {};
                  const targetText =
                    details.display_name ||
                    details.player_name ||
                    details.new_master_name ||
                    details.room_name ||
                    (details.new_display_name ? `→ ${details.new_display_name}` : '');

                  let detailText = '—';
                  if (details.reason) detailText = `Motivo: ${details.reason}`;
                  else if (details.players_removed !== undefined)
                    detailText = `${details.players_removed} jogadores removidos`;
                  else if (details.combats_removed !== undefined)
                    detailText = `${details.combats_removed} combates removidos`;
                  else if (details.key !== undefined) detailText = `${details.key} = ${details.value}`;

                  return (
                    <tr key={l.id} className="hover:bg-kod-card-hover transition-colors">
                      <td className="py-2 px-4">{l.admin_name || '—'}</td>
                      <td className="py-2 px-2">{ACTION_LABELS[l.action] || l.action}</td>
                      <td className="py-2 px-2">
                        {targetText}
                        {l.target_room_id && <code className="text-kod-info ml-1">{l.target_room_id}</code>}
                        {!targetText && !l.target_room_id && '—'}
                      </td>
                      <td className="py-2 px-2 text-xs text-kod-muted">{detailText}</td>
                      <td className="py-2 px-4 whitespace-nowrap">
                        <time className="text-xs text-kod-muted" dateTime={l.created_at}>
                          {formatAdminDate(l.created_at)}
                        </time>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <nav className="flex items-center justify-center gap-3 pt-1" aria-label="Paginação de auditoria">
        <button
          type="button"
          className="kod-btn kod-btn-sm kod-btn-secondary"
          disabled={loading || offset === 0}
          onClick={() => loadLogs(Math.max(0, offset - LOG_LIMIT))}
        >
          ← Anterior
        </button>
        <span className="text-xs text-kod-muted">
          Página {page} de {totalPages} ({total} registros)
        </span>
        <button
          type="button"
          className="kod-btn kod-btn-sm kod-btn-secondary"
          disabled={loading || offset + LOG_LIMIT >= total}
          onClick={() => loadLogs(offset + LOG_LIMIT)}
        >
          Próximo →
        </button>
      </nav>
    </section>
  );
};

export const AdminToolsTab = ({ showToast, requestConfirm }) => {
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);

  const handleCleanup = () => {
    requestConfirm({
      title: '🧹 Limpeza de Inativos',
      message: 'Remover jogadores desconectados e desativar salas vazias inativas?',
      confirmLabel: 'Executar Limpeza',
      confirmVariant: 'danger',
      onConfirm: async () => {
        setBusy(true);
        try {
          const data = await adminService.cleanupInactiveData();
          setResult({ type: 'cleanup', data });
          showToast('Limpeza executada!', 'success');
        } catch (err) {
          showToast(err.message, 'error');
        } finally {
          setBusy(false);
        }
      }
    });
  };

  const handleAutoEndStale = () => {
    requestConfirm({
      title: '⏱️ Encerrar Partidas Paradas',
      message: 'Finalizar partidas sem atividade há mais de 2 horas salvando a pontuação?',
      confirmLabel: 'Encerrar Paradas',
      confirmVariant: 'warning',
      onConfirm: async () => {
        setBusy(true);
        try {
          const data = await adminService.autoEndStaleMatches();
          setResult({ type: 'stale', data });
          showToast('Verificação concluída!', 'success');
        } catch (err) {
          showToast(err.message, 'error');
        } finally {
          setBusy(false);
        }
      }
    });
  };

  const handleTestSystem = async () => {
    setBusy(true);
    try {
      const data = await adminService.testCleanupSystem();
      setResult({ type: 'diagnostic', data });
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleDebugRooms = async () => {
    setBusy(true);
    try {
      const raw = await adminService.debugRoomCleanup();
      const list = Array.isArray(raw) ? raw : raw?.rooms_to_cleanup || [];
      setResult({ type: 'rooms', data: list });
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="space-y-4" aria-label="Ferramentas do sistema">
      <h2 className="text-lg font-bold text-white m-0">🧰 Ferramentas do Sistema</h2>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <article className="kod-card p-4 text-center flex flex-col justify-between gap-3">
          <div>
            <div className="text-3xl" aria-hidden="true">
              🧹
            </div>
            <h3 className="text-sm font-bold text-white mt-2 mb-1">Limpeza de Inativos</h3>
            <p className="text-xs text-kod-muted m-0">
              Remove jogadores desconectados e desativa salas vazias
            </p>
          </div>
          <button type="button" className="kod-btn kod-btn-sm kod-btn-danger w-full" disabled={busy} onClick={handleCleanup}>
            Executar Limpeza
          </button>
        </article>

        <article className="kod-card p-4 text-center flex flex-col justify-between gap-3">
          <div>
            <div className="text-3xl" aria-hidden="true">
              ⏱️
            </div>
            <h3 className="text-sm font-bold text-white mt-2 mb-1">Partidas Paradas</h3>
            <p className="text-xs text-kod-muted m-0">
              Finaliza partidas paradas há mais de 2h salvando pontos
            </p>
          </div>
          <button
            type="button"
            className="kod-btn kod-btn-sm kod-btn-primary w-full"
            disabled={busy}
            onClick={handleAutoEndStale}
          >
            Encerrar Paradas
          </button>
        </article>

        <article className="kod-card p-4 text-center flex flex-col justify-between gap-3">
          <div>
            <div className="text-3xl" aria-hidden="true">
              🧪
            </div>
            <h3 className="text-sm font-bold text-white mt-2 mb-1">Diagnóstico Geral</h3>
            <p className="text-xs text-kod-muted m-0">
              Inspeciona estatísticas de salas, jogadores e combates
            </p>
          </div>
          <button
            type="button"
            className="kod-btn kod-btn-sm kod-btn-warning w-full"
            disabled={busy}
            onClick={handleTestSystem}
          >
            Diagnosticar
          </button>
        </article>

        <article className="kod-card p-4 text-center flex flex-col justify-between gap-3">
          <div>
            <div className="text-3xl" aria-hidden="true">
              🔍
            </div>
            <h3 className="text-sm font-bold text-white mt-2 mb-1">Inspecionar Salas</h3>
            <p className="text-xs text-kod-muted m-0">
              Verifica tempo de vida e elegibilidade de limpeza
            </p>
          </div>
          <button type="button" className="kod-btn kod-btn-sm kod-btn-info w-full" disabled={busy} onClick={handleDebugRooms}>
            Inspecionar
          </button>
        </article>
      </div>

      {result && (
        <section className="kod-card overflow-hidden" aria-label="Resultado da ferramenta">
          <header className="kod-card-header px-4 py-2.5 flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-white m-0">📋 Resultado da Ferramenta</h3>
            <button
              type="button"
              className="kod-btn kod-btn-secondary py-0.5 px-2 text-xs"
              aria-label="Fechar resultado"
              onClick={() => setResult(null)}
            >
              ✕
            </button>
          </header>
          <div className="p-4">
            {result.type === 'cleanup' && (
              <div className="rounded-kod-btn border border-kod-success/60 bg-kod-success/15 p-3 text-sm text-kod-main">
                ✅ Limpeza concluída! Jogadores removidos: <strong>{result.data?.players_deleted ?? 0}</strong> •
                Salas desativadas: <strong>{result.data?.rooms_deleted ?? 0}</strong>
              </div>
            )}

            {result.type === 'stale' && (
              <div className="rounded-kod-btn border border-kod-info/60 bg-kod-info/15 p-3 text-sm text-kod-main">
                ⏱️ Verificação concluída! Partidas encerradas automaticamente:{' '}
                <strong>{result.data?.matches_ended ?? 0}</strong>
              </div>
            )}

            {result.type === 'diagnostic' && (
              <div
                className={`rounded-kod-btn border p-3 text-sm ${
                  result.data?.test_passed !== false
                    ? 'border-kod-success/60 bg-kod-success/15'
                    : 'border-kod-warning/60 bg-kod-warning/15'
                }`}
              >
                <strong>{result.data?.test_passed !== false ? '✅ SISTEMA OPERACIONAL' : '⚠️ ATENÇÃO'}</strong>
                <pre className="mt-2 mb-0 text-xs text-kod-main max-h-80 overflow-auto">
                  {JSON.stringify(result.data, null, 2)}
                </pre>
              </div>
            )}

            {result.type === 'rooms' &&
              (result.data.length === 0 ? (
                <p className="text-sm text-kod-muted m-0">Nenhuma sala registrada no momento.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-kod-card-inner text-kod-accent border-b border-kod-border">
                        <th className="py-2 px-3">Código</th>
                        <th className="py-2 px-2">Nome</th>
                        <th className="py-2 px-2">Jogadores</th>
                        <th className="py-2 px-2">Conectados</th>
                        <th className="py-2 px-2">Status</th>
                        <th className="py-2 px-3">Diagnóstico</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-kod-border">
                      {result.data.map((r) => (
                        <tr
                          key={r.room_id || r.id}
                          className={r.should_be_deleted ? 'bg-kod-danger/15' : ''}
                        >
                          <td className="py-2 px-3">
                            <code className="text-kod-info">{r.room_id || r.id}</code>
                          </td>
                          <td className="py-2 px-2">{r.room_name || r.name || 'N/A'}</td>
                          <td className="py-2 px-2">{r.players_count ?? 0}</td>
                          <td className="py-2 px-2">{r.connected_players_count ?? r.connected_players ?? 0}</td>
                          <td className="py-2 px-2">
                            {r.should_be_deleted ? '🗑️ Elegível p/ Limpeza' : '✅ Saudável'}
                          </td>
                          <td className="py-2 px-3 text-kod-muted">{r.deletion_reason || ''}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ))}
          </div>
        </section>
      )}
    </section>
  );
};
