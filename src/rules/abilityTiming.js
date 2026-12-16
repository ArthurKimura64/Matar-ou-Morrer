/**
 * ============================================================================
 * MOTOR DE TIMING DE HABILIDADES — P / A / D (src/rules/abilityTiming.js)
 * ============================================================================
 * P: No seu turno e fora do combate.
 * A: Em combate no qual você está envolvido, ANTES do inimigo rolar os dados
 *    (ataque ou defesa na rodada atual).
 * D: Em combate no qual você está envolvido, DEPOIS do inimigo rolar os dados
 *    (ataque ou defesa na rodada atual).
 * ============================================================================
 */

export const TIMING_META = {
  P: {
    code: 'P',
    label: 'Seu turno (fora de combate)',
    shortLabel: 'P',
    badgeClass: 'bg-kod-success text-white',
    hint: 'Usável no seu turno e fora de combate'
  },
  A: {
    code: 'A',
    label: 'Antes do inimigo rolar',
    shortLabel: 'A',
    badgeClass: 'bg-kod-warning text-zinc-950',
    hint: 'Usável em combate antes do inimigo jogar os dados'
  },
  D: {
    code: 'D',
    label: 'Depois do inimigo rolar',
    shortLabel: 'D',
    badgeClass: 'bg-kod-info text-white',
    hint: 'Usável em combate depois do inimigo jogar os dados'
  }
};

export const EMPTY_COMBAT_SNAPSHOT = Object.freeze({
  hasActiveCombat: false,
  isParticipant: false,
  combatPhase: null,
  canUseBeforeEnemyRoll: false,
  canUseAfterEnemyRoll: false,
  signature: "none"
})

const VALID_TIMING_SET = new Set(["P", "A", "D"])
const TIMING_ORDER = ["P", "A", "D"]
const EXPLICIT_TIMING_FIELDS = ["Timing", "timing", "Trigger", "trigger", "Triggers", "triggers", "Activation", "activation", "UseWhen", "Phase"]

// Captura grupos explícitos em maiúsculo como (P), (A), (D), (A/D), (P/A/D), [P], (A ou D)
const TIMING_GROUP_REGEX = /[([]\s*([PAD](?:\s*(?:\/|,|\||ou|e)\s*[PAD])*)\s*[)\]]/g

function stripHtml(text = "") {
  return String(text).replace(/<[^>]*>/g, " ")
}

function collectCodesFromString(rawText, targetSet) {
  if (!rawText) return
  const clean = stripHtml(rawText)
  TIMING_GROUP_REGEX.lastIndex = 0
  let match = TIMING_GROUP_REGEX.exec(clean)
  while (match !== null) {
    const tokens = match[1].match(/[PAD]/g) || []
    tokens.forEach((code) => {
      if (VALID_TIMING_SET.has(code)) targetSet.add(code)
    })
    match = TIMING_GROUP_REGEX.exec(clean)
  }
}

/**
 * Extrai os gatilhos (P, A, D) de um item verificando primeiro propriedades
 * estruturadas e depois o texto localizado (nome e descrição).
 */
export function extractAbilityTimings({ item, localization = {} }) {
  if (!item) return []

  const found = new Set()

  // 1. Campos estruturados no JSON do item (se existirem)
  for (const field of EXPLICIT_TIMING_FIELDS) {
    const rawVal = item[field]
    if (!rawVal) continue

    if (Array.isArray(rawVal)) {
      rawVal.forEach((entry) => {
        const code = String(entry || "")
          .trim()
          .toUpperCase()
        if (VALID_TIMING_SET.has(code)) found.add(code)
      })
    } else if (typeof rawVal === "string") {
      const tokens = rawVal.toUpperCase().split(/[\s/,|]+/)
      tokens.forEach((code) => {
        if (VALID_TIMING_SET.has(code)) found.add(code)
      })
    }
  }

  const TRIGGER_TYPE_TO_CODE = {
    PASSIVE: "P",
    BEFOREATTACK: "A",
    AFTERATTACK: "D"
  }

  // Dentro de extractAbilityTimings({ item, localization = {} }), logo após o loop EXPLICIT_TIMING_FIELDS:
  if (found.size === 0 && Array.isArray(item.TriggerType)) {
    item.TriggerType.forEach((entry) => {
      const mapped =
        TRIGGER_TYPE_TO_CODE[
          String(entry || "")
            .trim()
            .toUpperCase()
        ]
      if (mapped) found.add(mapped)
    })
  }

  // 2. Fallback nos textos localizados da carta (título e descrição)
  if (found.size === 0) {
    const itemId = item.ID || item.id || ""
    const localizedName = itemId ? localization[`${itemId}.Name`] || localization[itemId] : ""
    const localizedDesc = itemId ? localization[`${itemId}.Description`] : ""

    collectCodesFromString(localizedName || item.Name || item.name || "", found)
    collectCodesFromString(localizedDesc || item.Description || item.description || "", found)
  }

  return TIMING_ORDER.filter((code) => found.has(code))
}

/**
 * Resume o estado do combate atual sob a ótica de um jogador específico
 * para validar as janelas A (antes do inimigo rolar) e D (depois do inimigo rolar).
 */
