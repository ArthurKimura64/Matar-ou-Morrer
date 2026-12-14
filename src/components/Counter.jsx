import React, { useCallback } from 'react';

const Counter = ({ id, title, value, min, max, onChange, readOnly, quickStep = null }) => {
  const handleDecrement = useCallback(() => {
    onChange(Math.max(value - 1, min));
  }, [value, min, onChange]);

  const handleIncrement = useCallback(() => {
    const newValue = max === null || max === undefined ? value + 1 : Math.min(value + 1, max);
    onChange(newValue);
  }, [value, max, onChange]);

  const handleQuickDelta = useCallback(
    (delta) => {
      const rawValue = value + delta;
      const clampedValue =
        max === null || max === undefined
          ? Math.max(rawValue, min)
          : Math.max(Math.min(rawValue, max), min);
      onChange(clampedValue);
    },
    [value, min, max, onChange]
  );

  const handleChange = useCallback(
    (e) => {
      const newValue = parseInt(e.target.value, 10) || min;
      const clampedValue =
        max === null || max === undefined
          ? Math.max(newValue, min)
          : Math.max(Math.min(newValue, max), min);
      onChange(clampedValue);
    },
    [min, max, onChange]
  );

  return (
    <div className="flex flex-col items-center justify-center p-2 min-w-[155px]">
      <div className="text-sm font-bold text-kod-main mb-1.5 text-center">{title}</div>

      {readOnly ? (
        <div className="flex items-center justify-center min-h-[38px]">
          <span className="text-2xl font-bold text-white tabular-nums">{value}</span>
        </div>
      ) : (
        <>
          <div className="flex items-center justify-center gap-2">
            <button
              className="kod-btn kod-btn-outline border-kod-danger text-kod-danger hover:bg-kod-danger hover:text-white w-9 h-9 p-0 text-base font-bold"
              type="button"
              onClick={handleDecrement}
              aria-label={`Diminuir ${title}`}
            >
              −
            </button>
            <input
              id={`counter-${id}`}
              type="number"
              className="kod-input w-[68px] text-center font-bold text-base py-1.5 px-2 tabular-nums"
              value={value}
              min={min}
              max={max !== null && max !== undefined ? max : undefined}
              onChange={handleChange}
              aria-label={title}
            />
            <button
              className="kod-btn kod-btn-outline border-kod-success text-kod-success hover:bg-kod-success hover:text-white w-9 h-9 p-0 text-base font-bold"
              type="button"
              onClick={handleIncrement}
              aria-label={`Aumentar ${title}`}
            >
              +
            </button>
          </div>

          {quickStep && (
            <div className="flex items-center justify-center gap-2 mt-1.5">
              <button
                type="button"
                className="kod-btn kod-btn-secondary h-6 px-2.5 py-0 text-xs"
                onClick={() => handleQuickDelta(-quickStep)}
                title={`Diminuir ${quickStep}`}
              >
                -{quickStep}
              </button>
              <button
                type="button"
                className="kod-btn kod-btn-secondary h-6 px-2.5 py-0 text-xs"
                onClick={() => handleQuickDelta(quickStep)}
                title={`Aumentar ${quickStep}`}
              >
                +{quickStep}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default Counter;