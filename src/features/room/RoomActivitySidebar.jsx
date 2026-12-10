import React, { useCallback, useMemo, useState } from 'react';
import { MAX_DICE_COUNT, SUPPORTED_DICE } from '../../rules';
import './RoomActivitySidebar.css';

const FILTER_OPTIONS = [
  { key: 'all', label: 'Tudo' },
  { key: 'dice', label: '🎲 Dados' },
  { key: 'combat', label: '⚔️ Combate' },
  { key: 'table', label: '📋 Mesa' }
];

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

const RoomActivitySidebar = ({
  isOpen = false,
  onToggle,
  entries = [],
  unreadCount = 0,
  onRollTableDice,
  onClearEntries,
  lastRollResult = null
}) => {
  const [diceCount, setDiceCount] = useState(1);
  const [rollLabel, setRollLabel] = useState('');
  const [activeFilter, setActiveFilter] = useState('all');
  const [accumulatedTotal, setAccumulatedTotal] = useState(0);
  const [accumulatedCount, setAccumulatedCount] = useState(0);
  const [autoAccumulate, setAutoAccumulate] = useState(false);

  const handleRollClick = useCallback(
    (sides) => {
      const result = onRollTableDice?.({
        sides,
        count: diceCount,
        label: rollLabel.trim()
      });

      if (result && autoAccumulate) {
        setAccumulatedTotal((prev) => prev + result.total);
        setAccumulatedCount((prev) => prev + 1);
      }
    },
    [diceCount, rollLabel, onRollTableDice, autoAccumulate]
  );

  const handleAddLastToAccumulator = () => {
    if (!lastRollResult) return;
    setAccumulatedTotal((prev) => prev + lastRollResult.total);
    setAccumulatedCount((prev) => prev + 1);
  };

  const handleResetAccumulator = () => {
    setAccumulatedTotal(0);
    setAccumulatedCount(0);
  };

  const filteredEntries = useMemo(() => {
    if (activeFilter === 'all') return entries;
    return entries.filter((entry) => entry.category === activeFilter);
  }, [entries, activeFilter]);

  return (
    <>
      <button
        type="button"
        onClick={onToggle}
        className={`btn btn-info text-dark sidebar-toggle-btn sidebar-toggle-activity border border-light ${
          isOpen ? 'is-open' : ''
        }`}
        title={isOpen ? 'Fechar dados e histórico da sala' : 'Abrir rolador de dados e histórico'}
      >
        <span className="sidebar-toggle-icon" aria-hidden="true">
          {isOpen ? '▶' : '🎲'}
        </span>
        <span className="sidebar-toggle-label">Histórico</span>

        {!isOpen && unreadCount > 0 && (
          <span className="badge bg-dark text-info sidebar-toggle-badge">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {isOpen && <div className="sidebar-backdrop" onClick={onToggle} />}

      <aside
        className={`bg-dark border-start border-info game-sidebar activity-sidebar ${
          isOpen ? 'is-open' : ''
        }`}
        aria-label="Dados da mesa e histórico da sala"
      >
        <header className="bg-info text-dark p-3 border-bottom border-light flex-shrink-0">
          <div className="d-flex justify-content-between align-items-center">
            <div>
              <h2 className="h6 mb-0 fw-bold">🎲 Dados & Histórico</h2>
              <small className="opacity-75">Rolagens d4–d20 e eventos da sala</small>
            </div>
            <button
              type="button"
              onClick={onToggle}
              className="btn btn-outline-dark btn-sm fw-bold"
              style={{ width: '32px', height: '32px', padding: 0 }}
              aria-label="Fechar histórico e dados"
            >
              ✕
            </button>
          </div>
        </header>

        {isOpen && (<div className="p-3 game-sidebar-body">
          {/* Bloco 1: Rolador Rápido d4 até d20 */}
          <div className="dice-tray-card mb-3">
            <div className="d-flex justify-content-between align-items-center gap-2 mb-2">
              <span className="small fw-bold text-info">Rolagem Rápida</span>

              <div className="d-flex align-items-center gap-1">
                <button
                  type="button"
                  className="btn btn-sm btn-outline-secondary py-0 px-2"
                  disabled={diceCount <= 1}
                  onClick={() => setDiceCount((c) => Math.max(1, c - 1))}
                  aria-label="Diminuir quantidade de dados"
                >
                  −
                </button>
                <span
                  className="small fw-bold text-light text-center"
                  style={{ minWidth: '32px' }}
                  title="Quantidade de dados"
                >
                  {diceCount}x
                </span>
                <button
                  type="button"
                  className="btn btn-sm btn-outline-secondary py-0 px-2"
                  disabled={diceCount >= MAX_DICE_COUNT}
                  onClick={() => setDiceCount((c) => Math.min(MAX_DICE_COUNT, c + 1))}
                  aria-label="Aumentar quantidade de dados"
                >
                  +
                </button>
              </div>
            </div>

            <div className="mb-2">
              <input
                type="text"
                className="form-control form-control-sm"
                placeholder="Motivo opcional (ex: Movimento, Técnica...)"
                value={rollLabel}
                onChange={(e) => setRollLabel(e.target.value)}
                maxLength={40}
              />
            </div>

            <div className="dice-grid mb-2">
              {SUPPORTED_DICE.map((sides) => (
                <button
                  key={sides}
                  type="button"
                  className="dice-face-btn"
                  onClick={() => handleRollClick(sides)}
                >
                  <span>🎲</span>
                  <span>{diceCount > 1 ? `${diceCount}d${sides}` : `d${sides}`}</span>
                </button>
              ))}
            </div>

            {/* Último resultado rolado por você */}
            {lastRollResult && (
              <div className="dice-last-result mt-2">
                <div className="d-flex justify-content-between align-items-center gap-2">
                  <div>
                    <small className="text-muted d-block" style={{ fontSize: '0.7rem' }}>
                      Última rolagem ({lastRollResult.notation}
                      {lastRollResult.label ? ` • ${lastRollResult.label}` : ''})
                    </small>
                    <div className="d-flex flex-wrap gap-1 mt-1">
                      {lastRollResult.rolls.map((val, idx) => (
                        <span
                          key={idx}
                          className={`dice-chip ${
                            val === lastRollResult.sides ? 'is-max' : val === 1 ? 'is-min' : ''
                          }`}
                        >
                          {val}
                        </span>
                      ))}
                    </div>
                  </div>
                  <div className="text-end">
                    <span
                      className={`dice-last-total ${
                        lastRollResult.isCriticalMax
                          ? 'text-success'
                          : lastRollResult.isCriticalMin
                            ? 'text-danger'
                            : 'text-info'
                      }`}
                    >
                      {lastRollResult.total}
                    </span>
                    <small className="d-block text-muted" style={{ fontSize: '0.66rem' }}>
                      total
                    </small>
                  </div>
                </div>
              </div>
            )}

            {/* Acumulador para habilidades que somam dados em várias rodadas */}
            <div className="d-flex flex-wrap justify-content-between align-items-center gap-1 mt-2 pt-2 border-top border-secondary">
              <div className="form-check form-switch m-0">
                <input
                  id="dice-auto-accumulate"
                  className="form-check-input"
                  type="checkbox"
                  checked={autoAccumulate}
                  onChange={(e) => setAutoAccumulate(e.target.checked)}
                />
                <label
                  htmlFor="dice-auto-accumulate"
                  className="form-check-label small text-muted"
                  style={{ fontSize: '0.72rem' }}
                >
                  Somar rolagens
                </label>
              </div>

              <div className="d-flex align-items-center gap-1">
                {!autoAccumulate && lastRollResult && (
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-info py-0 px-2"
                    style={{ fontSize: '0.7rem' }}
                    onClick={handleAddLastToAccumulator}
                    title="Somar última rolagem ao acumulador"
                  >
                    + Somar
                  </button>
                )}
                {accumulatedCount > 0 && (
                  <>
                    <span className="badge bg-info text-dark" style={{ fontSize: '0.72rem' }}>
                      Σ {accumulatedTotal} ({accumulatedCount})
                    </span>
                    <button
                      type="button"
                      className="btn btn-sm btn-outline-secondary py-0 px-1"
                      style={{ fontSize: '0.68rem' }}
                      onClick={handleResetAccumulator}
                      title="Zerar soma acumulada"
                    >
                      ✕
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Bloco 2: Feed de Histórico da Sala */}
          <div className="d-flex justify-content-between align-items-center mb-2">
            <span className="small fw-bold text-light">Histórico da Mesa ({filteredEntries.length})</span>
            {entries.length > 0 && (
              <button
                type="button"
                className="btn btn-sm btn-outline-secondary py-0 px-2"
                style={{ fontSize: '0.7rem' }}
                onClick={onClearEntries}
              >
                Limpar
              </button>
            )}
          </div>

          <div className="d-flex flex-wrap gap-1 mb-3">
            {FILTER_OPTIONS.map((opt) => (
              <button
                key={opt.key}
                type="button"
                className={`btn btn-sm py-0 px-2 ${
                  activeFilter === opt.key ? 'btn-info text-dark fw-bold' : 'btn-outline-secondary'
                }`}
                style={{ fontSize: '0.72rem' }}
                onClick={() => setActiveFilter(opt.key)}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {filteredEntries.length === 0 ? (
            <div className="text-center text-muted py-4 small">
              Nenhum evento registrado ainda. Role um dado acima ou clique em um terreno da sua ficha.
            </div>
          ) : (
            <div className="d-flex flex-column gap-2">
              {filteredEntries.map((entry) => (
                <div key={entry.id} className={`activity-log-item cat-${entry.category || 'table'}`}>
                  <div className="d-flex justify-content-between align-items-start gap-2">
                    <div className="fw-bold text-light">
                      <span className="me-1" aria-hidden="true">
                        {entry.icon}
                      </span>
                      <span className="text-info">{entry.actorName}</span> <span>{entry.title}</span>
                    </div>
                    <span className="activity-log-time flex-shrink-0">{formatTime(entry.ts)}</span>
                  </div>
                  {entry.detail && (
                    <div className="text-muted mt-1" style={{ fontSize: '0.75rem' }}>
                      {entry.detail}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>)}
      </aside>
    </>
  );
};

export default RoomActivitySidebar;