export function deriveCombatTimingSnapshot({ combat = null, combatGroup = [], currentPlayerId = null }) {
  const sourceList =
    Array.isArray(combatGroup) && combatGroup.length > 0 ? combatGroup
    : combat ? [combat]
    : []

  const activeCombats = sourceList.filter((c) => c && (c.status === "pending" || c.status === "in_progress"))

  if (activeCombats.length === 0) {
    return EMPTY_COMBAT_SNAPSHOT
  }

  if (!currentPlayerId) {
    return {
      hasActiveCombat: true,
      isParticipant: false,
      combatPhase: activeCombats[0].combat_phase || null,
      canUseBeforeEnemyRoll: false,
      canUseAfterEnemyRoll: false,
      signature: `active:spectator:${activeCombats[0].combat_phase || "unknown"}`
    }
  }

  const relevantCombats = []

  for (const row of activeCombats) {
    const isDirect = row.attacker_id === currentPlayerId || row.defender_id === currentPlayerId
    const round = row.round_data?.[row.current_round - 1]
    const isOppAttacker = round?.action_type === "opportunity" && round?.opportunity_attacker_id === currentPlayerId

    if (isDirect || isOppAttacker) {
      relevantCombats.push({ row, round, isOppAttacker })
    }
  }

  if (relevantCombats.length === 0) {
    return {
      hasActiveCombat: true,
      isParticipant: false,
      combatPhase: activeCombats[0].combat_phase || null,
      canUseBeforeEnemyRoll: false,
      canUseAfterEnemyRoll: false,
      signature: `active:spectator:${activeCombats[0].combat_phase || "unknown"}`
    }
  }

  let hasUnrolledEnemy = false
  let hasRolledEnemy = false

  for (const { row, round, isOppAttacker } of relevantCombats) {
    if (row.combat_phase === "results") {
      hasRolledEnemy = true
      continue
    }

    if (row.combat_phase === "weapon_selection") {
      // No Multi-Alvo, o atacante pode rolar antecipadamente durante weapon_selection
      if (row.defender_id === currentPlayerId && row.attacker_shared_roll?.rolled) {
        hasRolledEnemy = true
      } else {
        hasUnrolledEnemy = true
      }
      continue
    }

    if (row.combat_phase === "rolling") {
      if (!round) {
        hasUnrolledEnemy = true
        continue
      }

      if (round.action_type === "opportunity") {
        const oppTargetId = round.opportunity_target === "attacker" ? row.attacker_id : row.defender_id

        if (isOppAttacker) {
          if (round.defender?.rolled) hasRolledEnemy = true
          else hasUnrolledEnemy = true
        } else if (currentPlayerId === oppTargetId) {
          if (round.attacker?.rolled) hasRolledEnemy = true
          else hasUnrolledEnemy = true
        }
        continue
      }

      // Rodadas normais (attack / counter):
      // round.attacker é sempre a rolagem de row.attacker_id;
      // round.defender é sempre a rolagem de row.defender_id.
      if (row.attacker_id === currentPlayerId) {
        if (round.defender?.rolled) hasRolledEnemy = true
        else hasUnrolledEnemy = true
      } else if (row.defender_id === currentPlayerId) {
        const attackerRolled = Boolean(round.attacker?.rolled || (row.current_round === 1 && row.attacker_shared_roll?.rolled))
        if (attackerRolled) hasRolledEnemy = true
        else hasUnrolledEnemy = true
      }
    }
  }

  const phase = relevantCombats[0].row.combat_phase || null
  const signature = ["active", "participant", phase || "unknown", hasUnrolledEnemy ? "A1" : "A0", hasRolledEnemy ? "D1" : "D0"].join(":")

  return {
    hasActiveCombat: true,
    isParticipant: true,
    combatPhase: phase,
    canUseBeforeEnemyRoll: hasUnrolledEnemy,
    canUseAfterEnemyRoll: hasRolledEnemy,
    signature
  }
}

/**
 * Avalia se uma carta consumível pode ser usada normalmente agora ou se
 * exige "Forçar Uso" por estar fora da janela P / A / D.
 */
export function evaluateAbilityUsage({
  item,
  localization = {},
  isSoloMode = false,
  matchStatus = null,
  isInMatch = false,
  isMyTurn = false,
  combatSnapshot = EMPTY_COMBAT_SNAPSHOT
}) {
  const timings = extractAbilityTimings({ item, localization })

  // Fora de partida multiplayer ativa (ou carta sem restrição P/A/D), uso é livre
  if (isSoloMode || matchStatus !== "in_progress" || !isInMatch || timings.length === 0) {
    return {
      timings,
      canUse: true,
      requiresForce: false,
      matchedTiming: null,
      reason: null
    }
  }

  const snap = combatSnapshot || EMPTY_COMBAT_SNAPSHOT

  const canP = timings.includes("P") && isMyTurn && !snap.hasActiveCombat
  const canA = timings.includes("A") && snap.isParticipant && snap.canUseBeforeEnemyRoll
  const canD = timings.includes("D") && snap.isParticipant && snap.canUseAfterEnemyRoll

  if (canP || canA || canD) {
    const matchedTiming =
      canP ? "P"
      : canA ? "A"
      : "D"
    return {
      timings,
      canUse: true,
      requiresForce: false,
      matchedTiming,
      reason: null
    }
  }

  // Monta motivo objetivo explicando qual janela falta
  const reasons = []
  if (timings.includes("P")) {
    reasons.push(snap.hasActiveCombat ? "P exige estar fora de combate" : "P exige estar no seu turno")
  }
  if (timings.includes("A")) {
    reasons.push(!snap.isParticipant ? "A exige estar no combate atual" : "A só pode ser usada antes do inimigo rolar os dados")
  }
  if (timings.includes("D")) {
    reasons.push(!snap.isParticipant ? "D exige estar no combate atual" : "D só pode ser usada depois do inimigo rolar os dados")
  }

  return {
    timings,
    canUse: false,
    requiresForce: true,
    matchedTiming: null,
    reason: reasons.join(" • ")
  }
}
