import { useEffect, useMemo, useRef, useState } from 'react';
import { useRoomLive, useRoomStatic } from '../../context/RoomContext';
import { canAdvanceTurn, EMPTY_COMBAT_SNAPSHOT, getTurnState } from '../../rules';
import { RoomService } from '../../services/roomService';
import { playTurnAlert } from '../../utils/soundAlerts';

const TurnTrackerBar = ({
  roomId: roomIdProp,
  roomData: roomDataProp,
  players: playersProp,
  currentPlayerId: currentPlayerIdProp,
  isMaster: isMasterProp,
  combatSnapshot: combatSnapshotProp,
  onTurnUpdated,
  onShowToast: onShowToastProp,
  compact = false
}) => {
  const staticCtx = useRoomStatic();
  const liveCtx = useRoomLive();
  const roomId = roomIdProp ?? staticCtx?.roomId;
  const roomData = roomDataProp ?? liveCtx?.roomData;
  const players = playersProp ?? liveCtx?.players ?? [];
  const currentPlayerId = currentPlayerIdProp ?? staticCtx?.currentPlayerId;
  const isMaster = isMasterProp !== undefined ? isMasterProp : (liveCtx?.isMaster ?? false);
  const combatSnapshot = combatSnapshotProp ?? liveCtx?.combatSnapshot ?? EMPTY_COMBAT_SNAPSHOT;
  const onShowToast = onShowToastProp ?? staticCtx?.showToast;

  const [busyAction, setBusyAction] = useState(null);
  // No mobile começa recolhida para economizar espaço vertical
  const [showOrderStrip, setShowOrderStrip] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : true
  );

  const turnState = useMemo(
    () => getTurnState({ roomData, players, currentPlayerId }),
    [roomData, players, currentPlayerId]
  );

  const hasActiveCombat = Boolean(combatSnapshot?.hasActiveCombat);

  const allowNext = useMemo(
    () => canAdvanceTurn({ roomData, currentPlayerId, isMaster }),
    [roomData, currentPlayerId, isMaster]
  );

  const prevTurnPlayerIdRef = useRef(turnState.currentTurnPlayerId);
  const prevMatchActiveRef = useRef(turnState.isMatchActive);
  const pendingLiveTurn1Ref = useRef(false);
  useEffect(() => {
    const prevId = prevTurnPlayerIdRef.current;
    const wasActive = prevMatchActiveRef.current;
    const currId = turnState.currentTurnPlayerId;
    prevTurnPlayerIdRef.current = currId;
    prevMatchActiveRef.current = turnState.isMatchActive;

    if (!turnState.isMatchActive) {
      pendingLiveTurn1Ref.current = false;
      return;
    }

    // MatchBar aplica patch otimista de match_status antes de chegar o 1º current_turn_player_id
    if (!wasActive && !currId) {
      pendingLiveTurn1Ref.current = true;
      return;
    }

    const isFreshLiveStart = !wasActive || pendingLiveTurn1Ref.current;
    if (currId) {
      pendingLiveTurn1Ref.current = false;
    }

    const turnedToMe =
      Boolean(currId) &&
      currId === currentPlayerId &&
      ((Boolean(prevId) && currId !== prevId) || isFreshLiveStart);

    if (turnedToMe) {
      playTurnAlert();
      onShowToast?.('🎯 É o seu turno!', 'success');
    }
  }, [turnState.isMatchActive, turnState.currentTurnPlayerId, currentPlayerId, onShowToast]);

  if (!turnState.isMatchActive) return null;

  const runTurnAction = async (action, targetPlayerId = null) => {
    if (!roomId || busyAction) return;
    setBusyAction(action);
    try {
      const res = await RoomService.manageRoomTurn(roomId, action, targetPlayerId);
      if (!res.success) {
        onShowToast?.(res.error || 'Não foi possível atualizar o turno', 'warning');
        return;
      }

      onTurnUpdated?.({
        turn_order: res.data.turn_order,
        current_turn_player_id: res.data.current_turn_player_id,
        turn_number: res.data.turn_number
      });

      if (action === 'shuffle') {
        onShowToast?.('🔀 Ordem de turnos sorteada!', 'info');
      }
    } finally {
      setBusyAction(null);
    }
  };

  const currentName = turnState.currentTurnPlayer?.name || 'Aguardando...';
  const canPassButtonShow = turnState.isMyTurn || isMaster;

  return (
    <section
      className={`border-t border-kod-border transition-colors ${
        turnState.isMyTurn ? 'bg-kod-success/10' : 'bg-white/2.5'
      } ${compact ? 'px-2.5 py-1.5' : 'px-3.5 py-2.5'}`}
      aria-label="Controle de turnos da partida"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="kod-badge bg-kod-surface border border-kod-border text-kod-main">
            Rodada {turnState.turnNumber}
          </span>

          {turnState.isMyTurn ? (
            <span className="font-bold text-kod-success text-xs sm:text-sm" role="status">
              🎯 SEU TURNO!
            </span>
          ) : (
            <span className="text-kod-main text-xs sm:text-sm">
              ⏳ Turno de <strong className="text-kod-info">{currentName}</strong>
            </span>
          )}

          {hasActiveCombat && (
            <span className="kod-badge bg-kod-danger text-white text-[11px]">⚔️ Combate ativo</span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {turnState.orderedPlayers.length > 0 && (
            <button
              type="button"
              className="kod-btn kod-btn-sm kod-btn-secondary py-1 px-2 text-xs"
              onClick={() => setShowOrderStrip((prev) => !prev)}
              aria-expanded={showOrderStrip}
              title={showOrderStrip ? 'Recolher fila de turnos' : 'Mostrar fila de turnos'}
            >
              {showOrderStrip ? '▲ Fila' : '▼ Fila'}
            </button>
          )}

          {isMaster && (
            <button
              type="button"
              className="kod-btn kod-btn-sm kod-btn-secondary py-1 px-2.5 text-xs"
              disabled={Boolean(busyAction) || hasActiveCombat}
              onClick={() => runTurnAction('shuffle')}
              title={
                hasActiveCombat
                  ? 'Encerre o combate ativo para sortear a ordem'
                  : 'Sortear nova ordem de turnos'
              }
            >
              {busyAction === 'shuffle' ? '⏳' : '🔀'} Sortear
            </button>
          )}

          {canPassButtonShow && (
            <button
              type="button"
              className={`kod-btn kod-btn-sm font-bold py-1 px-3 text-xs ${
                turnState.isMyTurn
                  ? 'kod-btn-success'
                  : 'kod-btn-outline border-kod-info text-kod-info hover:bg-kod-info/15'
              }`}
              disabled={!allowNext || Boolean(busyAction)}
              onClick={() => runTurnAction('next')}
              title="Passar para o próximo jogador vivo"
            >
              {busyAction === 'next' ? '⏳ Passando...' : '⏭️ Passar Turno'}
            </button>
          )}
        </div>
      </div>

      {showOrderStrip && turnState.orderedPlayers.length > 0 && (
        <ol
          className="flex flex-wrap items-center gap-1.5 list-none mt-2 pt-2 mb-0 p-0 border-t border-kod-border/70"
          aria-label="Ordem de turnos"
        >
          {turnState.orderedPlayers.map((player, idx) => {
            const isCurrent = player.id === turnState.currentTurnPlayerId;
            const isDead = player.is_alive === false;
            const canMasterClick = isMaster && !isDead && !isCurrent;

            return (
              <li key={player.id}>
                <button
                  type="button"
                  disabled={!canMasterClick || Boolean(busyAction)}
                  onClick={() => canMasterClick && runTurnAction('set', player.id)}
                  aria-current={isCurrent ? 'step' : undefined}
                  className={[
                    'inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold border transition-colors',
                    isCurrent
                      ? 'bg-kod-success/20 border-kod-success text-white font-bold'
                      : 'bg-white/5 border-kod-border text-kod-muted',
                    isDead ? 'opacity-45 line-through' : '',
                    canMasterClick ? 'cursor-pointer hover:border-kod-accent hover:text-white' : 'cursor-default'
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  title={
                    isDead
                      ? `${player.name} (Eliminado)`
                      : canMasterClick
                      ? `Definir turno para ${player.name}`
                      : isCurrent
                      ? `Turno atual: ${player.name}`
                      : `${idx + 1}º na ordem: ${player.name}`
                  }
                >
                  <span className="opacity-70">{idx + 1}.</span>
                  <span aria-hidden="true">{isDead ? '💀' : isCurrent ? '▶' : ''}</span>
                  <span>
                    {player.name}
                    {player.id === currentPlayerId ? ' (Você)' : ''}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
};

export default TurnTrackerBar;
