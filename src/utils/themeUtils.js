import {
  AVAILABLE_THEMES,
  DEFAULT_THEME,
  DEFAULT_THEME_PREFS,
  BG_PATTERNS,
  SURFACE_STYLES,
  RADIUS_STYLES,
  GLOW_LEVELS,
  DENSITY_STYLES,
  FONT_FAMILIES,
  CARD_PALETTES
} from '../config/themes.js';

const STORAGE_ACTIVE_THEME_KEY = "kod_active_theme"
const STORAGE_ACTIVE_PREFS_KEY = "kod_theme_prefs"

const VALID_PRESETS = new Set(AVAILABLE_THEMES.map((t) => t.id))
const VALID_PATTERNS = new Set(BG_PATTERNS.map((p) => p.id))
const VALID_SURFACES = new Set(SURFACE_STYLES.map((s) => s.id))
const VALID_RADII = new Set(RADIUS_STYLES.map((r) => r.id))
const VALID_GLOWS = new Set(GLOW_LEVELS.map((g) => g.id))
const VALID_DENSITIES = new Set(DENSITY_STYLES.map((d) => d.id))
const VALID_FONTS = new Set(FONT_FAMILIES.map((f) => f.id))
const VALID_CARD_PALETTES = new Set(CARD_PALETTES.map((c) => c.id))

const HEX_COLOR_REGEX = /^#[0-9a-f]{6}$/i

export function isValidHexColor(value) {
  return typeof value === "string" && HEX_COLOR_REGEX.test(value.trim())
}

export function hexToRgbString(hex) {
  if (!isValidHexColor(hex)) return null
  const clean = hex.trim().slice(1)
  const r = parseInt(clean.slice(0, 2), 16)
  const g = parseInt(clean.slice(2, 4), 16)
  const b = parseInt(clean.slice(4, 6), 16)
  return `${r}, ${g}, ${b}`
}

/**
 * Calcula contraste legível (#111111 ou #ffffff) via luminância relativa WCAG.
 */
export function getContrastColor(hex) {
  if (!isValidHexColor(hex)) return "#ffffff"
  const clean = hex.trim().slice(1)
  const toLinear = (channelHex) => {
    const c = parseInt(channelHex, 16) / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  }
  const r = toLinear(clean.slice(0, 2))
  const g = toLinear(clean.slice(2, 4))
  const b = toLinear(clean.slice(4, 6))
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b
  return luminance > 0.4 ? "#111111" : "#ffffff"
}

/**
 * Garante que o objeto de preferências tenha apenas valores válidos e seguros.
 */
export function normalizeThemePreferences(raw, fallbackPreset = DEFAULT_THEME) {
  const src = raw && typeof raw === "object" ? raw : {}
  const safeFallback = VALID_PRESETS.has(fallbackPreset) ? fallbackPreset : DEFAULT_THEME
  const preset = VALID_PRESETS.has(src.preset) ? src.preset : safeFallback

  const rawScale = Number(src.fontScale)
  const clampedScale = Number.isFinite(rawScale)
    ? Math.max(90, Math.min(120, Math.round(rawScale / 5) * 5))
    : DEFAULT_THEME_PREFS.fontScale

  return {
    preset,
    accent: isValidHexColor(src.accent) ? src.accent.trim().toLowerCase() : null,
    pattern: VALID_PATTERNS.has(src.pattern) ? src.pattern : DEFAULT_THEME_PREFS.pattern,
    surface: VALID_SURFACES.has(src.surface) ? src.surface : DEFAULT_THEME_PREFS.surface,
    radius: VALID_RADII.has(src.radius) ? src.radius : DEFAULT_THEME_PREFS.radius,
    glow: VALID_GLOWS.has(src.glow) ? src.glow : DEFAULT_THEME_PREFS.glow,
    density: VALID_DENSITIES.has(src.density) ? src.density : DEFAULT_THEME_PREFS.density,
    fontScale: clampedScale,
    fontFamily: VALID_FONTS.has(src.fontFamily) ? src.fontFamily : DEFAULT_THEME_PREFS.fontFamily,
    cardPalette: VALID_CARD_PALETTES.has(src.cardPalette) ? src.cardPalette : DEFAULT_THEME_PREFS.cardPalette,
    reducedMotion: Boolean(src.reducedMotion)
  }
}

