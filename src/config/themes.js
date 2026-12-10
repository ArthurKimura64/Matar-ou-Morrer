/**
 * ============================================================================
 * CATÁLOGO DE TEMAS E CAMADAS DE CUSTOMIZAÇÃO (src/config/themes.js)
 * ============================================================================
 */
export const DEFAULT_THEME = "classic"

export const DEFAULT_THEME_PREFS = Object.freeze({
  preset: DEFAULT_THEME,
  accent: null, // null = usa cor nativa do tema | '#RRGGBB'
  pattern: "preset", // 'preset' | 'none' | 'grid' | 'dots' | 'stripes' | 'cyber'
  surface: "solid", // 'solid' | 'glass' | 'oled'
  radius: "default", // 'sharp' | 'default' | 'round'
  glow: "normal", // 'off' | 'normal' | 'high'
  density: "comfortable", // 'compact' | 'comfortable' | 'spacious'
  fontScale: 100, // 90 até 120 (%)
  fontFamily: "system", // 'system' | 'tactical' | 'classic' | 'mono'
  cardPalette: "default", // 'default' | 'soft' | 'colorblind'
  reducedMotion: false
})

export const AVAILABLE_THEMES = [
  {
    id: "classic",
    label: "Grafite Clássico",
    icon: "🪨",
    badge: "Padrão",
    desc: "Cinza industrial fosco, neutro e sem distrações.",
    previewBg: "linear-gradient(135deg, #0a0a0a 0%, #1f2226 100%)",
    previewCard: "#25292e",
    accent: "#66ccff"
  },
  {
    id: "onyx",
    label: "Ônix & Brasa",
    icon: "🔥",
    badge: "Quente",
    desc: "Forja vulcânica com iluminação carmesim e bordas brasa.",
    previewBg: "radial-gradient(circle at 50% 0%, #450a0a 0%, #090809 80%)",
    previewCard: "#221b1d",
    accent: "#f97316"
  },
  {
    id: "cyberpunk",
    label: "Neon Cyber",
    icon: "⚡",
    badge: "Grade 3D",
    desc: "Malha synthwave com grade neon ciano e reflexos magenta.",
    previewBg: "linear-gradient(135deg, #050510 0%, #1e1b4b 100%)",
    previewCard: "#16183d",
    accent: "#22d3ee"
  },
  {
    id: "obsidian",
    label: "Obsidiana & Ametista",
    icon: "🔮",
    badge: "Arcano",
    desc: "Santuário sombrio em pedra obsidiana e energia violeta.",
    previewBg: "radial-gradient(circle at 80% 0%, #3b0764 0%, #08060c 80%)",
    previewCard: "#221936",
    accent: "#c084fc"
  },
  {
    id: "amber",
    label: "Ouro Imperial",
    icon: "👑",
    badge: "Relíquia",
    desc: "Textura diagonal sutil com acabamento em bronze e ouro.",
    previewBg: "radial-gradient(circle at 50% 0%, #451a03 0%, #0b0906 80%)",
    previewCard: "#292115",
    accent: "#fbbf24"
  },
  {
    id: "emerald",
    label: "Bio-Hazard Abissal",
    icon: "🧪",
    badge: "Tático",
    desc: "Laboratório subterrâneo com matriz pontilhada esmeralda.",
    previewBg: "radial-gradient(circle at 50% 0%, #064e3b 0%, #050b08 80%)",
    previewCard: "#152b21",
    accent: "#34d399"
  },
  {
    id: "crimson",
    label: "Lua de Sangue",
    icon: "🩸",
    badge: "Gótico",
    desc: "Atmosfera vampírica em veludo vinho profundo e carmesim.",
    previewBg: "radial-gradient(circle at 50% 0%, #4c0519 0%, #0b0406 80%)",
    previewCard: "#2e1018",
    accent: "#fb7185"
  },
  {
    id: "arctic",
    label: "Gelo Ártico",
    icon: "❄️",
    badge: "Cristal",
    desc: "Superfície glacial translúcida com brilhos em safira e ciano.",
    previewBg: "radial-gradient(circle at 50% 0%, #0c4a6e 0%, #070c12 80%)",
    previewCard: "#1b2c40",
    accent: "#38bdf8"
  },
  {
    id: "midnight",
    label: "Bunker Tático",
    icon: "🌌",
    badge: "Radar",
    desc: "Grade de coordenadas militar em azul meia-noite e aço.",
    previewBg: "linear-gradient(135deg, #080b11 0%, #172554 100%)",
    previewCard: "#1c283e",
    accent: "#60a5fa"
  },
  {
    id: "void",
    label: "Vazio Absoluto",
    icon: "🕳️",
    badge: "OLED",
    desc: "Preto puro 100% com contraste máximo e bordas de prata.",
    previewBg: "#000000",
    previewCard: "#121216",
    accent: "#ffffff"
  }
]

export const ACCENT_PRESETS = [
  { label: "Ciano", value: "#22d3ee" },
  { label: "Azul", value: "#60a5fa" },
  { label: "Violeta", value: "#c084fc" },
  { label: "Rosa", value: "#f472b6" },
  { label: "Carmesim", value: "#fb7185" },
  { label: "Brasa", value: "#f97316" },
  { label: "Ouro", value: "#fbbf24" },
  { label: "Esmeralda", value: "#34d399" },
  { label: "Lima", value: "#a3e635" },
  { label: "Prata", value: "#e5e7eb" }
]

export const BG_PATTERNS = [
  { id: "preset", label: "Do Tema", icon: "🎨" },
  { id: "none", label: "Liso", icon: "⬛" },
  { id: "grid", label: "Grade Tática", icon: "▦" },
  { id: "dots", label: "Pontos", icon: "⣿" },
  { id: "stripes", label: "Diagonal", icon: "▤" },
  { id: "cyber", label: "Grade Neon", icon: "⚡" }
]

export const SURFACE_STYLES = [
  { id: "solid", label: "Sólido", desc: "Fosco padrão, máximo desempenho." },
  { id: "glass", label: "Vidro Fosco", desc: "Cards translúcidos com desfoque suave." },
  { id: "oled", label: "OLED Plano", desc: "Preto puro sem gradientes, alto contraste." }
]

export const RADIUS_STYLES = [
  { id: "sharp", label: "Tático (Reto)" },
  { id: "default", label: "Padrão" },
  { id: "round", label: "Arredondado" }
]

export const GLOW_LEVELS = [
  { id: "off", label: "Desligado" },
  { id: "normal", label: "Suave" },
  { id: "high", label: "Intenso" }
]

export const DENSITY_STYLES = [
  { id: "compact", label: "Compacta", desc: "Mais cartas visíveis na tela." },
  { id: "comfortable", label: "Confortável", desc: "Equilíbrio padrão." },
  { id: "spacious", label: "Espaçosa", desc: "Mais respiro e leitura relaxada." }
]

export const FONT_FAMILIES = [
  { id: "system", label: "Sistema (Padrão)" },
  { id: "tactical", label: "Tática / Geométrica" },
  { id: "classic", label: "Clássica (Serifa)" },
  { id: "mono", label: "Terminal (Mono)" }
]

export const CARD_PALETTES = [
  { id: "default", label: "Vibrante (Padrão)", desc: "Cores originais das categorias." },
  { id: "soft", label: "Suave / Discreta", desc: "Tons menos saturados para longas sessões." },
  { id: "colorblind", label: "Daltonismo Seguro", desc: "Alto contraste distinguível por matiz e brilho." }
]