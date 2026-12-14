import React from 'react';

const DRAWER_TABS = [
  { id: 'table', icon: '👁️', label: 'Mesa' },
  { id: 'combat', icon: '⚔️', label: 'Combate' },
  { id: 'players', icon: '👥', label: 'Jogadores' },
  { id: 'activity', icon: '📜', label: 'Histórico' }
];

const HEADER_VARIANTS = {
  success: 'bg-emerald-700 text-white border-kod-success',
  danger: 'bg-red-700 text-white border-kod-danger',
  primary: 'bg-blue-700 text-white border-kod-primary',
  info: 'bg-cyan-600 text-zinc-950 border-kod-info'
};

const BORDER_VARIANTS = {
  success: 'md:border-l-2 md:border-kod-success',
  danger: 'md:border-l-2 md:border-kod-danger',
  primary: 'md:border-l-2 md:border-kod-primary',
  info: 'md:border-l-2 md:border-kod-info'
};

const RoomDrawerShell = ({
  drawerId,
  isOpen = false,
  onClose,
  onSelectDrawer,
  variant = 'primary',
  title,
  subtitle = null,
  headerExtra = null,
  badges = {},
  hasActiveCombat = false,
  noBodyPadding = false,
  children
}) => {
  const headerClass = HEADER_VARIANTS[variant] || HEADER_VARIANTS.primary;
  const borderClass = BORDER_VARIANTS[variant] || BORDER_VARIANTS.primary;

  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/65 backdrop-blur-[2px] animate-[fadeIn_0.18s_ease-out]"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      <aside
        className={`kod-drawer fixed top-0 right-0 bottom-[calc(58px+env(safe-area-inset-bottom,0px))] md:bottom-0 w-full md:w-[400px] max-w-full z-50 bg-kod-surface ${borderClass} flex flex-col overflow-hidden shadow-2xl transition-transform duration-200 ease-out ${
          isOpen ? 'translate-x-0' : 'translate-x-full pointer-events-none'
        }`}
        aria-label={title}
        aria-hidden={!isOpen}
      >
        {/* Abas de troca rápida em 1 clique no Desktop */}
        {typeof onSelectDrawer === 'function' && (
          <nav
            className="hidden md:grid grid-cols-4 bg-kod-base border-b border-kod-border shrink-0"
            aria-label="Alternar painel lateral"
          >
            {DRAWER_TABS.map((tab) => {
              const isCurrent = tab.id === drawerId;
              const badgeCount = badges[tab.id] || 0;
              const showCombatDot = tab.id === 'combat' && hasActiveCombat;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onSelectDrawer(tab.id)}
                  className={`relative py-2 px-1 text-xs font-semibold flex items-center justify-center gap-1 border-0 border-b-2 transition-colors ${
                    isCurrent
                      ? 'bg-kod-card text-white border-kod-accent'
                      : 'bg-transparent text-kod-muted hover:text-white hover:bg-kod-card/50 border-transparent'
                  }`}
                >
                  <span aria-hidden="true">{tab.icon}</span>
                  <span>{tab.label}</span>
                  {showCombatDot && (
                    <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" aria-hidden="true" />
                  )}
                  {!showCombatDot && badgeCount > 0 && (
                    <span className="px-1.5 rounded-full text-[10px] font-bold bg-kod-card-inner text-kod-accent">
                      {badgeCount > 9 ? '9+' : badgeCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        )}

        <header className={`px-4 py-3 border-b border-kod-border shrink-0 ${headerClass}`}>
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <h2 className="text-sm font-bold m-0 truncate">{title}</h2>
              {subtitle && <small className="block text-xs opacity-80 truncate">{subtitle}</small>}
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {headerExtra}
              <button
                type="button"
                onClick={onClose}
                className="w-8 h-8 rounded-kod-btn border border-current/40 bg-black/15 hover:bg-black/30 inline-flex items-center justify-center font-bold text-sm"
                aria-label={`Fechar ${title}`}
              >
                ✕
              </button>
            </div>
          </div>
        </header>

        {isOpen && (
          <div
            className={`flex-1 min-h-0 flex flex-col ${
              noBodyPadding
                ? 'overflow-hidden'
                : 'overflow-y-auto overflow-x-hidden overscroll-contain p-3 pb-6'
            }`}
          >
            {children}
          </div>
        )}
      </aside>
    </>
  );
};

export default RoomDrawerShell;