export function hasCustomThemeOverrides(prefs) {
  const normalized = normalizeThemePreferences(prefs)
  return (
    normalized.accent !== null ||
    normalized.pattern !== DEFAULT_THEME_PREFS.pattern ||
    normalized.surface !== DEFAULT_THEME_PREFS.surface ||
    normalized.radius !== DEFAULT_THEME_PREFS.radius ||
    normalized.glow !== DEFAULT_THEME_PREFS.glow ||
    normalized.density !== DEFAULT_THEME_PREFS.density ||
    normalized.fontScale !== DEFAULT_THEME_PREFS.fontScale ||
    normalized.fontFamily !== DEFAULT_THEME_PREFS.fontFamily ||
    normalized.cardPalette !== DEFAULT_THEME_PREFS.cardPalette ||
    normalized.reducedMotion !== DEFAULT_THEME_PREFS.reducedMotion
  )
}

/**
 * Aplica todas as camadas no elemento <html> sem sobrescrever o ID de data-kod-theme.
 */
export function applyThemePreferences(rawPrefs) {
  if (typeof document === "undefined") return
  const prefs = normalizeThemePreferences(rawPrefs)
  const root = document.documentElement

  root.setAttribute("data-kod-theme", prefs.preset)
  root.setAttribute("data-kod-pattern", prefs.pattern)
  root.setAttribute("data-kod-surface", prefs.surface)
  root.setAttribute("data-kod-radius", prefs.radius)
  root.setAttribute("data-kod-glow", prefs.glow)
  root.setAttribute("data-kod-density", prefs.density)
  root.setAttribute("data-kod-font", prefs.fontFamily)
  root.setAttribute("data-kod-cards", prefs.cardPalette)
  root.setAttribute("data-kod-motion", prefs.reducedMotion ? "reduced" : "normal")

  root.style.setProperty("--kod-font-scale", (prefs.fontScale / 100).toFixed(2))

  if (prefs.accent) {
    const rgb = hexToRgbString(prefs.accent)
    root.style.setProperty("--kod-accent-color", prefs.accent)
    if (rgb) root.style.setProperty("--kod-accent-rgb", rgb)
    root.style.setProperty("--kod-accent-contrast", getContrastColor(prefs.accent))
    root.style.setProperty("--kod-scrollbar-thumb", prefs.accent)
  } else {
    root.style.removeProperty("--kod-accent-color")
    root.style.removeProperty("--kod-accent-rgb")
    root.style.removeProperty("--kod-accent-contrast")
    root.style.removeProperty("--kod-scrollbar-thumb")
  }
}

export function readStoredThemePreferences(userId = null) {
  try {
    const userKey = userId ? `${STORAGE_ACTIVE_PREFS_KEY}_${userId}` : null
    const rawJson = (userKey && localStorage.getItem(userKey)) || localStorage.getItem(STORAGE_ACTIVE_PREFS_KEY)
    const fallbackPreset =
      (userId && localStorage.getItem(`kod_theme_${userId}`)) ||
      localStorage.getItem(STORAGE_ACTIVE_THEME_KEY) ||
      DEFAULT_THEME

    if (rawJson) {
      return normalizeThemePreferences(JSON.parse(rawJson), fallbackPreset)
    }
    return normalizeThemePreferences({ preset: fallbackPreset }, fallbackPreset)
  } catch {
    return { ...DEFAULT_THEME_PREFS }
  }
}

export function writeStoredThemePreferences(prefs, userId = null) {
  const normalized = normalizeThemePreferences(prefs)
  try {
    const serialized = JSON.stringify(normalized)
    localStorage.setItem(STORAGE_ACTIVE_THEME_KEY, normalized.preset)
    localStorage.setItem(STORAGE_ACTIVE_PREFS_KEY, serialized)
    if (userId) {
      localStorage.setItem(`kod_theme_${userId}`, normalized.preset)
      localStorage.setItem(`${STORAGE_ACTIVE_PREFS_KEY}_${userId}`, serialized)
    }
  } catch {
    /* ignora limite de storage */
  }
  return normalized
}