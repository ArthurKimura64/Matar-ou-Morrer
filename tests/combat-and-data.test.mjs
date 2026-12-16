import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  applyModeToWeapon,
  calculateCombatRounds,
  extractPlayerWeapons,
  getWeaponForMode,
  parseAttackDices,
  parseDefenseDices,
  rollSixSidedDice
} from '../src/utils/combatHelpers.js';
import { adaptGameData, adaptLocalization } from '../src/utils/gameDataAdapter.js';
import {
  buildPublicCharacteristicsSummary,
  hydrateSelections,
  serializeSelections,
  stripNotesFromAdditionalCounters
} from '../src/utils/playerStateCodec.js';

describe('combatHelpers', () => {
  it('parses attack and defense dice safely', () => {
    assert.equal(parseDefenseDices('3', 0), 3);
    assert.equal(parseDefenseDices('Não rola dados', 0), 0);
    assert.equal(parseDefenseDices(-4, 0), 0);
    assert.equal(parseAttackDices('2', 1), 2);
    assert.equal(parseAttackDices('', 1), 1);
    assert.equal(parseAttackDices(0, 1), 0);
  });

  it('rolls d6 arrays sorted descending and clamps extremes', () => {
    assert.deepEqual(rollSixSidedDice(0), []);
    const dice = rollSixSidedDice(15);
    assert.equal(dice.length, 15);
    for (let i = 0; i < dice.length; i++) {
      assert.ok(dice[i] >= 1 && dice[i] <= 6);
      if (i > 0) assert.ok(dice[i - 1] >= dice[i], 'dice must be sorted descending');
    }
    assert.equal(rollSixSidedDice(999).length, 30);
  });

  it('calculates combat rounds based on LoadTime difference', () => {
    const equal = calculateCombatRounds(2, 2);
    assert.equal(equal.totalRounds, 3);
    assert.deepEqual(
      equal.rounds.map((r) => r.action_type),
      ['attack', 'counter', 'attack']
    );

    const fasterAttacker = calculateCombatRounds(1, 3);
    assert.equal(fasterAttacker.totalRounds, 5);
    assert.deepEqual(
      fasterAttacker.rounds.map((r) => r.action_type),
      ['attack', 'attack', 'attack', 'counter', 'attack']
    );

    const fasterDefender = calculateCombatRounds(4, 2);
    assert.equal(fasterDefender.totalRounds, 5);
    assert.deepEqual(
      fasterDefender.rounds.map((r) => r.action_type),
      ['attack', 'counter', 'counter', 'counter', 'attack']
    );
  });

  it('applies combat modes and extracts player weapons including Copycat items', () => {
    const dualWeapon = {
      ID: 'w1',
      Name: 'Espada Dupla',
      Dices: '2',
      LoadTime: '1',
      Damage: '4',
      modes: {
        mode1: { Dices: '2', LoadTime: '1', Damage: '4' },
        mode2: { Dices: '4', LoadTime: '3', Damage: '8' }
      }
    };

    assert.equal(getWeaponForMode(dualWeapon, 'mode2').Damage, '8');
    const switched = applyModeToWeapon(dualWeapon, 'mode2');
    assert.equal(switched.Dices, '4');
    assert.equal(switched.activeMode, 'mode2');

    const extracted = extractPlayerWeapons(
      {
        character: {
          actor: { mode1: 'Leve', mode2: 'Pesado' },
          selections: {
            attacks: [dualWeapon],
            weapons: [{ ID: 'w_only_m1', Name: 'Adaga', modeRestriction: 'mode1', Dices: '1' }],
            copycatAssignments: {
              weapons: { slot0: { ID: 'cp1', Name: 'Arco Copiado', Dices: '3', LoadTime: '2', Damage: '5' } }
            }
          }
        }
      },
      'mode2'
    );

    assert.equal(extracted.length, 2);
    assert.equal(extracted[0].Dices, '4');
    assert.equal(extracted[1].ID, 'cp1');
  });
});

