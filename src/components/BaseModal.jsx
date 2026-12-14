import React, { useEffect, useId } from 'react';
import { useEscapeKey } from '../hooks/useEscapeKey';

const SIZE_CLASSES = {
  sm: 'max-w-[380px]',
  md: 'max-w-[460px]',
  lg: 'max-w-[720px]',
  xl: 'max-w-[1100px]'
};

const BORDER_CLASSES = {
  secondary: 'border-kod-border',
  primary: 'border-kod-primary',
  success: 'border-kod-success',
  danger: 'border-kod-danger',
  warning: 'border-kod-warning',
  info: 'border-kod-info'
};

/**
 * Molde padrão de Modal para todo o jogo.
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
  const safeClose = disableClose ? undefined : onClose;

  useEscapeKey(Boolean(show && !disableClose), safeClose);

  useEffect(() => {
    if (!show) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [show]);

  if (!show) return null;

  const sizeClass = SIZE_CLASSES[size] || SIZE_CLASSES.md;
  const borderClass = BORDER_CLASSES[borderVariant] || BORDER_CLASSES.secondary;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/75 backdrop-blur-xs animate-[fadeIn_0.15s_ease-out]"
      role="dialog"
      aria-modal="true"
      aria-labelledby={title ? titleId : undefined}
      tabIndex={-1}
      onClick={(e) => e.target === e.currentTarget && safeClose?.()}
    >
      <div
        className={`kod-modal-panel relative flex flex-col w-full overflow-hidden border-2 ${sizeClass} ${borderClass}`}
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
};

export default BaseModal;