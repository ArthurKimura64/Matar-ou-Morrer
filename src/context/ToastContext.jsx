import React, { createContext, useContext, useState, useCallback, useRef, useEffect } from 'react';

const TOAST_STYLES = {
  error: { boxClass: 'bg-red-600 text-white border-red-400/50', icon: '❌' },
  success: { boxClass: 'bg-emerald-600 text-white border-emerald-400/50', icon: '✅' },
  warning: { boxClass: 'bg-amber-400 text-zinc-950 border-amber-300', icon: '⚠️' },
  info: { boxClass: 'bg-blue-600 text-white border-blue-400/50', icon: 'ℹ️' }
};

const ToastContext = createContext(null);

export const ToastProvider = ({ children }) => {
  const [toast, setToast] = useState({ show: false, message: '', type: 'info' });
  const timerRef = useRef(null);

  const hideToast = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setToast((prev) => ({ ...prev, show: false }));
  }, []);

  const showToast = useCallback((message, type = 'info', durationMs = 4000) => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
    }

    setToast({ show: true, message, type });

    timerRef.current = setTimeout(() => {
      setToast((prev) => ({ ...prev, show: false }));
      timerRef.current = null;
    }, durationMs);
  }, []);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const style = TOAST_STYLES[toast.type] || TOAST_STYLES.info;

  return (
    <ToastContext.Provider value={{ showToast, hideToast }}>
      {children}

      {toast.show && (
        <aside
          className="fixed bottom-4 right-4 z-[9999] max-w-[calc(100vw-2rem)] sm:max-w-md"
          aria-live="polite"
          aria-atomic="true"
        >
          <div
            className={`flex items-center gap-3 px-4 py-3 rounded-xl border shadow-2xl font-semibold text-sm animate-[fadeInUp_0.22s_ease-out] ${style.boxClass}`}
            role="status"
          >
            <span aria-hidden="true" className="text-base shrink-0">
              {style.icon}
            </span>
            <span className="flex-1 leading-snug">{toast.message}</span>
            <button
              type="button"
              className="opacity-80 hover:opacity-100 p-1 leading-none text-current bg-transparent border-0"
              aria-label="Fechar aviso"
              onClick={hideToast}
            >
              ✕
            </button>
          </div>
        </aside>
      )}
    </ToastContext.Provider>
  );
};

export const useToastContext = () => useContext(ToastContext);