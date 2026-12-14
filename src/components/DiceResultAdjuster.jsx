import React, { useState, useEffect, useRef, memo } from 'react';

/**
 * Permite ajustar resultados de dados individualmente (hover no PC ou toque no celular) ou em grupo.
 */
const DiceResultAdjuster = memo(({ diceArray, onAdjust, minValue = 1, localization = {} }) => {
  const [hoveredIndex, setHoveredIndex] = useState(null);
  const [selectedIndex, setSelectedIndex] = useState(null);
  const containerRef = useRef(null);

  useEffect(() => {
    if (selectedIndex === null) return;
    const handleOutsideClick = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setSelectedIndex(null);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('touchstart', handleOutsideClick);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('touchstart', handleOutsideClick);
    };
  }, [selectedIndex]);

  const adjustDie = (index, delta) => {
    const newDice = [...diceArray];
    const currentValue = newDice[index];
    const newValue = Math.max(minValue, Math.min(6, currentValue + delta));
    if (newValue !== currentValue) {
      newDice[index] = newValue;
      onAdjust(newDice);
    }
  };

  const adjustAllDice = (delta) => {
    const newDice = diceArray.map((die) => Math.max(minValue, Math.min(6, die + delta)));
    onAdjust(newDice);
  };

  const removeDie = (index) => {
    if (diceArray.length <= 1) return;
    const newDice = diceArray.filter((_, i) => i !== index);
    setSelectedIndex(null);
    setHoveredIndex(null);
    onAdjust(newDice);
  };

  const toggleDieSelection = (index) => {
    setSelectedIndex((prev) => (prev === index ? null : index));
  };

  const canIncreaseAll = diceArray.some((die) => die < 6);
  const canDecreaseAll = diceArray.some((die) => die > minValue);

  return (
    <div ref={containerRef}>
      <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
        {canDecreaseAll && (
          <button
            type="button"
            className="w-8 h-8 md:w-7 md:h-7 rounded-md bg-red-500 text-white font-bold text-base flex items-center justify-center opacity-85 hover:opacity-100 transition-opacity"
            onClick={(e) => {
              e.stopPropagation();
              adjustAllDice(-1);
            }}
            title={localization['UI.Dice.DecreaseAll'] || 'Diminuir todos os dados'}
          >
            −
          </button>
        )}

        {diceArray.map((die, i) => {
          const showControls = hoveredIndex === i || selectedIndex === i;

          return (
            <div
              key={i}
              className="relative inline-flex items-center justify-center pt-9 md:pt-8"
              onMouseEnter={() => setHoveredIndex(i)}
              onMouseLeave={() => setHoveredIndex(null)}
            >
              {showControls && (
                <div className="absolute top-0 left-1/2 -translate-x-1/2 flex gap-1 z-20">
                  <button
                    type="button"
                    className="w-7 h-7 md:w-6 md:h-6 rounded bg-emerald-500 text-white border border-white/30 text-[11px] font-bold flex items-center justify-center disabled:opacity-40"
                    onClick={(e) => {
                      e.stopPropagation();
                      adjustDie(i, 1);
                    }}
                    disabled={die >= 6}
                    title={localization['UI.Dice.Increase'] || 'Aumentar'}
                  >
                    ▲
                  </button>
                  <button
                    type="button"
                    className="w-7 h-7 md:w-6 md:h-6 rounded bg-red-500 text-white border border-white/30 text-[11px] font-bold flex items-center justify-center disabled:opacity-40"
                    onClick={(e) => {
                      e.stopPropagation();
                      adjustDie(i, -1);
                    }}
                    disabled={die <= minValue}
                    title={localization['UI.Dice.Decrease'] || 'Diminuir'}
                  >
                    ▼
                  </button>
                  {diceArray.length > 1 && (
                    <button
                      type="button"
                      className="w-7 h-7 md:w-6 md:h-6 rounded bg-zinc-600 text-white border border-white/30 text-[11px] font-bold flex items-center justify-center"
                      onClick={(e) => {
                        e.stopPropagation();
                        removeDie(i);
                      }}
                      title={localization['UI.Dice.RemoveDie'] || 'Remover dado'}
                    >
                      ✕
                    </button>
                  )}
                </div>
              )}

              <button
                type="button"
                className="min-w-[42px] min-h-[42px] rounded-lg bg-white text-zinc-950 text-xl font-extrabold inline-flex items-center justify-center shadow-md border-0 cursor-pointer hover:ring-2 hover:ring-amber-400 transition-shadow"
                onClick={(e) => {
                  e.stopPropagation();
                  toggleDieSelection(i);
                }}
                aria-expanded={showControls}
                aria-label={`Dado com valor ${die}. Clique para ajustar`}
              >
                {die}
              </button>
            </div>
          );
        })}

        {canIncreaseAll && (
          <button
            type="button"
            className="w-8 h-8 md:w-7 md:h-7 rounded-md bg-emerald-500 text-white font-bold text-base flex items-center justify-center opacity-85 hover:opacity-100 transition-opacity"
            onClick={(e) => {
              e.stopPropagation();
              adjustAllDice(1);
            }}
            title={localization['UI.Dice.IncreaseAll'] || 'Aumentar todos os dados'}
          >
            +
          </button>
        )}
      </div>

      <small className="block text-center text-[11px] text-kod-muted mt-1.5">
        💡 Toque em um dado para ajustar ou remover
      </small>
    </div>
  );
});

DiceResultAdjuster.displayName = 'DiceResultAdjuster';

export default DiceResultAdjuster;
