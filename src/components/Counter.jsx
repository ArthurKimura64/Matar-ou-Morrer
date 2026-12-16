import { useCallback, useEffect, useRef, useState } from 'react';

const Counter = ({ id, title, value, min = 0, max = null, onChange, readOnly, quickStep = null }) => {
  const safeMin = typeof min === 'number' && Number.isFinite(min) ? min : 0;
  const hasMax = max !== null && max !== undefined && Number.isFinite(Number(max));
  const safeMax = hasMax ? Number(max) : null;

  const clampValue = useCallback(
    (num) => {
      if (safeMax === null) return Math.max(num, safeMin);
      return Math.max(Math.min(num, safeMax), safeMin);
    },
    [safeMin, safeMax]
  );

  const [draft, setDraft] = useState(String(value ?? safeMin));
  const [isEditing, setIsEditing] = useState(false);
  const cancelNextBlurRef = useRef(false);
  const valueOnFocusRef = useRef(value);

  useEffect(() => {
    if (!isEditing) {
      setDraft(String(value ?? safeMin));
    }
  }, [value, safeMin, isEditing]);

  const handleDecrement = useCallback(() => {
    const next = clampValue((Number(value) || 0) - 1);
    setDraft(String(next));
    onChange(next);
  }, [value, clampValue, onChange]);

  const handleIncrement = useCallback(() => {
    const next = clampValue((Number(value) || 0) + 1);
    setDraft(String(next));
    onChange(next);
  }, [value, clampValue, onChange]);

  const handleQuickDelta = useCallback(
    (delta) => {
      const next = clampValue((Number(value) || 0) + delta);
      setDraft(String(next));
      onChange(next);
    },
    [value, clampValue, onChange]
  );

  const commitDraft = useCallback(
    (raw) => {
      const trimmed = String(raw).trim();
      if (trimmed === '' || trimmed === '-') {
        setDraft(String(value ?? safeMin));
        return;
      }
      const parsed = Number.parseInt(trimmed, 10);
      if (Number.isNaN(parsed)) {
        setDraft(String(value ?? safeMin));
        return;
      }
      const clamped = clampValue(parsed);
      setDraft(String(clamped));
      if (clamped !== value) {
        onChange(clamped);
      }
    },
    [value, safeMin, clampValue, onChange]
  );

  const handleChange = useCallback(
    (e) => {
      const raw = e.target.value;
      setDraft(raw);

      const trimmed = raw.trim();
      if (trimmed === '' || trimmed === '-') return;

      const parsed = Number.parseInt(trimmed, 10);
      if (Number.isNaN(parsed)) return;

      // Atualiza imediatamente se já estiver dentro da faixa; fora da faixa ajusta no blur/Enter
      if (parsed >= safeMin && (safeMax === null || parsed <= safeMax)) {
        onChange(parsed);
      }
    },
    [safeMin, safeMax, onChange]
  );

  const handleFocus = useCallback(() => {
    valueOnFocusRef.current = value;
    setIsEditing(true);
  }, [value]);

  const handleBlur = useCallback(() => {
    setIsEditing(false);
    if (cancelNextBlurRef.current) {
      cancelNextBlurRef.current = false;
      setDraft(String(valueOnFocusRef.current ?? safeMin));
      return;
    }
    commitDraft(draft);
  }, [commitDraft, draft, safeMin]);

  const handleKeyDown = useCallback(
    (e) => {
      if (e.key === 'Enter') {
        e.currentTarget.blur();
      } else if (e.key === 'Escape') {
        e.stopPropagation();
        cancelNextBlurRef.current = true;
        const original = valueOnFocusRef.current;
        setDraft(String(original ?? safeMin));
        if (original !== value) {
          onChange(original);
        }
        e.currentTarget.blur();
      }
    },
    [value, safeMin, onChange]
  );

  return (
    <div className="flex flex-col items-center justify-center p-2 min-w-38.75">
      <div className="text-sm font-bold text-kod-main mb-1.5 text-center">{title}</div>

      {readOnly ? (
        <div className="flex items-center justify-center min-h-9.5">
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
              inputMode="numeric"
              className="kod-input w-17 text-center font-bold text-base py-1.5 px-2 tabular-nums"
              value={isEditing ? draft : String(value ?? safeMin)}
              min={safeMin}
              max={safeMax !== null ? safeMax : undefined}
              onFocus={handleFocus}
              onChange={handleChange}
              onBlur={handleBlur}
              onKeyDown={handleKeyDown}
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
                aria-label={`Diminuir ${title} em ${quickStep}`}
              >
                -{quickStep}
              </button>
              <button
                type="button"
                className="kod-btn kod-btn-secondary h-6 px-2.5 py-0 text-xs"
                onClick={() => handleQuickDelta(quickStep)}
                title={`Aumentar ${quickStep}`}
                aria-label={`Aumentar ${title} em ${quickStep}`}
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
