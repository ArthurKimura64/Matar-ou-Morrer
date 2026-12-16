import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

const TOAST_STYLES = {
  error: { boxClass: 'bg-red-700 text-white border-red-400/60', icon: '❌' },
  success: { boxClass: 'bg-emerald-700 text-white border-emerald-400/60', icon: '✅' },
  warning: { boxClass: 'bg-amber-400 text-zinc-950 border-amber-300', icon: '⚠️' },
  info: { boxClass: 'bg-blue-700 text-white border-blue-400/60', icon: 'ℹ️' }
};

const MAX_TOASTS = 3;
const ToastContext = createContext(null);

export const ToastProvider = ({ children }) => {
  const [toasts, setToasts] = useState([]);
  const timersRef = useRef(new Map());
  const nextIdRef = useRef(1);

  const dismissToast = useCallback((id) => {
    const timer = timersRef.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const hideToast = useCallback((id = null) => {
    if (id !== null && id !== undefined) {
      dismissToast(id);
      return;
    }
    timersRef.current.forEach((timer) => {
      clearTimeout(timer);
    });
    timersRef.current.clear();
    setToasts([]);
  }, [dismissToast]);

  const showToast = useCallback(
    (message, type = 'info', durationMs = 4000, options = null) => {
      const id = nextIdRef.current++;
      const action =
        options?.action && typeof options.action.onClick === 'function' ? options.action : null;
      const safeDuration = Math.max(1500, Number(durationMs) || 4000);

      setToasts((prev) => {
        const nextList = [...prev, { id, message, type, action }];
        if (nextList.length > MAX_TOASTS) {
          const evicted = nextList.slice(0, nextList.length - MAX_TOASTS);
          evicted.forEach((item) => {
            const oldTimer = timersRef.current.get(item.id);
            if (oldTimer) {
              clearTimeout(oldTimer);
              timersRef.current.delete(item.id);
            }
          });
          return nextList.slice(-MAX_TOASTS);
        }
        return nextList;
      });

      const timer = setTimeout(() => {
        timersRef.current.delete(id);
        setToasts((prev) => prev.filter((item) => item.id !== id));
      }, safeDuration);
      timersRef.current.set(id, timer);

      return id;
    },
    []
  );

  useEffect(() => {
    const timersMap = timersRef.current;
    return () => {
      timersMap.forEach((timer) => {
        clearTimeout(timer);
      });
      timersMap.clear();
    };
  }, []);

  const contextValue = useMemo(() => ({ showToast, hideToast }), [showToast, hideToast]);

  return (
    <ToastContext.Provider value={contextValue}>
      {children}

      {toasts.length > 0 && (
        <aside
          className="fixed bottom-20 md:bottom-4 right-4 z-9999 flex flex-col gap-2 max-w-[calc(100vw-2rem)] sm:max-w-md pointer-events-none"
          aria-live="polite"
          aria-atomic="false"
        >
          {toasts.map((toast) => {
            const style = TOAST_STYLES[toast.type] || TOAST_STYLES.info;
            return (
              <div
                key={toast.id}
                className={`pointer-events-auto flex items-center gap-2.5 px-4 py-3 rounded-xl border shadow-2xl font-semibold text-sm animate-[fadeInUp_0.22s_ease-out] ${style.boxClass}`}
                role="status"
              >
                <span aria-hidden="true" className="text-base shrink-0">
                  {style.icon}
                </span>
                <span className="flex-1 leading-snug">{toast.message}</span>
                {toast.action && (
                  <button
                    type="button"
                    className="px-2.5 py-1 rounded-md bg-black/25 hover:bg-black/40 border border-current/25 text-xs font-bold text-current shrink-0 transition-colors"
                    onClick={() => {
                      toast.action.onClick();
                      dismissToast(toast.id);
                    }}
                  >
                    {toast.action.label || 'Desfazer'}
                  </button>
                )}
                <button
                  type="button"
                  className="opacity-85 hover:opacity-100 p-1 leading-none text-current bg-transparent border-0 shrink-0"
                  aria-label="Fechar aviso"
                  onClick={() => dismissToast(toast.id)}
                >
                  ✕
                </button>
              </div>
            );
          })}
        </aside>
      )}
    </ToastContext.Provider>
  );
};

export const useToastContext = () => useContext(ToastContext);
