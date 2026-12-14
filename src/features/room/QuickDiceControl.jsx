import React, { memo, useEffect, useRef } from 'react';
import { SUPPORTED_DICE } from '../../rules';

const QuickDiceControl = ({
  isTrayOpen = false,
  onToggleTray,
  onCloseTray,
  isHistoryOpen = false,
  anySidebarOpen = false,
  onToggleHistory,
  unreadCount = 0,
  onRollDice
}) => {
  const containerRef = useRef(null);

  useEffect(() => {
    if (!isTrayOpen) return;
    const handleOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        onCloseTray?.();
      }
    };
    document.addEventListener('pointerdown', handleOutside);
    return () => document.removeEventListener('pointerdown', handleOutside);
  }, [isTrayOpen, onCloseTray]);

  const badgeText = unreadCount > 9 ? '9+' : unreadCount;

  return (
    <div ref={containerRef}>
      {/* DESKTOP: Cápsula flutuante fixa no canto inferior esquerdo (azul claro) */}
      <div
        role="toolbar"
        aria-label="Rolagem rápida de dados"
        className="hidden md:inline-flex fixed bottom-4 left-4 z-[32] items-center gap-1.5 px-2.5 py-2 rounded-2xl bg-sky-950/90 border border-sky-300/60 shadow-[0_10px_28px_rgba(56,189,248,0.28)] backdrop-blur-md"
      >
        <span className="text-sm text-sky-300 font-bold pr-0.5 select-none" aria-hidden="true">
          🎲
        </span>
        {SUPPORTED_DICE.map((sides) => (
          <button
            key={sides}
            type="button"
            onClick={() => onRollDice?.({ sides, count: 1 })}
            className="px-2.5 py-1.5 rounded-lg text-xs font-extrabold text-sky-100 bg-sky-400/20 border border-sky-300/50 hover:bg-sky-300/35 hover:border-sky-200 hover:text-white active:scale-95 transition-all"
            title={`Rolar d${sides}`}
          >
            d{sides}
          </button>
        ))}
      </div>

      {/* DESKTOP: 4ª aba lateral direita (abre Histórico) */}
      <button
        type="button"
        onClick={onToggleHistory}
        title={isHistoryOpen ? 'Fechar histórico da sala' : 'Abrir histórico da sala'}
        aria-expanded={isHistoryOpen}
        className={[
          'kod-sidebar-toggle kod-sidebar-pos-activity hidden md:flex',
          'md:bg-sky-400 md:text-zinc-950 md:border-white/70 md:hover:brightness-110 md:shadow-xl',
          isHistoryOpen ? 'is-open' : anySidebarOpen ? 'is-hidden-desktop' : ''
        ]
          .filter(Boolean)
          .join(' ')}
      >
        <span className="text-xl leading-none" aria-hidden="true">
          {isHistoryOpen ? '▶' : '📜'}
        </span>
        {!isHistoryOpen && unreadCount > 0 && (
          <span className="kod-sidebar-toggle-badge min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-bold inline-flex items-center justify-center bg-kod-base text-sky-300 border border-sky-300/60">
            {badgeText}
          </span>
        )}
      </button>

      {/* MOBILE: Tirinha flutuante d4–d20 + botão 📜 acima da barra inferior */}
      {isTrayOpen && !isHistoryOpen && (
        <div
          role="toolbar"
          aria-label="Rolagem rápida de dados"
          className="kod-quick-dice-tray md:hidden flex items-center justify-between gap-1.5 p-1.5 rounded-xl bg-sky-950/95 border border-sky-300/65 shadow-2xl backdrop-blur-md animate-[fadeInUp_0.16s_ease-out]"
        >
          <div className="grid grid-cols-6 gap-1 flex-1">
            {SUPPORTED_DICE.map((sides) => (
              <button
                key={sides}
                type="button"
                onClick={() => onRollDice?.({ sides, count: 1 })}
                className="py-2 rounded-lg text-xs font-extrabold text-sky-100 bg-sky-400/20 border border-sky-300/50 active:scale-95 active:bg-sky-300/40 transition-all"
                aria-label={`Rolar d${sides}`}
              >
                d{sides}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => {
              onCloseTray?.();
              onToggleHistory?.();
            }}
            className="shrink-0 h-9 px-2.5 rounded-lg bg-sky-400/25 border border-sky-300 text-sky-200 font-bold text-xs inline-flex items-center gap-1"
            title="Abrir histórico completo"
            aria-label="Abrir histórico completo"
          >
            <span aria-hidden="true">📜</span>
            {unreadCount > 0 && (
              <span className="min-w-[16px] h-[16px] px-1 rounded-full bg-sky-300 text-zinc-950 text-[10px] font-extrabold inline-flex items-center justify-center">
                {badgeText}
              </span>
            )}
          </button>
        </div>
      )}

      {/* MOBILE: 4º botão da barra inferior */}
      <button
        type="button"
        onClick={() => {
          if (isHistoryOpen) onToggleHistory?.();
          else onToggleTray?.();
        }}
        aria-expanded={isTrayOpen || isHistoryOpen}
        title="Rolagem rápida de dados e histórico"
        className={[
          'kod-sidebar-toggle md:hidden left-[75vw] border-t-2 border-t-sky-400 text-kod-main',
          isTrayOpen || isHistoryOpen
            ? 'bg-kod-card-hover shadow-[inset_0_3px_0_var(--kod-accent-color)]'
            : 'bg-kod-surface'
        ].join(' ')}
      >
        <span className="text-xl leading-none" aria-hidden="true">
          {isHistoryOpen ? '▶' : '🎲'}
        </span>
        <span className="text-[11px] font-bold leading-tight">Dados</span>

        {!isHistoryOpen && unreadCount > 0 && (
          <span className="kod-sidebar-toggle-badge min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-bold inline-flex items-center justify-center bg-kod-base text-sky-300 border border-sky-300/60">
            {badgeText}
          </span>
        )}
      </button>
    </div>
  );
};

export default memo(QuickDiceControl);
