import React, { memo, useCallback, useMemo } from 'react';
import { sanitizeHtml } from '../../utils/sanitize';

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

  const handleItemToggle = useCallback(
    (item, shouldSelect) => {
      if (shouldSelect) {
        if (selectedIdSet.has(item.ID) || selectedItems.length >= config.number) return;
        onSelectionChange(type, [...selectedItems, item]);
      } else {
        onSelectionChange(type, selectedItems.filter((selected) => selected.ID !== item.ID));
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
    <section className="row justify-content-center" aria-label={config.title}>
      <h3 className={`text-${config.color} text-center my-3`}>
        {config.title} ({localization['UI.Selection.ChooseN'] || 'Escolha'} {config.number})
      </h3>

      {config.data.map((id) => {
        const def = defMap.get(id) || { ID: id };
        const name = typeof config.getName === 'function' ? config.getName(id, def) : id;
        const desc = typeof config.getDesc === 'function' ? config.getDesc(def) : '';
        const itemSelected = selectedIdSet.has(def.ID);
        const maxSelected = selectedItems.length >= config.number;
        const alreadySelectedElsewhere = !itemSelected && globalSelectedIds.has(def.ID);

        let cardClass = 'card col-10 md:col-4 m-2';
        if (itemSelected) {
          cardClass += ` border-3 border-${config.color} shadow`;
        } else {
          cardClass += ' border border-secondary';
        }
        if (!itemSelected && maxSelected) {
          cardClass += ' bg-dark opacity-75';
        }

        return (
          <article
            key={id}
            className={cardClass}
            style={itemSelected ? { background: 'var(--bs-gray-800)', color: '#fff' } : undefined}
          >
            <div className="card-body">
              <h5 className={`card-title text-${config.color}`}>{name}</h5>
              <div className="card-text" dangerouslySetInnerHTML={{ __html: sanitizeHtml(desc) }} />
              <button
                type="button"
                className={`btn btn-outline-${config.color} select-btn w-100 mt-2${itemSelected ? ' active' : ''}`}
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
            </div>
          </article>
        );
      })}
    </section>
  );
};

export default memo(SelectionSection);
