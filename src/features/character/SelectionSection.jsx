import React, { memo, useCallback, useMemo } from 'react';
import { sanitizeHtml } from '../../utils/sanitize';
import { getCategoryStyle } from '../../utils/categoryStyles';

const EMPTY_ARRAY = [];

const SelectionSection = ({
  type,
  config,
  actor,
  localization,
  onSelectionChange,
  globalSelectedIds = new Set(),
  initialSelected = EMPTY_ARRAY
}) => {
  const selectedItems = useMemo(
    () => (Array.isArray(initialSelected) ? initialSelected : EMPTY_ARRAY),
    [initialSelected]
  );

  const selectedIdSet = useMemo(
    () => new Set(selectedItems.map((item) => item?.ID).filter(Boolean)),
    [selectedItems]
  );

  const hasData = Boolean(config.data && config.data.length);
  const catStyle = getCategoryStyle(config.color);

  const handleItemToggle = useCallback(
    (item, shouldSelect) => {
      if (shouldSelect) {
        if (selectedIdSet.has(item.ID) || selectedItems.length >= config.number) return;
        onSelectionChange(type, [...selectedItems, item]);
      } else {
        onSelectionChange(
          type,
          selectedItems.filter((selected) => selected.ID !== item.ID)
        );
      }
    },
    [type, selectedItems, selectedIdSet, config.number, onSelectionChange]
  );

  const defMap = useMemo(() => {
    const m = new Map();
    (config.definitions || []).forEach((d) => {
      if (d?.ID) m.set(d.ID, d);
    });
    return m;
  }, [config.definitions]);

  if (!hasData) return null;

  return (
    <section className="my-5" aria-label={config.title}>
      <h3 className={`text-lg font-bold text-center mb-3 ${catStyle.text}`}>
        {config.title} ({localization['UI.Selection.ChooseN'] || 'Escolha'} {config.number})
      </h3>

      <div className="kod-cards-flex max-w-6xl mx-auto">
        {config.data.map((id) => {
          const def = defMap.get(id) || { ID: id };
          const name = typeof config.getName === 'function' ? config.getName(id, def) : id;
          const desc = typeof config.getDesc === 'function' ? config.getDesc(def) : '';
          const itemSelected = selectedIdSet.has(def.ID);
          const maxSelected = selectedItems.length >= config.number;
          const alreadySelectedElsewhere = !itemSelected && globalSelectedIds.has(def.ID);

          return (
            <article
              key={id}
              className={`kod-card kod-builder-card-slot flex flex-col justify-between p-4 transition-all ${
                itemSelected
                  ? `border-2 ${catStyle.border} bg-kod-card-inner shadow-[0_0_18px_rgba(var(--card-color-rgb),0.32)]`
                  : !itemSelected && maxSelected
                  ? 'border-dashed border-kod-border opacity-60 grayscale-[45%] bg-kod-input'
                  : 'border-kod-border hover:border-kod-accent/60'
              }`}
              style={{ '--card-color-rgb': catStyle.rgb }}
            >
              <div>
                <h4 className={`text-base font-bold mb-2 pb-1.5 border-b border-kod-border ${catStyle.text}`}>
                  {name}
                </h4>
                <div
                  className="text-sm text-kod-main leading-relaxed mb-3"
                  dangerouslySetInnerHTML={{ __html: sanitizeHtml(desc) }}
                />
              </div>

              <button
                type="button"
                className={`kod-btn kod-btn-sm w-full ${
                  itemSelected ? catStyle.btnSolid : catStyle.btnOutline
                }`}
                disabled={alreadySelectedElsewhere || (!itemSelected && maxSelected)}
                onClick={() => handleItemToggle(def, !itemSelected)}
                title={
                  alreadySelectedElsewhere
                    ? localization['Characteristic.AlreadySelectedElsewhere'] ||
                      'Já selecionado em outra seção'
                    : ''
                }
              >
                {itemSelected
                  ? localization['Characteristic.Selected'] || 'Selecionado'
                  : alreadySelectedElsewhere
                  ? localization['Characteristic.AlreadySelected'] || 'Já selecionado'
                  : localization['Characteristic.Select'] || 'Selecionar'}
              </button>
            </article>
          );
        })}
      </div>
    </section>
  );
};

export default memo(SelectionSection);
