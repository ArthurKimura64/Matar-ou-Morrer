/**
 * Utilitários puros e constantes de câmera, cores e posições do Mapa da Sala.
 */

export const PLAYER_COLORS = [
  '#ef4444',
  '#3b82f6',
  '#10b981',
  '#f59e0b',
  '#a855f7',
  '#06b6d4',
  '#ec4899',
  '#f97316',
  '#84cc16',
  '#6366f1',
  '#14b8a6',
  '#e11d48'
];

export const MARKER_PRESETS = [
  { icon: '👾', label: 'Criatura', color: '#a855f7' },
  { icon: '👤', label: 'Ilusão', color: '#06b6d4' },
  { icon: '🔫', label: 'Torreta', color: '#f59e0b' },
  { icon: '💣', label: 'Bomba', color: '#ef4444' },
  { icon: '🌀', label: 'Portal', color: '#3b82f6' }
];

export const MAX_RELATIVE_ZOOM = 5.5;
export const DRAG_BROADCAST_INTERVAL_MS = 75;
export const BOARD_DOT_WIDTH_RATIO = 0.0115;
export const BASE_DISC_CSS_PX = 24;

// Limita a camada CSS para evitar estouro de memória de textura (quadrados pretos) em GPUs mobile
export function getMaxStageWidth() {
  if (typeof window === 'undefined') return 1440;
  const isCompactDevice = window.innerWidth <= 900 || (window.devicePixelRatio || 1) >= 2.5;
  return isCompactDevice ? 1024 : 1600;
}

export function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

export function getDeterministicColor(id = '') {
  const str = String(id);
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = (hash * 31 + str.charCodeAt(i)) | 0;
  }
  return PLAYER_COLORS[Math.abs(hash) % PLAYER_COLORS.length];
}

export function getInitials(name = '') {
  const clean = String(name).trim();
  if (!clean) return '?';
  const parts = clean.split(/\s+/);
  return parts.length >= 2 ? `${parts[0][0]}${parts[1][0]}`.toUpperCase() : clean.slice(0, 2).toUpperCase();
}

export function normalizeMapState(raw) {
  return {
    players: raw?.players && typeof raw.players === 'object' ? raw.players : {},
    markers: Array.isArray(raw?.markers) ? raw.markers : []
  };
}

export function getEffectiveBoardSize({ boardSize, rotation }) {
  const isSideways = rotation % 180 !== 0;
  return {
    width: isSideways ? boardSize.height : boardSize.width,
    height: isSideways ? boardSize.width : boardSize.height
  };
}

export function computeFitScale({ viewportWidth, viewportHeight, boardSize, rotation }) {
  if (!viewportWidth || !viewportHeight || !boardSize.width || !boardSize.height) {
    return 0.5;
  }
  const { width, height } = getEffectiveBoardSize({ boardSize, rotation });
  return clamp(Math.min(viewportWidth / width, viewportHeight / height), 0.15, 2.5);
}

export function clampCameraToBounds({ tx, ty, scale, rotation }, { viewportWidth, viewportHeight, boardSize }) {
  const fitScale = computeFitScale({ viewportWidth, viewportHeight, boardSize, rotation });
  const maxScale = Math.max(fitScale * MAX_RELATIVE_ZOOM, 2.4);
  const clampedScale = clamp(scale, fitScale, maxScale);

  const { width: effWidth, height: effHeight } = getEffectiveBoardSize({ boardSize, rotation });
  const maxTx = Math.max(0, (effWidth * clampedScale - viewportWidth) / 2);
  const maxTy = Math.max(0, (effHeight * clampedScale - viewportHeight) / 2);

  return {
    tx: clamp(tx, -maxTx, maxTx) || 0,
    ty: clamp(ty, -maxTy, maxTy) || 0,
    scale: clampedScale,
    rotation,
    fitScale
  };
}

export function getDefaultPlayerPos(idx, total) {
  const angle = (idx / Math.max(total, 1)) * Math.PI * 2;
  return {
    x: Number((50 + Math.cos(angle) * 4.5).toFixed(2)),
    y: Number((50 + Math.sin(angle) * 4.5).toFixed(2))
  };
}
