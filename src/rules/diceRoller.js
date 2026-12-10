/**
 * ============================================================================
 * MOTOR DE DADOS (d4–d20) E LOG DA SALA (src/rules/diceRoller.js)
 * ============================================================================
 */

export const SUPPORTED_DICE = Object.freeze([4, 6, 8, 10, 12, 20])
export const MAX_DICE_COUNT = 10
export const MAX_ROOM_ACTIVITY_ENTRIES = 60

const DICE_EXPR_REGEX = /(?:^|[^\w])(\d{0,2})\s*d\s*(4|6|8|10|12|20)(?!\d)/i

/**
 * Rola 1 dado de `sides` lados sem viés de módulo usando crypto.getRandomValues.
 */
export function rollSingleDie(sides) {
  const safeSides = SUPPORTED_DICE.includes(Number(sides)) ? Number(sides) : 20

  if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
    const maxUint32 = 0xffffffff
    const limit = maxUint32 - ((maxUint32 + 1) % safeSides)
    const buffer = new Uint32Array(1)
    let value = 0
    do {
      crypto.getRandomValues(buffer)
      value = buffer[0]
    } while (value > limit)
    return (value % safeSides) + 1
  }

  return Math.floor(Math.random() * safeSides) + 1
}

/**
 * Rola `count` dados de `sides` lados (d4 até d20) e retorna resumo completo.
 */
export function rollDice({ sides = 20, count = 1 } = {}) {
  const safeSides = SUPPORTED_DICE.includes(Number(sides)) ? Number(sides) : 20
  const safeCount = Math.max(1, Math.min(MAX_DICE_COUNT, Math.floor(Number(count) || 1)))

  const rolls = []
  let total = 0

  for (let i = 0; i < safeCount; i++) {
    const val = rollSingleDie(safeSides)
    rolls.push(val)
    total += val
  }

  return {
    sides: safeSides,
    count: safeCount,
    notation: safeCount > 1 ? `${safeCount}d${safeSides}` : `d${safeSides}`,
    rolls,
    total,
    isCriticalMax: safeCount === 1 && total === safeSides,
    isCriticalMin: safeCount === 1 && total === 1
  }
}

/**
 * Extrai a primeira notação de dado (d4–d20) de um texto de característica/terreno.
 * Ex.: "d20" -> { count: 1, sides: 20, notation: "d20" }
 *      "Cidade (d20)" -> { count: 1, sides: 20, notation: "d20" }
 *      "2d6" -> { count: 2, sides: 6, notation: "2d6" }
 */
export function parseDiceExpression(rawText) {
  if (rawText === null || rawText === undefined) return null
  const text = String(rawText).trim()
  if (!text) return null

  const match = text.match(DICE_EXPR_REGEX)
  if (!match) return null

  const count = Math.max(1, Math.min(MAX_DICE_COUNT, parseInt(match[1], 10) || 1))
  const sides = parseInt(match[2], 10)

  if (!SUPPORTED_DICE.includes(sides)) return null

  return {
    count,
    sides,
    notation: count > 1 ? `${count}d${sides}` : `d${sides}`
  }
}

/**
 * Cria um registro padronizado para a 4ª barra lateral de histórico da sala.
 * category: 'dice' | 'combat' | 'table'
 */
export function createRoomActivityEntry({
  category = "table",
  icon = "📌",
  actorId = null,
  actorName = "Mesa",
  title = "",
  detail = "",
  meta = null
} = {}) {
  return {
    id: `act_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    ts: Date.now(),
    category,
    icon,
    actorId,
    actorName: String(actorName || "Mesa").slice(0, 50),
    title: String(title || "").slice(0, 120),
    detail: String(detail || "").slice(0, 220),
    meta
  }
}