import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  canAdvanceTurn,
  createRoomActivityEntry,
  deriveCombatTimingSnapshot,
  EMPTY_COMBAT_SNAPSHOT,
  evaluateAbilityUsage,
  extractAbilityTimings,
  getTurnState,
  MAX_DICE_COUNT,
  parseDiceExpression,
  rollDice,
  rollSingleDie,
  SUPPORTED_DICE,
  TIMING_META
} from '../src/rules/index.js';

describe('diceRoller', () => {
  it('rolls every supported die strictly within [1, sides]', () => {
    for (const sides of SUPPORTED_DICE) {
      for (let i = 0; i < 40; i++) {
        const val = rollSingleDie(sides);
        assert.ok(Number.isInteger(val), `d${sides} must return integer`);
        assert.ok(val >= 1 && val <= sides, `d${sides} rolled out of bounds: ${val}`);
      }
    }
  });

  it('clamps dice count and falls back unsupported sides to d20', () => {
    const clamped = rollDice({ sides: 99, count: 50 });
    assert.equal(clamped.sides, 20);
    assert.equal(clamped.count, MAX_DICE_COUNT);
    assert.equal(clamped.rolls.length, MAX_DICE_COUNT);
    assert.equal(
      clamped.total,
      clamped.rolls.reduce((sum, n) => sum + n, 0)
    );
    assert.equal(clamped.notation, `${MAX_DICE_COUNT}d20`);
  });

  it('parses valid dice expressions and rejects unsupported dice', () => {
    assert.deepEqual(parseDiceExpression('Cidade (d20)'), { count: 1, sides: 20, notation: 'd20' });
    assert.deepEqual(parseDiceExpression('2d6'), { count: 2, sides: 6, notation: '2d6' });
    assert.deepEqual(parseDiceExpression('99d8'), { count: MAX_DICE_COUNT, sides: 8, notation: '10d8' });
    assert.equal(parseDiceExpression('3d7'), null);
    assert.equal(parseDiceExpression(''), null);
    assert.equal(parseDiceExpression(null), null);
  });

  it('creates truncated room activity entries safely', () => {
    const entry = createRoomActivityEntry({
      category: 'dice',
      actorName: 'A'.repeat(100),
      title: 'T'.repeat(200),
      detail: 'D'.repeat(300)
    });
    assert.ok(entry.id.startsWith('act_'));
    assert.equal(entry.actorName.length, 50);
    assert.equal(entry.title.length, 120);
    assert.equal(entry.detail.length, 220);
  });
});

describe('turnHelpers', () => {
  const players = [
    { id: 'p1', name: 'Ana', in_match: true },
    { id: 'p2', name: 'Beto', in_match: true },
    { id: 'p3', name: 'Caio', in_match: true }
  ];

  it('returns inactive turn state when match is not in_progress', () => {
    const state = getTurnState({ roomData: { match_status: null }, players, currentPlayerId: 'p1' });
    assert.equal(state.isMatchActive, false);
    assert.equal(state.isMyTurn, false);
    assert.deepEqual(state.orderedPlayers, []);
  });

  it('orders players by turn_order and appends missing in_match players', () => {
    const state = getTurnState({
      roomData: {
        match_status: 'in_progress',
        turn_order: ['p2', 'ghost', 'p1'],
        current_turn_player_id: 'p2',
        turn_number: 3
      },
      players,
      currentPlayerId: 'p2'
    });
    assert.equal(state.isMatchActive, true);
    assert.equal(state.turnNumber, 3);
    assert.equal(state.isMyTurn, true);
    assert.deepEqual(
      state.orderedPlayers.map((p) => p.id),
      ['p2', 'p1', 'p3']
    );
  });

  it('allows current turn player or master to advance turn', () => {
    const roomData = { match_status: 'in_progress', current_turn_player_id: 'p1' };
    assert.equal(canAdvanceTurn({ roomData, currentPlayerId: 'p1', isMaster: false }), true);
    assert.equal(canAdvanceTurn({ roomData, currentPlayerId: 'p2', isMaster: false }), false);
    assert.equal(canAdvanceTurn({ roomData, currentPlayerId: 'p2', isMaster: true }), true);
    assert.equal(
      canAdvanceTurn({ roomData: { match_status: null }, currentPlayerId: 'p1', isMaster: true }),
      false
    );
  });
});

