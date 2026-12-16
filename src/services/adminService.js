import { supabase } from "../config/supabaseClient"

async function getAccessToken() {
  const {
    data: { session }
  } = await supabase.auth.getSession()
  if (!session?.access_token) {
    throw new Error("Sessão expirada. Faça login novamente.")
  }
  return session.access_token
}

async function callAdminApi(endpoint, payload, retryOnAuth = true) {
  const token = await getAccessToken();
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`
    },
    body: JSON.stringify(payload)
  });

  if (res.status === 401 && retryOnAuth) {
    try {
      const { error: refreshErr } = await supabase.auth.refreshSession();
      if (!refreshErr) {
        return callAdminApi(endpoint, payload, false);
      }
    } catch {
      // Segue para erro padrão de autenticação abaixo
    }
  }

  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    throw new Error(
      "Rota /api indisponível neste servidor local. Rode com 'npm run dev' (Vite) ou teste na Vercel."
    );
  }

  let data = null;
  try {
    data = await res.json();
  } catch {
    throw new Error('Resposta inválida do servidor administrativo');
  }

  if (!res.ok) {
    throw new Error(data?.error || 'Erro ao processar requisição administrativa');
  }
  return data;
}

async function callRpc(name, params = undefined) {
  const { data, error } = params ? await supabase.rpc(name, params) : await supabase.rpc(name);
  if (error) throw new Error(error.message || `Erro ao executar ${name}`);
  if (data && typeof data === 'object' && data.success === false) {
    throw new Error(data.error || `Falha ao executar ${name}`);
  }
  return data;
}

export function formatAdminDate(isoString) {
  if (!isoString) return "—"
  try {
    return new Date(isoString).toLocaleString("pt-BR")
  } catch {
    return "—"
  }
}

export function toDatetimeLocalValue(isoString) {
  const d = isoString ? new Date(isoString) : new Date()
  if (Number.isNaN(d.getTime())) return ""
  const offsetMs = d.getTimezoneOffset() * 60000
  return new Date(d.getTime() - offsetMs).toISOString().slice(0, 16)
}

export const adminService = {
  // Dashboard & Configurações
  getDashboard: () => callRpc("admin_get_dashboard"),
  getSetting: (key) => callRpc("get_app_setting", { p_key: key }),
  updateSetting: (key, value) => callRpc("admin_update_setting", { p_key: key, p_value: value }),

  // Usuários
  listUsers: ({ search = null, bannedOnly = false, limit = 200, offset = 0 } = {}) =>
    callRpc("admin_list_users", {
      p_search: search || null,
      p_banned_only: bannedOnly,
      p_limit: limit,
      p_offset: offset
    }),
  getUserDetails: (userId) => callRpc("admin_get_user_details", { p_user_id: userId }),
  createUser: ({ displayName, email, password }) =>
    callAdminApi("/api/admin/create-user", { displayName, email, password }),
  changeUserPassword: ({ userId, newPassword }) =>
    callAdminApi("/api/admin/change-password", { userId, newPassword }),
  deleteUser: (userId) => callAdminApi("/api/admin/delete-user", { userId }),
  banUser: (userId, reason) =>
    callRpc("admin_ban_user", { p_user_id: userId, p_reason: reason || "Violação das regras" }),
  unbanUser: (userId) => callRpc("admin_unban_user", { p_user_id: userId }),
  resetUserStats: (userId) => callRpc("admin_reset_user_stats", { p_user_id: userId }),
  recalculateUserStats: (userId) => callRpc("admin_recalculate_user_stats", { p_user_id: userId }),
  updateUserStats: (params) => callRpc("admin_update_user_stats", params),
  updateUserProfile: (userId, displayName) =>
    callRpc("admin_update_user_profile", { p_user_id: userId, p_display_name: displayName }),

  // Salas
  listRooms: ({ includeInactive = false, limit = 100, offset = 0 } = {}) =>
    callRpc("admin_list_rooms", {
      p_include_inactive: includeInactive,
      p_limit: limit,
      p_offset: offset
    }),
  getRoomDetail: (roomId) => callRpc("admin_get_room_detail", { p_room_id: roomId }),
  setRoomMaster: (roomId, playerId) =>
    callRpc("admin_set_room_master", { p_room_id: roomId, p_player_id: playerId }),
  kickFromRoom: (roomId, playerId) =>
    callRpc("admin_kick_from_room", { p_player_id: playerId, p_room_id: roomId }),
  clearRoomCombats: (roomId) => callRpc("admin_clear_room_combats", { p_room_id: roomId }),
  forceEndMatch: (roomId) => callRpc("admin_force_end_match", { p_room_id: roomId }),
  deleteRoom: (roomId) => callRpc("admin_delete_room", { p_room_id: roomId }),

  // Partidas
  getMatchHistory: ({ roomId = null, limit = 100, offset = 0 } = {}) =>
    callRpc("admin_get_match_history", { p_room_id: roomId, p_limit: limit, p_offset: offset }),
  createMatch: (params) => callRpc("admin_create_match", params),
  updateMatchParticipant: (params) => callRpc("admin_update_match_participant", params),
  deleteMatchParticipant: (matchId, userId) =>
    callRpc("admin_delete_match_participant", { p_match_id: matchId, p_user_id: userId }),
  deleteMatch: (matchId) => callRpc("admin_delete_match", { p_match_id: matchId }),
  saveFullMatch: (params) => callRpc("admin_save_full_match", params),
  repairAndLinkMatches: () => callRpc("admin_repair_and_link_matches"),
  autoMergeMatches: (dryRun = true) => callRpc("admin_auto_merge_matches", { p_dry_run: dryRun }),

  // Auditoria & Ferramentas
  getAuditLog: ({ limit = 30, offset = 0 } = {}) =>
    callRpc("admin_get_audit_log", { p_limit: limit, p_offset: offset }),
  cleanupInactiveData: () => callRpc("cleanup_inactive_data"),
  autoEndStaleMatches: () => callRpc("auto_end_stale_matches"),
  testCleanupSystem: () => callRpc("test_cleanup_system"),
  debugRoomCleanup: () => callRpc("debug_room_cleanup")
}