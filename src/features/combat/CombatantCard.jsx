import DiceResultAdjuster from '../../components/DiceResultAdjuster';

const BANNER_STYLES = {
  danger: {
    box: 'border-kod-danger/70 bg-kod-danger/15',
    glow: 'shadow-[0_0_14px_rgba(239,68,68,0.3)]'
  },
  info: {
    box: 'border-kod-info/70 bg-kod-info/15',
    glow: 'shadow-[0_0_14px_rgba(6,182,212,0.3)]'
  },
  warning: {
    box: 'border-kod-warning/70 bg-kod-warning/15',
    glow: 'shadow-[0_0_14px_rgba(245,158,11,0.3)]'
  },
  success: {
    box: 'border-kod-success/70 bg-kod-success/15',
    glow: 'shadow-[0_0_14px_rgba(16,185,129,0.3)]'
  },
  secondary: {
    box: 'border-kod-border bg-kod-card-inner',
    glow: ''
  }
};

export const TurnStatusBanner = ({ variant = 'secondary', icon, title, subtitle = null, highlight = false }) => {
  const style = BANNER_STYLES[variant] || BANNER_STYLES.secondary;

  return (
    <div
      className={`rounded-kod-btn border px-3 py-2 mb-2 text-center ${style.box} ${
        highlight ? style.glow : ''
      }`}
      role="status"
    >
      <div className="font-bold text-xs text-white">
        {icon} {title}
      </div>
      {subtitle && <small className="block text-[11px] text-kod-main/80 mt-0.5">{subtitle}</small>}
    </div>
  );
};

const CombatantCard = ({
  side = 'attacker',
  icon,
  name,
  weaponName,
  stats = null,
  isRolling = false,
  diceAnimation = [],
  rolled = false,
  diceArray = [],
  minDieValue = 1,
  canAdjust = false,
  onAdjust,
  canRoll = false,
  rollDisabled = false,
  rollLabel = 'Rolar',
  onRoll,
  waitingText = 'Aguardando...',
  className = '',
  localization = {}
}) => {
  const isAttackerCard = side === 'attacker';

  const tagDice = (diceList, prefix) => {
    const seen = new Map();
    return (diceList || []).map((die) => {
      const count = (seen.get(die) || 0) + 1;
      seen.set(die, count);
      return { key: `${prefix}-${die}-${count}`, die };
    });
  };

  const animatedDiceItems = isRolling ? tagDice(diceAnimation, 'anim') : [];
  const staticDiceItems = rolled && !canAdjust ? tagDice(diceArray, 'roll') : [];

  return (
    <article
      className={`rounded-xl p-3 bg-linear-to-br from-kod-card-inner to-kod-card border-2 ${
        isAttackerCard
          ? 'border-red-500 shadow-[0_4px_12px_rgba(239,68,68,0.22)]'
          : 'border-blue-500 shadow-[0_4px_12px_rgba(59,130,246,0.22)]'
      } ${className}`.trim()}
    >
      <div className="flex items-center gap-2.5 mb-1">
        <span className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center text-base shrink-0">
          {icon}
        </span>
        <h6 className="text-sm font-bold text-white m-0 flex-1 truncate">{name}</h6>
      </div>

      {weaponName && <div className="text-xs text-kod-muted mb-1.5">{weaponName}</div>}

      {stats}

      {isRolling && (
        <div className="mt-2.5 p-3 rounded-lg bg-amber-500/10 border border-amber-500/35">
          <div className="flex flex-wrap justify-center gap-2">
            {animatedDiceItems.map(({ key, die }) => (
              <span
                key={key}
                className="min-w-10 min-h-10 rounded-md bg-white text-zinc-950 text-xl font-extrabold inline-flex items-center justify-center shadow"
              >
                {die}
              </span>
            ))}
          </div>
        </div>
      )}

      {rolled ? (
        <div className="mt-2">
          {canAdjust ? (
            <DiceResultAdjuster
              diceArray={diceArray}
              minValue={minDieValue}
              onAdjust={onAdjust}
              localization={localization}
            />
          ) : (
            <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
              {staticDiceItems.map(({ key, die }) => (
                <span
                  key={key}
                  className="min-w-10.5 min-h-10.5 rounded-lg bg-white text-zinc-950 text-xl font-extrabold inline-flex items-center justify-center shadow-md"
                >
                  {die}
                </span>
              ))}
            </div>
          )}
        </div>
      ) : (
        !isRolling &&
        (canRoll ? (
          <button
            type="button"
            className="kod-btn kod-btn-success w-full mt-2.5 py-2 text-sm font-bold"
            onClick={onRoll}
            disabled={rollDisabled}
          >
            <span aria-hidden="true">🎲</span>
            <span>{rollLabel}</span>
          </button>
        ) : (
          <div className="flex items-center justify-center gap-2 py-2.5 text-kod-muted text-xs">
            <span className="inline-block animate-[spin_2s_linear_infinite]" aria-hidden="true">
              ⏳
            </span>
            <span>{waitingText}</span>
          </div>
        ))
      )}
    </article>
  );
};

export default CombatantCard;
