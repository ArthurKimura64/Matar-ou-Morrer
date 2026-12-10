import { supabase } from '../config/supabaseClient';

const COMBAT_COLUMNS =
  'id, room_id, attacker_id, defender_id, attacker_name, defender_name, attack_data, defender_weapon, allow_counter_attack, allow_opportunity_attacks, opportunity_attacks_used, status, combat_phase, current_round, total_rounds, round_data, combat_group_id, attacker_shared_roll, attacker_defense_dices, defender_defense_dices, created_at, updated_at';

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
    const { data, error } = await supabase
      .from('combat_notifications')
      .select(COMBAT_COLUMNS)
      .eq('room_id', roomId)
      .in('status', ['pending', 'in_progress'])
      .order('created_at', { ascending: true })
      .order('id', { ascending: true });

    if (error) return { success: false, data: [], error: error.message };
    return { success: true, data: data || [] };
  }

  static async startCombat({
    roomId,
    attackerId,
    defenderIds,
    attackData,
    allowCounterAttack = true,
    allowOpportunityAttacks = true
  }) {
    const { data, error } = await supabase.rpc('start_combat', {
      p_room_id: roomId,
      p_attacker_id: attackerId,
      p_defender_ids: defenderIds,
      p_attack_data: attackData,
      p_allow_counter_attack: allowCounterAttack,
      p_allow_opportunity_attacks: allowOpportunityAttacks
    });

    if (error || (data && data.success === false)) {
      return {
        success: false,
        error: data?.error || error?.message || 'Erro ao iniciar combate'
      };
    }
    return { success: true, data };
  }

  static async updateCombatEquipment({ combatId, weapon = null, defenseDices = null }) {
    const { data, error } = await supabase.rpc('update_combat_equipment', {
      p_combat_id: combatId,
      p_weapon: weapon,
      p_defense_dices: defenseDices
    });

    if (error || (data && data.success === false)) {
      return {
        success: false,
        error: data?.error || error?.message || 'Erro ao atualizar equipamento no combate'
      };
    }
    return { success: true, data };
  }

  static async advanceCombatRound(combatId) {
    const { data, error } = await supabase.rpc('advance_combat_round', {
      p_combat_id: combatId
    });

    if (error || (data && data.success === false)) {
      return {
        success: false,
        error: data?.error || error?.message || 'Erro ao avançar rodada'
      };
    }
    return { success: true, data };
  }

  static async manageCombatRounds({
    combatId,
    action,
    whoActs = null,
    fromIndex = null,
    toIndex = null
  }) {
    const { data, error } = await supabase.rpc('manage_combat_rounds', {
      p_combat_id: combatId,
      p_action: action,
      p_who_acts: whoActs,
      p_from_index: fromIndex,
      p_to_index: toIndex
    });

    if (error || (data && data.success === false)) {
      return {
        success: false,
        error: data?.error || error?.message || 'Erro ao gerenciar rodadas'
      };
    }
    return { success: true, data };
  }

  static async swapCombatDefender(combatId, newDefenderId) {
    const { data, error } = await supabase.rpc('swap_combat_defender', {
      p_combat_id: combatId,
      p_new_defender_id: newDefenderId
    });

    if (error || (data && data.success === false)) {
      return {
        success: false,
        error: data?.error || error?.message || 'Erro ao trocar defensor'
      };
    }
    return { success: true, data };
  }

  static async updateCombatRoll({ combatId, roundIndex, isAttacker, roll, total, allowAdjust = false }) {
    const { data, error } = await supabase.rpc('update_combat_roll', {
      p_combat_id: combatId,
      p_round_index: roundIndex,
      p_is_attacker: isAttacker,
      p_roll: roll,
      p_total: total,
      p_allow_adjust: allowAdjust
    });

    if (error || (data && data.success === false)) {
      return {
        success: false,
        error: data?.error || error?.message || 'Erro ao registrar rolagem'
      };
    }
    return { success: true, data };
  }

  static async updateCombatGroupSharedRoll({ combatGroupId, roll, total, allowAdjust = false }) {
    const { data, error } = await supabase.rpc('update_combat_group_shared_roll', {
      p_combat_group_id: combatGroupId,
      p_roll: roll,
      p_total: total,
      p_allow_adjust: allowAdjust
    });

    if (error || (data && data.success === false)) {
      return {
        success: false,
        error: data?.error || error?.message || 'Erro ao registrar rolagem compartilhada'
      };
    }
    return { success: true, data };
  }

  static async confirmDefenseWeapon({ combatId, defenderWeapon, roundData, totalRounds }) {
    const { data, error } = await supabase.rpc('confirm_defense_weapon', {
      p_combat_id: combatId,
      p_defender_weapon: defenderWeapon,
      p_round_data: roundData,
      p_total_rounds: totalRounds
    });

    if (error || (data && data.success === false)) {
      return {
        success: false,
        error: data?.error || error?.message || 'Erro ao confirmar arma de defesa'
      };
    }
    return { success: true, data };
  }

  static async updateCombatGroupPhase(combatGroupId, action) {
    const { data, error } = await supabase.rpc('update_combat_group_phase', {
      p_combat_group_id: combatGroupId,
      p_action: action
    });

    if (error || (data && data.success === false)) {
      return {
        success: false,
        error: data?.error || error?.message || 'Erro ao atualizar fase do combate'
      };
    }
    return { success: true, data };
  }

  static async addOpportunityAttack({ combatId, playerId, playerName, weapon, target }) {
    const { data, error } = await supabase.rpc('add_opportunity_attack', {
      p_combat_id: combatId,
      p_player_id: playerId,
      p_player_name: playerName,
      p_weapon: weapon,
      p_target: target
    });

    if (error || (data && data.success === false)) {
      return {
        success: false,
        error: data?.error || error?.message || 'Não foi possível adicionar ataque de oportunidade'
      };
    }
    return { success: true, data };
  }

  static async cancelCombat({ combatId, combatGroupId = null }) {
    const { data, error } = await supabase.rpc('cancel_combat', {
      p_combat_id: combatGroupId ? null : combatId,
      p_combat_group_id: combatGroupId || null,
      p_player_id: null
    });

    if (error || (data && data.success === false)) {
      return {
        success: false,
        error: data?.error || error?.message || 'Erro ao encerrar combate'
      };
    }
    return { success: true, data };
  }

  static async cancelPlayerCombats(playerId) {
    if (!playerId) return { success: true };
    const { data, error } = await supabase.rpc('cancel_combat', {
      p_combat_id: null,
      p_combat_group_id: null,
      p_player_id: playerId
    });

    if (error || (data && data.success === false)) {
      return {
        success: false,
        error: data?.error || error?.message || 'Erro ao cancelar combates do jogador'
      };
    }
    return { success: true, data };
  }
}