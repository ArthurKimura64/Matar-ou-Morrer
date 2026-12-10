import React, { useMemo } from "react"
import { Utils } from "../../utils/cardFormatter"
import { sanitizeHtml } from "../../utils/sanitize"
import { VlastConversionBadge, VlastConversionButton } from "./VlastPowerConverter"
import { evaluateAbilityUsage } from "../../rules"
import { AbilityUseButton } from "./AbilityUseButton"

const TITLE_TIMING_REGEX = /[\(\[]\s*([PAD](?:\s*(?:\/|,|\||ou|e)\s*[PAD])*)\s*[\)\]]/

/**
 * Renderiza uma carta individual dentro da Ficha do Personagem.
 */
const SheetItemCard = ({
  item,
  section,
  actor,
  currentMode,
  localization = {},
  isBlocked = false,
  isUsed = false,
  isUnlocked = false,
  isExposed = false,
  isConverted = false,
  isVlast = false,
  timingContext = null,
  onToggleExposure,
  onUnlockItem,
  onUseItem,
  onToggleConvertPower,
  onQuickAttack = null
}) => {
  const isPassiveSpecial = section.type === "passiveSpecial"
  const isSpecial = section.type === "special"
  const isAttackOrWeapon = section.type === "attack" || section.type === "weapon"
  const isLocked = (isPassiveSpecial || isSpecial) && !isUnlocked

  const title =
    ["device", "power", "special"].includes(section.type) || isConverted ?
      Utils.createTriggerName(item.ID, item, localization)
    : localization[item.ID] || item.ID

  const desc =
    isAttackOrWeapon ?
      Utils.modeSystem.hasModes(actor) && item.modes ?
        Utils.createDualModeDescription(item, localization, actor)
      : Utils.createAttackDescription(item, localization, currentMode)
    : Utils.modeSystem.hasModes(actor) && ["power", "passive", "special", "passiveSpecial"].includes(section.type) ?
      Utils.createModeRestrictedDescription(item, localization, actor)
    : localization[item.Description] || item.Description || ""

  // Garante reconhecimento de (P), (A) e (D) mesmo quando o gatilho é montado por Utils.createTriggerName
  const itemForTiming = useMemo(() => {
    if (!item || isConverted || isAttackOrWeapon) return item
    if (item.Timing || item.timing || item.Trigger || item.trigger || item.Triggers || item.triggers) {
      return item
    }
    const match = String(title || "").match(TITLE_TIMING_REGEX)
    return match ? { ...item, Timing: match[1] } : item
  }, [item, title, isConverted, isAttackOrWeapon])

  const usageEval = useMemo(
    () =>
      evaluateAbilityUsage({
        item: itemForTiming,
        localization,
        isSoloMode: Boolean(timingContext?.isSoloMode),
        matchStatus: timingContext?.matchStatus || null,
        isInMatch: Boolean(timingContext?.isInMatch),
        isMyTurn: Boolean(timingContext?.isMyTurn),
        combatSnapshot: timingContext?.combatSnapshot
      }),
    [itemForTiming, localization, timingContext]
  )

  let cardOpacity = ""
  if (isLocked) {
    cardOpacity = " opacity-50"
  } else {
    cardOpacity = isBlocked ? " opacity-50" : ""
    if (isUsed && !isConverted) cardOpacity += " bg-dark opacity-75"
  }

  return (
    <article className="col-12 md:col-3">
      <div
        className={`card border-${section.color} h-100${cardOpacity}${isExposed ? " card-exposed" : ""} position-relative`}
        style={{ background: "var(--bs-gray-800)", color: "#fff" }}
      >
        <button
          type="button"
          className={`btn btn-sm position-absolute ${isExposed ? "btn-success" : "btn-outline-secondary"}`}
          style={{
            top: "5px",
            right: "5px",
            zIndex: 1,
            width: "24px",
            height: "24px",
            padding: 0,
            fontSize: "12px"
          }}
          onClick={() => onToggleExposure(item.ID)}
          title={
            isExposed ?
              localization["UI.CharacterSheet.HideFromTable"] || "Ocultar da mesa"
            : localization["UI.CharacterSheet.ExposeOnTable"] || "Expor na mesa"
          }
        >
          👁️
        </button>

        <div className="card-body p-2" style={{ paddingTop: "30px" }}>
          <div className={`fw-bold text-${section.color} mb-1 d-flex align-items-center flex-wrap gap-1`}>
            <span>
              {title}
              {isBlocked && !isPassiveSpecial ? ` (${localization["UI.CharacterSheet.ModeRestricted"] || "Bloqueado neste modo"})` : ""}
              {isLocked ? ` (${localization["UI.CharacterSheet.Locked"] || "Bloqueado"})` : ""}
            </span>
          </div>

          <VlastConversionBadge isConverted={isConverted} localization={localization} />

          <div className="mb-2" dangerouslySetInnerHTML={{ __html: sanitizeHtml(desc) }} />

          <div className="d-flex flex-wrap gap-2">
            {/* Atalho direto para abrir o combate com este ataque/arma */}
            {isAttackOrWeapon && !isBlocked && typeof onQuickAttack === "function" && (
              <button
                type="button"
                className="btn btn-sm btn-outline-danger"
                onClick={() => onQuickAttack(item)}
                title="Abrir painel de combate com este ataque selecionado"
              >
                ⚔️ Atacar
              </button>
            )}

            {/* Botão Desbloquear para Especiais e Especiais Passivas bloqueadas */}
            {isLocked && !isBlocked && (
              <button type="button" className={`btn btn-sm btn-outline-${section.color}`} onClick={() => onUnlockItem(item.ID)}>
                🔓 {localization["UI.CharacterSheet.Unlock"] || "Desbloquear"}
              </button>
            )}

            {/* Estado Desbloqueado para Especiais Passivas */}
            {isPassiveSpecial && isUnlocked && !isBlocked && (
              <button type="button" className={`btn btn-sm btn-outline-${section.color}`} disabled>
                {localization["UI.CharacterSheet.Unlocked"] || "Desbloqueado"}
              </button>
            )}

            {/* Botão Usar (com trava P/A/D + Forçar Uso) ou Desfazer Uso */}
            {section.useButton && !isBlocked && !isPassiveSpecial && (!isSpecial || isUnlocked) && (
              isUsed ? (
                <button
                  type="button"
                  className="btn btn-sm btn-outline-secondary"
                  onClick={() => onUseItem(item.ID)}
                  title="Clique novamente para desfazer o uso"
                >
                  {localization["UI.CharacterSheet.Used"] || "Usado"} ↩
                </button>
              ) : (
                <AbilityUseButton
                  usageEval={usageEval}
                  disabled={isBlocked}
                  color={section.color}
                  useLabel={localization["UI.CharacterSheet.Use"] || "Usar"}
                  onUse={({ forced }) => onUseItem(item.ID, { forced })}
                />
              )
            )}

            <VlastConversionButton
              isVlast={isVlast}
              sectionKey={section.key}
              itemId={item.ID}
              isConverted={isConverted}
              isBlocked={isBlocked}
              onToggleConvert={onToggleConvertPower}
              localization={localization}
            />
          </div>
        </div>
      </div>
    </article>
  )
}

export default SheetItemCard