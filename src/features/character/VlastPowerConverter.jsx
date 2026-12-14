import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';

export const isVlastActor = (actor, localization = {}) => {
  if (!actor) return false;
  const idStr = String(actor.ID ?? '').toLowerCase();
  const nameStr = String(localization[`Character.Name.${actor.ID}`] ?? '').toLowerCase();
  return idStr.includes('vlast') || idStr.includes('nyanja') || idStr.includes('naja') || nameStr.includes('vlast');
};

export const useVlastPowerConversion = ({
  actor,
  localization = {},
  selections,
  currentPlayer,
  usedItemsRef,
  setUsedItems,
  onPlayerPatch,
  updatePlayerFields
}) => {
  const isVlast = useMemo(() => isVlastActor(actor, localization), [actor, localization]);

  const [convertedPowers, setConvertedPowers] = useState(new Set());
  const convertedPowersRef = useRef(convertedPowers);
  const currentPlayerIdRef = useRef(currentPlayer?.id);
  currentPlayerIdRef.current = currentPlayer?.id;

  const savedConvertedList = currentPlayer?.selections?.convertedPowers;
  const savedConvertedKey = Array.isArray(savedConvertedList) ? savedConvertedList.join(',') : '';

  useEffect(() => {
    if (Array.isArray(savedConvertedList)) {
      const next = new Set(savedConvertedList);
      convertedPowersRef.current = next;
      setConvertedPowers(next);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [savedConvertedKey]);

  const persistConversion = useCallback(
    async (nextSet, nextUsedArr = null) => {
      const nextConvertedArr = Array.from(nextSet);
      const nextSelections = {
        ...(selections || {}),
        convertedPowers: nextConvertedArr
      };

      const patchPayload = nextUsedArr
        ? { selections: nextSelections, used_items: nextUsedArr }
        : { selections: nextSelections };

      if (typeof onPlayerPatch === 'function') {
        onPlayerPatch(patchPayload);
      }

      if (currentPlayerIdRef.current && typeof updatePlayerFields === 'function') {
        await updatePlayerFields(currentPlayerIdRef.current, patchPayload);
      }
    },
    [selections, onPlayerPatch, updatePlayerFields]
  );

  const toggleConvertPower = useCallback(
    async (itemId) => {
      if (!isVlast || !itemId) return;

      const nextSet = new Set(convertedPowersRef.current);
      const convertingToPassive = !nextSet.has(itemId);

      if (convertingToPassive) nextSet.add(itemId);
      else nextSet.delete(itemId);

      convertedPowersRef.current = nextSet;
      setConvertedPowers(nextSet);

      let nextUsedArr = null;
      if (convertingToPassive && usedItemsRef?.current?.has(itemId)) {
        const nextUsed = new Set(usedItemsRef.current);
        nextUsed.delete(itemId);
        usedItemsRef.current = nextUsed;
        if (typeof setUsedItems === 'function') setUsedItems(nextUsed);
        nextUsedArr = Array.from(nextUsed);
      }

      await persistConversion(nextSet, nextUsedArr);
    },
    [isVlast, usedItemsRef, setUsedItems, persistConversion]
  );

  const revertAllConvertedPowers = useCallback(async () => {
    if (!isVlast || convertedPowersRef.current.size === 0) return;

    const emptySet = new Set();
    convertedPowersRef.current = emptySet;
    setConvertedPowers(emptySet);

    await persistConversion(emptySet, null);
  }, [isVlast, persistConversion]);

  const resetConvertedPowers = useCallback(() => {
    const emptySet = new Set();
    convertedPowersRef.current = emptySet;
    setConvertedPowers(emptySet);
  }, []);

  const restoreConvertedPowers = useCallback((ids) => {
    const next = new Set(Array.isArray(ids) ? ids : []);
    convertedPowersRef.current = next;
    setConvertedPowers(next);
  }, []);

  const getSectionItems = useCallback(
    (sectionKey, defaultItems = []) => {
      if (!isVlast || convertedPowers.size === 0) {
        return defaultItems;
      }

      if (sectionKey === 'powers') {
        return defaultItems.filter((item) => !convertedPowers.has(item.ID));
      }

      if (sectionKey === 'passives') {
        const convertedList = (selections?.powers || []).filter((item) => convertedPowers.has(item.ID));
        return [...defaultItems, ...convertedList];
      }

      return defaultItems;
    },
    [isVlast, convertedPowers, selections?.powers]
  );

  const isConvertedPassive = useCallback(
    (sectionKey, itemId) => isVlast && sectionKey === 'passives' && convertedPowers.has(itemId),
    [isVlast, convertedPowers]
  );

  return {
    isVlast,
    convertedPowers,
    convertedCount: convertedPowers.size,
    toggleConvertPower,
    revertAllConvertedPowers,
    resetConvertedPowers,
    restoreConvertedPowers,
    getSectionItems,
    isConvertedPassive
  };
};

export const VlastConversionBadge = ({ isConverted, localization = {} }) => {
  if (!isConverted) return null;

  return (
    <div className="mb-2">
      <span className="kod-badge bg-kod-success/20 border border-kod-success text-kod-success text-[11px]">
        🌿 {localization['UI.Vlast.ConvertedBadge'] || 'Poder convertido em Passiva'}
      </span>
    </div>
  );
};

export const VlastConversionButton = ({
  isVlast,
  sectionKey,
  itemId,
  isConverted,
  isBlocked = false,
  onToggleConvert,
  localization = {}
}) => {
  if (!isVlast || isBlocked || typeof onToggleConvert !== 'function') return null;

  if (sectionKey === 'powers') {
    return (
      <button
        type="button"
        className="kod-btn kod-btn-sm kod-btn-outline border-kod-success text-kod-success hover:bg-kod-success/15"
        onClick={() => onToggleConvert(itemId)}
        title={localization['UI.Vlast.ConvertTooltip'] || 'Converter este poder em habilidade passiva'}
      >
        🌿 {localization['UI.Vlast.ConvertToPassive'] || 'Tornar Passiva'}
      </button>
    );
  }

  if (isConverted) {
    return (
      <button
        type="button"
        className="kod-btn kod-btn-sm kod-btn-outline border-kod-primary text-kod-primary hover:bg-kod-primary/15"
        onClick={() => onToggleConvert(itemId)}
        title={localization['UI.Vlast.RevertTooltip'] || 'Reverter esta passiva de volta para poder'}
      >
        ↩️ {localization['UI.Vlast.RevertToPower'] || 'Voltar p/ Poder'}
      </button>
    );
  }

  return null;
};

const VlastPowerConverterBar = ({ isVlast, convertedCount = 0, onRevertAll, localization = {} }) => {
  if (!isVlast || convertedCount <= 0) return null;

  return (
    <div className="kod-card border-kod-success/70 mb-4 mx-auto max-w-2xl px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
      <div className="flex items-center gap-2.5 text-left">
        <span className="text-lg" aria-hidden="true">
          🌿
        </span>
        <div>
          <div className="font-bold text-kod-success text-sm">
            {localization['UI.Vlast.BarTitle'] || 'Poderes Convertidos em Passivas'}:{' '}
            <span className="text-white">{convertedCount}</span>
          </div>
          <small className="text-xs text-kod-muted">
            {localization['UI.Vlast.BarHint'] ||
              'Os poderes convertidos aparecem na seção de Passivas e não precisam ser gastos.'}
          </small>
        </div>
      </div>

      <button
        type="button"
        className="kod-btn kod-btn-sm kod-btn-outline border-kod-warning text-kod-warning hover:bg-kod-warning/15"
        onClick={onRevertAll}
      >
        ↩️ {localization['UI.Vlast.RevertAll'] || 'Reverter Todos'}
      </button>
    </div>
  );
};

export default VlastPowerConverterBar;