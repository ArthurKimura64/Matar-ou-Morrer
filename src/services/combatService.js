import { supabase } from '../config/supabaseClient';

const COMBAT_COLUMNS =
  'id, room_id, attacker_id, defender_id, attacker_name, defender_name, attack_data, defender_weapon, allow_counter_attack, allow_opportunity_attacks, opportunity_attacks_used, status, combat_phase, current_round, total_rounds, round_data, combat_group_id, attacker_shared_roll, attacker_defense_dices, defender_defense_dices, created_at, updated_at';

function withCombatTimeout(promise, timeoutMs = 12000) {
  let timerId;
  const timeoutPromise = new Promise((_, reject) => {
    timerId = setTimeout(() => {
      reject(new Error('A ação de combate demorou demais para responder. Tente novamente.'));
    }, timeoutMs);
  });
  return Promise.race([promise, timeoutPromise]).finally(() => clearTimeout(timerId));
}

async function runCombatRpc(rpcName, params, fallbackError) {
  try {
    const { data, error } = await withCombatTimeout(supabase.rpc(rpcName, params));
    if (error || (data && data.success === false)) {
      return {
        success: false,
        error: data?.error || error?.message || fallbackError
      };
    }
    return { success: true, data };
  } catch (err) {
    console.error(`Erro em CombatService.${rpcName}:`, err);
    return {
      success: false,
      error: err?.message || fallbackError
    };
  }
}

/**
 * ============================================================================
 * SERVIÇO DE COMBATE (combatService.js)
 * ============================================================================
 * Centraliza todas as leituras e RPCs blindadas da tabela `combat_notifications`.
 * Nenhuma escrita direta via .update() é feita pelo cliente.
 * ============================================================================
 */
export class CombatService {
  static async getActiveCombats(roomId) {
    try {
      const { data, error } = await supabase
        .from('combat_notifications')
        .select(COMBAT_COLUMNS)
        .eq('room_id', roomId)
        .in('status', ['pending', 'in_progress'])
        .order('created_at', { ascending: true })
        .order('id', { ascending: true });

      if (error) return { success: false, data: [], error: error.message };
      return { success: true, data: data || [] };
    } catch (err) {
      console.error('Erro ao carregar combates ativos:', err);
      return { success: false, data: [], error: err?.message || 'Erro ao carregar combates ativos' };
    }
  }

  static startCombat({
    roomId,
    attackerId,
    defenderIds,
    attackData,
    allowCounterAttack = true,
    allowOpportunityAttacks = true
  }) {
    return runCombatRpc(
      'start_combat',
      {
        p_room_id: roomId,
        p_attacker_id: attackerId,
        p_defender_ids: defenderIds,
        p_attack_data: attackData,
        p_allow_counter_attack: allowCounterAttack,
        p_allow_opportunity_attacks: allowOpportunityAttacks
      },
      'Erro ao iniciar combate'
    );
  }

  static updateCombatEquipment({ combatId, weapon = null, defenseDices = null }) {
    return runCombatRpc(
      'update_combat_equipment',
      {
        p_combat_id: combatId,
        p_weapon: weapon,
        p_defense_dices: defenseDices
      },
      'Erro ao atualizar equipamento no combate'
    );
  }

  static advanceCombatRound(combatId) {
    return runCombatRpc('advance_combat_round', { p_combat_id: combatId }, 'Erro ao avançar rodada');
  }

  static manageCombatRounds({ combatId, action, whoActs = null, fromIndex = null, toIndex = null }) {
    return runCombatRpc(
      'manage_combat_rounds',
      {
        p_combat_id: combatId,
        p_action: action,
        p_who_acts: whoActs,
        p_from_index: fromIndex,
        p_to_index: toIndex
      },
      'Erro ao gerenciar rodadas'
    );
  }

  static swapCombatDefender(combatId, newDefenderId) {
    return runCombatRpc(
      'swap_combat_defender',
      {
        p_combat_id: combatId,
        p_new_defender_id: newDefenderId
      },
      'Erro ao trocar defensor'
    );
  }

  static updateCombatRoll({ combatId, roundIndex, isAttacker, roll, total, allowAdjust = false }) {
    return runCombatRpc(
      'update_combat_roll',
      {
        p_combat_id: combatId,
        p_round_index: roundIndex,
        p_is_attacker: isAttacker,
        p_roll: roll,
        p_total: total,
        p_allow_adjust: allowAdjust
      },
      'Erro ao registrar rolagem'
    );
  }

  static updateCombatGroupSharedRoll({ combatGroupId, roll, total, allowAdjust = false }) {
    return runCombatRpc(
      'update_combat_group_shared_roll',
      {
        p_combat_group_id: combatGroupId,
        p_roll: roll,
        p_total: total,
        p_allow_adjust: allowAdjust
      },
      'Erro ao registrar rolagem compartilhada'
    );
  }

  static confirmDefenseWeapon({ combatId, defenderWeapon, roundData, totalRounds }) {
    return runCombatRpc(
      'confirm_defense_weapon',
      {
        p_combat_id: combatId,
        p_defender_weapon: defenderWeapon,
        p_round_data: roundData,
        p_total_rounds: totalRounds
      },
      'Erro ao confirmar arma de defesa'
    );
  }

  static updateCombatGroupPhase(combatGroupId, action) {
    return runCombatRpc(
      'update_combat_group_phase',
      {
        p_combat_group_id: combatGroupId,
        p_action: action
      },
      'Erro ao atualizar fase do combate'
    );
  }

  static addOpportunityAttack({ combatId, playerId, playerName, weapon, target }) {
    return runCombatRpc(
      'add_opportunity_attack',
      {
        p_combat_id: combatId,
        p_player_id: playerId,
        p_player_name: playerName,
        p_weapon: weapon,
        p_target: target
      },
      'Não foi possível adicionar ataque de oportunidade'
    );
  }

  static cancelCombat({ combatId, combatGroupId = null }) {
    return runCombatRpc(
      'cancel_combat',
      {
        p_combat_id: combatGroupId ? null : combatId,
        p_combat_group_id: combatGroupId || null,
        p_player_id: null
      },
      'Erro ao encerrar combate'
    );
  }

  static async cancelPlayerCombats(playerId) {
    if (!playerId) return { success: true };
    return runCombatRpc(
      'cancel_combat',
      {
        p_combat_id: null,
        p_combat_group_id: null,
        p_player_id: playerId
      },
      'Erro ao cancelar combates do jogador'
    );
  }
}
