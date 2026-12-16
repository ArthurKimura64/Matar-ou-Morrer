import { useMemo } from 'react';
import { evaluateAbilityUsage } from '../../rules';
import { Utils } from '../../utils/cardFormatter';
import { getCategoryStyle } from '../../utils/categoryStyles';
import { sanitizeHtml } from '../../utils/sanitize';
import { AbilityUseButton } from './AbilityUseButton';
import { VlastConversionBadge, VlastConversionButton } from './VlastPowerConverter';

const TITLE_TIMING_REGEX = /[([]\s*([PAD](?:\s*(?:\/|,|\||ou|e)\s*[PAD])*)\s*[)\]]/g;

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
  isCopycatCopied = false,
  customTitle = null,
  customDescription = null,
  timingContext = null,
  slotClassName = 'kod-sheet-card-slot',
  onToggleExposure,
  onUnlockItem,
  onUseItem,
  onToggleConvertPower,
  onQuickAttack = null,
  extraActions = null
}) => {
  const isPassiveSpecial = section.type === 'passiveSpecial';
  const isSpecial = section.type === 'special';
  const isAttackOrWeapon = section.type === 'attack' || section.type === 'weapon';
  // Cartas especiais ativas copiadas via Copycat ficam disponíveis imediatamente; passivas especiais exigem desbloqueio
  const isLocked = isCopycatCopied ? isPassiveSpecial && !isUnlocked : (isPassiveSpecial || isSpecial) && !isUnlocked;
  const catStyle = getCategoryStyle(section.color);

  const title =
    customTitle ??
    (['device', 'power', 'special'].includes(section.type) || isConverted
      ? Utils.createTriggerName(item.ID, item, localization)
      : localization[item.ID] || item.ID);

  const desc =
    customDescription ??
    (isAttackOrWeapon
      ? Utils.modeSystem.hasModes(actor) && item.modes
        ? Utils.createDualModeDescription(item, localization, actor)
        : Utils.createAttackDescription(item, localization, currentMode)
      : Utils.modeSystem.hasModes(actor) && ['power', 'passive', 'special', 'passiveSpecial'].includes(section.type)
      ? Utils.createModeRestrictedDescription(item, localization, actor)
      : localization[item.Description] || item.Description || '');

  const itemForTiming = useMemo(() => {
    if (!item || isConverted || isAttackOrWeapon) return item;
    if (
      (Array.isArray(item.TriggerType) && item.TriggerType.length > 0) ||
      item.Timing ||
      item.timing ||
      item.Trigger ||
      item.trigger ||
      item.Triggers ||
      item.triggers
    ) {
      return item;
    }
    const matches = Array.from(String(title || '').matchAll(TITLE_TIMING_REGEX), (m) => m[1]);
    return matches.length > 0 ? { ...item, Timing: matches.join('/') } : item;
  }, [item, title, isConverted, isAttackOrWeapon]);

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
  );

  const isDimmedLocked = isLocked || isBlocked;
  const isDimmedUsed = !isDimmedLocked && isUsed && !isConverted;

  return (
    <article
      className={`kod-card ${slotClassName} relative flex flex-col overflow-hidden transition-all ${
        isDimmedLocked
          ? 'border border-kod-border opacity-50 grayscale-70 bg-kod-input'
          : isDimmedUsed
          ? 'border border-dashed border-kod-border opacity-65 grayscale-45 bg-kod-input shadow-none'
          : `border-2 ${catStyle.border} ${isExposed ? 'kod-card-exposed' : ''}`
      }`}
      style={{ '--card-color-rgb': catStyle.rgb }}
    >
      {typeof onToggleExposure === 'function' && (
        <button
          type="button"
          className={`kod-btn absolute top-1.5 right-1.5 z-10 w-6 h-6 p-0 text-xs ${
            isExposed ? 'kod-btn-success' : 'kod-btn-secondary'
          }`}
          onClick={() => onToggleExposure(item.ID)}
          title={
            isExposed
              ? localization['UI.CharacterSheet.HideFromTable'] || 'Ocultar da mesa'
              : localization['UI.CharacterSheet.ExposeOnTable'] || 'Expor na mesa'
          }
          aria-label={isExposed ? 'Ocultar carta da mesa' : 'Expor carta na mesa'}
        >
          👁️
        </button>
      )}

      <div className="kod-sheet-card-body flex-1 flex flex-col justify-between pt-7">
        <div>
          <div className={`font-bold pb-1.5 mb-2 border-b border-kod-border pr-6 ${catStyle.text}`}>
            {title}
            {isBlocked && !isPassiveSpecial
              ? ` (${localization['UI.CharacterSheet.ModeRestricted'] || 'Bloqueado neste modo'})`
              : ''}
            {isLocked ? ` (${localization['UI.CharacterSheet.Locked'] || 'Bloqueado'})` : ''}
          </div>

          <VlastConversionBadge isConverted={isConverted} localization={localization} />

          <div
            className="text-kod-main mb-3 wrap-break-word"
            dangerouslySetInnerHTML={{ __html: sanitizeHtml(desc) }}
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-1">
          {isAttackOrWeapon && !isBlocked && typeof onQuickAttack === 'function' && (
            <button
              type="button"
              className="kod-btn kod-btn-sm kod-btn-outline border-kod-danger text-kod-danger hover:bg-kod-danger/15"
              onClick={() => onQuickAttack(item)}
              title="Abrir painel de combate com este ataque selecionado"
            >
              ⚔️ Atacar
            </button>
          )}

          {isLocked && !isBlocked && typeof onUnlockItem === 'function' && (
            <button
              type="button"
              className={`kod-btn kod-btn-sm ${catStyle.btnOutline}`}
              onClick={() => onUnlockItem(item.ID)}
            >
              🔓 {localization['UI.CharacterSheet.Unlock'] || 'Desbloquear'}
            </button>
          )}

          {isPassiveSpecial && isUnlocked && !isBlocked && (
            <button type="button" className={`kod-btn kod-btn-sm ${catStyle.btnOutline}`} disabled>
              {localization['UI.CharacterSheet.Unlocked'] || 'Desbloqueado'}
            </button>
          )}

          {section.useButton &&
            !isBlocked &&
            !isPassiveSpecial &&
            (!isSpecial || isUnlocked || isCopycatCopied) &&
            typeof onUseItem === 'function' &&
            (isUsed ? (
              <button
                type="button"
                className="kod-btn kod-btn-sm kod-btn-secondary"
                onClick={() => onUseItem(item.ID)}
                title="Clique novamente para desfazer o uso"
              >
                {localization['UI.CharacterSheet.Used'] || 'Usado'} ↩
              </button>
            ) : (
              <AbilityUseButton
                usageEval={usageEval}
                disabled={isBlocked}
                color={section.color}
                useLabel={localization['UI.CharacterSheet.Use'] || 'Usar'}
                onUse={({ forced }) => onUseItem(item.ID, { forced })}
              />
            ))}

          <VlastConversionButton
            isVlast={isVlast}
            sectionKey={section.key}
            itemId={item.ID}
            isConverted={isConverted}
            isBlocked={isBlocked}
            onToggleConvert={onToggleConvertPower}
            localization={localization}
          />

          {extraActions}
        </div>
      </div>
    </article>
  );
};

export default SheetItemCard;
