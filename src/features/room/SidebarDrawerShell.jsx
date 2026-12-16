
const ACCENT_MAP = {
  success: {
    border: 'border-kod-success',
    headerBg: 'bg-emerald-700/95 text-white',
    closeBtn: 'border-white/50 text-white hover:bg-white/15',
    desktopToggle: 'md:bg-emerald-600 md:text-white md:border-white/60 md:hover:brightness-110',
    mobileTopBorder: 'border-t-kod-success'
  },
  danger: {
    border: 'border-kod-danger',
    headerBg: 'bg-red-700/95 text-white',
    closeBtn: 'border-white/50 text-white hover:bg-white/15',
    desktopToggle: 'md:bg-red-600 md:text-white md:border-white/60 md:hover:brightness-110',
    mobileTopBorder: 'border-t-kod-danger'
  },
  primary: {
    border: 'border-kod-primary',
    headerBg: 'bg-blue-700/95 text-white',
    closeBtn: 'border-white/50 text-white hover:bg-white/15',
    desktopToggle: 'md:bg-kod-card md:text-white md:border-white/60 md:hover:bg-kod-card-hover',
    mobileTopBorder: 'border-t-kod-accent'
  },
  info: {
    border: 'border-kod-info',
    headerBg: 'bg-cyan-600/95 text-zinc-950',
    closeBtn: 'border-zinc-900/40 text-zinc-950 hover:bg-black/10',
    desktopToggle: 'md:bg-cyan-500 md:text-zinc-950 md:border-white/60 md:hover:brightness-110',
    mobileTopBorder: 'border-t-kod-info'
  }
};

const DRAWER_TABS = [
  { id: 'table', icon: '👁️', label: 'Mesa' },
  { id: 'combat', icon: '⚔️', label: 'Combate' },
  { id: 'players', icon: '👥', label: 'Jogadores' },
  { id: 'activity', icon: '📜', label: 'Histórico' }
];

const DESKTOP_POS_CLASS = {
  table: 'kod-sidebar-pos-table',
  combat: 'kod-sidebar-pos-combat',
  players: 'kod-sidebar-pos-players',
  activity: 'kod-sidebar-pos-activity'
};

const MOBILE_POS_CLASS = {
  table: 'max-md:left-0',
  combat: 'max-md:left-[25vw] max-md:border-l max-md:border-r max-md:border-kod-border',
  players: 'max-md:left-[50vw] max-md:border-r max-md:border-kod-border',
  activity: 'max-md:left-[75vw]'
};

