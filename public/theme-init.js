(function () {
  try {
    var root = document.documentElement;
    var savedTheme = localStorage.getItem('kod_active_theme') || 'classic';
    var rawPrefs = localStorage.getItem('kod_theme_prefs');
    var prefs = rawPrefs ? JSON.parse(rawPrefs) : null;

    root.setAttribute('data-kod-theme', (prefs && prefs.preset) || savedTheme);
    if (prefs && typeof prefs === 'object') {
      if (prefs.pattern) root.setAttribute('data-kod-pattern', prefs.pattern);
      if (prefs.surface) root.setAttribute('data-kod-surface', prefs.surface);
      if (prefs.radius) root.setAttribute('data-kod-radius', prefs.radius);
      if (prefs.glow) root.setAttribute('data-kod-glow', prefs.glow);
      if (prefs.density) root.setAttribute('data-kod-density', prefs.density);
      if (prefs.fontFamily) root.setAttribute('data-kod-font', prefs.fontFamily);
      if (prefs.cardPalette) root.setAttribute('data-kod-cards', prefs.cardPalette);
      if (prefs.reducedMotion) root.setAttribute('data-kod-motion', 'reduced');
      if (prefs.fontScale !== undefined && prefs.fontScale !== null) {
        var scaleNum = Number(prefs.fontScale);
        if (Number.isFinite(scaleNum)) {
          var clampedScale = Math.max(90, Math.min(120, Math.round(scaleNum / 5) * 5));
          root.style.setProperty('--kod-font-scale', (clampedScale / 100).toFixed(2));
        }
      }
      if (typeof prefs.accent === 'string' && /^#[0-9a-f]{6}$/i.test(prefs.accent)) {
        var h = prefs.accent.slice(1);
        var r = parseInt(h.slice(0, 2), 16);
        var g = parseInt(h.slice(2, 4), 16);
        var b = parseInt(h.slice(4, 6), 16);
        var toLinear = function (v) {
          var c = v / 255;
          return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
        };
        var lum = 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
        var contrast = lum > 0.4 ? '#111111' : '#ffffff';
        root.style.setProperty('--kod-accent-color', prefs.accent);
        root.style.setProperty('--kod-accent-rgb', r + ', ' + g + ', ' + b);
        root.style.setProperty('--kod-accent-contrast', contrast);
        root.style.setProperty('--kod-scrollbar-thumb', prefs.accent);
      }
    }
  } catch (e) {
    document.documentElement.setAttribute('data-kod-theme', 'classic');
  }
})();
