import React, { useState, useMemo } from "react"
import BaseModal from "../../components/BaseModal"
import {
  AVAILABLE_THEMES,
  ACCENT_PRESETS,
  BG_PATTERNS,
  SURFACE_STYLES,
  RADIUS_STYLES,
  GLOW_LEVELS,
  DENSITY_STYLES,
  FONT_FAMILIES,
  CARD_PALETTES,
  DEFAULT_THEME_PREFS
} from "../../config/themes"
import { hasCustomThemeOverrides, getContrastColor } from "../../utils/themeUtils"

const STUDIO_TABS = [
  { id: "presets", label: "🎨 Temas Prontos" },
  { id: "customize", label: "✨ Personalizar" },
  { id: "accessibility", label: "📖 Leitura & Acessibilidade" }
]

const ThemeStudioModal = ({
  show,
  onClose,
  displayName = "Jogador",
  themePrefs = DEFAULT_THEME_PREFS,
  onUpdatePrefs,
  onResetPrefs
}) => {
  const [activeTab, setActiveTab] = useState("presets")

  const activeThemeObj = useMemo(
    () => AVAILABLE_THEMES.find((t) => t.id === themePrefs.preset) || AVAILABLE_THEMES[0],
    [themePrefs.preset]
  )

  const isCustomized = useMemo(() => hasCustomThemeOverrides(themePrefs), [themePrefs])
  const effectiveAccent = themePrefs.accent || activeThemeObj.accent || "#66ccff"
  const effectiveContrast = getContrastColor(effectiveAccent)

  const update = (patch) => {
    onUpdatePrefs?.(patch)
  }

  return (
    <BaseModal
      show={show}
      onClose={onClose}
      title="🎨 Studio de Aparência"
      subtitle={`Salvo automaticamente na sua conta (${displayName})`}
      borderVariant="secondary"
      size="lg"
      footer={
        <div className="d-flex justify-content-between align-items-center w-100 flex-wrap gap-2">
          <div>
            {isCustomized && (
              <button
                type="button"
                className="btn btn-outline-warning btn-sm"
                onClick={() => onResetPrefs?.(true)}
                title="Remove os ajustes extras mantendo o tema base escolhido"
              >
                ↺ Limpar Ajustes
              </button>
            )}
          </div>
          <button type="button" className="btn btn-primary btn-sm px-4 fw-bold" onClick={onClose}>
            Concluir
          </button>
        </div>
      }
    >
      {/* Pré-visualização ao vivo conectada às variáveis globais ativas */}
      <section className="mb-3" aria-label="Pré-visualização do tema atual">
        <div className="card border-secondary overflow-hidden">
          <div className="card-body p-2 md:p-3">
            <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-2">
              <div className="d-flex align-items-center gap-2">
                <span aria-hidden="true">{activeThemeObj.icon}</span>
                <strong className="text-white small">{activeThemeObj.label}</strong>
                {isCustomized && (
                  <span
                    className="badge"
                    style={{
                      backgroundColor: effectiveAccent,
                      color: effectiveContrast,
                      fontSize: "0.68rem"
                    }}
                  >
                    ✨ Personalizado
                  </span>
                )}
              </div>
              <div className="d-flex align-items-center gap-1" aria-label="Amostra das cores de cartas">
                <span className="badge bg-danger" style={{ fontSize: "0.65rem" }}>Ataque</span>
                <span className="badge bg-success" style={{ fontSize: "0.65rem" }}>Passiva</span>
                <span className="badge bg-primary" style={{ fontSize: "0.65rem" }}>Poder</span>
                <span className="badge bg-info text-dark" style={{ fontSize: "0.65rem" }}>Disp.</span>
                <span className="badge bg-warning text-dark" style={{ fontSize: "0.65rem" }}>Esp.</span>
              </div>
            </div>

            <article className="card border-primary h-100 card-exposed">
              <div className="card-body">
                <div className="fw-bold text-primary mb-1">(A) Prévia da Carta na Ficha</div>
                <p className="mb-2 text-light" style={{ fontSize: "inherit" }}>
                  Ajuste cores, textura, superfície, cantos e escala de texto para testar o conforto visual.
                </p>
                <div className="d-flex align-items-center justify-content-between flex-wrap gap-2">
                  <span className="badge" style={{ backgroundColor: effectiveAccent, color: effectiveContrast }}>
                    Destaque Ativo
                  </span>
                  <span className="btn btn-sm btn-primary pe-none" aria-hidden="true">
                    Usar Habilidade
                  </span>
                </div>
              </div>
            </article>
          </div>
        </div>
      </section>

      {/* Navegação das 3 abas do Studio */}
      <nav className="d-flex gap-2 flex-wrap mb-3" role="tablist" aria-label="Abas do Studio de Aparência">
        {STUDIO_TABS.map((tab) => {
          const isActive = activeTab === tab.id
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              className={`btn btn-sm flex-fill ${isActive ? "btn-primary fw-bold" : "btn-outline-secondary"}`}
              onClick={() => setActiveTab(tab.id)}
            >
              {tab.label}
            </button>
          )
        })}
      </nav>

      {/* ABA 1: TEMAS PRONTOS */}
      {activeTab === "presets" && (
        <section role="tabpanel" aria-label="Temas prontos">
          <div className="row g-3">
            {AVAILABLE_THEMES.map((t) => {
              const isSelected = themePrefs.preset === t.id
              return (
                <article key={t.id} className="col-12 md:col-6">
                  <button
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => update({ preset: t.id })}
                    className="p-3 rounded position-relative w-100 h-100 d-flex flex-column justify-content-between text-start"
                    style={{
                      cursor: "pointer",
                      background: t.previewBg,
                      border: isSelected ? `2.5px solid ${t.accent}` : "1.5px solid rgba(255, 255, 255, 0.14)",
                      boxShadow: isSelected ? `0 0 20px ${t.accent}44` : "0 4px 10px rgba(0,0,0,0.4)",
                      transition: "all 0.18s ease"
                    }}
                  >
                    <div className="w-100">
                      <div className="d-flex justify-content-between align-items-center mb-2">
                        <div className="d-flex align-items-center gap-2">
                          <span aria-hidden="true" style={{ fontSize: "1.25rem" }}>{t.icon}</span>
                          <span className="fw-bold text-white" style={{ fontSize: "0.98rem" }}>
                            {t.label}
                          </span>
                        </div>
                        <span
                          className="badge"
                          style={{
                            backgroundColor: isSelected ? t.accent : "rgba(255,255,255,0.1)",
                            color: isSelected ? "#000" : "#cbd5e1",
                            fontSize: "0.7rem"
                          }}
                        >
                          {isSelected ? "✓ Ativo" : t.badge}
                        </span>
                      </div>

                      <p className="text-muted small mb-3" style={{ fontSize: "0.8rem", lineHeight: 1.35 }}>
                        {t.desc}
                      </p>
                    </div>

                    <div
                      className="p-2 rounded d-flex align-items-center justify-content-between w-100"
                      style={{
                        backgroundColor: t.previewCard,
                        border: `1px solid ${t.accent}55`
                      }}
                    >
                      <div className="d-flex align-items-center gap-2">
                        <span
                          aria-hidden="true"
                          style={{
                            width: "14px",
                            height: "14px",
                            borderRadius: "4px",
                            backgroundColor: t.accent,
                            display: "inline-block",
                            boxShadow: `0 0 8px ${t.accent}`
                          }}
                        />
                        <small className="text-light fw-bold" style={{ fontSize: "0.72rem" }}>
                          Superfície do Card
                        </small>
                      </div>
                      <div className="d-flex gap-1" aria-hidden="true">
                        <span style={{ width: "10px", height: "10px", borderRadius: "50%", background: "#ef4444" }} />
                        <span style={{ width: "10px", height: "10px", borderRadius: "50%", background: "#10b981" }} />
                        <span style={{ width: "10px", height: "10px", borderRadius: "50%", background: "#3b82f6" }} />
                      </div>
                    </div>
                  </button>
                </article>
              )
            })}
          </div>
        </section>
      )}

      {/* ABA 2: PERSONALIZAR CAMADAS */}
      {activeTab === "customize" && (
        <section role="tabpanel" aria-label="Personalização visual" className="d-flex flex-column gap-3">
          {/* Cor de Destaque */}
          <fieldset className="card p-3 m-0">
            <legend className="h6 text-white fw-bold mb-2 float-none w-auto px-0" style={{ fontSize: "0.92rem" }}>
              🎯 Cor de Destaque
            </legend>
            <div className="d-flex flex-wrap align-items-center gap-2">
              <button
                type="button"
                aria-pressed={themePrefs.accent === null}
                className={`btn btn-sm ${themePrefs.accent === null ? "btn-primary" : "btn-outline-secondary"}`}
                onClick={() => update({ accent: null })}
              >
                Padrão do Tema
              </button>

              {ACCENT_PRESETS.map((preset) => {
                const isSelected = themePrefs.accent?.toLowerCase() === preset.value.toLowerCase()
                return (
                  <button
                    key={preset.value}
                    type="button"
                    aria-pressed={isSelected}
                    aria-label={`Cor de destaque ${preset.label}`}
                    title={preset.label}
                    onClick={() => update({ accent: preset.value })}
                    className="p-0 d-inline-flex align-items-center justify-content-center"
                    style={{
                      width: "30px",
                      height: "30px",
                      borderRadius: "50%",
                      backgroundColor: preset.value,
                      border: isSelected ? "3px solid #ffffff" : "1.5px solid rgba(255,255,255,0.35)",
                      boxShadow: isSelected ? `0 0 12px ${preset.value}` : "none",
                      cursor: "pointer"
                    }}
                  >
                    {isSelected && (
                      <span aria-hidden="true" style={{ color: getContrastColor(preset.value), fontSize: "0.75rem", fontWeight: 800 }}>
                        ✓
                      </span>
                    )}
                  </button>
                )
              })}

              <label
                htmlFor="studio-custom-accent"
                className="btn btn-sm btn-outline-light d-inline-flex align-items-center gap-2 ms-auto mb-0"
                style={{ cursor: "pointer" }}
              >
                <input
                  id="studio-custom-accent"
                  type="color"
                  value={effectiveAccent}
                  onChange={(e) => update({ accent: e.target.value })}
                  style={{ width: "22px", height: "22px", border: "none", padding: 0, background: "transparent", cursor: "pointer" }}
                />
                <span className="small">Livre ({effectiveAccent.toUpperCase()})</span>
              </label>
            </div>
          </fieldset>

          {/* Textura de Fundo */}
          <fieldset className="card p-3 m-0">
            <legend className="h6 text-white fw-bold mb-2 float-none w-auto px-0" style={{ fontSize: "0.92rem" }}>
              🧱 Textura de Fundo
            </legend>
            <div className="row g-2">
              {BG_PATTERNS.map((pat) => {
                const isSelected = themePrefs.pattern === pat.id
                return (
                  <div key={pat.id} className="col-6 md:col-4">
                    <button
                      type="button"
                      aria-pressed={isSelected}
                      className={`btn btn-sm w-100 ${isSelected ? "btn-primary" : "btn-outline-secondary"}`}
                      onClick={() => update({ pattern: pat.id })}
                    >
                      <span aria-hidden="true">{pat.icon}</span> {pat.label}
                    </button>
                  </div>
                )
              })}
            </div>
          </fieldset>

          {/* Estilo de Superfície */}
          <fieldset className="card p-3 m-0">
            <legend className="h6 text-white fw-bold mb-2 float-none w-auto px-0" style={{ fontSize: "0.92rem" }}>
              🪟 Estilo de Superfície
            </legend>
            <div className="row g-2">
              {SURFACE_STYLES.map((surf) => {
                const isSelected = themePrefs.surface === surf.id
                return (
                  <div key={surf.id} className="col-12 md:col-4">
                    <button
                      type="button"
                      aria-pressed={isSelected}
                      className={`btn btn-sm w-100 h-100 flex-column text-start align-items-start p-2 ${
                        isSelected ? "btn-primary" : "btn-outline-secondary"
                      }`}
                      onClick={() => update({ surface: surf.id })}
                    >
                      <span className="fw-bold">{surf.label}</span>
                      <small className={isSelected ? "text-light opacity-75" : "text-muted"} style={{ fontSize: "0.72rem" }}>
                        {surf.desc}
                      </small>
                    </button>
                  </div>
                )
              })}
            </div>
          </fieldset>

          {/* Cantos e Brilho */}
          <div className="row g-3">
            <div className="col-12 md:col-6">
              <fieldset className="card p-3 m-0 h-100">
                <legend className="h6 text-white fw-bold mb-2 float-none w-auto px-0" style={{ fontSize: "0.92rem" }}>
                  📐 Cantos dos Cards e Botões
                </legend>
                <div className="d-flex flex-column gap-2">
                  {RADIUS_STYLES.map((rad) => {
                    const isSelected = themePrefs.radius === rad.id
                    return (
                      <button
                        key={rad.id}
                        type="button"
                        aria-pressed={isSelected}
                        className={`btn btn-sm w-100 ${isSelected ? "btn-primary" : "btn-outline-secondary"}`}
                        onClick={() => update({ radius: rad.id })}
                      >
                        {rad.label}
                      </button>
                    )
                  })}
                </div>
              </fieldset>
            </div>

            <div className="col-12 md:col-6">
              <fieldset className="card p-3 m-0 h-100">
                <legend className="h6 text-white fw-bold mb-2 float-none w-auto px-0" style={{ fontSize: "0.92rem" }}>
                  ✨ Intensidade do Brilho (Glow)
                </legend>
                <div className="d-flex flex-column gap-2">
                  {GLOW_LEVELS.map((gl) => {
                    const isSelected = themePrefs.glow === gl.id
                    return (
                      <button
                        key={gl.id}
                        type="button"
                        aria-pressed={isSelected}
                        className={`btn btn-sm w-100 ${isSelected ? "btn-primary" : "btn-outline-secondary"}`}
                        onClick={() => update({ glow: gl.id })}
                      >
                        {gl.label}
                      </button>
                    )
                  })}
                </div>
              </fieldset>
            </div>
          </div>
        </section>
      )}

      {/* ABA 3: LEITURA & ACESSIBILIDADE */}
      {activeTab === "accessibility" && (
        <section role="tabpanel" aria-label="Leitura e acessibilidade" className="d-flex flex-column gap-3">
          {/* Escala de Fonte das Cartas */}
          <fieldset className="card p-3 m-0">
            <div className="d-flex justify-content-between align-items-center mb-2">
              <label htmlFor="studio-font-scale" className="h6 text-white fw-bold mb-0" style={{ fontSize: "0.92rem" }}>
                🔎 Tamanho do Texto nas Cartas
              </label>
              <span className="badge bg-primary">{themePrefs.fontScale}%</span>
            </div>

            <div className="d-flex align-items-center gap-2">
              <button
                type="button"
                className="btn btn-sm btn-outline-secondary px-2"
                disabled={themePrefs.fontScale <= 90}
                onClick={() => update({ fontScale: Math.max(90, themePrefs.fontScale - 5) })}
                aria-label="Diminuir texto das cartas"
              >
                A−
              </button>
              <input
                id="studio-font-scale"
                type="range"
                className="form-range flex-grow-1"
                min="90"
                max="120"
                step="5"
                value={themePrefs.fontScale}
                onChange={(e) => update({ fontScale: Number(e.target.value) })}
              />
              <button
                type="button"
                className="btn btn-sm btn-outline-secondary px-2"
                disabled={themePrefs.fontScale >= 120}
                onClick={() => update({ fontScale: Math.min(120, themePrefs.fontScale + 5) })}
                aria-label="Aumentar texto das cartas"
              >
                A+
              </button>
              {themePrefs.fontScale !== 100 && (
                <button
                  type="button"
                  className="btn btn-sm btn-outline-info"
                  onClick={() => update({ fontScale: 100 })}
                >
                  100%
                </button>
              )}
            </div>
          </fieldset>

          {/* Densidade e Fonte */}
          <div className="row g-3">
            <div className="col-12 md:col-6">
              <fieldset className="card p-3 m-0 h-100">
                <legend className="h6 text-white fw-bold mb-2 float-none w-auto px-0" style={{ fontSize: "0.92rem" }}>
                  📏 Densidade da Ficha
                </legend>
                <div className="d-flex flex-column gap-2">
                  {DENSITY_STYLES.map((d) => {
                    const isSelected = themePrefs.density === d.id
                    return (
                      <button
                        key={d.id}
                        type="button"
                        aria-pressed={isSelected}
                        className={`btn btn-sm w-100 flex-column text-start align-items-start p-2 ${
                          isSelected ? "btn-primary" : "btn-outline-secondary"
                        }`}
                        onClick={() => update({ density: d.id })}
                      >
                        <span className="fw-bold">{d.label}</span>
                        <small className={isSelected ? "text-light opacity-75" : "text-muted"} style={{ fontSize: "0.72rem" }}>
                          {d.desc}
                        </small>
                      </button>
                    )
                  })}
                </div>
              </fieldset>
            </div>

            <div className="col-12 md:col-6">
              <fieldset className="card p-3 m-0 h-100">
                <legend className="h6 text-white fw-bold mb-2 float-none w-auto px-0" style={{ fontSize: "0.92rem" }}>
                  🔤 Estilo de Fonte
                </legend>
                <div className="d-flex flex-column gap-2">
                  {FONT_FAMILIES.map((f) => {
                    const isSelected = themePrefs.fontFamily === f.id
                    return (
                      <button
                        key={f.id}
                        type="button"
                        aria-pressed={isSelected}
                        className={`btn btn-sm w-100 ${isSelected ? "btn-primary" : "btn-outline-secondary"}`}
                        onClick={() => update({ fontFamily: f.id })}
                      >
                        {f.label}
                      </button>
                    )
                  })}
                </div>
              </fieldset>
            </div>
          </div>

          {/* Paleta das Categorias de Cartas */}
          <fieldset className="card p-3 m-0">
            <legend className="h6 text-white fw-bold mb-2 float-none w-auto px-0" style={{ fontSize: "0.92rem" }}>
              🃏 Cores das Categorias de Cartas
            </legend>
            <div className="row g-2">
              {CARD_PALETTES.map((pal) => {
                const isSelected = themePrefs.cardPalette === pal.id
                return (
                  <div key={pal.id} className="col-12 md:col-4">
                    <button
                      type="button"
                      aria-pressed={isSelected}
                      className={`btn btn-sm w-100 h-100 flex-column text-start align-items-start p-2 ${
                        isSelected ? "btn-primary" : "btn-outline-secondary"
                      }`}
                      onClick={() => update({ cardPalette: pal.id })}
                    >
                      <span className="fw-bold">{pal.label}</span>
                      <small className={isSelected ? "text-light opacity-75" : "text-muted"} style={{ fontSize: "0.72rem" }}>
                        {pal.desc}
                      </small>
                    </button>
                  </div>
                )
              })}
            </div>
          </fieldset>

          {/* Reduzir Animações */}
          <div className="card p-3">
            <div className="d-flex justify-content-between align-items-center gap-3">
              <div>
                <label htmlFor="studio-reduced-motion" className="fw-bold text-white small d-block mb-0" style={{ cursor: "pointer" }}>
                  🧘 Reduzir Animações e Efeitos
                </label>
                <small className="text-muted" style={{ fontSize: "0.76rem" }}>
                  Desativa transições, pulsos de alerta e animações de entrada para máximo conforto e desempenho.
                </small>
              </div>
              <div className="form-check form-switch m-0 flex-shrink-0">
                <input
                  id="studio-reduced-motion"
                  type="checkbox"
                  className="form-check-input"
                  checked={Boolean(themePrefs.reducedMotion)}
                  onChange={(e) => update({ reducedMotion: e.target.checked })}
                />
              </div>
            </div>
          </div>
        </section>
      )}
    </BaseModal>
  )
}

export default ThemeStudioModal