import { useState, useMemo } from 'react';
import BaseModal from '../../components/BaseModal';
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
} from '../../config/themes';
import { hasCustomThemeOverrides, getContrastColor } from '../../utils/themeUtils';

const STUDIO_TABS = [
  { id: 'presets', label: '🎨 Temas Prontos' },
  { id: 'customize', label: '✨ Personalizar' },
  { id: 'accessibility', label: '📖 Leitura & Acessibilidade' }
];

const ThemeStudioModal = ({
  show,
  onClose,
  displayName = 'Jogador',
  themePrefs = DEFAULT_THEME_PREFS,
  onUpdatePrefs,
  onResetPrefs
}) => {
  const [activeTab, setActiveTab] = useState('presets');

  const activeThemeObj = useMemo(
    () => AVAILABLE_THEMES.find((t) => t.id === themePrefs.preset) || AVAILABLE_THEMES[0],
    [themePrefs.preset]
  );

  const isCustomized = useMemo(() => hasCustomThemeOverrides(themePrefs), [themePrefs]);
  const effectiveAccent = themePrefs.accent || activeThemeObj.accent || '#66ccff';
  const effectiveContrast = getContrastColor(effectiveAccent);

  const update = (patch) => {
    onUpdatePrefs?.(patch);
  };

  return (
    <BaseModal
      show={show}
      onClose={onClose}
      title="🎨 Studio de Aparência"
      subtitle={`Salvo automaticamente na sua conta (${displayName})`}
      borderVariant="secondary"
      size="lg"
      footer={
        <div className="flex flex-wrap items-center justify-between w-full gap-2">
          <div>
            {isCustomized && (
              <button
                type="button"
                className="kod-btn kod-btn-sm kod-btn-outline border-kod-warning text-kod-warning hover:bg-kod-warning/15"
                onClick={() => onResetPrefs?.(true)}
                title="Remove os ajustes extras mantendo o tema base escolhido"
              >
                ↺ Limpar Ajustes
              </button>
            )}
          </div>
          <button type="button" className="kod-btn kod-btn-sm kod-btn-primary px-5 font-bold" onClick={onClose}>
            Concluir
          </button>
        </div>
      }
    >
      {/* Pré-visualização ao vivo conectada às variáveis globais */}
      <section className="mb-4" aria-label="Pré-visualização do tema atual">
        <div className="kod-card overflow-hidden p-3 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span aria-hidden="true">{activeThemeObj.icon}</span>
              <strong className="text-sm text-white">{activeThemeObj.label}</strong>
              {isCustomized && (
                <span
                  className="kod-badge text-[11px]"
                  style={{ backgroundColor: effectiveAccent, color: effectiveContrast }}
                >
                  ✨ Personalizado
                </span>
              )}
            </div>
            <ul
              className="flex flex-wrap items-center gap-1 list-none p-0 m-0"
              aria-label="Amostra das cores de cartas"
            >
              <li className="kod-badge bg-kod-danger text-white text-[10px]">Ataque</li>
              <li className="kod-badge bg-kod-success text-white text-[10px]">Passiva</li>
              <li className="kod-badge bg-kod-primary text-white text-[10px]">Poder</li>
              <li className="kod-badge bg-kod-info text-zinc-950 text-[10px]">Disp.</li>
              <li className="kod-badge bg-kod-warning text-zinc-950 text-[10px]">Esp.</li>
            </ul>
          </div>

          <article
            className="kod-card kod-card-exposed border-2 border-kod-primary overflow-hidden"
            style={{ '--card-color-rgb': 'var(--kod-primary-rgb)' }}
          >
            <div className="kod-sheet-card-body">
              <div className="font-bold text-kod-primary pb-1.5 mb-2 border-b border-kod-border">
                (A) Prévia da Carta na Ficha
              </div>
              <p className="mb-3 text-kod-main leading-relaxed">
                Ajuste cores, textura, superfície, cantos e escala de texto para testar o conforto visual.
              </p>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span
                  className="kod-badge"
                  style={{ backgroundColor: effectiveAccent, color: effectiveContrast }}
                >
                  Destaque Ativo
                </span>
                <span className="kod-btn kod-btn-sm kod-btn-primary pointer-events-none" aria-hidden="true">
                  Usar Habilidade
                </span>
              </div>
            </div>
          </article>
        </div>
      </section>

      {/* Abas do Studio */}
      <div
        className="grid grid-cols-1 sm:grid-cols-3 gap-2 mb-4"
        role="tablist"
        aria-label="Abas do Studio de Aparência"
      >
        {STUDIO_TABS.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              className={`kod-btn kod-btn-sm w-full ${isActive ? 'kod-btn-primary font-bold' : 'kod-btn-secondary'}`}
              onClick={() => setActiveTab(tab.id)}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* ABA 1: TEMAS PRONTOS (HTML5 válido: apenas <span> dentro de <button>) */}
      {activeTab === 'presets' && (
        <section role="tabpanel" aria-label="Temas prontos">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {AVAILABLE_THEMES.map((t) => {
              const isSelected = themePrefs.preset === t.id;
              return (
                <article key={t.id}>
                  <button
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => update({ preset: t.id })}
                    className="w-full h-full p-3.5 rounded-kod-card flex flex-col justify-between text-left transition-all"
                    style={{
                      background: t.previewBg,
                      border: isSelected ? `2.5px solid ${t.accent}` : '1.5px solid rgba(255, 255, 255, 0.14)',
                      boxShadow: isSelected ? `0 0 20px ${t.accent}44` : '0 4px 10px rgba(0,0,0,0.4)'
                    }}
                  >
                    <span className="block w-full">
                      <span className="flex items-center justify-between gap-2 mb-2">
                        <span className="flex items-center gap-2">
                          <span aria-hidden="true" className="text-lg leading-none">
                            {t.icon}
                          </span>
                          <span className="font-bold text-white text-sm">{t.label}</span>
                        </span>
                        <span
                          className="kod-badge text-[11px]"
                          style={{
                            backgroundColor: isSelected ? t.accent : 'rgba(255,255,255,0.1)',
                            color: isSelected ? getContrastColor(t.accent) : '#cbd5e1'
                          }}
                        >
                          {isSelected ? '✓ Ativo' : t.badge}
                        </span>
                      </span>

                      <span className="block text-xs text-kod-muted mb-3 leading-snug">{t.desc}</span>
                    </span>

                    <span
                      className="w-full p-2 rounded-lg flex items-center justify-between"
                      style={{
                        backgroundColor: t.previewCard,
                        border: `1px solid ${t.accent}55`
                      }}
                    >
                      <span className="flex items-center gap-2">
                        <span
                          aria-hidden="true"
                          className="inline-block w-3.5 h-3.5 rounded"
                          style={{
                            backgroundColor: t.accent,
                            boxShadow: `0 0 8px ${t.accent}`
                          }}
                        />
                        <span className="text-[11px] font-bold text-kod-main">Superfície do Card</span>
                      </span>
                      <span className="flex gap-1" aria-hidden="true">
                        <span className="w-2.5 h-2.5 rounded-full bg-red-500 inline-block" />
                        <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block" />
                        <span className="w-2.5 h-2.5 rounded-full bg-blue-500 inline-block" />
                      </span>
                    </span>
                  </button>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* ABA 2: PERSONALIZAR CAMADAS */}
      {activeTab === 'customize' && (
        <section role="tabpanel" aria-label="Personalização visual" className="space-y-3">
          <fieldset className="kod-card p-3.5 m-0">
            <legend className="text-sm font-bold text-white mb-2.5 px-0">🎯 Cor de Destaque</legend>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                aria-pressed={themePrefs.accent === null}
                className={`kod-btn kod-btn-sm ${themePrefs.accent === null ? 'kod-btn-primary' : 'kod-btn-secondary'}`}
                onClick={() => update({ accent: null })}
              >
                Padrão do Tema
              </button>

              {ACCENT_PRESETS.map((preset) => {
                const isSelected = themePrefs.accent?.toLowerCase() === preset.value.toLowerCase();
                return (
                  <button
                    key={preset.value}
                    type="button"
                    aria-pressed={isSelected}
                    aria-label={`Cor de destaque ${preset.label}`}
                    title={preset.label}
                    onClick={() => update({ accent: preset.value })}
                    className="w-8 h-8 rounded-full inline-flex items-center justify-center p-0 transition-transform hover:scale-105"
                    style={{
                      backgroundColor: preset.value,
                      border: isSelected ? '3px solid #ffffff' : '1.5px solid rgba(255,255,255,0.35)',
                      boxShadow: isSelected ? `0 0 12px ${preset.value}` : 'none'
                    }}
                  >
                    {isSelected && (
                      <span
                        aria-hidden="true"
                        className="text-xs font-extrabold"
                        style={{ color: getContrastColor(preset.value) }}
                      >
                        ✓
                      </span>
                    )}
                  </button>
                );
              })}

              <label
                htmlFor="studio-custom-accent"
                className="kod-btn kod-btn-sm kod-btn-outline inline-flex items-center gap-2 sm:ml-auto cursor-pointer"
              >
                <input
                  id="studio-custom-accent"
                  type="color"
                  value={effectiveAccent}
                  onChange={(e) => update({ accent: e.target.value })}
                  className="w-5 h-5 border-0 p-0 bg-transparent cursor-pointer"
                />
                <span className="text-xs">Livre ({effectiveAccent.toUpperCase()})</span>
              </label>
            </div>
          </fieldset>

          <fieldset className="kod-card p-3.5 m-0">
            <legend className="text-sm font-bold text-white mb-2.5 px-0">🧱 Textura de Fundo</legend>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
              {BG_PATTERNS.map((pat) => {
                const isSelected = themePrefs.pattern === pat.id;
                return (
                  <button
                    key={pat.id}
                    type="button"
                    aria-pressed={isSelected}
                    className={`kod-btn kod-btn-sm w-full ${isSelected ? 'kod-btn-primary' : 'kod-btn-secondary'}`}
                    onClick={() => update({ pattern: pat.id })}
                  >
                    <span aria-hidden="true">{pat.icon}</span>
                    <span>{pat.label}</span>
                  </button>
                );
              })}
            </div>
          </fieldset>

          <fieldset className="kod-card p-3.5 m-0">
            <legend className="text-sm font-bold text-white mb-2.5 px-0">🪟 Estilo de Superfície</legend>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
              {SURFACE_STYLES.map((surf) => {
                const isSelected = themePrefs.surface === surf.id;
                return (
                  <button
                    key={surf.id}
                    type="button"
                    aria-pressed={isSelected}
                    className={`kod-btn kod-btn-sm w-full h-full flex-col items-start text-left p-2.5 ${
                      isSelected ? 'kod-btn-primary' : 'kod-btn-secondary'
                    }`}
                    onClick={() => update({ surface: surf.id })}
                  >
                    <span className="font-bold text-xs">{surf.label}</span>
                    <span className={`text-[11px] font-normal ${isSelected ? 'text-white/80' : 'text-kod-muted'}`}>
                      {surf.desc}
                    </span>
                  </button>
                );
              })}
            </div>
          </fieldset>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <fieldset className="kod-card p-3.5 m-0">
              <legend className="text-sm font-bold text-white mb-2.5 px-0">📐 Cantos dos Cards e Botões</legend>
              <div className="flex flex-col gap-2">
                {RADIUS_STYLES.map((rad) => {
                  const isSelected = themePrefs.radius === rad.id;
                  return (
                    <button
                      key={rad.id}
                      type="button"
                      aria-pressed={isSelected}
                      className={`kod-btn kod-btn-sm w-full ${isSelected ? 'kod-btn-primary' : 'kod-btn-secondary'}`}
                      onClick={() => update({ radius: rad.id })}
                    >
                      {rad.label}
                    </button>
                  );
                })}
              </div>
            </fieldset>

            <fieldset className="kod-card p-3.5 m-0">
              <legend className="text-sm font-bold text-white mb-2.5 px-0">✨ Intensidade do Brilho (Glow)</legend>
              <div className="flex flex-col gap-2">
                {GLOW_LEVELS.map((gl) => {
                  const isSelected = themePrefs.glow === gl.id;
                  return (
                    <button
                      key={gl.id}
                      type="button"
                      aria-pressed={isSelected}
                      className={`kod-btn kod-btn-sm w-full ${isSelected ? 'kod-btn-primary' : 'kod-btn-secondary'}`}
                      onClick={() => update({ glow: gl.id })}
                    >
                      {gl.label}
                    </button>
                  );
                })}
              </div>
            </fieldset>
          </div>
        </section>
      )}

      {/* ABA 3: LEITURA & ACESSIBILIDADE */}
      {activeTab === 'accessibility' && (
        <section role="tabpanel" aria-label="Leitura e acessibilidade" className="space-y-3">
          <fieldset className="kod-card p-3.5 m-0">
            <div className="flex items-center justify-between mb-2.5">
              <label htmlFor="studio-font-scale" className="text-sm font-bold text-white">
                🔎 Tamanho do Texto nas Cartas
              </label>
              <span className="kod-badge bg-kod-primary text-white">{themePrefs.fontScale}%</span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                className="kod-btn kod-btn-sm kod-btn-secondary px-2.5"
                disabled={themePrefs.fontScale <= 90}
                onClick={() => update({ fontScale: Math.max(90, themePrefs.fontScale - 5) })}
                aria-label="Diminuir texto das cartas"
              >
                A−
              </button>
              <input
                id="studio-font-scale"
                type="range"
                className="flex-1 accent-kod-accent cursor-pointer"
                min="90"
                max="120"
                step="5"
                value={themePrefs.fontScale}
                onChange={(e) => update({ fontScale: Number(e.target.value) })}
              />
              <button
                type="button"
                className="kod-btn kod-btn-sm kod-btn-secondary px-2.5"
                disabled={themePrefs.fontScale >= 120}
                onClick={() => update({ fontScale: Math.min(120, themePrefs.fontScale + 5) })}
                aria-label="Aumentar texto das cartas"
              >
                A+
              </button>
              {themePrefs.fontScale !== 100 && (
                <button
                  type="button"
                  className="kod-btn kod-btn-sm kod-btn-outline border-kod-info text-kod-info"
                  onClick={() => update({ fontScale: 100 })}
                >
                  100%
                </button>
              )}
            </div>
          </fieldset>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <fieldset className="kod-card p-3.5 m-0">
              <legend className="text-sm font-bold text-white mb-2.5 px-0">📏 Densidade da Ficha</legend>
              <div className="flex flex-col gap-2">
                {DENSITY_STYLES.map((d) => {
                  const isSelected = themePrefs.density === d.id;
                  return (
                    <button
                      key={d.id}
                      type="button"
                      aria-pressed={isSelected}
                      className={`kod-btn kod-btn-sm w-full flex-col items-start text-left p-2.5 ${
                        isSelected ? 'kod-btn-primary' : 'kod-btn-secondary'
                      }`}
                      onClick={() => update({ density: d.id })}
                    >
                      <span className="font-bold text-xs">{d.label}</span>
                      <span className={`text-[11px] font-normal ${isSelected ? 'text-white/80' : 'text-kod-muted'}`}>
                        {d.desc}
                      </span>
                    </button>
                  );
                })}
              </div>
            </fieldset>

            <fieldset className="kod-card p-3.5 m-0">
              <legend className="text-sm font-bold text-white mb-2.5 px-0">🔤 Estilo de Fonte</legend>
              <div className="flex flex-col gap-2">
                {FONT_FAMILIES.map((f) => {
                  const isSelected = themePrefs.fontFamily === f.id;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      aria-pressed={isSelected}
                      className={`kod-btn kod-btn-sm w-full ${isSelected ? 'kod-btn-primary' : 'kod-btn-secondary'}`}
                      onClick={() => update({ fontFamily: f.id })}
                    >
                      {f.label}
                    </button>
                  );
                })}
              </div>
            </fieldset>
          </div>

          <fieldset className="kod-card p-3.5 m-0">
            <legend className="text-sm font-bold text-white mb-2.5 px-0">🃏 Cores das Categorias de Cartas</legend>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
              {CARD_PALETTES.map((pal) => {
                const isSelected = themePrefs.cardPalette === pal.id;
                return (
                  <button
                    key={pal.id}
                    type="button"
                    aria-pressed={isSelected}
                    className={`kod-btn kod-btn-sm w-full h-full flex-col items-start text-left p-2.5 ${
                      isSelected ? 'kod-btn-primary' : 'kod-btn-secondary'
                    }`}
                    onClick={() => update({ cardPalette: pal.id })}
                  >
                    <span className="font-bold text-xs">{pal.label}</span>
                    <span className={`text-[11px] font-normal ${isSelected ? 'text-white/80' : 'text-kod-muted'}`}>
                      {pal.desc}
                    </span>
                  </button>
                );
              })}
            </div>
          </fieldset>

          <div className="kod-card p-3.5 flex items-center justify-between gap-4">
            <div>
              <label htmlFor="studio-reduced-motion" className="block text-sm font-bold text-white cursor-pointer">
                🧘 Reduzir Animações e Efeitos
              </label>
              <small className="text-xs text-kod-muted">
                Desativa transições, pulsos de alerta e animações de entrada para máximo conforto e desempenho.
              </small>
            </div>
            <div className="relative inline-flex items-center shrink-0">
              <input
                id="studio-reduced-motion"
                type="checkbox"
                className="sr-only peer"
                checked={Boolean(themePrefs.reducedMotion)}
                onChange={(e) => update({ reducedMotion: e.target.checked })}
              />
              <span
                aria-hidden="true"
                onClick={() => update({ reducedMotion: !themePrefs.reducedMotion })}
                className="w-11 h-6 rounded-full cursor-pointer bg-kod-input border border-kod-border-strong peer-checked:bg-kod-primary peer-checked:border-kod-primary peer-focus-visible:ring-2 peer-focus-visible:ring-kod-accent peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-kod-card transition-colors after:content-[''] after:absolute after:top-0.5 after:left-0.5 after:w-5 after:h-5 after:rounded-full after:bg-white after:transition-transform peer-checked:after:translate-x-5"
              />
            </div>
          </div>
        </section>
      )}
    </BaseModal>
  );
};

export default ThemeStudioModal;