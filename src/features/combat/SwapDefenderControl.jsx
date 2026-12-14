import React, { useState } from 'react';

const BTN_VARIANTS = {
  warning: 'kod-btn-outline border-kod-warning text-kod-warning hover:bg-kod-warning/15',
  danger: 'kod-btn-outline border-kod-danger text-kod-danger hover:bg-kod-danger/15'
};

const SwapDefenderControl = ({
  swapTargets = [],
  onSwapDefender,
  localization = {},
  variant = 'warning'
}) => {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="w-full">
      <button
        type="button"
        className={`kod-btn kod-btn-sm w-full ${BTN_VARIANTS[variant] || BTN_VARIANTS.warning}`}
        onClick={() => setIsOpen((prev) => !prev)}
      >
        {localization?.['UI.Combat.SwapDefender'] || '🔄 Trocar Defensor'}
      </button>

      {isOpen && (
        <div className="mt-2 max-h-[150px] overflow-y-auto space-y-1">
          {swapTargets.length === 0 ? (
            <small className="block text-center text-xs text-kod-muted py-1">
              {localization?.['UI.Combat.NoPlayersAvailable'] || 'Nenhum jogador disponível'}
            </small>
          ) : (
            swapTargets.map((p) => (
              <button
                key={p.id}
                type="button"
                className="kod-btn kod-btn-sm kod-btn-outline w-full justify-start text-left"
                onClick={() => {
                  onSwapDefender(p.id);
                  setIsOpen(false);
                }}
              >
                <span>🛡️ {p.name}</span>
                <small className="text-kod-muted ml-1">
                  {p.character_name || p.character?.actor?.Name || ''}
                </small>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
};

export default SwapDefenderControl;
