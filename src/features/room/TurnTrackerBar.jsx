import React, { useState, useEffect, useRef, useMemo } from "react"
import { RoomService } from "../../services/roomService"
import { getTurnState, canAdvanceTurn, EMPTY_COMBAT_SNAPSHOT } from "../../rules"
import { useRoomContext } from "../../context/RoomContext"
import "./TurnTrackerBar.css"

const TurnTrackerBar = ({
  roomId: roomIdProp,
  roomData: roomDataProp,
  players: playersProp,
  currentPlayerId: currentPlayerIdProp,
  isMaster: isMasterProp,
  combatSnapshot: combatSnapshotProp,
  onTurnUpdated,
  onShowToast: onShowToastProp
}) => {
  const ctx = useRoomContext()
  const roomId = roomIdProp ?? ctx?.roomId
  const roomData = roomDataProp ?? ctx?.roomData
  const players = playersProp ?? ctx?.players ?? []
  const currentPlayerId = currentPlayerIdProp ?? ctx?.currentPlayerId
  const isMaster = isMasterProp !== undefined ? isMasterProp : ctx?.isMaster ?? false
  const combatSnapshot = combatSnapshotProp ?? ctx?.combatSnapshot ?? EMPTY_COMBAT_SNAPSHOT
  const onShowToast = onShowToastProp ?? ctx?.showToast

  const [busyAction, setBusyAction] = useState(null)

  const turnState = useMemo(
    () => getTurnState({ roomData, players, currentPlayerId }),
    [roomData, players, currentPlayerId]
  )

  const hasActiveCombat = Boolean(combatSnapshot?.hasActiveCombat)

  const allowNext = useMemo(
    () =>
      canAdvanceTurn({
        roomData,
        currentPlayerId,
        isMaster,
        hasActiveCombat
      }),
    [roomData, currentPlayerId, isMaster, hasActiveCombat]
  )

  // Avisa o jogador quando o turno chega até ele
  const prevTurnPlayerIdRef = useRef(turnState.currentTurnPlayerId)
  useEffect(() => {
    const prevId = prevTurnPlayerIdRef.current
    const currId = turnState.currentTurnPlayerId
    prevTurnPlayerIdRef.current = currId

    if (
      turnState.isMatchActive &&
      currId &&
      prevId &&
      currId !== prevId &&
      currId === currentPlayerId
    ) {
      onShowToast?.("🎯 É o seu turno!", "success")
    }
  }, [turnState.isMatchActive, turnState.currentTurnPlayerId, currentPlayerId, onShowToast])

  if (!turnState.isMatchActive) return null

  const runTurnAction = async (action, targetPlayerId = null) => {
    if (!roomId || busyAction) return
    setBusyAction(action)
    try {
      const res = await RoomService.manageRoomTurn(roomId, action, targetPlayerId)
      if (!res.success) {
        onShowToast?.(res.error || "Não foi possível atualizar o turno", "warning")
        return
      }

      onTurnUpdated?.({
        turn_order: res.data.turn_order,
        current_turn_player_id: res.data.current_turn_player_id,
        turn_number: res.data.turn_number
      })

      if (action === "shuffle") {
        onShowToast?.("🔀 Ordem de turnos sorteada!", "info")
      }
    } finally {
      setBusyAction(null)
    }
  }

  const currentName = turnState.currentTurnPlayer?.name || "Aguardando..."
  const canPassButtonShow = turnState.isMyTurn || isMaster

  return (
    <section className="room-hud-row room-hud-turn" aria-label="Controle de turnos da partida">
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2">
        <div className="d-flex flex-wrap align-items-center gap-2">
          <span className="badge bg-dark border border-secondary text-light">
            Rodada {turnState.turnNumber}
          </span>

          {turnState.isMyTurn ? (
            <span className="fw-bold text-success small" role="status">
              🎯 SEU TURNO!
            </span>
          ) : (
            <span className="text-light small">
              ⏳ Turno de <strong className="text-info">{currentName}</strong>
            </span>
          )}

          {hasActiveCombat && (
            <span className="badge bg-danger" style={{ fontSize: "0.7rem" }}>
              ⚔️ Combate ativo
            </span>
          )}
        </div>

        <div className="d-flex align-items-center gap-2">
          {isMaster && (
            <button
              type="button"
              className="btn btn-sm btn-outline-secondary"
              disabled={Boolean(busyAction) || hasActiveCombat}
              onClick={() => runTurnAction("shuffle")}
              title="Sortear nova ordem de turnos"
            >
              {busyAction === "shuffle" ? "⏳" : "🔀"} Sortear
            </button>
          )}

          {canPassButtonShow && (
            <button
              type="button"
              className={`btn btn-sm fw-bold ${
                turnState.isMyTurn ? "btn-success" : "btn-outline-info"
              }`}
              disabled={!allowNext || Boolean(busyAction)}
              onClick={() => runTurnAction("next")}
              title={
                hasActiveCombat
                  ? "Encerre o combate ativo antes de passar o turno"
                  : "Passar para o próximo jogador vivo"
              }
            >
              {busyAction === "next" ? "⏳ Passando..." : "⏭️ Passar Turno"}
            </button>
          )}
        </div>
      </div>

      {turnState.orderedPlayers.length > 0 && (
        <ol
          className="turn-order-strip list-unstyled mt-2 pt-2 mb-0 border-top border-secondary"
          aria-label="Ordem de turnos"
        >
          {turnState.orderedPlayers.map((player, idx) => {
            const isCurrent = player.id === turnState.currentTurnPlayerId
            const isDead = player.is_alive === false
            const canMasterClick = isMaster && !isDead && !isCurrent && !hasActiveCombat

            return (
              <li key={player.id}>
                <button
                  type="button"
                  disabled={!canMasterClick || Boolean(busyAction)}
                  onClick={() => canMasterClick && runTurnAction("set", player.id)}
                  aria-current={isCurrent ? "step" : undefined}
                  className={`turn-player-chip ${isCurrent ? "is-current" : ""} ${
                    isDead ? "is-dead" : ""
                  } ${canMasterClick ? "is-clickable" : ""}`}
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
                  <span className="opacity-75">{idx + 1}.</span>
                  <span aria-hidden="true">{isDead ? "💀" : isCurrent ? "▶" : ""}</span>
                  <span>
                    {player.name}
                    {player.id === currentPlayerId ? " (Você)" : ""}
                  </span>
                </button>
              </li>
            )
          })}
        </ol>
      )}
    </section>
  )
}

export default TurnTrackerBar