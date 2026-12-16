import { useCallback, useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useEscapeKey } from '../hooks/useEscapeKey';

const SIZE_CLASSES = {
  sm: 'max-w-95',
  md: 'max-w-115',
  lg: 'max-w-180',
  xl: 'max-w-275'
};

const BORDER_CLASSES = {
  secondary: 'border-kod-border',
  primary: 'border-kod-primary',
  success: 'border-kod-success',
  danger: 'border-kod-danger',
  warning: 'border-kod-warning',
  info: 'border-kod-info'
};

// Pilha LIFO para modais empilhados: garante que apenas o modal do topo capture Tab
const activeModalStack = [];

// Contador de referência para modais empilhados não destravarem ou prenderem o scroll do body
let activeBodyScrollLocks = 0;
let previousBodyOverflow = '';

function lockBodyScroll() {
  if (activeBodyScrollLocks === 0) {
    previousBodyOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
  }
  activeBodyScrollLocks += 1;
}

function unlockBodyScroll() {
  activeBodyScrollLocks = Math.max(0, activeBodyScrollLocks - 1);
  if (activeBodyScrollLocks === 0) {
    document.body.style.overflow = previousBodyOverflow;
  }
}

/**
 * Molde padrão de Modal para todo o jogo (renderizado via Portal no document.body
 * para evitar recortes em containers com backdrop-filter/overflow).
 */
const BaseModal = ({
  show,
  onClose,
  title,
  subtitle = null,
  borderVariant = 'secondary',
  size = 'md',
  maxWidth = null,
  disableClose = false,
  footer = null,
  children
}) => {
  const titleId = useId();
  const panelRef = useRef(null);
  const safeClose = disableClose ? undefined : onClose;

  const handleEscape = useCallback(() => {
    if (!disableClose) {
      onClose?.();
    }
  }, [disableClose, onClose]);

  // Mantém o modal no topo da pilha de Escape enquanto aberto (mesmo com disableClose=true)
  useEscapeKey(Boolean(show), handleEscape);

  useEffect(() => {
    if (!show) return undefined;
    const modalToken = {};
    activeModalStack.push(modalToken);
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    lockBodyScroll();

    // Move foco para o painel caso nenhum input interno tenha recebido autoFocus
    const focusTimer = requestAnimationFrame(() => {
      const panel = panelRef.current;
      if (panel && !panel.contains(document.activeElement)) {
        panel.focus();
      }
    });

    // Focus trap (Tab / Shift+Tab) apenas para o modal no topo da pilha
    const handleKeyDown = (e) => {
      if (e.key !== 'Tab') return;
      if (activeModalStack[activeModalStack.length - 1] !== modalToken) return;
      const panel = panelRef.current;
      if (!panel) return;

      const focusable = Array.from(
        panel.querySelectorAll(
          'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'
        )
      ).filter((el) => el.offsetParent !== null);

      if (focusable.length === 0) {
        e.preventDefault();
        panel.focus();
        return;
      }

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (e.shiftKey) {
        if (
          document.activeElement === first ||
          document.activeElement === panel ||
          !panel.contains(document.activeElement)
        ) {
          e.preventDefault();
          last.focus();
        }
      } else if (document.activeElement === last || !panel.contains(document.activeElement)) {
        e.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown);

    return () => {
      const idx = activeModalStack.lastIndexOf(modalToken);
      if (idx !== -1) activeModalStack.splice(idx, 1);
      cancelAnimationFrame(focusTimer);
      document.removeEventListener('keydown', handleKeyDown);
      unlockBodyScroll();
      if (previousFocus && document.contains(previousFocus)) {
        previousFocus.focus();
      }
    };
  }, [show]);

  if (!show) return null;

  const sizeClass = SIZE_CLASSES[size] || SIZE_CLASSES.md;
  const borderClass = BORDER_CLASSES[borderVariant] || BORDER_CLASSES.secondary;

  const modalNode = (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 animate-[fadeIn_0.15s_ease-out]">
      <button
        type="button"
        tabIndex={-1}
        aria-hidden="true"
        disabled={disableClose}
        className="fixed inset-0 bg-black/75 backdrop-blur-xs border-0 p-0 cursor-default"
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => safeClose?.()}
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        aria-label={!title ? 'Janela modal' : undefined}
        tabIndex={-1}
        className={`kod-modal-panel relative z-10 flex flex-col w-full overflow-hidden border-2 outline-none ${sizeClass} ${borderClass}`}
        style={maxWidth ? { maxWidth } : undefined}
      >
        {title && (
          <header className="kod-card-header flex items-center justify-between gap-3 px-5 py-4">
            <div className="text-left min-w-0">
              <h5 id={titleId} className="text-base font-bold text-white m-0 truncate">
                {title}
              </h5>
              {subtitle && <small className="block text-xs text-kod-muted mt-0.5">{subtitle}</small>}
            </div>
            {!disableClose && onClose && (
              <button
                type="button"
                className="kod-btn kod-btn-secondary w-8 h-8 p-0 shrink-0"
                aria-label="Fechar"
                onClick={onClose}
              >
                ✕
              </button>
            )}
          </header>
        )}

        <div className="flex-1 overflow-y-auto overscroll-contain p-5 max-h-[75vh]">{children}</div>

        {footer && (
          <footer className="flex flex-wrap items-center justify-end gap-2 px-5 py-3.5 border-t border-kod-border">
            {footer}
          </footer>
        )}
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalNode, document.body) : modalNode;
};

export default BaseModal;
