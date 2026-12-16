import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import vm from 'node:vm';
import {
  getContrastColor,
  hasCustomThemeOverrides,
  hexToRgbString,
  isValidHexColor,
  normalizeThemePreferences
} from '../src/utils/themeUtils.js';

const THEME_INIT_SOURCE = fs.readFileSync(path.resolve(process.cwd(), 'public/theme-init.js'), 'utf8');

function runThemeInitWithStorage(storageMap = {}) {
  const attrs = new Map();
  const styles = new Map();
  const sandbox = {
    document: {
      documentElement: {
        setAttribute: (k, v) => attrs.set(k, String(v)),
        style: {
          setProperty: (k, v) => styles.set(k, String(v))
        }
      }
    },
    localStorage: {
      getItem: (k) => (Object.hasOwn(storageMap, k) ? storageMap[k] : null)
    }
  };
  vm.runInNewContext(THEME_INIT_SOURCE, sandbox);
  return { attrs, styles };
}

describe('themeUtils', () => {
  it('validates hex colors, converts to RGB, and computes WCAG contrast', () => {
    assert.equal(isValidHexColor('#facc15'), true);
    assert.equal(isValidHexColor('#fff'), false);
    assert.equal(hexToRgbString('#ff0080'), '255, 0, 128');
    assert.equal(getContrastColor('#facc15'), '#111111');
    assert.equal(getContrastColor('#1d4ed8'), '#ffffff');
    assert.equal(getContrastColor('invalid'), '#ffffff');
  });

  it('normalizes preferences and clamps fontScale to [90, 120] in steps of 5', () => {
    const normalized = normalizeThemePreferences({
      preset: 'unknown-preset',
      accent: ' #AABBCC ',
      fontScale: 185,
      surface: 'glass',
      reducedMotion: 1
    });
    assert.equal(normalized.preset, 'classic');
    assert.equal(normalized.accent, '#aabbcc');
    assert.equal(normalized.fontScale, 120);
    assert.equal(normalized.surface, 'glass');
    assert.equal(normalized.reducedMotion, true);
    assert.equal(hasCustomThemeOverrides(normalized), true);

    const low = normalizeThemePreferences({ fontScale: 50 });
    assert.equal(low.fontScale, 90);
    assert.equal(hasCustomThemeOverrides(normalizeThemePreferences({})), false);
  });
});

describe('public/theme-init.js parity with themeUtils', () => {
  it('applies light/dark accent contrast and clamps fontScale identically to themeUtils', () => {
    const light = runThemeInitWithStorage({
      kod_theme_prefs: JSON.stringify({
        preset: 'cyber',
        accent: '#facc15',
        surface: 'glass',
        fontScale: 199,
        reducedMotion: true
      })
    });
    assert.equal(light.attrs.get('data-kod-theme'), 'cyber');
    assert.equal(light.attrs.get('data-kod-surface'), 'glass');
    assert.equal(light.attrs.get('data-kod-motion'), 'reduced');
    assert.equal(light.styles.get('--kod-font-scale'), '1.20');
    assert.equal(light.styles.get('--kod-accent-contrast'), getContrastColor('#facc15'));

    const dark = runThemeInitWithStorage({
      kod_theme_prefs: JSON.stringify({
        accent: '#1d4ed8',
        fontScale: 42
      })
    });
    assert.equal(dark.styles.get('--kod-font-scale'), '0.90');
    assert.equal(dark.styles.get('--kod-accent-contrast'), getContrastColor('#1d4ed8'));
  });

  it('recovers gracefully to classic theme on corrupted localStorage JSON', () => {
    const res = runThemeInitWithStorage({ kod_theme_prefs: '{not-valid-json' });
    assert.equal(res.attrs.get('data-kod-theme'), 'classic');
  });
});
