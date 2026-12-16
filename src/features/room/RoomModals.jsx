import BaseModal from '../../components/BaseModal';
import ConfirmModal from '../../components/ConfirmModal';
import RevivePlayerModal from './RevivePlayerModal';
import RoomQuickGuideModal from './RoomQuickGuideModal';

/**
 * Conjunto de modais operacionais da sala (Guia Rápido, Expulsão, Saída,
 * Eliminação pelo Anfitrião e Ressurreição pelo Anfitrião).
 */
const RoomModals = ({
  showQuickGuide,
  onCloseQuickGuide,
  playerToKick,
  onConfirmKickPlayer,
  onCancelKickPlayer,
  showLeaveConfirm,
  matchStatus,
  isInMatch,
  isAlive,
  onConfirmLeaveRoom,
  onCancelLeaveRoom,
  playerToEliminate,
  players,
  masterElimKillerId,
  onChangeMasterElimKillerId,
  masterElimLoading,
  onConfirmMasterEliminate,
  onCancelMasterEliminate,
  playerToRevive,
  masterReviveHp,
  onChangeMasterReviveHp,
  masterReviveLoading,
  onConfirmMasterRevive,
  onCancelMasterRevive,
  localization = {}
}) => {
  const cancelLabel = localization['UI.Common.Cancel'] || 'Cancelar';

  return (
    <>
      <RoomQuickGuideModal show={showQuickGuide} onClose={onCloseQuickGuide} />

      <ConfirmModal
        show={Boolean(playerToKick)}
        title={`👢 ${localization['UI.Room.KickPlayer'] || 'Expulsar jogador'}`}
        message={playerToKick ? `Tem certeza que deseja expulsar ${playerToKick.name} da sala?` : ''}
        confirmLabel={localization['UI.Room.KickPlayer'] || 'Expulsar'}
        cancelLabel={cancelLabel}
        confirmVariant="danger"
        onConfirm={onConfirmKickPlayer}
        onCancel={onCancelKickPlayer}
      />

      <ConfirmModal
        show={showLeaveConfirm}
        title={`🚪 ${localization['UI.Room.LeaveRoom'] || 'Sair da Sala'}`}
        message={
          matchStatus === 'in_progress' && isInMatch && isAlive
            ? 'Há uma partida em andamento. Tem certeza que deseja sair da sala agora?'
            : 'Tem certeza que deseja sair desta sala?'
        }
        confirmLabel={localization['UI.Room.LeaveRoom'] || 'Sair da Sala'}
        cancelLabel={cancelLabel}
        confirmVariant="danger"
        onConfirm={onConfirmLeaveRoom}
        onCancel={onCancelLeaveRoom}
      />

      <BaseModal
        show={Boolean(playerToEliminate)}
        onClose={() => !masterElimLoading && onCancelMasterEliminate()}
        title="☠️ Eliminar Jogador da Partida"
        subtitle={
          playerToEliminate ? `Marcar ${playerToEliminate.name} como eliminado (ação de Anfitrião)` : ''
        }
        borderVariant="warning"
        maxWidth="460px"
        disableClose={masterElimLoading}
        footer={
          <>
            <button
              type="button"
              className="kod-btn kod-btn-sm kod-btn-secondary px-3"
              disabled={masterElimLoading}
              onClick={onCancelMasterEliminate}
            >
              {cancelLabel}
            </button>
            <button
              type="button"
              className="kod-btn kod-btn-sm kod-btn-danger font-bold px-3"
              disabled={masterElimLoading}
              onClick={onConfirmMasterEliminate}
            >
              {masterElimLoading ? '⏳ Eliminando...' : '☠️ Confirmar Eliminação'}
            </button>
          </>
        }
      >
        <p className="text-sm text-kod-main mb-3">
          Use esta opção caso <strong>{playerToEliminate?.name}</strong> tenha perdido conexão ou saído da
          sala sem declarar eliminação.
        </p>
        <label htmlFor="master-elim-killer" className="block text-xs font-semibold text-kod-main mb-1.5">
          Quem eliminou este jogador? (opcional)
        </label>
        <select
          id="master-elim-killer"
          className="kod-input py-1.5 text-sm"
          value={masterElimKillerId}
          disabled={masterElimLoading}
          onChange={(e) => onChangeMasterElimKillerId(e.target.value)}
        >
          <option value="">🚫 Ninguém / Desconexão</option>
          {players
            .filter((p) => p.in_match === true && p.id !== playerToEliminate?.id)
            .map((p) => (
              <option key={p.id} value={p.id}>
                ⚔️ {p.name}{' '}
                {p.match_character_name || p.character_name
                  ? `(${p.match_character_name || p.character_name})`
                  : ''}
              </option>
            ))}
        </select>
      </BaseModal>

      <RevivePlayerModal
        show={Boolean(playerToRevive)}
        onClose={onCancelMasterRevive}
        onSubmit={onConfirmMasterRevive}
        hpValue={masterReviveHp}
        onHpChange={onChangeMasterReviveHp}
        loading={masterReviveLoading}
        formId="master-revive-form"
        inputId="master-revive-hp"
        title="✨ Ressuscitar Jogador"
        subtitle={
          playerToRevive ? `Trazer ${playerToRevive.name} de volta à partida (ação de Anfitrião)` : ''
        }
        promptContent={
          <p className="text-sm text-kod-main m-0">
            Escolha com quantos pontos de Vida <strong>{playerToRevive?.name}</strong> voltará à partida:
          </p>
        }
        infoText={
          <>
            ℹ️ Quem eliminou este jogador <strong>mantém o abate</strong>. A ordem de eliminação dos demais
            jogadores será ajustada automaticamente.
          </>
        }
        cancelLabel={cancelLabel}
      />
    </>
  );
};

export default RoomModals;