describe('gameDataAdapter', () => {
  it('preserves textual defense rules even when starting with a digit', () => {
    const adapted = adaptGameData({
      ActorDefinitions: [
        { ID: 'A1', NumberOfDefenseDices: '3', Difficulty: '2' },
        { ID: 'A2', NumberOfDefenseDices: '2 dados contra corpo a corpo', Difficulty: '' },
        { ID: 'A3', NumberOfDefenseDices: 'Não rola dados de defesa' }
      ],
      AttackDefinitions: [{ ID: 'ATK1', Name: 'Soco' }]
    });

    assert.equal(adapted.ActorDefinitions[0].defenseDices, 3);
    assert.equal(adapted.ActorDefinitions[0].defenseRuleText, null);

    assert.equal(adapted.ActorDefinitions[1].defenseDices, 0);
    assert.equal(adapted.ActorDefinitions[1].defenseRuleText, '2 dados contra corpo a corpo');

    assert.equal(adapted.ActorDefinitions[2].defenseDices, 0);
    assert.equal(adapted.ActorDefinitions[2].defenseRuleText, 'Não rola dados de defesa');

    assert.equal(adapted.indexes.definitionsMap.get('ATK1').Name, 'Soco');
  });

  it('normalizes localization values to strings', () => {
    const loc = adaptLocalization({ 'Character.Name.Vinteum': 21, Empty: null, Ok: 'Texto' });
    assert.deepEqual(loc, { 'Character.Name.Vinteum': '21', Empty: '', Ok: 'Texto' });
  });
});

describe('playerStateCodec', () => {
  const mockGameData = adaptGameData({
    AttackDefinitions: [{ ID: 'atk1', Name: 'Corte' }],
    ConsumableDefinitions: [
      { ID: 'pow1', Name: 'Raio' },
      { ID: 'pow2', Name: 'Chama' },
      { ID: 'cp_pow', Name: 'Copiado' }
    ],
    SpecialDefinitions: [
      { ID: 'sp1', Name: 'Ult' },
      { ID: 'cp_sp', Name: 'Ult Copiada' }
    ]
  });

  it('serializes selections to compact IDs and hydrates them back', () => {
    const compact = serializeSelections({
      attacks: [{ ID: 'atk1', Name: 'Corte' }],
      powers: [{ ID: 'pow1', Name: 'Raio' }],
      copycatAssignments: { powers: { s1: { ID: 'cp_pow', Name: 'Copiado' } } },
      convertedPowers: ['pow1']
    });

    assert.deepEqual(compact, {
      attacks: ['atk1'],
      powers: ['pow1'],
      copycatAssignments: { powers: { s1: 'cp_pow' } },
      convertedPowers: ['pow1']
    });

    const hydrated = hydrateSelections(compact, mockGameData);
    assert.equal(hydrated.attacks[0].Name, 'Corte');
    assert.equal(hydrated.copycatAssignments.powers.s1.Name, 'Copiado');
  });

  it('strips private _notes from additional counters', () => {
    const clean = stripNotesFromAdditionalCounters({
      _notes: { card1: 'segredo' },
      legacyString: 'texto',
      carga: { current: 3, max: 5 }
    });
    assert.deepEqual(clean, { carga: { current: 3, max: 5 } });
  });

  it('never reports available > total when Copycat adds extra cards', () => {
    const summary = buildPublicCharacteristicsSummary({
      actor: { NumberOfPowers: 2, NumberOfPassives: 1, NumberOfSpecialAbilities: 1 },
      selections: {
        powers: [{ ID: 'pow1' }, { ID: 'pow2' }],
        specials: [{ ID: 'sp1' }],
        copycatAssignments: {
          powers: { slot0: { ID: 'cp_pow' } },
          specials: { slot0: { ID: 'cp_sp' } }
        },
        convertedPowers: ['pow1']
      },
      usedItems: [],
      unlockedItems: []
    });

    // pow1 converted to passive -> 2 remaining powers (pow2 + cp_pow), total >= available
    assert.equal(summary.powers.available, 2);
    assert.ok(summary.powers.total >= summary.powers.available);
    // pow1 moved into passives
    assert.equal(summary.passives.available, 1);
    assert.ok(summary.passives.total >= summary.passives.available);
    // sp1 locked, cp_sp copied (available immediately) -> available 1, total 2
    assert.equal(summary.specials.available, 1);
    assert.equal(summary.specials.total, 2);
  });
});
