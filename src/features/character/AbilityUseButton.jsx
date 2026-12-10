import React, { useState, useEffect, useRef } from "react"

/**
 * Botão de uso para cartas consumíveis (Dispositivos, Poderes e Especiais).
 * Dentro da janela P/A/D -> botão normal "Usar".
 * Fora da janela (em partida ativa) -> indica o bloqueio e oferece "Forçar Uso" em 2 toques.
 */
export const AbilityUseButton = ({
  usageEval,
  disabled = false,
  color = "primary",
  useLabel = "Usar",
  onUse
}) => {
  const [armedForce, setArmedForce] = useState(false)
  const resetTimerRef = useRef(null)

  useEffect(() => {
    return () => {
      if (resetTimerRef.current) clearTimeout(resetTimerRef.current)
    }
  }, [])

  // Se a janela abrir enquanto estava armado, limpa o estado
  useEffect(() => {
    if (!usageEval?.requiresForce) {
      setArmedForce(false)
    }
  }, [usageEval?.requiresForce])

  if (!usageEval?.requiresForce) {
    return (
      <button
        type="button"
        className={`btn btn-sm btn-${color}`}
        disabled={disabled}
        onClick={() => onUse?.({ forced: false })}
      >
        {useLabel}
      </button>
    )
  }

  const handleForceClick = () => {
    if (disabled) return
    if (!armedForce) {
      setArmedForce(true)
      if (resetTimerRef.current) clearTimeout(resetTimerRef.current)
      resetTimerRef.current = setTimeout(() => setArmedForce(false), 4000)
      return
    }

    if (resetTimerRef.current) clearTimeout(resetTimerRef.current)
    setArmedForce(false)
    onUse?.({ forced: true })
  }

  return (
    <div className="d-flex flex-column align-items-center gap-1 w-100">
      {usageEval.reason && (
        <small
          className="text-warning text-center"
          style={{ fontSize: "0.7rem", lineHeight: 1.2 }}
        >
          🔒 {usageEval.reason}
        </small>
      )}
      <button
        type="button"
        className={`btn btn-sm ${armedForce ? "btn-warning text-dark fw-bold" : "btn-outline-warning"}`}
        disabled={disabled}
        onClick={handleForceClick}
        title={usageEval.reason || "Usar fora da janela normal"}
      >
        {armedForce ? "⚠️ Confirmar Uso Forçado" : "⚠️ Forçar Uso"}
      </button>
    </div>
  )
}