import React, { memo, useMemo, useState } from 'react';
import SidebarDrawerShell from './SidebarDrawerShell';

const FILTER_OPTIONS = [
  { key: 'all', label: 'Tudo' },
  { key: 'dice', label: '🎲 Dados' },
  { key: 'combat', label: '⚔️ Combate' },
  { key: 'table', label: '📋 Mesa' }
];

const CATEGORY_BORDER = {
  dice: 'border-l-kod-info',
  combat: 'border-l-kod-danger',
  table: 'border-l-kod-warning'
};

function formatTime(ts) {
  try {
    return new Date(ts).toLocaleTimeString('pt-BR', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    });
  } catch {
    return '';
  }
}

/**
 * 4ª gaveta lateral reservada exclusivamente para o histórico da sala.
 * (Os atalhos rápidos de dados d4–d20 agora ficam acessíveis fora da gaveta.)
 */
const RoomActivitySidebar = ({
  isOpen = false,
  anySidebarOpen = false,
  onToggle,
  onSelectSidebar = null,
  drawerCounts = {},
  entries = [],
  unreadCount = 0,
  onClearEntries,
  hideToggle = false
}) => {
  const [activeFilter, setActiveFilter] = useState('all');

  const filteredEntries = useMemo(() => {
    if (activeFilter === 'all') return entries;
    return entries.filter((entry) => entry.category === activeFilter);
  }, [entries, activeFilter]);

  return (
    <SidebarDrawerShell
      id="activity"
      isOpen={isOpen}
      anySidebarOpen={anySidebarOpen}
      onToggle={onToggle}
      onSelectSidebar={onSelectSidebar}
      drawerCounts={drawerCounts}
      title="📜 Histórico da Sala"
      subtitle="Registro de rolagens, turnos, combates e eventos"
      accentVariant="info"
      toggleIcon="📜"
      toggleLabel="Histórico"
      toggleTitle={isOpen ? 'Fechar histórico da sala' : 'Abrir histórico da sala'}
      badgeContent={unreadCount > 0 ? (unreadCount > 9 ? '9+' : unreadCount) : null}
      badgeClass="bg-kod-base text-kod-info border border-kod-info/50"
      hideToggle={hideToggle}
    >
      <div className="flex items-center justify-between gap-2 mb-2.5">
        <span className="text-xs font-bold text-kod-main">
          Eventos registrados ({filteredEntries.length})
        </span>
        {entries.length > 0 && (
          <button
            type="button"
            className="kod-btn kod-btn-secondary py-0.5 px-2 text-[11px]"
            onClick={onClearEntries}
          >
            Limpar
          </button>
        )}
      </div>

      <div className="flex flex-wrap gap-1.5 mb-3">
        {FILTER_OPTIONS.map((opt) => (
          <button
            key={opt.key}
            type="button"
            className={`kod-btn py-1 px-2 text-xs ${
              activeFilter === opt.key ? 'kod-btn-info font-bold' : 'kod-btn-secondary'
            }`}
            onClick={() => setActiveFilter(opt.key)}
          >
            {opt.label}
          </button>
        ))}
      </div>

      {filteredEntries.length === 0 ? (
        <div className="text-center text-kod-muted py-10 text-xs leading-relaxed">
          Nenhum evento registrado ainda. Use os atalhos de dados (d4–d20) ou clique em um terreno da sua ficha.
        </div>
      ) : (
        <div className="space-y-2">
          {filteredEntries.map((entry) => {
            const borderClass = CATEGORY_BORDER[entry.category] || 'border-l-kod-border';
            return (
              <div
                key={entry.id}
                className={`rounded-lg bg-white/[0.04] border border-white/10 border-l-[3px] px-2.5 py-2 text-xs ${borderClass}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="font-semibold text-kod-main leading-snug">
                    <span className="mr-1" aria-hidden="true">
                      {entry.icon}
                    </span>
                    <span className="text-kod-info font-bold">{entry.actorName}</span>{' '}
                    <span>{entry.title}</span>
                  </div>
                  <time className="text-[11px] text-kod-muted tabular-nums shrink-0">
                    {formatTime(entry.ts)}
                  </time>
                </div>
                {entry.detail && (
                  <div className="text-[11px] text-kod-muted mt-1 leading-snug">{entry.detail}</div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </SidebarDrawerShell>
  );
};

export default memo(RoomActivitySidebar);