const SidebarDrawerShell = ({
  id,
  isOpen = false,
  anySidebarOpen = false,
  onToggle,
  onSelectSidebar = null,
  drawerCounts = {},
  title,
  subtitle = null,
  accentVariant = 'primary',
  toggleIcon,
  toggleLabel,
  toggleTitle,
  badgeContent = null,
  badgeClass = 'bg-kod-warning text-zinc-950',
  pulseAlert = false,
  hideToggle = false,
  headerExtra = null,
  keepMounted = false,
  drawerClassName = '',
  bodyClassName = 'flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain p-3 pb-5',
  children
}) => {
  const styles = ACCENT_MAP[accentVariant] || ACCENT_MAP.primary;
  const desktopPos = DESKTOP_POS_CLASS[id] || '';
  const mobileLeft = MOBILE_POS_CLASS[id] || 'left-0';

  const getTabBadge = (tabId) => {
    if (tabId === 'table' && drawerCounts.table > 0) return drawerCounts.table;
    if (tabId === 'combat' && drawerCounts.hasActiveCombat) return '!';
    if (tabId === 'players' && drawerCounts.players > 0) return drawerCounts.players;
    if (tabId === 'activity' && drawerCounts.activity > 0) {
      return drawerCounts.activity > 9 ? '9+' : drawerCounts.activity;
    }
    return null;
  };

  return (
    <>
      {!hideToggle && (
        <button
          type="button"
          onClick={onToggle}
          title={toggleTitle}
          aria-expanded={isOpen}
          className={[
            'kod-sidebar-toggle bg-kod-surface text-kod-main border-t-2 md:shadow-xl',
            styles.mobileTopBorder,
            mobileLeft,
            desktopPos,
            styles.desktopToggle,
            isOpen ? 'is-open bg-kod-card-hover shadow-[inset_0_3px_0_var(--kod-accent-color)]' : '',
            !isOpen && anySidebarOpen ? 'is-hidden-desktop' : '',
            pulseAlert
              ? 'bg-linear-to-b from-red-600/35 to-kod-surface border-t-[3px] border-t-amber-400 animate-[pulseCombatAlertMobile_1s_ease-in-out_infinite] md:border-2 md:border-amber-400 md:animate-[pulseCombatAlert_1s_ease-in-out_infinite]'
              : ''
          ]
            .filter(Boolean)
            .join(' ')}
        >
          <span className="text-xl leading-none" aria-hidden="true">
            {isOpen ? '▶' : toggleIcon}
          </span>
          <span className="md:hidden text-[11px] font-bold leading-tight">{toggleLabel}</span>

          {!isOpen && badgeContent !== null && badgeContent !== undefined && (
            <span
              className={`kod-sidebar-toggle-badge min-w-4.5 h-4.5 px-1 rounded-full text-[10px] font-bold inline-flex items-center justify-center ${badgeClass}`}
            >
              {badgeContent}
            </span>
          )}
        </button>
      )}

      {isOpen && (
        <div
          aria-hidden="true"
          className="fixed inset-0 z-35 bg-black/65 backdrop-blur-[3px] animate-[fadeIn_0.18s_ease-out]"
          onClick={onToggle}
        />
      )}

      <aside
        aria-label={title}
        aria-hidden={!isOpen}
        inert={!isOpen}
        className={[
          'kod-drawer bg-kod-surface border-l-2 shadow-2xl',
          styles.border,
          isOpen ? 'translate-x-0' : 'translate-x-full pointer-events-none',
          drawerClassName
        ]
          .filter(Boolean)
          .join(' ')}
      >
        <header className={`px-4 py-3 border-b border-white/15 shrink-0 ${styles.headerBg}`}>
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <h2 className="text-sm font-bold m-0 truncate">{title}</h2>
              {subtitle && <small className="block text-xs opacity-80 truncate">{subtitle}</small>}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {headerExtra}
              <button
                type="button"
                onClick={onToggle}
                className={`w-8 h-8 rounded-lg border flex items-center justify-center font-bold text-sm transition-colors ${styles.closeBtn}`}
                aria-label={`Fechar ${title}`}
              >
                ✕
              </button>
            </div>
          </div>
        </header>

        {typeof onSelectSidebar === 'function' && (
          <nav
            aria-label="Trocar painel lateral"
            className="grid grid-cols-4 bg-kod-base/90 border-b border-kod-border shrink-0"
          >
            {DRAWER_TABS.map((tab) => {
              const active = tab.id === id;
              const tabBadge = getTabBadge(tab.id);
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onSelectSidebar(tab.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`relative py-2 px-1 text-[11px] font-semibold flex items-center justify-center gap-1 border-b-2 transition-colors ${
                    active
                      ? 'border-kod-accent text-white bg-kod-card-inner'
                      : 'border-transparent text-kod-muted hover:text-white hover:bg-kod-card/60'
                  }`}
                >
                  <span aria-hidden="true">{tab.icon}</span>
                  <span className="truncate">{tab.label}</span>
                  {!active && tabBadge !== null && (
                    <span
                      className={`ml-0.5 px-1 rounded-full text-[9px] font-bold ${
                        tab.id === 'combat'
                          ? 'bg-kod-warning text-zinc-950'
                          : 'bg-kod-sec text-kod-main'
                      }`}
                    >
                      {tabBadge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        )}

        {(isOpen || keepMounted) && <div className={bodyClassName}>{children}</div>}
      </aside>
    </>
  );
};

export default SidebarDrawerShell;
