import React, { useCallback, useState } from 'react';

const SquaresCounter = ({
  id,
  title,
  value = 0,
  min = 0,
  max = 5,
  onChange,
  localization = {},
  displayMode = 'accumulated' // 'remaining' | 'accumulated'
}) => {
  const clampedMax = Number.isFinite(Number(max)) ? Math.max(0, Math.floor(Number(max))) : 0;
  const currentValue = Math.max(min, Math.min(Number(value) || 0, clampedMax));
  const remainingValue = Math.max(0, clampedMax - currentValue);
  const firstUnmarkedIndex = currentValue < clampedMax ? currentValue + 1 : null;
  const isRemainingMode = displayMode === 'remaining';

  const [isHoveringGrid, setIsHoveringGrid] = useState(false);

  const handleMarkNext = useCallback(() => {
    const newValue = Math.min(currentValue + 1, clampedMax);
    onChange(newValue);
  }, [currentValue, clampedMax, onChange]);

  const handleUnmarkLast = useCallback(
    (e) => {
      e.stopPropagation();
      const newValue = Math.max(min, currentValue - 1);
      onChange(newValue);
    },
    [currentValue, min, onChange]
  );

  const handleReset = useCallback(
    (e) => {
      e.stopPropagation();
      onChange(min);
    },
    [min, onChange]
  );

  const countLabel = isRemainingMode
    ? `${remainingValue}/${clampedMax}`
    : `${currentValue}/${clampedMax}`;

  return (
    <div className="flex flex-col items-center p-2 max-w-[230px]">
      <div className="text-sm font-bold text-kod-main mb-1 text-center">
        {title}{' '}
        <small
          className={`font-semibold text-xs tabular-nums ${
            isRemainingMode && remainingValue === 0 ? 'text-kod-danger' : 'text-kod-muted'
          }`}
          title={
            isRemainingMode
              ? `${remainingValue} restante(s) • ${currentValue} gasto(s)`
              : `${currentValue} de ${clampedMax}`
          }
        >
          ({countLabel})
        </small>
      </div>

      <button
        type="button"
        className="p-1.5 rounded-lg border-0 bg-transparent hover:bg-kod-accent/10 transition-colors cursor-pointer"
        onMouseEnter={() => setIsHoveringGrid(true)}
        onMouseLeave={() => setIsHoveringGrid(false)}
        onClick={handleMarkNext}
        onKeyDown={(e) => {
          if (e.key === 'Backspace' && currentValue > min) {
            e.preventDefault();
            onChange(Math.max(min, currentValue - 1));
          }
        }}
        aria-label={
          isRemainingMode
            ? `${title}: ${remainingValue} de ${clampedMax} restantes`
            : `${title}: ${currentValue} de ${clampedMax}`
        }
      >
        <span className="flex flex-wrap justify-center gap-2 max-w-[208px] pt-1">
          {Array.from({ length: clampedMax }).map((_, idx) => {
            const index = idx + 1;
            const marked = index <= currentValue;
            const isFirstUnmarked = index === firstUnmarkedIndex;
            const showHoverPreview = isHoveringGrid && isFirstUnmarked;

            return (
              <span
                key={`${id}-sq-${index}`}
                className={`w-8 h-8 rounded-md border-2 flex items-center justify-center text-base font-bold pointer-events-none transition-all ${
                  marked
                    ? 'bg-kod-accent/20 border-kod-accent text-kod-accent shadow-[0_0_10px_rgba(var(--kod-accent-rgb),0.3)]'
                    : showHoverPreview
                    ? 'bg-kod-card-inner border-kod-accent text-kod-accent/60'
                    : 'bg-kod-input border-kod-border-strong text-kod-main'
                }`}
                title={
                  marked
                    ? localization['UI.Counter.Used'] || 'Usado'
                    : localization['UI.Counter.NotUsed'] || 'Não usado'
                }
              >
                {marked || showHoverPreview ? '✕' : ''}
              </span>
            );
          })}
        </span>
      </button>

      <div className="h-8 mt-1.5 flex items-center justify-center gap-1.5">
        {currentValue > min && (
          <>
            <button
              type="button"
              className="kod-btn kod-btn-outline border-kod-warning text-kod-warning hover:bg-kod-warning/20 h-7 min-w-[34px] px-2 py-0 rounded-full text-xs font-bold"
              onClick={handleUnmarkLast}
              title={isRemainingMode ? 'Recuperar 1 uso (+1)' : 'Desfazer última marcação (−1)'}
              aria-label={isRemainingMode ? 'Recuperar 1 uso' : 'Desfazer última marcação'}
            >
              {isRemainingMode ? '+1' : '−1'}
            </button>
            <button
              type="button"
              className="kod-btn kod-btn-secondary h-7 min-w-[34px] px-2 py-0 rounded-full text-xs font-bold"
              onClick={handleReset}
              title={localization['UI.Counter.ResetCount'] || 'Reiniciar contagem'}
              aria-label={localization['UI.Counter.ResetCount'] || 'Reiniciar contagem'}
            >
              ⟳
            </button>
          </>
        )}
      </div>
    </div>
  );
};

export default SquaresCounter;