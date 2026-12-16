import { rollDice } from '../rules/diceRoller.js';

/**
 * ============================================================================
 * FUNÇÕES AUXILIARES DE COMBATE (combatHelpers.js)
 * ============================================================================
 */

export function parseDefenseDices(rawValue, fallback = 0) {
  if (typeof rawValue === 'number' && Number.isFinite(rawValue)) {
    return Math.max(0, Math.floor(rawValue));
  }
  const parsed = parseInt(rawValue, 10);
  return Number.isNaN(parsed) ? fallback : Math.max(0, parsed);
}

export function parseAttackDices(rawValue, fallback = 0) {
  if (typeof rawValue === 'number' && Number.isFinite(rawValue)) {
    return Math.max(0, Math.floor(rawValue));
  }
  const trimmed = String(rawValue ?? '').trim();
  if (trimmed === '') return fallback;
  const parsed = parseInt(trimmed, 10);
  return Number.isNaN(parsed) ? fallback : Math.max(0, parsed);
}

/**
 * Gera um array com resultados aleatórios de d6 (crypto.getRandomValues) ordenados do maior para o menor.
 */
export function rollSixSidedDice(count) {
  const safeCount = Math.max(0, Math.min(30, parseInt(count, 10) || 0));
  if (safeCount === 0) return [];
  const rolls = [];
  let remaining = safeCount;
  while (remaining > 0) {
    const batch = Math.min(remaining, 10);
    rolls.push(...rollDice({ sides: 6, count: batch }).rolls);
    remaining -= batch;
  }
  return rolls.sort((a, b) => b - a);
}

export function getWeaponForMode(weapon, combatMode = 'mode1') {
  if (!weapon) return null;
  if (!weapon.modes) return weapon;
  return weapon.modes[combatMode] || weapon.modes.mode1 || weapon;
}

export function applyModeToWeapon(weapon, targetMode = 'mode1') {
  if (!weapon?.modes?.[targetMode]) return weapon;
  const modeData = weapon.modes[targetMode];
  return {
    ...weapon,
    Dices: String(modeData.Dices ?? weapon.Dices ?? '0'),
    LoadTime: String(modeData.LoadTime ?? weapon.LoadTime ?? '0'),
    Damage: String(modeData.Damage ?? weapon.Damage ?? '0'),
    Ambient: modeData.Ambient ?? weapon.Ambient,
    MinimumDistance: modeData.MinimumDistance ?? weapon.MinimumDistance,
    MaximumDistance: modeData.MaximumDistance ?? weapon.MaximumDistance,
    activeMode: targetMode
  };
}

export function calculateCombatRounds(attackerLoadTime, defenderLoadTime) {
  const atkTime = parseInt(attackerLoadTime, 10) || 0;
  const defTime = parseInt(defenderLoadTime, 10) || 0;
  const timeDiff = Math.max(-20, Math.min(20, atkTime - defTime));

  const rounds = [{ round: 1, who_acts: 'attacker', action_type: 'attack' }];

  if (timeDiff < 0) {
    for (let i = 0; i < Math.abs(timeDiff); i++) {
      rounds.push({ round: rounds.length + 1, who_acts: 'attacker', action_type: 'attack' });
    }
  } else if (timeDiff > 0) {
    for (let i = 0; i < timeDiff; i++) {
      rounds.push({ round: rounds.length + 1, who_acts: 'defender', action_type: 'counter' });
    }
  }

  rounds.push({ round: rounds.length + 1, who_acts: 'defender', action_type: 'counter' });
  rounds.push({ round: rounds.length + 1, who_acts: 'attacker', action_type: 'attack' });

  return { totalRounds: rounds.length, rounds };
}

export function extractPlayerWeapons(playerData, combatMode = 'mode1', localization = {}) {
  const weaponsList = [];
  const selections = playerData?.character?.selections || playerData?.selections;
  const actor = playerData?.character?.actor;
  const hasModes = Boolean(actor?.mode1 && actor?.mode2);

  if (!selections) return weaponsList;

  const normalizeItem = (item, category, type) => {
    if (!item || (!item.Name && !item.ID)) return null;

    const originalModes = item.modes;

    const modeLock = item.modeRestriction || item.requiredMode;
    if (modeLock && modeLock !== combatMode) return null;

    let effectiveData = item;
    if (hasModes && originalModes) {
      const modeData = originalModes[combatMode];
      if (!modeData) return null;
      effectiveData = { ...item, ...modeData };
    }

    const itemId = effectiveData.ID || effectiveData.Name;
    const defaultFallback =
      type === 'attack'
        ? localization?.['UI.Combat.AttackFallback'] || 'Ataque'
        : localization?.['UI.Combat.WeaponFallback'] || 'Arma';

    const itemName = effectiveData.Name || localization?.[itemId] || itemId || defaultFallback;

    const normalized = {
      ID: String(effectiveData.ID || effectiveData.Name || ''),
      Name: String(itemName),
      Description:
        typeof effectiveData.Description === 'object'
          ? JSON.stringify(effectiveData.Description)
          : String(effectiveData.Description || ''),
      Dices:
        typeof effectiveData.Dices === 'object'
          ? JSON.stringify(effectiveData.Dices)
          : String(effectiveData.Dices ?? '1'),
      LoadTime: typeof effectiveData.LoadTime === 'object' ? '0' : String(effectiveData.LoadTime ?? '0'),
      Damage: typeof effectiveData.Damage === 'object' ? '0' : String(effectiveData.Damage ?? '0'),
      Effects:
        typeof effectiveData.Effects === 'object'
          ? JSON.stringify(effectiveData.Effects)
          : String(effectiveData.Effects || ''),
      type,
      category,
      modes: originalModes,
      activeMode: hasModes && originalModes ? combatMode : null
    };

    const PROTECTED_KEYS = new Set([
      'ID',
      'Name',
      'Description',
      'Dices',
      'LoadTime',
      'Damage',
      'Effects',
      'modes'
    ]);

    Object.keys(effectiveData).forEach((key) => {
      if (
        !PROTECTED_KEYS.has(key) &&
        (typeof effectiveData[key] !== 'object' || effectiveData[key] === null)
      ) {
        normalized[key] = effectiveData[key];
      }
    });

    return normalized;
  };

  if (Array.isArray(selections.attacks)) {
    selections.attacks.forEach((attack) => {
      const processed = normalizeItem(attack, localization?.['UI.Combat.AttackCategory'] || 'Ataques', 'attack');
      if (processed) weaponsList.push(processed);
    });
  }

  if (Array.isArray(selections.weapons)) {
    selections.weapons.forEach((weapon) => {
      const processed = normalizeItem(weapon, localization?.['UI.Combat.WeaponCategory'] || 'Armas', 'weapon');
      if (processed) weaponsList.push(processed);
    });
  }

  const copycatData = selections.copycatAssignments || playerData?.selections?.copycatAssignments;
  if (copycatData) {
    if (copycatData.attacks) {
      Object.values(copycatData.attacks).forEach((item) => {
        const processed = normalizeItem(
          item,
          localization?.['UI.Combat.CopiedAttacks'] || 'Copiado - Ataques',
          'attack'
        );
        if (processed) weaponsList.push(processed);
      });
    }
    if (copycatData.weapons) {
      Object.values(copycatData.weapons).forEach((item) => {
        const processed = normalizeItem(
          item,
          localization?.['UI.Combat.CopiedWeapons'] || 'Copiado - Armas',
          'weapon'
        );
        if (processed) weaponsList.push(processed);
      });
    }
  }

  return weaponsList;
}
