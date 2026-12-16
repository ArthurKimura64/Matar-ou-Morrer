import { memo, useMemo, useState, useEffect, useCallback } from 'react';
import { useToast } from '../../hooks/useToast';
import Counter from '../../components/Counter';
import SquaresCounter from '../../components/SquaresCounter';
import ConfirmModal from '../../components/ConfirmModal';
import CharacteristicCard from './CharacteristicCard';
import AdditionalCounters from './AdditionalCounters';
import SpecialCharacteristics from './SpecialCharacteristics';
import CopycatSection from './CopycatSection';
import SheetItemCard from './SheetItemCard';
import VlastPowerConverterBar from './VlastPowerConverter';
import { useCharacterSheet } from '../../hooks/useCharacterSheet';
import { Utils } from '../../utils/cardFormatter';
import { sanitizeHtml } from '../../utils/sanitize';
import { getCategoryStyle } from '../../utils/categoryStyles';
import { EMPTY_COMBAT_SNAPSHOT, rollDice } from '../../rules';

const CharacterSheet = ({
  actor,
  selections,
  gameData,
  localization = {},
  onReset,
  onPlayerPatch,
  onPrivateStatePatch,
  currentPlayer,
  players = [],
  matchStatus,
  isAlive,
  isInMatch = false,
  isMyTurn = false,
  combatSnapshot = EMPTY_COMBAT_SNAPSHOT,
  currentMode: currentModeProp,
  onChangeMode,
  onQuickAttack = null,
  matchStartedAt = null,
  onRollTerrain = null,
  onAbilityUsed = null,
  compactColumns = false
}) => {
  const { showToast } = useToast();
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [showSoftResetConfirm, setShowSoftResetConfirm] = useState(false);
  const [activeFilter, setActiveFilter] = useState('all');
  const [onlyAvailable, setOnlyAvailable] = useState(false);
  const [showPadLegend, setShowPadLegend] = useState(false);

  const slotClassName = compactColumns ? 'kod-sheet-card-slot-compact' : 'kod-sheet-card-slot';

  const {
    isSoloMode,
    currentMode,
    handleModeChange,
    counters,
    killCount,
    usedItems,
    unlockedItems,
    additionalCounters,
    exposedCards,
    copycatAssignments,
    isCopycat,
    copycatSlots,
    vlast,
    handleCounterChange,
    handleSoloKillsChange,
    handleAdditionalCounterChange,
    handleUseItem,
    handleUnlockItem,
    handleRecoverItems,
    handleLockItems,
    handleToggleCardExposure,
    handleAssignCopy,
    handleReset,
    handleSoftReset
  } = useCharacterSheet({
    actor,
    selections,
    gameData,
    localization,
    onReset,
    onPlayerPatch,
    onPrivateStatePatch,
    currentPlayer,
    players,
    currentModeProp,
    onChangeMode,
    matchStatus,
    matchStartedAt,
    isInMatch,
    isAlive,
    onAbilityUsed
  });

  const canQuickAttack =
    !isSoloMode &&
    matchStatus === 'in_progress' &&
    isInMatch &&
    isAlive !== false &&
    typeof onQuickAttack === 'function';

  const timingContext = useMemo(
    () => ({
      isSoloMode,
      matchStatus,
      isInMatch,
      isMyTurn,
      combatSnapshot
    }),
    [isSoloMode, matchStatus, isInMatch, isMyTurn, combatSnapshot]
  );

  const itemSections = useMemo(
    () => [
      { key: 'attacks', group: 'combat', title: localization['Characteristic.Attack.Title'], color: 'danger', type: 'attack' },
      { key: 'weapons', group: 'combat', title: localization['Characteristic.Weapon.Title'], color: 'danger', type: 'weapon' },
      { key: 'passives', group: 'abilities', title: localization['Characteristic.Passive.Title'], color: 'success', type: 'passive' },
      { key: 'devices', group: 'abilities', title: localization['Characteristic.Device.Title'], color: 'info', type: 'device', useButton: true },
      { key: 'powers', group: 'abilities', title: localization['Characteristic.Power.Title'], color: 'primary', type: 'power', useButton: true },
      {
        key: 'specials',
        group: 'specials',
        title: localization['Characteristic.SpecialAbility.Title'],
        color: 'warning',
        type: 'special',
        useButton: true
      },
      {
        key: 'passiveSpecials',
        group: 'specials',
        title: localization['Characteristic.PassiveSpecialAbility.Title'],
        color: 'warning',
        type: 'passiveSpecial'
      }
    ],
    [localization]
  );

  const filterOptions = useMemo(() => {
    const getItems = (key) => vlast.getSectionItems(key, selections?.[key] || []);
    const hasCategory = (keys) =>
      keys.some((k) => getItems(k).length > 0 || (isCopycat && (copycatSlots[k] || 0) > 0));

    const options = [{ id: 'all', label: '📋 Tudo' }];
    if (hasCategory(['attacks', 'weapons'])) options.push({ id: 'combat', label: '⚔️ Combate' });
    if (hasCategory(['passives', 'devices', 'powers']) || vlast.convertedCount > 0) {
      options.push({ id: 'abilities', label: '✨ Habilidades' });
    }
    if (hasCategory(['specials', 'passiveSpecials'])) options.push({ id: 'specials', label: '🌟 Especiais' });
    return options;
  }, [vlast, selections, isCopycat, copycatSlots]);

  useEffect(() => {
    if (!filterOptions.some((f) => f.id === activeFilter)) {
      setActiveFilter('all');
    }
  }, [filterOptions, activeFilter]);

  const visibleSections = useMemo(
    () =>
      activeFilter === 'all'
        ? itemSections
        : itemSections.filter((section) => section.group === activeFilter),
    [itemSections, activeFilter]
  );

  const actorDisplayName = localization[`Character.Name.${actor.ID}`] || actor.ID;

  const handleTerrainRoll = useCallback(
    ({ terrainLabel, sides, count = 1 }) => {
      if (typeof onRollTerrain === 'function') {
        onRollTerrain({ terrainLabel, sides, count });
        return;
      }
      const res = rollDice({ sides, count });
      const rollsText = res.count > 1 ? ` [${res.rolls.join(', ')}]` : '';
      showToast?.(`🎲 ${terrainLabel} (${res.notation}): ${res.total}${rollsText}`, 'info');
    },
    [onRollTerrain, showToast]
  );

  const renderItemSection = (section) => {
    const items = vlast.getSectionItems(section.key, selections[section.key] || []);
    if (!items.length) return null;

    const isPassiveSpecial = section.type === 'passiveSpecial';
    const isSpecial = section.type === 'special';
    const unlockedCount =
      isPassiveSpecial || isSpecial ? items.filter((it) => unlockedItems.has(it.ID)).length : 0;
    const catStyle = getCategoryStyle(section.color);

    const visibleItems = onlyAvailable
      ? items.filter((item) => {
          const isBlocked =
            Utils.transformationSystem.hasTransformation(actor) &&
            !Utils.transformationSystem.canUseItem(item, currentMode === 'mode2', actor);
          if (isBlocked) return false;
          if (usedItems.has(item.ID)) return false;
          if ((isSpecial || isPassiveSpecial) && !unlockedItems.has(item.ID)) return false;
          return true;
        })
      : items;

    const hiddenCount = items.length - visibleItems.length;

    return (
      <section key={section.key} className="mb-6" aria-label={section.title}>
        <div className="flex flex-wrap items-center justify-center gap-2 mb-2.5">
          <h4 className={`text-base font-bold m-0 ${catStyle.text}`}>{section.title}:</h4>
          {(isPassiveSpecial || isSpecial) && (
            <span className="kod-badge bg-kod-surface border border-kod-warning text-kod-warning text-xs">
              🔓 {unlockedCount}/{items.length} desbloqueada(s) • 💀 Abates: {killCount}
            </span>
          )}
          {onlyAvailable && hiddenCount > 0 && (
            <span className="kod-badge bg-kod-sec text-kod-muted text-[11px]">
              {hiddenCount} oculta(s)
            </span>
          )}
        </div>

        {visibleItems.length === 0 ? (
          <p className="text-center text-xs text-kod-muted my-3">
            Nenhuma carta disponível nesta seção com o filtro atual.
          </p>
        ) : (
          <div className="kod-cards-flex mb-3">
            {visibleItems.map((item) => {
              const isBlocked =
                Utils.transformationSystem.hasTransformation(actor) &&
                !Utils.transformationSystem.canUseItem(item, currentMode === 'mode2', actor);

              return (
                <SheetItemCard
                  key={item.ID}
                  item={item}
                  section={section}
                  actor={actor}
                  currentMode={currentMode}
                  localization={localization}
                  isBlocked={isBlocked}
                  isUsed={usedItems.has(item.ID)}
                  isUnlocked={unlockedItems.has(item.ID)}
                  isExposed={exposedCards.has(item.ID)}
                  isConverted={vlast.isConvertedPassive(section.key, item.ID)}
                  isVlast={vlast.isVlast}
                  slotClassName={slotClassName}
                  onToggleExposure={handleToggleCardExposure}
                  onUnlockItem={handleUnlockItem}
                  onUseItem={handleUseItem}
                  onToggleConvertPower={vlast.toggleConvertPower}
                  onQuickAttack={canQuickAttack ? onQuickAttack : null}
                  timingContext={timingContext}
                />
              );
            })}
          </div>
        )}

        {(isPassiveSpecial || isSpecial) && (
          <div className="flex flex-wrap justify-center gap-2 mb-3">
            {section.useButton && !isPassiveSpecial && (
              <button
                type="button"
                className={`kod-btn kod-btn-sm ${catStyle.btnSolid}`}
                onClick={() => handleRecoverItems(section.key)}
              >
                {localization['UI.CharacterSheet.RecoverAll'] || 'Recuperar'} {section.title}
              </button>
            )}
            <button
              type="button"
              className={`kod-btn kod-btn-sm ${catStyle.btnOutline}`}
              onClick={() => handleLockItems(section.key)}
            >
              🔒 {localization['UI.CharacterSheet.LockAll'] || 'Bloquear Todos'}
            </button>
          </div>
        )}

        {section.useButton && !isPassiveSpecial && !isSpecial && (
          <div className="text-center mb-3">
            <button
              type="button"
              className={`kod-btn kod-btn-sm ${catStyle.btnSolid}`}
              onClick={() => handleRecoverItems(section.key)}
            >
              {localization['UI.CharacterSheet.RecoverAll'] || 'Recuperar'} {section.title}
            </button>
          </div>
        )}
      </section>
    );
  };

  const isDescExposed = exposedCards.has(`Description.${actor.ID}`);

  return (
    <>
      <article className="kod-card w-full mx-auto my-1.5 sm:my-3 p-3 sm:p-5" aria-label="Ficha do Personagem">
        <header className="text-center mb-3">
          <div className="hidden sm:block text-xs font-semibold uppercase tracking-wider text-kod-muted mb-0.5">
            {localization['UI.CharacterSheet.Title'] || 'Ficha do Personagem'}
          </div>
          <h2 className="text-lg sm:text-2xl font-bold text-white mb-2">
            {actorDisplayName} ({localization[`Character.Title.${actor.ID}`] || ''})
          </h2>

          {matchStatus === 'in_progress' && isInMatch && isAlive ? (
            <span className="text-xs text-kod-muted">
              {localization['UI.CharacterSheet.MatchInProgress'] ||
                '⚔️ Partida em andamento — declare eliminação para trocar de personagem'}
            </span>
          ) : (
            <div className="flex flex-wrap justify-center gap-2">
              <button
                type="button"
                className="kod-btn kod-btn-sm kod-btn-outline border-kod-info text-kod-info hover:bg-kod-info/15"
                onClick={() => setShowSoftResetConfirm(true)}
                title="Zera vida, pulos, itens usados e cartas expostas mantendo o mesmo personagem"
              >
                ✨ Resetar Status
              </button>
              <button
                type="button"
                className="kod-btn kod-btn-sm kod-btn-secondary"
                onClick={() => setShowResetConfirm(true)}
              >
                🔄 {localization['UI.CharacterSheet.Reset'] || 'Trocar Personagem'}
              </button>
            </div>
          )}
        </header>

        {localization[`Character.Description.${actor.ID}`] && (
          <section
            className="relative mb-3 p-3 rounded-kod-btn bg-kod-surface/60 border border-kod-border"
            aria-label="Descrição do personagem"
          >
            <button
              type="button"
              className={`kod-btn absolute top-2 right-2 w-7 h-7 p-0 text-xs ${
                isDescExposed ? 'kod-btn-success' : 'kod-btn-secondary'
              }`}
              onClick={() => handleToggleCardExposure(`Description.${actor.ID}`)}
              title={
                isDescExposed
                  ? localization['UI.CharacterSheet.HideDescFromTable'] || 'Ocultar descrição da mesa'
                  : localization['UI.CharacterSheet.ExposeDescOnTable'] || 'Expor descrição na mesa'
              }
            >
              👁️
            </button>
            <div
              className="text-sm text-kod-main leading-relaxed pr-9"
              dangerouslySetInnerHTML={{
                __html: sanitizeHtml(localization[`Character.Description.${actor.ID}`])
              }}
            />
          </section>
        )}

        {Utils.transformationSystem.hasTransformation(actor) && (
          <section className="text-center mb-3" aria-label="Modo de combate do personagem">
            <fieldset className="inline-flex rounded-kod-btn overflow-hidden border border-kod-border p-0 m-0">
              {Utils.modeSystem.getModes(actor).map((mode) => {
                const isActive = currentMode === mode;
                const isMode2 = mode === 'mode2';
                return (
                  <button
                    key={mode}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => handleModeChange(mode)}
                    className={`kod-btn kod-btn-sm rounded-none border-0 px-4 ${
                      isActive ? (isMode2 ? 'kod-btn-danger' : 'kod-btn-warning') : 'kod-btn-secondary'
                    }`}
                  >
                    {Utils.modeSystem.getModeName(actor, mode, localization)}
                  </button>
                );
              })}
            </fieldset>
            <div className="mt-1.5 text-xs text-kod-muted">
              {Utils.transformationSystem.getTransformationName(actor, localization)}
            </div>
          </section>
        )}

        <section
          className="flex flex-wrap justify-center items-start gap-3 py-1.5 mb-3"
          aria-label="Contadores principais"
        >
          <Counter
            id="vida"
            title={localization['Characteristic.Health'] || 'Vida'}
            value={counters.vida}
            min={0}
            max={null}
            quickStep={5}
            onChange={(value) => handleCounterChange('vida', value)}
          />
          <SquaresCounter
            id="esquiva"
            title={localization['Characteristic.DodgePoints'] || 'Pulo/Empurro'}
            value={counters.esquiva}
            min={0}
            max={counters.esquiva_max}
            displayMode="remaining"
            onChange={(value) => handleCounterChange('esquiva', value)}
            localization={localization}
          />
          <SquaresCounter
            id="oport"
            title={localization['Characteristic.OportunityAttack'] || 'Ataque de Oportunidade'}
            value={counters.oport}
            min={0}
            max={counters.oport_max}
            displayMode="remaining"
            onChange={(value) => handleCounterChange('oport', value)}
            localization={localization}
          />
          <SquaresCounter
            id="item"
            title={localization['Characteristic.ExplorationItens'] || 'Itens de Exploração'}
            value={counters.item}
            min={0}
            max={counters.item_max}
            displayMode="remaining"
            onChange={(value) => handleCounterChange('item', value)}
            localization={localization}
          />
          <Counter
            id="mortes"
            title={localization['Characteristic.Kills'] || 'Abates'}
            value={killCount}
            min={0}
            max={null}
            readOnly={!isSoloMode}
            onChange={isSoloMode ? handleSoloKillsChange : undefined}
          />
        </section>

        <CharacteristicCard
          actor={actor}
          localization={localization}
          deathCount={killCount}
          exposedCards={exposedCards}
          onToggleCardExposure={handleToggleCardExposure}
          onRollTerrain={handleTerrainRoll}
        />

        <div className="my-4 space-y-2">
          <nav className="flex flex-wrap items-center justify-center gap-1.5" aria-label="Filtrar seções de cartas">
            {filterOptions.length > 2 &&
              filterOptions.map((opt) => {
                const isActive = activeFilter === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    className={`kod-btn kod-btn-sm ${isActive ? 'kod-btn-primary' : 'kod-btn-secondary'}`}
                    onClick={() => setActiveFilter(opt.id)}
                    aria-pressed={isActive}
                  >
                    {opt.label}
                  </button>
                );
              })}

            <button
              type="button"
              className={`kod-btn kod-btn-sm ${
                onlyAvailable
                  ? 'kod-btn-success'
                  : 'kod-btn-outline border-kod-success/60 text-kod-success hover:bg-kod-success/15'
              }`}
              aria-pressed={onlyAvailable}
              onClick={() => setOnlyAvailable((prev) => !prev)}
              title="Esconde cartas já usadas, bloqueadas ou indisponíveis no modo atual"
            >
              ✅ Só disponíveis
            </button>

            <button
              type="button"
              className={`kod-btn kod-btn-sm ${
                showPadLegend
                  ? 'kod-btn-info'
                  : 'kod-btn-outline border-kod-info/60 text-kod-info hover:bg-kod-info/15'
              }`}
              aria-expanded={showPadLegend}
              onClick={() => setShowPadLegend((prev) => !prev)}
              title="Entenda os gatilhos (P), (A) e (D) das cartas"
            >
              ❓ P / A / D
            </button>
          </nav>

          {showPadLegend && (
            <div className="max-w-2xl mx-auto rounded-kod-btn bg-kod-surface border border-kod-info/40 px-3.5 py-2.5 text-xs text-kod-main flex flex-wrap justify-center gap-x-4 gap-y-1.5">
              <span>
                <strong className="text-kod-success">(P)</strong> Seu turno, fora de combate
              </span>
              <span>
                <strong className="text-kod-warning">(A)</strong> Em combate, antes do inimigo rolar
              </span>
              <span>
                <strong className="text-kod-info">(D)</strong> Em combate, depois do inimigo rolar
              </span>
            </div>
          )}
        </div>

        {(activeFilter === 'all' || activeFilter === 'abilities') && (
          <VlastPowerConverterBar
            isVlast={vlast.isVlast}
            convertedCount={vlast.convertedCount}
            onRevertAll={vlast.revertAllConvertedPowers}
            localization={localization}
          />
        )}

        {visibleSections.length > 0 && (
          <div id="character-items">
            {!isCopycat && visibleSections.map(renderItemSection)}
            {isCopycat &&
              visibleSections.map((section) =>
                selections[section.key]?.length > 0 ? (
                  renderItemSection(section)
                ) : (
                  <CopycatSection
                    key={`copycat-${section.key}`}
                    section={section}
                    totalSlots={copycatSlots[section.key] || 0}
                    actor={actor}
                    currentMode={currentMode}
                    players={players}
                    gameData={gameData}
                    localization={localization}
                    copycatAssignments={copycatAssignments}
                    onAssignCopy={handleAssignCopy}
                    exposedCards={exposedCards}
                    onToggleCardExposure={handleToggleCardExposure}
                    usedItems={usedItems}
                    onUseItem={handleUseItem}
                    onRecoverItems={() => handleRecoverItems(section.key)}
                    unlockedItems={unlockedItems}
                    onUnlockItem={handleUnlockItem}
                    onLockItems={() => handleLockItems(section.key)}
                    onQuickAttack={canQuickAttack ? onQuickAttack : null}
                    onlyAvailable={onlyAvailable}
                    timingContext={timingContext}
                    slotClassName={slotClassName}
                  />
                )
              )}
          </div>
        )}

        <AdditionalCounters
          additionalCounters={additionalCounters}
          onCounterChange={handleAdditionalCounterChange}
          localization={localization}
        />

        <SpecialCharacteristics
          actor={actor}
          gameData={gameData}
          localization={localization}
          additionalCounters={additionalCounters}
          onCounterChange={handleAdditionalCounterChange}
        />
      </article>

      <ConfirmModal
        show={showResetConfirm}
        title="🔄 Trocar Personagem"
        message={`Tem certeza que deseja abandonar ${actorDisplayName} e voltar para a escolha de personagem?`}
        confirmLabel="Sim, trocar"
        cancelLabel={localization['UI.Common.Cancel'] || 'Cancelar'}
        confirmVariant="warning"
        onConfirm={() => {
          setShowResetConfirm(false);
          handleReset();
        }}
        onCancel={() => setShowResetConfirm(false)}
      />

      <ConfirmModal
        show={showSoftResetConfirm}
        title="✨ Resetar Status"
        message={`Restaurar Vida, Pulos, Contadores, Consumíveis e Especiais de ${actorDisplayName} mantendo a mesma build?`}
        confirmLabel="Sim, resetar status"
        cancelLabel={localization['UI.Common.Cancel'] || 'Cancelar'}
        confirmVariant="info"
        onConfirm={() => {
          setShowSoftResetConfirm(false);
          handleSoftReset();
        }}
        onCancel={() => setShowSoftResetConfirm(false)}
      />
    </>
  );
};

export default memo(CharacterSheet);
