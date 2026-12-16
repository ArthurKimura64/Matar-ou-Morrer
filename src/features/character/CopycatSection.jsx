import { useCallback, useMemo, useState } from 'react';
import BaseModal from '../../components/BaseModal';
import { Utils } from '../../utils/cardFormatter';
import { getCategoryStyle } from '../../utils/categoryStyles';
import { sanitizeHtml } from '../../utils/sanitize';
import SheetItemCard from './SheetItemCard';

const CATEGORY_SOURCE_MAP = {
  attacks: { listKey: 'AttackDefinitions', prefix: 'Attack.' },
  weapons: { listKey: 'AttackDefinitions', prefix: 'Weapon.' },
  passives: { listKey: 'PassiveDefinitions', prefix: 'Passive.' },
  devices: { listKey: 'ConsumableDefinitions', prefix: 'Device.' },
  powers: { listKey: 'ConsumableDefinitions', prefix: 'Power.' },
  specials: { listKey: 'ConsumableDefinitions', prefix: 'SpecialAbility.' },
  passiveSpecials: { listKey: 'PassiveDefinitions', prefix: 'PassiveSpecialAbility.' }
};

const CopycatSection = ({
  section,
  totalSlots = 0,
  actor,
  currentMode = 'mode1',
  players = [],
  gameData,
  localization = {},
  copycatAssignments = {},
  onAssignCopy,
  exposedCards = new Set(),
  onToggleCardExposure,
  usedItems = new Set(),
  onUseItem,
  onRecoverItems,
  unlockedItems = new Set(),
  onUnlockItem,
  onLockItems,
  onQuickAttack = null,
  onlyAvailable = false,
  timingContext = null,
  slotClassName = 'kod-sheet-card-slot'
}) => {
  const [activeSlotKey, setActiveSlotKey] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');

  const isSoloMode = !Array.isArray(players) || players.length === 0;
  const catStyle = getCategoryStyle(section.color);

  const closeSlotModal = useCallback(() => {
    setActiveSlotKey(null);
    setSearchQuery('');
  }, []);

  const categoryAssignments = useMemo(
    () => copycatAssignments?.[section.key] || {},
    [copycatAssignments, section.key]
  );

  const slots = useMemo(() => {
    const count = Number(totalSlots) || 0;
    return Array.from({ length: count }, (_, idx) => {
      const slotKey = `slot_${idx}`;
      const assignedItem = categoryAssignments[slotKey] ?? categoryAssignments[idx] ?? null;
      return { index: idx, slotKey, item: assignedItem };
    });
  }, [totalSlots, categoryAssignments]);

  const alreadyCopiedIds = useMemo(() => {
    const ids = new Set();
    slots.forEach((s) => {
      if (s.item?.ID) ids.add(s.item.ID);
    });
    return ids;
  }, [slots]);

  const hasAnyCopiedItem = useMemo(() => slots.some((s) => Boolean(s.item)), [slots]);

  const categoryDefinitionsMap = useMemo(() => {
    const mapping = CATEGORY_SOURCE_MAP[section.key];
    const map = new Map();
    if (!mapping || !gameData?.[mapping.listKey]) return map;
    (gameData[mapping.listKey] || []).forEach((def) => {
      if (def && typeof def.ID === 'string' && def.ID.startsWith(mapping.prefix)) {
        map.set(def.ID, def);
      }
    });
    return map;
  }, [gameData, section.key]);

  const itemOwnerActorMap = useMemo(() => {
    if (gameData?.indexes?.ownerActorMap) {
      return gameData.indexes.ownerActorMap;
    }

    const map = new Map();
    const actorsList = gameData?.ActorDefinitions || [];
    const dataFields = [
      'UnlimitedAttacksData',
      'WeaponsData',
      'PassivesData',
      'DevicesData',
      'PowersData',
      'SpecialAbilitiesData',
      'PassiveSpecialAbilitiesData'
    ];
    actorsList.forEach((act) => {
      dataFields.forEach((field) => {
        if (Array.isArray(act[field])) {
          act[field].forEach((id) => {
            if (!map.has(id)) map.set(id, act);
          });
        }
      });
    });
    return map;
  }, [gameData?.indexes?.ownerActorMap, gameData?.ActorDefinitions]);

  const getItemTitle = useCallback(
    (item) => {
      if (!item) return '';
      if (['device', 'power', 'special'].includes(section.type)) {
        return Utils.createTriggerName(item.ID, item, localization);
      }
      return localization[item.ID] || item.Name || item.ID;
    },
    [section.type, localization]
  );

  const getItemDescription = (item) => {
    if (!item) return '';
    const sourceActor = itemOwnerActorMap.get(item.ID) || actor;

    if (['attack', 'weapon'].includes(section.type)) {
      if (Utils.modeSystem?.hasModes?.(sourceActor) && item.modes) {
        return Utils.createDualModeDescription(item, localization, sourceActor);
      }
      return Utils.createAttackDescription(item, localization, currentMode);
    }

    if (
      Utils.modeSystem?.hasModes?.(sourceActor) &&
      item.modeRestriction &&
      ['power', 'passive', 'special', 'passiveSpecial'].includes(section.type)
    ) {
      return Utils.createModeRestrictedDescription(item, localization, sourceActor);
    }

    return localization[item.Description] || item.Description || '';
  };

  const revealedRoomCandidates = useMemo(() => {
    const mapping = CATEGORY_SOURCE_MAP[section.key];
    if (!mapping) return [];

    const list = [];
    const seen = new Set();

    (players || []).forEach((p) => {
      const pActorId = p.actor_id ?? p.character?.actor?.ID ?? p.character?.ID;
      if (String(pActorId ?? '').toLowerCase() === 'copiador') return;

      const currentlyExposed = Array.isArray(p.exposed_cards) ? p.exposed_cards : [];

      currentlyExposed.forEach((itemId) => {
        if (typeof itemId !== 'string' || !itemId.startsWith(mapping.prefix)) return;

        const uniqueKey = `${p.id}_${itemId}`;
        if (seen.has(uniqueKey)) return;

        const item = categoryDefinitionsMap.get(itemId);
        if (!item) return;

        seen.add(uniqueKey);
        list.push({
          candidateKey: uniqueKey,
          item,
          isCurrentlyOnTable: true,
          sourceLabel: `${p.name}${p.character_name ? ` (${p.character_name})` : ''}`
        });
      });
    });

    return list;
  }, [players, section.key, categoryDefinitionsMap]);

  const soloCatalogCandidates = useMemo(() => {
    if (!isSoloMode) return [];
    return Array.from(categoryDefinitionsMap.values()).map((item) => {
      const owner = itemOwnerActorMap.get(item.ID);
      const ownerName = owner ? localization[`Character.Name.${owner.ID}`] || owner.ID : '';
      return { candidateKey: item.ID, item, isCurrentlyOnTable: false, sourceLabel: ownerName };
    });
  }, [isSoloMode, categoryDefinitionsMap, itemOwnerActorMap, localization]);

  const candidateItems = isSoloMode ? soloCatalogCandidates : revealedRoomCandidates;

  const openSlotModal = (slotKey) => {
    setActiveSlotKey(slotKey);
    setSearchQuery('');
  };

  const handleSelectCandidate = (item) => {
    if (!activeSlotKey || typeof onAssignCopy !== 'function') return;
    onAssignCopy(activeSlotKey, section.key, item);
    closeSlotModal();
  };

  const handleClearSlot = (slotKey) => {
    if (typeof onAssignCopy !== 'function') return;
    onAssignCopy(slotKey, section.key, null);
  };

  const filteredCandidates = useMemo(() => {
    const q = String(searchQuery ?? '').trim().toLowerCase();
    if (!q) return candidateItems;

    return candidateItems.filter(({ item, sourceLabel }) => {
      const titleStr = String(getItemTitle(item) ?? '').toLowerCase();
      const sourceStr = String(sourceLabel ?? '').toLowerCase();
      const idStr = String(item.ID ?? '').toLowerCase();
      return titleStr.includes(q) || sourceStr.includes(q) || idStr.includes(q);
    });
  }, [candidateItems, searchQuery, getItemTitle]);

  const isPassiveSpecial = section.type === 'passiveSpecial';

  const visibleSlots = useMemo(() => {
    if (!onlyAvailable) return slots;
    return slots.filter(({ item: copiedItem }) => {
      if (!copiedItem) return true;
      const isLockedSlot = isPassiveSpecial && !unlockedItems.has(copiedItem.ID);
      const isUsedSlot = !isPassiveSpecial && usedItems.has(copiedItem.ID);
      return !isLockedSlot && !isUsedSlot;
    });
  }, [slots, onlyAvailable, isPassiveSpecial, unlockedItems, usedItems]);

  if (!totalSlots || totalSlots <= 0) return null;

  const hiddenCount = slots.length - visibleSlots.length;

  return (
    <section className="mb-6" aria-label={section.title}>
      <h4 className={`text-base font-bold text-center mb-2.5 ${catStyle.text}`}>
        {section.title}:
        {hiddenCount > 0 && (
          <span className="ml-2 text-xs font-normal text-kod-muted">
            ({hiddenCount} {hiddenCount === 1 ? 'oculta' : 'ocultas'})
          </span>
        )}
      </h4>

      <div className="kod-cards-flex mb-3">
        {visibleSlots.map(({ index, slotKey, item: copiedItem }) => {
          if (!copiedItem) {
            return (
              <article
                key={slotKey}
                className={`kod-card ${slotClassName} border-2 border-dashed ${catStyle.border} min-h-35 flex flex-col items-center justify-center text-center p-4`}
              >
                <small className="text-xs text-kod-muted mb-2">
                  {localization['UI.Copycat.EmptySlot'] || `${localization['UI.Copycat.Slot'] || 'Slot'} ${index + 1}`}
                </small>
                <button
                  type="button"
                  className={`kod-btn kod-btn-sm ${catStyle.btnOutline}`}
                  onClick={() => openSlotModal(slotKey)}
                >
                  ➕ {localization['UI.Copycat.CopyCard'] || 'Copiar Carta'}
                </button>
              </article>
            );
          }

          const title = getItemTitle(copiedItem);
          const desc = getItemDescription(copiedItem);
          const isUsed = usedItems.has(copiedItem.ID);
          const isUnlocked = unlockedItems.has(copiedItem.ID);
          const isExposed = exposedCards.has(copiedItem.ID);

          return (
            <SheetItemCard
              key={slotKey}
              item={copiedItem}
              section={section}
              actor={actor}
              currentMode={currentMode}
              localization={localization}
              isUsed={isUsed}
              isUnlocked={isUnlocked}
              isExposed={isExposed}
              isCopycatCopied={true}
              customTitle={title}
              customDescription={desc}
              slotClassName={slotClassName}
              onToggleExposure={onToggleCardExposure}
              onUnlockItem={onUnlockItem}
              onUseItem={onUseItem}
              onQuickAttack={onQuickAttack}
              timingContext={timingContext || { isSoloMode }}
              extraActions={
                <div className="flex gap-1 ml-auto">
                  <button
                    type="button"
                    className="kod-btn kod-btn-secondary py-0.5 px-2 text-xs"
                    onClick={() => openSlotModal(slotKey)}
                    title={localization['UI.Copycat.SwapCard'] || 'Trocar carta copiada'}
                    aria-label={`Trocar carta copiada (${title})`}
                  >
                    🔄
                  </button>
                  <button
                    type="button"
                    className="kod-btn kod-btn-outline border-kod-danger text-kod-danger hover:bg-kod-danger/15 py-0.5 px-2 text-xs"
                    onClick={() => handleClearSlot(slotKey)}
                    title={localization['UI.Copycat.ClearSlot'] || 'Remover cópia deste slot'}
                    aria-label={`Remover carta copiada (${title})`}
                  >
                    ✕
                  </button>
                </div>
              }
            />
          );
        })}
      </div>

      {hasAnyCopiedItem && isPassiveSpecial && typeof onLockItems === 'function' && (
        <div className="text-center mb-3">
          <button type="button" className={`kod-btn kod-btn-sm ${catStyle.btnSolid}`} onClick={onLockItems}>
            {localization['UI.CharacterSheet.LockAll'] || 'Bloquear Todos'}
          </button>
        </div>
      )}

      {hasAnyCopiedItem && section.useButton && !isPassiveSpecial && typeof onRecoverItems === 'function' && (
        <div className="text-center mb-3">
          <button type="button" className={`kod-btn kod-btn-sm ${catStyle.btnSolid}`} onClick={onRecoverItems}>
            {localization['UI.CharacterSheet.RecoverAll'] || 'Recuperar'} {section.title}
          </button>
        </div>
      )}

      <BaseModal
        show={Boolean(activeSlotKey)}
        onClose={closeSlotModal}
        title={`🪞 ${localization['UI.Copycat.SelectToCopy'] || 'Copiar'} ${section.title}`}
        subtitle={
          isSoloMode
            ? 'Modo Solo: escolha qualquer carta desta categoria'
            : 'Apenas cartas já reveladas pelos jogadores nas Cartas da Mesa'
        }
        borderVariant={section.color}
        size="lg"
        footer={
          <button type="button" className="kod-btn kod-btn-sm kod-btn-secondary px-4" onClick={closeSlotModal}>
            {localization['UI.Common.Close'] || 'Fechar'}
          </button>
        }
      >
        {candidateItems.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <small className="text-xs text-kod-muted">
              👁️ {candidateItems.length} {candidateItems.length === 1 ? 'carta revelada' : 'cartas reveladas'}
            </small>
            <input
              type="text"
              className="kod-input py-1.5 text-xs max-w-65"
              placeholder={localization['UI.Common.Search'] || 'Buscar carta ou jogador...'}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
        )}

        <div className="max-h-[55vh] overflow-y-auto overflow-x-hidden pr-1">
          {filteredCandidates.length === 0 ? (
            <div className="text-center text-kod-muted py-8 text-sm">
              {candidateItems.length === 0
                ? localization['UI.Copycat.NoneExposed'] || 'Nenhum jogador expôs esta característica.'
                : localization['UI.Copycat.NoCardsFound'] || 'Nenhuma carta encontrada.'}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {filteredCandidates.map(({ candidateKey, item, sourceLabel, isCurrentlyOnTable }) => {
                const isAlreadyCopied = alreadyCopiedIds.has(item.ID);
                const candidateTitle = getItemTitle(item);
                return (
                  <article
                    key={candidateKey}
                    className={`kod-card flex flex-col justify-between p-3 border-2 ${catStyle.border} ${
                      isAlreadyCopied ? 'opacity-50' : ''
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2 mb-1.5">
                        <strong className={`text-xs font-bold ${catStyle.text}`}>{candidateTitle}</strong>
                        <span className="flex items-center gap-1 shrink-0">
                          {!isSoloMode && isCurrentlyOnTable && (
                            <span
                              className="kod-badge bg-kod-success text-white text-[10px]"
                              title="Atualmente exposta nas Cartas da Mesa"
                            >
                              👁️ Na mesa
                            </span>
                          )}
                          {sourceLabel && (
                            <span className="kod-badge bg-kod-sec text-kod-main text-[10px]">{sourceLabel}</span>
                          )}
                        </span>
                      </div>
                      <div
                        className="text-xs text-kod-main leading-snug mb-2.5"
                        dangerouslySetInnerHTML={{
                          __html: sanitizeHtml(getItemDescription(item))
                        }}
                      />
                    </div>
                    <button
                      type="button"
                      disabled={isAlreadyCopied}
                      onClick={() => !isAlreadyCopied && handleSelectCandidate(item)}
                      className={`kod-btn kod-btn-sm w-full ${
                        isAlreadyCopied ? 'kod-btn-secondary cursor-not-allowed' : catStyle.btnOutline
                      }`}
                    >
                      {isAlreadyCopied
                        ? `✓ ${localization['UI.Copycat.AlreadyCopied'] || 'Já copiada em outro slot'}`
                        : `➕ ${localization['UI.Copycat.CopyCard'] || 'Copiar Carta'}`}
                    </button>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </BaseModal>
    </section>
  );
};

export default CopycatSection;
