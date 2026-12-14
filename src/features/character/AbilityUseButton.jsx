import React, { useState, useEffect, useRef } from 'react';
import { getCategoryStyle } from '../../utils/categoryStyles';

/**
 * Botão de uso para cartas consumíveis (Dispositivos, Poderes e Especiais).
 * Dentro da janela P/A/D -> botão normal "Usar".
 * Fora da janela (em partida ativa) -> indica o bloqueio e oferece "Forçar Uso" em 2 toques.
 */
export const AbilityUseButton = ({
  usageEval,
  disabled = false,
  color = 'primary',
  useLabel = 'Usar',
  onUse
}) => {
  const [armedForce, setArmedForce] = useState(false);
  const resetTimerRef = useRef(null);
  const catStyle = getCategoryStyle(color);

  useEffect(() => {
    return () => {
      if (resetTimerRef.current) clearTimeout(resetTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!usageEval?.requiresForce) {
      setArmedForce(false);
    }
  }, [usageEval?.requiresForce]);

  if (!usageEval?.requiresForce) {
    return (
      <button
        type="button"
        className={`kod-btn kod-btn-sm ${catStyle.btnSolid}`}
        disabled={disabled}
        onClick={() => onUse?.({ forced: false })}
      >
        {useLabel}
      </button>
    );
  }

  const handleForceClick = () => {
    if (disabled) return;
    if (!armedForce) {
      setArmedForce(true);
      if (resetTimerRef.current) clearTimeout(resetTimerRef.current);
      resetTimerRef.current = setTimeout(() => setArmedForce(false), 4000);
      return;
    }

    if (resetTimerRef.current) clearTimeout(resetTimerRef.current);
    setArmedForce(false);
    onUse?.({ forced: true });
  };

  return (
    <div className="flex flex-col items-center gap-1 w-full">
      {usageEval.reason && (
        <small className="text-kod-warning text-center text-[11px] leading-tight">
          🔒 {usageEval.reason}
        </small>
      )}
      <button
        type="button"
        className={`kod-btn kod-btn-sm ${
          armedForce
            ? 'kod-btn-warning font-bold'
            : 'kod-btn-outline border-kod-warning text-kod-warning hover:bg-kod-warning/15'
        }`}
        disabled={disabled}
        onClick={handleForceClick}
        title={usageEval.reason || 'Usar fora da janela normal'}
      >
        {armedForce ? '⚠️ Confirmar Uso Forçado' : '⚠️ Forçar Uso'}
      </button>
    </div>
  );
};