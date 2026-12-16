import { useEffect, useRef } from 'react';

// Pilha LIFO global: garante que a tecla Escape feche apenas a camada (modal/gaveta) do topo.
const escapeStack = [];

function handleGlobalKeyDown(e) {
  if (e.key !== 'Escape' || escapeStack.length === 0) return;
  const topEntry = escapeStack[escapeStack.length - 1];
  topEntry?.callbackRef.current?.();
}

export function useEscapeKey(isActive, onEscape) {
  const callbackRef = useRef(onEscape);
  callbackRef.current = onEscape;

  useEffect(() => {
    if (!isActive || typeof callbackRef.current !== 'function') return;

    const entry = { callbackRef };
    if (escapeStack.length === 0) {
      window.addEventListener('keydown', handleGlobalKeyDown);
    }
    escapeStack.push(entry);

    return () => {
      const idx = escapeStack.lastIndexOf(entry);
      if (idx !== -1) {
        escapeStack.splice(idx, 1);
      }
      if (escapeStack.length === 0) {
        window.removeEventListener('keydown', handleGlobalKeyDown);
      }
    };
  }, [isActive]);
}
