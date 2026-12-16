import { useState, useEffect, useCallback, useMemo, useRef } from "react"
import { CombatService } from "../services/combatService"
import {
  parseDefenseDices,
  parseAttackDices,
  rollSixSidedDice,
  calculateCombatRounds,
  extractPlayerWeapons,
  applyModeToWeapon
} from "../utils/combatHelpers"

function buildCombatSignature(rows = []) {
  if (!Array.isArray(rows) || rows.length === 0) return "empty"
  return rows
    .map((r) => `${r.id}:${r.status}:${r.combat_phase}:${r.current_round}/${r.total_rounds}:${r.round_data?.length || 0}:${r.updated_at || ""}`)
    .join("|")
}

const isTargetReady = (p) =>
  p.status === "ready" || p.status === "playing" || Boolean(p.actor_id || p.character?.selections)

/**
 * ============================================================================
 * HOOK DE SINCRONIZAÇÃO E AÇÕES DE COMBATE (useCombatSync.js)
 * ============================================================================
 * Reutiliza o canal Realtime único da sala (roomRealtime), envia o estado
 * atualizado diretamente via Broadcast (~50-100ms) e usa postgres_changes +
 * polling apenas como rede de segurança sem refetch redundante.
 * ============================================================================
 */
export const useCombatSync = ({
  roomId,
  roomRealtime = null,
  currentPlayer,
  currentPlayerData,
  players = [],
  matchStatus,
  combatMode,
  isOpen,
  onOpenPanel,
  localization = {},
  showToast
}) => {
  const [combat, setCombat] = useState(null)
  const [combatGroup, setCombatGroup] = useState([])
  const [activeCombatId, setActiveCombatId] = useState(null)

  const [selectedAttack, setSelectedAttack] = useState(null)
  const [selectedDefenders, setSelectedDefenders] = useState([])
  const [allowCounterAttack, setAllowCounterAttack] = useState(true)
  const [allowOpportunityAttacks, setAllowOpportunityAttacks] = useState(true)
  const [loading, setLoading] = useState(false)

  const [customAttack, setCustomAttack] = useState({
    ID: "__custom__",
    Name: localization?.["UI.Combat.CustomAttack"] || "Ataque Personalizado",
    Dices: "1",
    LoadTime: "3",
    Damage: "0",
    Effects: "",
    category: localization?.["UI.Combat.CustomCategory"] || "Customizado"
  })

  const [rolling, setRolling] = useState(false)
  const [rollingCombatId, setRollingCombatId] = useState(null)
  const [diceAnimation, setDiceAnimation] = useState([])
  const [selectedWeapon, setSelectedWeapon] = useState(null)
  const [tempDefenseDices, setTempDefenseDices] = useState(null)
  const [tempWeapon, setTempWeapon] = useState(null)

  const currentPlayerRef = useRef(currentPlayer)
  currentPlayerRef.current = currentPlayer
  const activeCombatIdRef = useRef(activeCombatId)
  activeCombatIdRef.current = activeCombatId
  const isOpenRef = useRef(isOpen)
  isOpenRef.current = isOpen
  const onOpenPanelRef = useRef(onOpenPanel)
  onOpenPanelRef.current = onOpenPanel

  const lastSyncTimeRef = useRef(0)
  const combatLoadSeqRef = useRef(0)
  const lastCombatHashRef = useRef("")
  const combatGroupRef = useRef([])
  const knownCombatVersionsRef = useRef(new Map())
  const endedCombatIdsRef = useRef(new Map())
  const defenseDiceDebounceRef = useRef(null)
  const pendingDefenseSaveRef = useRef(null)
  const isRollingLockRef = useRef(false)
  const isEndingCombatRef = useRef(false)

  useEffect(() => {
    return () => {
      if (defenseDiceDebounceRef.current) {
        clearTimeout(defenseDiceDebounceRef.current)
        defenseDiceDebounceRef.current = null
      }
      const pending = pendingDefenseSaveRef.current
      pendingDefenseSaveRef.current = null
      if (pending?.combatId) {
        CombatService.updateCombatEquipment({
          combatId: pending.combatId,
          defenseDices: pending.defenseDices
        }).catch(() => {})
      }
    }
  }, [])

  const broadcastCombatPing = useCallback(
    (payload = { action: "refresh" }) => {
      roomRealtime?.sendCombatBroadcast?.(payload)
    },
    [roomRealtime]
  )

  const availableAttacks = useMemo(
    () => extractPlayerWeapons(currentPlayerData, combatMode, localization),
    [currentPlayerData, combatMode, localization]
  )

  const availableTargets = useMemo(
    () =>
      players.filter(
        (p) =>
          p.id !== currentPlayer?.id &&
          p.is_connected !== false &&
          p.in_match === true &&
          isTargetReady(p) &&
          p.status !== "offline" &&
          p.is_alive !== false
      ),
    [players, currentPlayer?.id]
  )

  const myDefenderCombat = useMemo(
    () => combatGroup.find((c) => c.status !== "cancelled" && c.defender_id === currentPlayer?.id) || null,
    [combatGroup, currentPlayer?.id]
  )

  const swapTargets = useMemo(() => {
    const groupDefenderIds = combatGroup.map((gc) => gc.defender_id)
    return players.filter(
      (p) =>
        p.id !== currentPlayer?.id &&
        p.id !== combat?.defender_id &&
        !groupDefenderIds.includes(p.id) &&
        p.is_connected !== false &&
        p.in_match === true &&
        isTargetReady(p) &&
        p.status !== "offline" &&
        p.is_alive !== false
    )
  }, [players, currentPlayer?.id, combat?.defender_id, combatGroup])

  const applyCombatRows = useCallback((rows = []) => {
    const playerId = currentPlayerRef.current?.id
    const safeRows = Array.isArray(rows) ? rows : []
    const nextHash = buildCombatSignature(safeRows);

    const versionMap = new Map()
    safeRows.forEach((row) => {
      if (row?.id) versionMap.set(row.id, row.updated_at || "")
    })
    knownCombatVersionsRef.current = versionMap
    lastSyncTimeRef.current = Date.now()

    if (nextHash === lastCombatHashRef.current) return
    lastCombatHashRef.current = nextHash

    if (safeRows.length > 0) {
      const firstCombat = safeRows[0]
      const groupId = firstCombat.combat_group_id

      if (groupId) {
        const groupCombats = safeRows.filter((c) => c.combat_group_id === groupId)
        combatGroupRef.current = groupCombats
        setCombatGroup(groupCombats)

        const myDef = groupCombats.find((c) => c.defender_id === playerId)
        const selectedActive = activeCombatIdRef.current ? groupCombats.find((c) => c.id === activeCombatIdRef.current) : null
        const myAtkRolling = groupCombats.find((c) => c.attacker_id === playerId && c.combat_phase === "rolling")
        const myAtk = groupCombats.find((c) => c.attacker_id === playerId)
        setCombat(myDef || selectedActive || myAtkRolling || myAtk || groupCombats[0])
      } else {
        combatGroupRef.current = [firstCombat]
        setCombatGroup([firstCombat])
        setCombat(firstCombat)
      }
    } else {
      if (defenseDiceDebounceRef.current) {
        clearTimeout(defenseDiceDebounceRef.current)
        defenseDiceDebounceRef.current = null
      }
      pendingDefenseSaveRef.current = null
      combatGroupRef.current = []
      setCombat(null)
      setCombatGroup([])
      setActiveCombatId(null)
    }
  }, [])

  const loadCombat = useCallback(async () => {
    const playerId = currentPlayerRef.current?.id
    if (!playerId || !roomId) return null

    const reqSeq = ++combatLoadSeqRef.current
    lastSyncTimeRef.current = Date.now()

    try {
      const { success, data } = await CombatService.getActiveCombats(roomId)
      if (!success || reqSeq !== combatLoadSeqRef.current) return null

      const rows = data || []
      applyCombatRows(rows)
      return rows
    } catch (err) {
      console.error("Erro ao buscar combate:", err)
      return null
    }
  }, [roomId, applyCombatRows])

  const syncAndBroadcast = useCallback(
    async (extraPayload = {}) => {
      const freshCombats = await loadCombat()
      if (Array.isArray(freshCombats)) {
        broadcastCombatPing({
          action: "sync",
          ...extraPayload,
          combats: freshCombats
        })
      } else {
        broadcastCombatPing({
          action: "refresh",
          ...extraPayload
        })
      }
    },
    [loadCombat, broadcastCombatPing]
  )

  // Escuta eventos de combate no canal único da sala + Polling Inteligente (30s ativo / 5s fallback)
  useEffect(() => {
    if (!roomId || !currentPlayer?.id) return

    let isMounted = true
    loadCombat()

    const unsubscribe = roomRealtime?.subscribeCombat?.((evt) => {
      if (!isMounted || !evt) return
      const playerId = currentPlayerRef.current?.id

      if (evt.type === "broadcast") {
        const payload = evt.payload
        if (payload?.action === "ended") {
          const now = Date.now()
          const endedIds = [
            ...(Array.isArray(payload.combatIds) ? payload.combatIds : []),
            ...combatGroupRef.current.map((c) => c?.id).filter(Boolean)
          ]
          endedIds.forEach((id) => {
            endedCombatIdsRef.current.set(id, now)
          })
          endedCombatIdsRef.current.forEach((ts, id) => {
            if (now - ts > 15000) endedCombatIdsRef.current.delete(id)
          })
          if (defenseDiceDebounceRef.current) {
            clearTimeout(defenseDiceDebounceRef.current)
            defenseDiceDebounceRef.current = null
          }
          pendingDefenseSaveRef.current = null
          combatLoadSeqRef.current++
          lastCombatHashRef.current = 'empty';
          knownCombatVersionsRef.current = new Map()
          combatGroupRef.current = []
          setCombat(null)
          setCombatGroup([])
          setActiveCombatId(null)
          return
        }

        if (payload?.action === "select_duel" && payload.combatId) {
          activeCombatIdRef.current = payload.combatId
          setActiveCombatId(payload.combatId)
          const found = combatGroupRef.current.find((c) => c.id === payload.combatId)
          if (found) setCombat(found)
          return
        }

        if (payload && "activeDuelId" in payload) {
          activeCombatIdRef.current = payload.activeDuelId
          setActiveCombatId(payload.activeDuelId)
        }

        if (payload?.action === "started" && Array.isArray(payload.defenderIds) && payload.defenderIds.includes(playerId) && !isOpenRef.current) {
          onOpenPanelRef.current?.()
        }

        if (Array.isArray(payload?.combats)) {
          const now = Date.now()
          const hasRecentlyEnded = payload.combats.some((row) => {
            if (!row?.id) return false
            const endedAt = endedCombatIdsRef.current.get(row.id)
            return Boolean(endedAt && now - endedAt < 15000)
          })
          if (hasRecentlyEnded) {
            return
          }

          const hasStaleRow = payload.combats.some((row) => {
            if (!row?.id || !row?.updated_at) return false
            const knownTs = knownCombatVersionsRef.current.get(row.id)
            return Boolean(knownTs && Date.parse(row.updated_at) < Date.parse(knownTs))
          })

          if (hasStaleRow) {
            loadCombat()
          } else {
            applyCombatRows(payload.combats)
          }
          return
        }

        loadCombat()
      } else if (evt.type === "postgres_changes") {
        const payload = evt.payload
        const combatData = payload?.new || payload?.old

        if (payload?.eventType === "INSERT" && combatData?.defender_id === playerId && combatData?.status === "pending" && !isOpenRef.current) {
          onOpenPanelRef.current?.()
        }

        // Já encerrado localmente via Broadcast -> evita SELECT desnecessário
        if (
          payload?.eventType === "UPDATE" &&
          (combatData?.status === "cancelled" || combatData?.status === "completed") &&
          knownCombatVersionsRef.current.size === 0
        ) {
          return
        }

        // Já recebido com a mesma versão (ou mais recente) via Broadcast -> evita SELECT redundante
        if (
          (payload?.eventType === "INSERT" || payload?.eventType === "UPDATE") &&
          combatData?.id &&
          combatData?.updated_at &&
          (combatData.status === "pending" || combatData.status === "in_progress")
        ) {
          const knownTs = knownCombatVersionsRef.current.get(combatData.id)
          if (knownTs && Date.parse(knownTs) >= Date.parse(combatData.updated_at)) {
            return
          }
        }

        loadCombat()
      } else if (evt.type === "status" && evt.status === "SUBSCRIBED") {
        loadCombat()
      }
    })

    const pollInterval = setInterval(() => {
      if (!isMounted || document.visibilityState !== "visible") return
      const elapsed = Date.now() - lastSyncTimeRef.current
      const isConnected = roomRealtime?.isConnected?.() ?? false
      const targetInterval = isConnected ? 30000 : 5000
      if (elapsed >= targetInterval) {
        loadCombat()
      }
    }, 5000)

    return () => {
      isMounted = false
      clearInterval(pollInterval)
      unsubscribe?.()
    }
  }, [roomId, currentPlayer?.id, roomRealtime, loadCombat, applyCombatRows])

  const activeCombatIdForReset = combat?.id ?? null
  const prevCombatIdForResetRef = useRef(activeCombatIdForReset)

  useEffect(() => {
    if (prevCombatIdForResetRef.current !== activeCombatIdForReset) {
      prevCombatIdForResetRef.current = activeCombatIdForReset
      setSelectedWeapon(null)
    }
  }, [activeCombatIdForReset])

  const activeDefenseRow = myDefenderCombat || combat
  const activeDefenseStatus = activeDefenseRow?.status ?? null
  const activeDefenseAttackerId = activeDefenseRow?.attacker_id ?? null
  const activeDefenseDefenderId = activeDefenseRow?.defender_id ?? null
  const activeDefenseAttackerDices = activeDefenseRow?.attacker_defense_dices ?? null
  const activeDefenseDefenderDices = activeDefenseRow?.defender_defense_dices ?? null

  // Inicializa dados de defesa temporários quando o combate entra em andamento
  useEffect(() => {
    if (activeDefenseStatus === "in_progress") {
      const isAttacker = activeDefenseAttackerId === currentPlayer?.id
      const isDefender = activeDefenseDefenderId === currentPlayer?.id

      let initialValue = null
      if (isAttacker && activeDefenseAttackerDices != null) {
        initialValue = activeDefenseAttackerDices
      } else if (isDefender && activeDefenseDefenderDices != null) {
        initialValue = activeDefenseDefenderDices
      }

      if (initialValue === null) {
        const actor = currentPlayerData?.character?.actor
        const modeDef = actor?.modes?.[combatMode]?.NumberOfDefenseDices
        initialValue = parseDefenseDices(modeDef !== undefined ? modeDef : actor?.NumberOfDefenseDices, 0)
      }
      const resolved = parseDefenseDices(initialValue, 0)
      setTempDefenseDices((prev) => (prev === null ? resolved : prev))
    } else if (!activeDefenseStatus || activeDefenseStatus === "completed" || activeDefenseStatus === "cancelled") {
      setTempDefenseDices(null)
      setTempWeapon(null)
    }
  }, [
    activeDefenseStatus,
    activeDefenseAttackerId,
    activeDefenseDefenderId,
    activeDefenseAttackerDices,
    activeDefenseDefenderDices,
    currentPlayer?.id,
    currentPlayerData,
    combatMode
  ])

  const getCurrentDefenseDices = useCallback(() => {
    if (tempDefenseDices !== null) return parseDefenseDices(tempDefenseDices, 0)

    const activeRow = myDefenderCombat || combat
    const isAttacker = activeRow?.attacker_id === currentPlayer?.id
    const isDefender = activeRow?.defender_id === currentPlayer?.id

    if (activeRow && activeRow.status === "in_progress") {
      if (isAttacker && activeRow.attacker_defense_dices != null) {
        return parseDefenseDices(activeRow.attacker_defense_dices, 0)
      }
      if (isDefender && activeRow.defender_defense_dices != null) {
        return parseDefenseDices(activeRow.defender_defense_dices, 0)
      }
    }

    const actor = currentPlayerData?.character?.actor
    if (actor?.modes && actor.modes[combatMode]?.NumberOfDefenseDices !== undefined) {
      return parseDefenseDices(actor.modes[combatMode].NumberOfDefenseDices, 0)
    }
    return parseDefenseDices(actor?.NumberOfDefenseDices, 0)
  }, [tempDefenseDices, myDefenderCombat, combat, currentPlayer?.id, currentPlayerData, combatMode])

  const handleDefenseDicesChange = useCallback(
    (newValue) => {
      const safeVal = Math.max(0, Math.min(8, parseDefenseDices(newValue, 0)))
      setTempDefenseDices(safeVal)

      if (defenseDiceDebounceRef.current) clearTimeout(defenseDiceDebounceRef.current)

      const isAttacker = combat?.attacker_id === currentPlayer?.id
      const isDefender = Boolean(myDefenderCombat || combat?.defender_id === currentPlayer?.id)
      if (!isAttacker && !isDefender) return

      const targetCombatId = isDefender ? myDefenderCombat?.id || combat?.id : combat?.id
      if (!targetCombatId) return

      pendingDefenseSaveRef.current = { combatId: targetCombatId, defenseDices: safeVal }

      defenseDiceDebounceRef.current = setTimeout(async () => {
        defenseDiceDebounceRef.current = null
        pendingDefenseSaveRef.current = null
        try {
          const res = await CombatService.updateCombatEquipment({
            combatId: targetCombatId,
            defenseDices: safeVal
          })
          if (!res.success) {
            showToast(res.error, "error")
            return
          }
          await syncAndBroadcast()
        } catch (err) {
          showToast(err?.message || "Erro ao atualizar dados de defesa", "error")
        }
      }, 200)
    },
    [combat?.id, combat?.attacker_id, combat?.defender_id, myDefenderCombat, currentPlayer?.id, showToast, syncAndBroadcast]
  )

  // ==================== AÇÕES DO COMBATE ====================

  const handleToggleDefender = useCallback((defenderId) => {
    setSelectedDefenders((prev) => (prev.includes(defenderId) ? prev.filter((x) => x !== defenderId) : [...prev, defenderId]))
  }, [])

  const handleStartCombat = useCallback(async () => {
    if (matchStatus !== "in_progress" || !selectedAttack || selectedDefenders.length === 0 || !currentPlayer?.id) return

    setLoading(true)
    try {
      const defIds = [...selectedDefenders]
      const res = await CombatService.startCombat({
        roomId,
        attackerId: currentPlayer.id,
        defenderIds: defIds,
        attackData: selectedAttack,
        allowCounterAttack,
        allowOpportunityAttacks
      })

      if (!res.success) {
        const toastType = res.error.toLowerCase().includes("já existe") ? "warning" : "error"
        showToast(res.error, toastType)
      } else {
        setSelectedAttack(null)
        setSelectedDefenders([])
        await syncAndBroadcast({ action: "started", defenderIds: defIds })
      }
    } finally {
      setLoading(false)
    }
  }, [
    matchStatus,
    selectedAttack,
    selectedDefenders,
    currentPlayer?.id,
    roomId,
    allowCounterAttack,
    allowOpportunityAttacks,
    showToast,
    syncAndBroadcast
  ])

  const handleConfirmDefenseWeapon = useCallback(
    async (skipRetaliation = false) => {
      const targetCombat = myDefenderCombat || combat
      if (!targetCombat) return

      let totalRounds
      let rounds

      if (skipRetaliation) {
        totalRounds = 2
        rounds = [
          { round: 1, who_acts: "attacker", action_type: "attack" },
          { round: 2, who_acts: "attacker", action_type: "attack" }
        ]
      } else {
        if (!selectedWeapon) return
        const result = calculateCombatRounds(targetCombat.attack_data?.LoadTime, selectedWeapon.LoadTime)
        totalRounds = result.totalRounds
        rounds = result.rounds
      }

      const roundData = rounds.map((r) => ({
        ...r,
        attacker: { rolled: false, roll: [], total: 0 },
        defender: { rolled: false, roll: [], total: 0 },
        completed: false
      }))

      const res = await CombatService.confirmDefenseWeapon({
        combatId: targetCombat.id,
        defenderWeapon: skipRetaliation ? null : selectedWeapon,
        roundData,
        totalRounds
      })

      if (!res.success) {
        showToast(res.error || "Erro ao confirmar arma de defesa", "error")
        return
      }

      setSelectedWeapon(null)
      await syncAndBroadcast()
    },
    [myDefenderCombat, combat, selectedWeapon, showToast, syncAndBroadcast]
  )

  const handleRollDice = useCallback(
    async (targetCombat = null) => {
      const activeCombat = targetCombat?.id ? targetCombat : myDefenderCombat || combat
      if (!activeCombat || !currentPlayer?.id || rolling || isRollingLockRef.current) return

      const isAttacker = currentPlayer.id === activeCombat.attacker_id
      const isEarlyMultiAttack = Boolean(activeCombat.combat_group_id) && isAttacker && activeCombat.combat_phase === "weapon_selection"

      const roundIndex = activeCombat.current_round - 1
      const roundInfo = activeCombat.round_data?.[roundIndex]
      if (!isEarlyMultiAttack && !roundInfo) return

      isRollingLockRef.current = true

      try {
        const isOpportunityRound = !isEarlyMultiAttack && roundInfo.action_type === "opportunity"
        let diceCount = 0
        let isAttackerSide = isAttacker

        if (isEarlyMultiAttack) {
          diceCount = parseAttackDices(activeCombat.attack_data?.Dices, 0)
        } else if (isOpportunityRound) {
          const isOppAttacker = currentPlayer.id === roundInfo.opportunity_attacker_id
          isAttackerSide = isOppAttacker
          diceCount = isOppAttacker ? parseAttackDices(roundInfo.opportunity_weapon?.Dices, 0) : getCurrentDefenseDices()
        } else if (roundInfo.action_type === "attack") {
          diceCount = isAttacker ? parseAttackDices(activeCombat.attack_data?.Dices, 0) : getCurrentDefenseDices()
        } else {
          diceCount = !isAttacker ? parseAttackDices(activeCombat.defender_weapon?.Dices, 0) : getCurrentDefenseDices()
        }

        let finalDice = [0]
        let total = 0

        if (diceCount > 0) {
          setRolling(true)
          setRollingCombatId(activeCombat.id)
          for (let frame = 0; frame < 6; frame++) {
            setDiceAnimation(rollSixSidedDice(diceCount))
            await new Promise((r) => setTimeout(r, 60))
          }
          finalDice = rollSixSidedDice(diceCount)
          setDiceAnimation(finalDice)
          total = finalDice.reduce((sum, val) => sum + val, 0)
        }

        if (
          isEarlyMultiAttack ||
          (activeCombat.combat_group_id &&
            isAttacker &&
            !isOpportunityRound &&
            roundInfo?.action_type === "attack" &&
            activeCombat.current_round === 1)
        ) {
          const sharedRes = await CombatService.updateCombatGroupSharedRoll({
            combatGroupId: activeCombat.combat_group_id,
            roll: finalDice,
            total,
            allowAdjust: false
          })

          if (!sharedRes.success) {
            showToast(sharedRes.error, "error")
            return
          }
        } else {
          const rollRes = await CombatService.updateCombatRoll({
            combatId: activeCombat.id,
            roundIndex,
            isAttacker: isAttackerSide,
            roll: finalDice,
            total,
            allowAdjust: false
          })

          if (!rollRes.success) {
            showToast(rollRes.error, "error")
            return
          }
        }

        const activeDuelId = activeCombat.combat_group_id && activeCombat.current_round > 1 ? activeCombat.id : null

        if (activeDuelId) {
          activeCombatIdRef.current = activeDuelId
          setActiveCombatId(activeDuelId)
        }

        await syncAndBroadcast(activeDuelId ? { activeDuelId } : {})
      } finally {
        setRolling(false)
        setRollingCombatId(null)
        isRollingLockRef.current = false
      }
    },
    [myDefenderCombat, combat, rolling, currentPlayer?.id, getCurrentDefenseDices, showToast, syncAndBroadcast]
  )

  const handleAdjustDiceResult = useCallback(
    async (newDiceArray, isAttackerAdjusting, targetCombat = null) => {
      const activeCombat = targetCombat?.id ? targetCombat : myDefenderCombat || combat
      if (!activeCombat || !newDiceArray) return

      const isEarlyMultiAttack = Boolean(activeCombat.combat_group_id) && isAttackerAdjusting && activeCombat.combat_phase === "weapon_selection"

      const roundIndex = activeCombat.current_round - 1
      const roundInfo = activeCombat.round_data?.[roundIndex]
      if (!isEarlyMultiAttack && !roundInfo) return

      const newTotal = newDiceArray.reduce((sum, val) => sum + val, 0)
      const isSharedAttackRound =
        isEarlyMultiAttack ||
        (activeCombat.combat_group_id && isAttackerAdjusting && activeCombat.current_round === 1 && roundInfo?.action_type === "attack")

      const res =
        isSharedAttackRound ?
          await CombatService.updateCombatGroupSharedRoll({
            combatGroupId: activeCombat.combat_group_id,
            roll: newDiceArray,
            total: newTotal,
            allowAdjust: true
          })
        : await CombatService.updateCombatRoll({
            combatId: activeCombat.id,
            roundIndex,
            isAttacker: isAttackerAdjusting,
            roll: newDiceArray,
            total: newTotal,
            allowAdjust: true
          })

      if (!res.success) {
        showToast(res.error || "Não foi possível salvar o ajuste do dado.", "error")
        return
      }

      const activeDuelId = activeCombat.combat_group_id && activeCombat.current_round > 1 ? activeCombat.id : null
      await syncAndBroadcast(activeDuelId ? { activeDuelId } : {})
    },
    [myDefenderCombat, combat, showToast, syncAndBroadcast]
  )

  const handleAdvanceRound = useCallback(async () => {
    if (!combat) return
    const res = await CombatService.advanceCombatRound(combat.id)
    if (!res.success) {
      showToast(res.error, "warning")
      return
    }
    await syncAndBroadcast()
  }, [combat, showToast, syncAndBroadcast])

  const handleAdvanceMultiRound1 = useCallback(async () => {
    const groupId = combat?.combat_group_id
    if (!groupId) return

    const res = await CombatService.updateCombatGroupPhase(groupId, "advance_round_1")
    if (!res.success) {
      showToast(res.error || "Erro ao avançar rodada.", "error")
      return
    }

    activeCombatIdRef.current = null
    setActiveCombatId(null)
    await syncAndBroadcast({ activeDuelId: null })
  }, [combat?.combat_group_id, showToast, syncAndBroadcast])

  const handleAdvanceSingleGroupDuel = useCallback(
    async (groupCombat) => {
      if (!groupCombat || groupCombat.current_round >= groupCombat.total_rounds) return

      const res = await CombatService.advanceCombatRound(groupCombat.id)
      if (!res.success) {
        showToast(res.error, "warning")
        return
      }

      activeCombatIdRef.current = groupCombat.id
      setActiveCombatId(groupCombat.id)

      await syncAndBroadcast({ activeDuelId: groupCombat.id })
    },
    [showToast, syncAndBroadcast]
  )

  const handleShowGroupResults = useCallback(async () => {
    const groupId = combat?.combat_group_id
    if (!groupId) return

    const res = await CombatService.updateCombatGroupPhase(groupId, "show_results")
    if (!res.success) {
      showToast(res.error || "Erro ao abrir resultados.", "error")
      return
    }

    await syncAndBroadcast()
  }, [combat?.combat_group_id, showToast, syncAndBroadcast])

  const handleAddRound = useCallback(
    async (whoAttacks) => {
      if (!combat) return
      const res = await CombatService.manageCombatRounds({
        combatId: combat.id,
        action: "add",
        whoActs: whoAttacks
      })
      if (!res.success) {
        showToast(res.error, "error")
        return
      }
      await syncAndBroadcast()
    },
    [combat, showToast, syncAndBroadcast]
  )

  const handleRemoveRound = useCallback(async () => {
    if (!combat || combat.round_data.length <= 1) return
    if (combat.current_round >= combat.round_data.length) {
      showToast(localization?.["UI.Combat.CannotRemoveRound"] || "Não é possível remover a rodada atual.", "warning")
      return
    }
    const res = await CombatService.manageCombatRounds({
      combatId: combat.id,
      action: "remove_last"
    })
    if (!res.success) {
      showToast(res.error, "warning")
      return
    }
    await syncAndBroadcast()
  }, [combat, localization, showToast, syncAndBroadcast])

  const handleMoveRound = useCallback(
    async (fromIdx, toIdx) => {
      if (!combat) return
      const res = await CombatService.manageCombatRounds({
        combatId: combat.id,
        action: "move",
        fromIndex: fromIdx,
        toIndex: toIdx
      })
      if (!res.success) {
        showToast(res.error, "warning")
        return
      }
      await syncAndBroadcast()
    },
    [combat, showToast, syncAndBroadcast]
  )

  const handleSwapDefender = useCallback(
    async (newDefenderId) => {
      if (!combat) return
      const res = await CombatService.swapCombatDefender(combat.id, newDefenderId)
      if (!res.success) {
        showToast(res.error, "error")
        return
      }
      await syncAndBroadcast({ action: "started", defenderIds: [newDefenderId] })
    },
    [combat, showToast, syncAndBroadcast]
  )

  const handleConfirmWeaponChange = useCallback(
  async (weapon) => {
    setTempWeapon(weapon)
    if (!combat?.id) return

    const oppCombat = combatGroupRef.current.find((gc) => {
      const round = gc.round_data?.[(gc.current_round || 1) - 1]
      return round?.action_type === "opportunity" && round?.opportunity_attacker_id === currentPlayer?.id
    })

    const isAttacker = combat.attacker_id === currentPlayer?.id
    const targetId = oppCombat
      ? oppCombat.id
      : !isAttacker && myDefenderCombat
        ? myDefenderCombat.id
        : combat.id

    const res = await CombatService.updateCombatEquipment({
      combatId: targetId,
      weapon
    })
    if (!res.success) {
      showToast(res.error, "error")
      return
    }

    await syncAndBroadcast()
  },
  [combat, myDefenderCombat, currentPlayer?.id, showToast, syncAndBroadcast]
)

  // Grava os novos status da arma no banco quando o jogador alterna Modo 1 / Modo 2
  const handleSyncCombatMode = useCallback(
    async (newMode) => {
      if (!combat?.id || !currentPlayer?.id || combat.combat_phase === "results") return

      const oppMatch = [combat, ...combatGroupRef.current].find((row) => {
        if (!row?.id || row.combat_phase !== "rolling") return false
        const rIdx = (row.current_round || 0) - 1
        const rInfo = row.round_data?.[rIdx]
        return rInfo?.action_type === "opportunity" && rInfo?.opportunity_attacker_id === currentPlayer.id
      })
      const oppRoundInfo = oppMatch ? oppMatch.round_data?.[(oppMatch.current_round || 0) - 1] : null
      const isOppAttacker = Boolean(oppMatch)

      const defenderRow = myDefenderCombat || (combat.defender_id === currentPlayer.id ? combat : null)

      const actor = currentPlayerData?.character?.actor
      const modeDefenseRaw = actor?.modes?.[newMode]?.NumberOfDefenseDices
      const nextModeDefense =
        modeDefenseRaw !== undefined ? Math.max(0, Math.min(8, parseDefenseDices(modeDefenseRaw, 0))) : null

      let targetCombatId = null
      let updatedWeapon = null

      if (isOppAttacker && oppRoundInfo?.opportunity_weapon?.modes?.[newMode]) {
        targetCombatId = oppMatch.id
        updatedWeapon = applyModeToWeapon(oppRoundInfo.opportunity_weapon, newMode)
      } else if (combat.attacker_id === currentPlayer.id) {
        targetCombatId = combat.id
        if (combat.attack_data?.modes?.[newMode]) {
          updatedWeapon = applyModeToWeapon(combat.attack_data, newMode)
        }
      } else if (defenderRow) {
        targetCombatId = defenderRow.id
        if (defenderRow.defender_weapon?.modes?.[newMode]) {
          updatedWeapon = applyModeToWeapon(defenderRow.defender_weapon, newMode)
        }
      }

      if (!targetCombatId || (!updatedWeapon && nextModeDefense === null)) {
        return
      }

      if (nextModeDefense !== null && !isOppAttacker) {
        if (defenseDiceDebounceRef.current) {
          clearTimeout(defenseDiceDebounceRef.current)
          defenseDiceDebounceRef.current = null
        }
        pendingDefenseSaveRef.current = null
        setTempDefenseDices(nextModeDefense)
      }

      const res = await CombatService.updateCombatEquipment({
        combatId: targetCombatId,
        weapon: updatedWeapon,
        defenseDices: !isOppAttacker ? nextModeDefense : null
      })
      if (!res.success) {
        showToast(res.error, "error")
        return
      }

      await syncAndBroadcast()
    },
    [combat, myDefenderCombat, currentPlayer?.id, currentPlayerData, showToast, syncAndBroadcast]
  )

  // Sincroniza armas selecionadas e combate ativo quando o jogador alterna Modo 1 / Modo 2
  const prevCombatModeRef = useRef(combatMode)
  useEffect(() => {
    if (prevCombatModeRef.current === combatMode) return
    prevCombatModeRef.current = combatMode

    setSelectedAttack((prev) => (prev?.modes ? applyModeToWeapon(prev, combatMode) : prev))
    setSelectedWeapon((prev) => (prev?.modes ? applyModeToWeapon(prev, combatMode) : prev))
    setTempWeapon((prev) => (prev?.modes ? applyModeToWeapon(prev, combatMode) : prev))

    if (combat?.id && (combat.status === "pending" || combat.status === "in_progress") && combat.combat_phase !== "results") {
      handleSyncCombatMode(combatMode)
    }
  }, [combatMode, combat?.id, combat?.status, combat?.combat_phase, handleSyncCombatMode])

  const handleConfirmOpportunityAttack = useCallback(
    async (opportunityWeapon, opportunityTarget, targetCombatId = null) => {
      const resolvedCombatId = targetCombatId || combat?.id
      if (!resolvedCombatId || !currentPlayer?.id || !opportunityWeapon || !opportunityTarget) return false
      const res = await CombatService.addOpportunityAttack({
        combatId: resolvedCombatId,
        playerId: currentPlayer.id,
        playerName: currentPlayer.name,
        weapon: opportunityWeapon,
        target: opportunityTarget
      })

      if (!res.success) {
        showToast(res.error, "error")
        return false
      }

      await syncAndBroadcast()
      return true
    },
    [combat?.id, currentPlayer?.id, currentPlayer?.name, showToast, syncAndBroadcast]
  )

  const handleEndCombat = useCallback(async () => {
    if (!combat || isEndingCombatRef.current) return false
    isEndingCombatRef.current = true
    const targetGroupId = combat.combat_group_id
    const targetCombatId = combat.id

    if (defenseDiceDebounceRef.current) {
      clearTimeout(defenseDiceDebounceRef.current)
      defenseDiceDebounceRef.current = null
      pendingDefenseSaveRef.current = null
    }

    try {
      const res = await CombatService.cancelCombat({
        combatId: targetCombatId,
        combatGroupId: targetGroupId
      })
      if (!res?.success) {
        showToast?.(res?.error || "Não foi possível encerrar o combate. Tente novamente.", "error")
        return false
      }

      const endedIds = Array.from(
        new Set([targetCombatId, ...combatGroupRef.current.map((c) => c?.id)].filter(Boolean))
      )
      const now = Date.now()
      endedIds.forEach((id) => {
        endedCombatIdsRef.current.set(id, now)
      })
      combatLoadSeqRef.current++
      lastCombatHashRef.current = 'empty'
      knownCombatVersionsRef.current = new Map()
      combatGroupRef.current = []
      setCombat(null)
      setCombatGroup([])
      setActiveCombatId(null)
      broadcastCombatPing({ action: "ended", combatIds: endedIds })
      return true
    } catch (err) {
      showToast?.(err?.message || "Erro ao encerrar o combate.", "error")
      return false
    } finally {
      isEndingCombatRef.current = false
    }
  }, [combat, broadcastCombatPing, showToast])

  const handleSelectGroupCombat = useCallback(
    (gc, syncAll = false) => {
      activeCombatIdRef.current = gc.id
      setActiveCombatId(gc.id)
      setCombat(gc)
      if (syncAll) {
        broadcastCombatPing({ action: "select_duel", combatId: gc.id })
      }
    },
    [broadcastCombatPing]
  )

  return {
    combat,
    combatGroup,
    activeCombatId,
    availableAttacks,
    availableTargets,
    swapTargets,
    selectedAttack,
    setSelectedAttack,
    selectedDefenders,
    handleToggleDefender,
    allowCounterAttack,
    setAllowCounterAttack,
    allowOpportunityAttacks,
    setAllowOpportunityAttacks,
    loading,
    customAttack,
    setCustomAttack,
    rolling,
    diceAnimation,
    selectedWeapon,
    setSelectedWeapon,
    tempWeapon,
    setTempWeapon,
    rollingCombatId,
    myDefenderCombat,
    handleAdvanceMultiRound1,
    handleAdvanceSingleGroupDuel,
    handleShowGroupResults,
    currentDefenseDices: getCurrentDefenseDices(),
    handleDefenseDicesChange,
    handleStartCombat,
    handleConfirmDefenseWeapon,
    handleRollDice,
    handleAdjustDiceResult,
    handleAdvanceRound,
    handleAddRound,
    handleRemoveRound,
    handleMoveRound,
    handleSwapDefender,
    handleConfirmWeaponChange,
    handleSyncCombatMode,
    handleConfirmOpportunityAttack,
    handleEndCombat,
    handleSelectGroupCombat
  }
}
