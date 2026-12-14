import React, { useCallback, useState } from 'react';
import BaseModal from '../../components/BaseModal';
import ConfirmModal from '../../components/ConfirmModal';
import { useRoomContext } from '../../context/RoomContext';
import { RoomService } from '../../services/roomService';

const MatchBar = ({
  room: roomProp,
  roomId: roomIdProp,
  currentPlayer: currentPlayerProp,
  players: playersProp,
  matchStatus: matchStatusProp,
  isAlive: isAliveProp,
  isInMatch: isInMatchProp,
  onMatchUpdate,
  onPlayerRevived = null,
  localization: localizationProp,
  compact = false
}) => {
  const ctx = useRoomContext();
  const room = roomProp ?? ctx?.roomData;
  const roomId = roomIdProp ?? ctx?.roomId ?? room?.id;
  const currentPlayer = currentPlayerProp ?? ctx?.currentPlayerData;
  const players = playersProp ?? ctx?.players ?? [];
  const matchStatus = matchStatusProp !== undefined ? matchStatusProp : (ctx?.matchStatus ?? room?.match_status);
  const isAlive = isAliveProp !== undefined ? isAliveProp : (ctx?.isAlive ?? true);
  const isInMatch = isInMatchProp !== undefined ? isInMatchProp : (ctx?.isInMatch ?? false);
  const localization = localizationProp ?? ctx?.localization ?? {};

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);
  const [showEliminateModal, setShowEliminateModal] = useState(false);
  const [showVictoryModal, setShowVictoryModal] = useState(false);
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [showReviveModal, setShowReviveModal] = useState(false);
  const [reviveHp, setReviveHp] = useState(20);
  const [selectedKillerId, setSelectedKillerId] = useState(null);

  const closeEliminateModal = useCallback(() => {
    if (!loading) setShowEliminateModal(false);
  }, [loading]);

  const connectedPlayers = players.filter((p) => p.is_connected !== false);
  const readyPlayers = connectedPlayers.filter((p) => p.status === 'ready' || p.status === 'playing');

  const matchParticipants = players.filter((p) => p.in_match === true);
  const alivePlayers = matchParticipants.filter((p) => p.is_alive !== false);

  const hasMinPlayers = connectedPlayers.length >= 2;
  const allPlayersReady = hasMinPlayers && readyPlayers.length === connectedPlayers.length;
  const pendingCount = connectedPlayers.length - readyPlayers.length;
  const canStartMatch = !matchStatus && allPlayersReady;

  const isMaster = Boolean(
    room?.master_player_id && currentPlayer?.id && room.master_player_id === currentPlayer.id
  );
  const isLastSurvivor =
    matchStatus === 'in_progress' &&
    isInMatch &&
    isAlive &&
    alivePlayers.length === 1 &&
    alivePlayers[0]?.id === currentPlayer?.id;

  const notifyParent = (roomPatch = null) => {
    if (onMatchUpdate) onMatchUpdate(roomPatch);
  };

  const handleStartMatch = async () => {
    if (!roomId || loading || !canStartMatch) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await RoomService.startMatch(roomId);
      if (!res.success) throw new Error(res.error || 'Não foi possível iniciar a partida');
      notifyParent({
        match_status: 'in_progress',
        match_started_at: new Date().toISOString()
      });
    } catch (err) {
      setErrorMsg(err.message || 'Erro ao iniciar partida');
    } finally {
      setLoading(false);
    }
  };

  const handleDeclareElimination = async () => {
    if (!currentPlayer?.id || loading) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await RoomService.declareElimination(currentPlayer.id, selectedKillerId || null);
      if (!res.success) throw new Error(res.error || 'Erro ao declarar eliminação');
      setShowEliminateModal(false);
      setSelectedKillerId(null);
      notifyParent(null);
    } catch (err) {
      setErrorMsg(err.message || 'Erro ao declarar eliminação');
    } finally {
      setLoading(false);
    }
  };

  const handleEndMatch = async () => {
    if (!roomId || loading) return;
    setShowVictoryModal(false);
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await RoomService.declareVictory(roomId);
      if (!res.success) throw new Error(res.error || 'Erro ao encerrar partida');
      notifyParent({ match_status: null, match_started_at: null });
    } catch (err) {
      setErrorMsg(err.message || 'Erro ao encerrar partida');
    } finally {
      setLoading(false);
    }
  };

  const handleSelfRevive = async (e) => {
    e?.preventDefault();
    if (!roomId || !currentPlayer?.id || loading) return;
    const safeHp = Math.max(1, Math.min(999, Math.floor(Number(reviveHp) || 20)));
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await RoomService.revivePlayer(roomId, currentPlayer.id, safeHp);
      if (!res.success) throw new Error(res.error || 'Erro ao ressuscitar');
      setShowReviveModal(false);
      onPlayerRevived?.({ playerName: currentPlayer.name, reviveHp: safeHp, byMaster: false });
      notifyParent(null);
    } catch (err) {
      setErrorMsg(err.message || 'Erro ao ressuscitar');
    } finally {
      setLoading(false);
    }
  };

  const handleCancelMatch = async () => {
    if (!roomId || loading) return;
    setShowCancelModal(false);
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await RoomService.cancelMatch(roomId);
      if (!res.success) throw new Error(res.error || 'Erro ao cancelar partida');
      notifyParent({ match_status: null, match_started_at: null });
    } catch (err) {
      setErrorMsg(err.message || 'Erro ao cancelar partida');
    } finally {
      setLoading(false);
    }
  };

  const otherPlayers = matchParticipants.filter((p) => p.id !== currentPlayer?.id);
  const noKillerLabel = localization['UI.Match.NoKiller'] || 'Ninguém / Ambiente / Efeito próprio';
  const cleanNoKillerLabel = noKillerLabel.replace(/^[^\p{L}\p{N}]+/u, '').trim();

  return (
    <>
      <section
        className={`bg-black/20 border-t border-kod-border ${compact ? 'px-2.5 py-1.5' : 'px-3.5 py-2.5'}`}
        aria-label="Status da partida"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 w-full">
          {!matchStatus && (
            <>
              <div className="flex flex-wrap items-center gap-2 text-left">
                <span className="font-bold text-white text-xs sm:text-sm">
                  ⚔️ {localization['UI.Match.Preparation'] || 'Preparação da Partida'}
                </span>
                <span className={`kod-badge ${allPlayersReady ? 'bg-kod-success text-white' : 'bg-kod-sec text-kod-main'}`}>
                  {readyPlayers.length} / {connectedPlayers.length}{' '}
                  {localization['UI.Match.PlayersReady'] || 'prontos'}
                </span>
                {!hasMinPlayers ? (
                  <small className="text-xs text-kod-muted">
                    ({localization['UI.Match.MinTwoPlayers'] || 'Mínimo de 2 jogadores na sala para iniciar'})
                  </small>
                ) : !allPlayersReady ? (
                  <small className="text-xs text-kod-muted">
                    ({localization['UI.Match.WaitAllReady'] || `Aguardando todos ficarem prontos (falta ${pendingCount})`})
                  </small>
                ) : null}
              </div>

              <button
                type="button"
                className="kod-btn kod-btn-sm kod-btn-success font-bold px-3"
                disabled={!canStartMatch || loading}
                onClick={handleStartMatch}
              >
                {loading ? '⏳ Iniciando...' : localization['UI.Match.StartMatch'] || '🏁 Iniciar Partida'}
              </button>
            </>
          )}

          {matchStatus === 'in_progress' && (
            <>
              <div className="flex flex-wrap items-center gap-1.5 text-left">
                {!compact && (
                  <span className="kod-badge bg-kod-danger text-white">
                    🔥 {localization['UI.Match.InProgress'] || 'Partida em Andamento'}
                  </span>
                )}
                <span className="kod-badge bg-kod-sec text-kod-main">
                  🟢 {alivePlayers.length}{' '}
                  {alivePlayers.length === 1
                    ? localization['UI.Match.SurvivorSingular'] || 'sobrevivente'
                    : localization['UI.Match.SurvivorPlural'] || 'sobreviventes'}
                </span>

                {!isInMatch && (
                  <span className="kod-badge bg-kod-surface border border-kod-info text-kod-info text-[11px]">
                    👁️ Espectador
                  </span>
                )}

                {isInMatch && !isAlive && (
                  <span className="kod-badge bg-kod-surface border border-kod-danger text-kod-danger text-[11px]">
                    💀 {localization['UI.Match.YouAreEliminated'] || 'Eliminado'}
                    {currentPlayer?.elimination_order ? ` (#${currentPlayer.elimination_order})` : ''}
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {isInMatch && isAlive && !isLastSurvivor && (
                  <button
                    type="button"
                    className="kod-btn kod-btn-sm kod-btn-outline border-kod-danger text-kod-danger hover:bg-kod-danger/15"
                    disabled={loading}
                    onClick={() => {
                      setSelectedKillerId(null);
                      setShowEliminateModal(true);
                    }}
                  >
                    {localization['UI.Match.DeclareEliminated'] || '☠️ Fui Eliminado'}
                  </button>
                )}

                {isInMatch && !isAlive && (
                  <button
                    type="button"
                    className="kod-btn kod-btn-sm kod-btn-outline border-kod-success text-kod-success hover:bg-kod-success/15 font-bold"
                    disabled={loading}
                    onClick={() => {
                      setReviveHp(20);
                      setShowReviveModal(true);
                    }}
                  >
                    ✨ Ressuscitar
                  </button>
                )}

                {isLastSurvivor && (
                  <button
                    type="button"
                    className="kod-btn kod-btn-sm kod-btn-warning font-bold px-3"
                    disabled={loading}
                    onClick={() => setShowVictoryModal(true)}
                  >
                    {loading ? '⏳ Salvando...' : localization['UI.Match.DeclareVictory'] || '🏆 Sou o Vencedor!'}
                  </button>
                )}

                {isMaster && (
                  <button
                    type="button"
                    className="kod-btn kod-btn-sm kod-btn-secondary"
                    disabled={loading}
                    onClick={() => setShowCancelModal(true)}
                    title="Cancelar partida em andamento sem salvar no histórico"
                  >
                    ⏹️ Cancelar
                  </button>
                )}
              </div>
            </>
          )}
        </div>

        {errorMsg && (
          <div
            className="mt-2 rounded-kod-btn border border-kod-danger/60 bg-kod-danger/15 px-2.5 py-1.5 text-xs flex items-center justify-between gap-2"
            role="alert"
          >
            <span>⚠️ {errorMsg}</span>
            <button
              type="button"
              className="bg-transparent border-0 text-white font-bold px-1"
              aria-label="Fechar erro"
              onClick={() => setErrorMsg(null)}
            >
              ✕
            </button>
          </div>
        )}
      </section>

      {/* Modal Visual de Eliminação (HTML5 válido: apenas <span> dentro de <button>) */}
      <BaseModal
        show={showEliminateModal}
        onClose={closeEliminateModal}
        title={`💀 ${localization['UI.Match.DeclareEliminationTitle'] || 'Declarar Eliminação'}`}
        subtitle={localization['UI.Match.WhoKilledYou'] || 'Quem eliminou você nesta rodada?'}
        borderVariant="danger"
        maxWidth="520px"
        disableClose={loading}
        footer={
          <>
            <button
              type="button"
              className="kod-btn kod-btn-sm kod-btn-secondary px-3"
              onClick={closeEliminateModal}
              disabled={loading}
            >
              {localization['UI.Common.Cancel'] || 'Cancelar'}
            </button>
            <button
              type="button"
              className="kod-btn kod-btn-sm kod-btn-danger font-bold px-4"
              onClick={handleDeclareElimination}
              disabled={loading}
            >
              {loading
                ? '⏳ Confirmando...'
                : localization['UI.Match.ConfirmElimination'] || '☠️ Confirmar Eliminação'}
            </button>
          </>
        }
      >
        <div className="space-y-2">
          {otherPlayers.map((p) => {
            const isSelected = selectedKillerId === p.id;
            const isOpponentDead = p.is_alive === false;

            return (
              <button
                key={p.id}
                type="button"
                disabled={loading}
                aria-pressed={isSelected}
                onClick={() => setSelectedKillerId(p.id)}
                className={`kod-card w-full text-left px-3.5 py-2.5 flex items-center justify-between gap-2 transition-colors ${
                  isSelected
                    ? 'border-2 border-kod-danger bg-kod-danger/20'
                    : 'hover:bg-kod-card-hover'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <span className="text-lg shrink-0" aria-hidden="true">
                    ⚔️
                  </span>
                  <span className="min-w-0">
                    <span className="flex items-center gap-2 font-bold text-white text-sm">
                      <span className="truncate">{p.name}</span>
                      {isOpponentDead && (
                        <span className="kod-badge bg-kod-sec text-kod-main text-[10px]">💀 Eliminado</span>
                      )}
                    </span>
                    {(p.match_character_name || p.character_name) && (
                      <span className="block text-xs text-kod-muted truncate">
                        🎭 {p.match_character_name || p.character_name}
                      </span>
                    )}
                  </span>
                </span>
                <span
                  className={`kod-badge shrink-0 ${
                    isSelected
                      ? 'bg-kod-danger text-white'
                      : 'bg-kod-surface border border-kod-border text-kod-muted'
                  }`}
                >
                  {isSelected ? '✓ Selecionado' : 'Selecionar'}
                </span>
              </button>
            );
          })}

          <button
            type="button"
            disabled={loading}
            aria-pressed={selectedKillerId === null}
            onClick={() => setSelectedKillerId(null)}
            className={`kod-card w-full text-left px-3.5 py-2.5 flex items-center justify-between gap-2 transition-colors ${
              selectedKillerId === null
                ? 'border-2 border-kod-warning bg-kod-warning/20'
                : 'hover:bg-kod-card-hover'
            }`}
          >
            <span className="flex items-center gap-2.5 min-w-0">
              <span className="text-lg shrink-0" aria-hidden="true">
                🚫
              </span>
              <span className="min-w-0">
                <span className="block font-bold text-white text-sm">{cleanNoKillerLabel}</span>
                <span className="block text-xs text-kod-muted">
                  Não contabiliza abate para outro jogador
                </span>
              </span>
            </span>
            <span
              className={`kod-badge shrink-0 ${
                selectedKillerId === null
                  ? 'bg-kod-warning text-zinc-950'
                  : 'bg-kod-surface border border-kod-border text-kod-muted'
              }`}
            >
              {selectedKillerId === null ? '✓ Selecionado' : 'Selecionar'}
            </span>
          </button>
        </div>
      </BaseModal>

      <ConfirmModal
        show={showVictoryModal}
        title={localization['UI.Match.DeclareVictory'] || '🏆 Declarar Vitória'}
        message={
          localization['UI.Match.ConfirmVictory'] ||
          'Você tem certeza que deseja declarar vitória e encerrar a partida?'
        }
        confirmLabel={localization['UI.Match.DeclareVictory'] || 'Confirmar Vitória'}
        cancelLabel={localization['UI.Common.Cancel'] || 'Cancelar'}
        confirmVariant="warning"
        onConfirm={handleEndMatch}
        onCancel={() => setShowVictoryModal(false)}
      />

      {/* Modal de Ressuscitar (Próprio Jogador) */}
      <BaseModal
        show={showReviveModal}
        onClose={() => !loading && setShowReviveModal(false)}
        title="✨ Ressuscitar na Partida"
        subtitle="Informe com quantos pontos de Vida seu personagem retorna"
        borderVariant="success"
        maxWidth="440px"
        disableClose={loading}
        footer={
          <>
            <button
              type="button"
              className="kod-btn kod-btn-sm kod-btn-secondary px-3"
              disabled={loading}
              onClick={() => setShowReviveModal(false)}
            >
              {localization['UI.Common.Cancel'] || 'Cancelar'}
            </button>
            <button
              type="submit"
              form="self-revive-form"
              className="kod-btn kod-btn-sm kod-btn-success font-bold px-4"
              disabled={loading}
            >
              {loading ? '⏳ Ressuscitando...' : '✨ Confirmar Ressurreição'}
            </button>
          </>
        }
      >
        <form id="self-revive-form" onSubmit={handleSelfRevive} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-kod-main mb-1.5">Atalhos rápidos de Vida</label>
            <div className="grid grid-cols-4 gap-2">
              {[5, 15, 20, 40].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  className={`kod-btn kod-btn-sm font-bold ${
                    Number(reviveHp) === preset ? 'kod-btn-success' : 'kod-btn-secondary'
                  }`}
                  onClick={() => setReviveHp(preset)}
                >
                  ❤️ {preset}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="self-revive-hp" className="block text-xs font-semibold text-kod-main mb-1">
              Vida ao ressuscitar
            </label>
            <input
              id="self-revive-hp"
              type="number"
              className="kod-input font-bold text-center"
              min={1}
              max={999}
              value={reviveHp}
              onChange={(e) => setReviveHp(e.target.value)}
              required
            />
          </div>

          <div className="rounded-kod-btn border border-kod-info/40 bg-kod-info/10 px-3 py-2 text-xs text-kod-main leading-relaxed">
            ℹ️ Quem te eliminou <strong>mantém o abate</strong>. Você voltará à fila de turnos e seu pino no mapa será reativado.
          </div>
        </form>
      </BaseModal>

      <ConfirmModal
        show={showCancelModal}
        title="⏹️ Cancelar Partida"
        message="Tem certeza que deseja cancelar a partida atual? Nenhum ponto ou histórico será registrado."
        confirmLabel="Sim, cancelar partida"
        cancelLabel={localization['UI.Common.Cancel'] || 'Cancelar'}
        confirmVariant="danger"
        onConfirm={handleCancelMatch}
        onCancel={() => setShowCancelModal(false)}
      />
    </>
  );
};

export default MatchBar;
