import BaseModal from '../../components/BaseModal';

/**
 * Modais de moderação e edição do painel administrativo de usuários:
 * - Banir usuário
 * - Mudar senha
 * - Editar participação individual em partida
 */
const AdminUserModals = ({
  savingAction = false,
  banTarget = null,
  banReason = '',
  onChangeBanReason,
  onCloseBan,
  onConfirmBan,
  passTarget = null,
  newPassword = '',
  onChangeNewPassword,
  onClosePassword,
  onConfirmPassword,
  editMatch = null,
  characterNames = [],
  onChangeEditMatch,
  onCloseEditMatch,
  onSaveEditMatch
}) => {
  return (
    <>
      {/* Modal: Banir */}
      <BaseModal
        show={Boolean(banTarget)}
        onClose={() => !savingAction && onCloseBan()}
        title="🚫 Banir Usuário"
        borderVariant="danger"
        disableClose={savingAction}
        footer={
          <>
            <button
              type="button"
              className="kod-btn kod-btn-sm kod-btn-secondary"
              disabled={savingAction}
              onClick={onCloseBan}
            >
              Cancelar
            </button>
            <button
              type="submit"
              form="admin-ban-user-form"
              className="kod-btn kod-btn-sm kod-btn-danger font-bold"
              disabled={savingAction}
            >
              {savingAction ? '⏳ Banindo...' : 'Banir'}
            </button>
          </>
        }
      >
        <form
          id="admin-ban-user-form"
          onSubmit={(e) => {
            e.preventDefault();
            onConfirmBan();
          }}
        >
          <p className="text-sm text-kod-main mb-3">
            Banir <strong>{banTarget?.name}</strong>?
          </p>
          <label htmlFor="admin-ban-reason" className="block text-xs font-semibold text-kod-main mb-1">
            Motivo:
          </label>
          <textarea
            id="admin-ban-reason"
            className="kod-input text-sm"
            rows={3}
            value={banReason}
            onChange={(e) => onChangeBanReason(e.target.value)}
          />
        </form>
      </BaseModal>

      {/* Modal: Mudar Senha */}
      <BaseModal
        show={Boolean(passTarget)}
        onClose={() => !savingAction && onClosePassword()}
        title="🔑 Mudar Senha"
        borderVariant="primary"
        disableClose={savingAction}
        footer={
          <>
            <button
              type="button"
              className="kod-btn kod-btn-sm kod-btn-secondary"
              disabled={savingAction}
              onClick={onClosePassword}
            >
              Cancelar
            </button>
            <button
              type="submit"
              form="admin-change-password-form"
              className="kod-btn kod-btn-sm kod-btn-primary font-bold"
              disabled={savingAction}
            >
              {savingAction ? '⏳ Alterando...' : 'Alterar Senha'}
            </button>
          </>
        }
      >
        <form
          id="admin-change-password-form"
          onSubmit={(e) => {
            e.preventDefault();
            onConfirmPassword();
          }}
        >
          <label htmlFor="admin-new-password" className="block text-sm text-kod-main mb-2">
            Nova senha para <strong>{passTarget?.name}</strong>:
          </label>
          <input
            id="admin-new-password"
            type="password"
            autoComplete="new-password"
            className="kod-input text-sm"
            placeholder="Mínimo 6 caracteres"
            value={newPassword}
            onChange={(e) => onChangeNewPassword(e.target.value)}
            minLength={6}
            required
          />
        </form>
      </BaseModal>

      {/* Modal: Editar Participação Individual */}
      <BaseModal
        show={Boolean(editMatch)}
        onClose={() => !savingAction && onCloseEditMatch()}
        title="✏️ Editar Participação na Partida"
        borderVariant="primary"
        size="lg"
        disableClose={savingAction}
        footer={
          <>
            <button
              type="button"
              className="kod-btn kod-btn-sm kod-btn-secondary"
              disabled={savingAction}
              onClick={onCloseEditMatch}
            >
              Cancelar
            </button>
            <button
              type="submit"
              form="admin-edit-match-form"
              className="kod-btn kod-btn-sm kod-btn-primary font-bold"
              disabled={savingAction}
            >
              {savingAction ? '⏳ Salvando...' : '💾 Salvar e Recalcular'}
            </button>
          </>
        }
      >
        {editMatch && (
          <form
            id="admin-edit-match-form"
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              onSaveEditMatch();
            }}
          >
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              <div>
                <label htmlFor="admin-edit-room-name" className="block text-xs text-kod-main mb-1">
                  Nome da Sala
                </label>
                <input
                  id="admin-edit-room-name"
                  type="text"
                  className="kod-input py-1.5 text-sm"
                  value={editMatch.room_name}
                  onChange={(e) => onChangeEditMatch((m) => ({ ...m, room_name: e.target.value }))}
                />
              </div>
              <div>
                <label htmlFor="admin-edit-character" className="block text-xs text-kod-main mb-1">
                  Personagem
                </label>
                <select
                  id="admin-edit-character"
                  className="kod-input py-1.5 text-sm"
                  value={editMatch.character_name}
                  onChange={(e) => onChangeEditMatch((m) => ({ ...m, character_name: e.target.value }))}
                >
                  <option value="">— Selecionar —</option>
                  {characterNames.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                  {editMatch.character_name && !characterNames.includes(editMatch.character_name) && (
                    <option value={editMatch.character_name}>{editMatch.character_name}</option>
                  )}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label htmlFor="admin-edit-elim-order" className="block text-xs text-kod-main mb-1">
                  Ordem de Eliminação
                </label>
                <input
                  id="admin-edit-elim-order"
                  type="number"
                  className="kod-input py-1.5 text-sm"
                  min={1}
                  disabled={editMatch.is_winner}
                  value={editMatch.is_winner ? '' : editMatch.elimination_order}
                  onChange={(e) => onChangeEditMatch((m) => ({ ...m, elimination_order: e.target.value }))}
                />
              </div>
              <div>
                <label htmlFor="admin-edit-killed-by" className="block text-xs text-kod-main mb-1">
                  Eliminado por
                </label>
                <input
                  id="admin-edit-killed-by"
                  type="text"
                  className="kod-input py-1.5 text-sm"
                  disabled={editMatch.is_winner}
                  value={editMatch.is_winner ? '' : editMatch.killed_by_player_name}
                  onChange={(e) => onChangeEditMatch((m) => ({ ...m, killed_by_player_name: e.target.value }))}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
              <div>
                <label htmlFor="admin-edit-total-players" className="block text-xs text-kod-main mb-1">
                  Jogadores
                </label>
                <input
                  id="admin-edit-total-players"
                  type="number"
                  className="kod-input py-1.5 text-sm"
                  min={1}
                  max={30}
                  value={editMatch.total_players}
                  onChange={(e) => onChangeEditMatch((m) => ({ ...m, total_players: e.target.value }))}
                />
              </div>
              <div>
                <label htmlFor="admin-edit-survival-pts" className="block text-xs text-kod-main mb-1">
                  Pts Sobrev.
                </label>
                <input
                  id="admin-edit-survival-pts"
                  type="number"
                  className="kod-input py-1.5 text-sm"
                  min={0}
                  value={editMatch.survival_points}
                  onChange={(e) => onChangeEditMatch((m) => ({ ...m, survival_points: e.target.value }))}
                />
              </div>
              <div>
                <label htmlFor="admin-edit-kills" className="block text-xs text-kod-main mb-1">
                  Kills
                </label>
                <input
                  id="admin-edit-kills"
                  type="number"
                  className="kod-input py-1.5 text-sm"
                  min={0}
                  value={editMatch.eliminations_made}
                  onChange={(e) => onChangeEditMatch((m) => ({ ...m, eliminations_made: e.target.value }))}
                />
              </div>
              <div>
                <label htmlFor="admin-edit-ended-at" className="block text-xs text-kod-main mb-1">
                  Data
                </label>
                <input
                  id="admin-edit-ended-at"
                  type="datetime-local"
                  className="kod-input py-1.5 text-xs"
                  value={editMatch.ended_at}
                  onChange={(e) => onChangeEditMatch((m) => ({ ...m, ended_at: e.target.value }))}
                />
              </div>
            </div>

            <label className="inline-flex items-center gap-2 text-xs font-bold text-white cursor-pointer pt-1">
              <input
                id="admin-edit-match-winner"
                type="checkbox"
                className="w-4 h-4 accent-kod-success"
                checked={editMatch.is_winner}
                onChange={(e) => onChangeEditMatch((m) => ({ ...m, is_winner: e.target.checked }))}
              />
              <span>🏆 Vencedor da Partida</span>
            </label>
          </form>
        )}
      </BaseModal>
    </>
  );
};

export default AdminUserModals;
