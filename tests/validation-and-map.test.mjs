import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  clamp,
  clampCameraToBounds,
  computeFitScale,
  getDefaultPlayerPos,
  getDeterministicColor,
  getEffectiveBoardSize,
  getInitials,
  normalizeMapState,
  PLAYER_COLORS
} from '../src/features/map/mapMath.js';
import {
  escapeHtml,
  validateCounterValue,
  validateJsonData,
  validatePlayerName,
  validateRoomId,
  validateRoomName
} from '../src/utils/validation.js';

describe('validation', () => {
  it('validates player names and blocks dangerous characters', () => {
    assert.deepEqual(validatePlayerName('  João Silva_2  '), {
      valid: true,
      sanitized: 'João Silva_2',
      error: null
    });
    assert.equal(validatePlayerName('A').valid, false);
    assert.equal(validatePlayerName('<script>alert(1)</script>').valid, false);
    assert.equal(validatePlayerName('Nome   com   espaços').valid, false);
  });

  it('validates room names and 6-digit room IDs', () => {
    assert.equal(validateRoomName('Mesa de Sexta!').valid, true);
    assert.equal(validateRoomName('Sala\nQuebrada').valid, false);
    assert.deepEqual(validateRoomId(' 123456 '), { valid: true, sanitized: '123456', error: null });
    assert.equal(validateRoomId('12345').valid, false);
    assert.equal(validateRoomId('ABCDEF').valid, false);
  });

  it('validates integer counter bounds', () => {
    assert.deepEqual(validateCounterValue('15', 0, 99), { valid: true, value: 15, error: null });
    assert.equal(validateCounterValue(3.5, 0, 99).valid, false);
    assert.equal(validateCounterValue(-1, 0, 99).valid, false);
    assert.equal(validateCounterValue(Number.NaN, 0, 99).valid, false);
  });

  it('rejects oversized UTF-8 JSON payloads and deeply nested objects', () => {
    assert.equal(validateJsonData({ ok: true }).valid, true);
    // Multi-byte UTF-8 emojis (4 bytes each) should fail 100-byte limit even with < 50 chars
    assert.equal(validateJsonData({ text: '🔥'.repeat(30) }, 100).valid, false);

    const deep = {};
    let cursor = deep;
    for (let i = 0; i < 20; i++) {
      cursor.next = {};
      cursor = cursor.next;
    }
    assert.equal(validateJsonData(deep).valid, false);
  });

  it('escapes HTML special characters', () => {
    assert.equal(escapeHtml(`<img src="x" onerror='y'>&`), '&lt;img src=&quot;x&quot; onerror=&#039;y&#039;&gt;&amp;');
  });
});

describe('mapMath', () => {
  it('computes deterministic player colors and initials', () => {
    const c1 = getDeterministicColor('player-123');
    const c2 = getDeterministicColor('player-123');
    assert.equal(c1, c2);
    assert.ok(PLAYER_COLORS.includes(c1));

    assert.equal(getInitials('Arthur Silva'), 'AS');
    assert.equal(getInitials('Vlast'), 'VL');
    assert.equal(getInitials('   '), '?');
  });

  it('normalizes malformed map state safely', () => {
    assert.deepEqual(normalizeMapState(null), { players: {}, markers: [] });
    assert.deepEqual(normalizeMapState({ players: { p1: { x: 10, y: 20 } }, markers: [{ id: 'm1' }] }), {
      players: { p1: { x: 10, y: 20 } },
      markers: [{ id: 'm1' }]
    });
  });

  it('swaps board width/height on 90/270 degree rotations and clamps camera', () => {
    const boardSize = { width: 1200, height: 800 };
    assert.deepEqual(getEffectiveBoardSize({ boardSize, rotation: 0 }), { width: 1200, height: 800 });
    assert.deepEqual(getEffectiveBoardSize({ boardSize, rotation: 90 }), { width: 800, height: 1200 });

    const fit = computeFitScale({ viewportWidth: 600, viewportHeight: 400, boardSize, rotation: 0 });
    assert.equal(fit, 0.5);

    const clamped = clampCameraToBounds(
      { tx: 9999, ty: -9999, scale: 0.01, rotation: 0 },
      { viewportWidth: 600, viewportHeight: 400, boardSize }
    );
    assert.equal(clamped.scale, 0.5);
    assert.equal(clamped.tx, 0);
    assert.equal(clamped.ty, 0);
  });

  it('places default player tokens around board center and clamps values', () => {
    const pos = getDefaultPlayerPos(0, 4);
    assert.equal(pos.x, 54.5);
    assert.equal(pos.y, 50);
    assert.equal(clamp(150, 1, 99), 99);
  });
});
