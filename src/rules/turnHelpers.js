/**
 * ============================================================================
 * HELPERS PUROS DE TURNO (src/rules/turnHelpers.js)
 * ============================================================================
 */

export function getTurnState({ roomData, players = [], currentPlayerId = null }) {
  const isMatchActive = roomData?.match_status === "in_progress"
  const rawOrder = Array.isArray(roomData?.turn_order) ? roomData.turn_order : []
  const currentTurnPlayerId = roomData?.current_turn_player_id || null
  const turnNumber = Math.max(1, Number(roomData?.turn_number) || 1)

  if (!isMatchActive) {
    return {
      isMatchActive: false,
      turnNumber: 1,
      currentTurnPlayerId: null,
      currentTurnPlayer: null,
      orderedPlayers: [],
      isMyTurn: false
    }
  }

  const playerMap = new Map(players.map((p) => [p.id, p]))

  // Mantém a ordem salva em turn_order e inclui eventual participante fora do array por segurança
  const orderedIds = rawOrder.filter((id) => playerMap.has(id))
  players.forEach((p) => {
    if (p.in_match && !orderedIds.includes(p.id)) {
      orderedIds.push(p.id)
    }
  })

  const orderedPlayers = orderedIds.map((id) => playerMap.get(id)).filter(Boolean)
  const currentTurnPlayer =
    (currentTurnPlayerId && playerMap.get(currentTurnPlayerId)) || null

  return {
    isMatchActive: true,
    turnNumber,
    currentTurnPlayerId,
    currentTurnPlayer,
    orderedPlayers,
    isMyTurn: Boolean(currentPlayerId && currentTurnPlayerId === currentPlayerId)
  }
}

export function canAdvanceTurn({
  roomData,
  currentPlayerId,
  isMaster = false,
  hasActiveCombat = false
}) {
  if (roomData?.match_status !== "in_progress") return false
  if (hasActiveCombat) return false
  if (isMaster) return true
  return Boolean(currentPlayerId && roomData?.current_turn_player_id === currentPlayerId)
}