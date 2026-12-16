import { memo } from 'react';

export const MapIcon = memo(({ name }) => {
  let iconContent = null;

  switch (name) {
    case 'minus':
      iconContent = <line x1="5" y1="12" x2="19" y2="12" />;
      break;
    case 'plus':
      iconContent = (
        <>
          <line x1="12" y1="5" x2="12" y2="19" />
          <line x1="5" y1="12" x2="19" y2="12" />
        </>
      );
      break;
    case 'rotate':
      iconContent = (
        <>
          <path d="M21 12a9 9 0 1 1-2.64-6.36" />
          <polyline points="21 3 21 9 15 9" />
        </>
      );
      break;
    case 'focusMe':
      iconContent = (
        <>
          <circle cx="12" cy="12" r="7" />
          <circle cx="12" cy="12" r="2" fill="currentColor" />
          <line x1="12" y1="2" x2="12" y2="5" />
          <line x1="12" y1="19" x2="12" y2="22" />
          <line x1="2" y1="12" x2="5" y2="12" />
          <line x1="19" y1="12" x2="22" y2="12" />
        </>
      );
      break;
    case 'lock':
      iconContent = (
        <>
          <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
          <path d="M7 11V7a5 5 0 0 1 10 0v4" />
        </>
      );
      break;
    case 'unlock':
      iconContent = (
        <>
          <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
          <path d="M7 11V7a5 5 0 0 1 9.9-1" />
        </>
      );
      break;
    case 'pinPlus':
      iconContent = (
        <>
          <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
          <line x1="12" y1="7" x2="12" y2="13" />
          <line x1="9" y1="10" x2="15" y2="10" />
        </>
      );
      break;
    case 'expand':
      iconContent = (
        <>
          <polyline points="15 3 21 3 21 9" />
          <polyline points="9 21 3 21 3 15" />
          <line x1="21" y1="3" x2="14" y2="10" />
          <line x1="3" y1="21" x2="10" y2="14" />
        </>
      );
      break;
    case 'shrink':
      iconContent = (
        <>
          <polyline points="4 14 10 14 10 20" />
          <polyline points="20 10 14 10 14 4" />
          <line x1="14" y1="10" x2="21" y2="3" />
          <line x1="3" y1="21" x2="10" y2="14" />
        </>
      );
      break;
    case 'more':
      iconContent = (
        <>
          <circle cx="5" cy="12" r="1.5" fill="currentColor" />
          <circle cx="12" cy="12" r="1.5" fill="currentColor" />
          <circle cx="19" cy="12" r="1.5" fill="currentColor" />
        </>
      );
      break;
    default:
      return null;
  }

  return (
    <svg
      width={16}
      height={16}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {iconContent}
    </svg>
  );
});

MapIcon.displayName = 'MapIcon';

const MapToken = memo(
  ({
    kind,
    id,
    x,
    y,
    color,
    symbol,
    label,
    title,
    showLabel,
    isMe,
    isDead,
    isLocked,
    isSelected,
    isDragging,
    isPinged,
    movingBy,
    onPointerDown,
    onPointerMove,
    onPointerUp,
    onPointerCancel,
    onRemove
  }) => {
    const className = [
      'map-token',
      kind === 'marker' ? 'map-token-marker' : '',
      isMe ? 'is-me' : '',
      isDead ? 'is-dead' : '',
      isLocked ? 'is-locked' : '',
      isSelected ? 'is-selected' : '',
      isDragging ? 'is-dragging' : '',
      isPinged ? 'is-pinged' : '',
      movingBy ? 'is-remote-moving' : ''
    ]
      .filter(Boolean)
      .join(' ');

    return (
      <div
        className={className}
        style={{ left: `${x}%`, top: `${y}%` }}
        title={title}
        onPointerDown={(e) => onPointerDown(e, kind, id, x, y)}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
      >
        {movingBy && <span className="map-token-mover">✋ {movingBy}</span>}
        {kind === 'marker' && isSelected && !isLocked && (
          <button
            type="button"
            className="map-token-delete-btn"
            aria-label={`Remover ${label}`}
            title="Remover marcador"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => onRemove(e, id)}
          >
            ✕
          </button>
        )}
        <div className="map-token-disc" style={{ backgroundColor: color }}>
          {symbol}
        </div>
        {showLabel && <span className="map-token-label">{label}</span>}
      </div>
    );
  }
);

MapToken.displayName = 'MapToken';

export default MapToken;