describe('abilityTiming (P/A/D)', () => {
  it('uses Tailwind theme badge classes without legacy Bootstrap classes', () => {
    for (const meta of Object.values(TIMING_META)) {
      assert.ok(meta.badgeClass.includes('bg-kod-'), `expected Tailwind theme class, got: ${meta.badgeClass}`);
      assert.ok(!meta.badgeClass.includes('text-dark'), 'must not contain legacy Bootstrap text-dark');
    }
  });

  it('extracts P/A/D timings from TriggerType, explicit fields, and localized text', () => {
    assert.deepEqual(extractAbilityTimings({ item: { TriggerType: ['BeforeAttack', 'AfterAttack'] } }), [
      'A',
      'D'
    ]);
    assert.deepEqual(
      extractAbilityTimings({
        item: { ID: 'card1' },
        localization: { 'card1.Description': '<b>(P/A)</b> Causa efeito especial.' }
      }),
      ['P', 'A']
    );
    assert.deepEqual(extractAbilityTimings({ item: { Timing: 'd, p' } }), ['P', 'D']);
  });

  it('derives combat snapshot windows accurately for attacker, defender, and spectator', () => {
    const combat = {
      status: 'in_progress',
      combat_phase: 'rolling',
      attacker_id: 'atk',
      defender_id: 'def',
      current_round: 1,
      round_data: [{ action_type: 'attack', attacker: { rolled: true }, defender: { rolled: false } }]
    };

    const attackerSnap = deriveCombatTimingSnapshot({ combat, currentPlayerId: 'atk' });
    assert.equal(attackerSnap.isParticipant, true);
    assert.equal(attackerSnap.canUseBeforeEnemyRoll, true);
    assert.equal(attackerSnap.canUseAfterEnemyRoll, false);

    const defenderSnap = deriveCombatTimingSnapshot({ combat, currentPlayerId: 'def' });
    assert.equal(defenderSnap.isParticipant, true);
    assert.equal(defenderSnap.canUseBeforeEnemyRoll, false);
    assert.equal(defenderSnap.canUseAfterEnemyRoll, true);

    const spectatorSnap = deriveCombatTimingSnapshot({ combat, currentPlayerId: 'spec' });
    assert.equal(spectatorSnap.isParticipant, false);
    assert.equal(spectatorSnap.canUseBeforeEnemyRoll, false);
    assert.equal(spectatorSnap.canUseAfterEnemyRoll, false);
  });

  it('evaluates P/A/D usage windows and forces out-of-window uses', () => {
    const cardP = { TriggerType: ['Passive'] };
    const okP = evaluateAbilityUsage({
      item: cardP,
      matchStatus: 'in_progress',
      isInMatch: true,
      isMyTurn: true,
      combatSnapshot: EMPTY_COMBAT_SNAPSHOT
    });
    assert.equal(okP.canUse, true);
    assert.equal(okP.matchedTiming, 'P');

    const blockedP = evaluateAbilityUsage({
      item: cardP,
      matchStatus: 'in_progress',
      isInMatch: true,
      isMyTurn: false,
      combatSnapshot: EMPTY_COMBAT_SNAPSHOT
    });
    assert.equal(blockedP.canUse, false);
    assert.equal(blockedP.requiresForce, true);

    const freeSolo = evaluateAbilityUsage({
      item: cardP,
      isSoloMode: true,
      matchStatus: 'in_progress',
      isInMatch: true,
      isMyTurn: false
    });
    assert.equal(freeSolo.canUse, true);
  });

  it('preserves ALL triggers on every multi-trigger card in GameEconomyData.json', () => {
    const rawEconomy = JSON.parse(
      fs.readFileSync(path.resolve(process.cwd(), 'public/GameEconomyData.json'), 'utf8')
    );
    const rawLoc = JSON.parse(
      fs.readFileSync(path.resolve(process.cwd(), 'public/LocalizationPortuguese.json'), 'utf8')
    );
    const allItems = [
      ...(rawEconomy.ConsumableDefinitions || []),
      ...(rawEconomy.PassiveDefinitions || []),
      ...(rawEconomy.SpecialDefinitions || [])
    ];
    const multiTriggerItems = allItems.filter(
      (item) => Array.isArray(item.TriggerType) && item.TriggerType.length >= 2
    );
    assert.ok(multiTriggerItems.length >= 20, `expected >=20 multi-trigger cards, got ${multiTriggerItems.length}`);

    for (const item of multiTriggerItems) {
      const timings = extractAbilityTimings({ item, localization: rawLoc });
      assert.ok(
        timings.length >= 2,
        `Card ${item.ID} with TriggerType ${JSON.stringify(item.TriggerType)} lost triggers: ${JSON.stringify(timings)}`
      );
    }

    // Fallback de título com múltiplos grupos "(A) / (D) Nome"
    const fromTitle = extractAbilityTimings({
      item: { ID: 'custom_multi', Name: '(A) / (D) Carta Dupla' },
      localization: {}
    });
    assert.deepEqual(fromTitle, ['A', 'D']);
  });
});
