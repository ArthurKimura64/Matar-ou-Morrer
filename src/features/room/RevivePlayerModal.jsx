import BaseModal from '../../components/BaseModal';

const HP_PRESETS = [5, 15, 20, 40];

/**
 * Modal compartilhado para ressurreição de jogador (próprio jogador na MatchBar
 * ou ação do Anfitrião pelo painel da sala).
 */
const RevivePlayerModal = ({
  show,
  onClose,
  onSubmit,
  hpValue,
  onHpChange,
  loading = false,
  formId = 'revive-player-form',
  inputId = 'revive-player-hp',
  title = '✨ Ressuscitar na Partida',
  subtitle = 'Informe com quantos pontos de Vida seu personagem retorna',
  promptContent = null,
  infoText = null,
  cancelLabel = 'Cancelar'
}) => {
  return (
    <BaseModal
      show={show}
      onClose={() => !loading && onClose?.()}
      title={title}
      subtitle={subtitle}
      borderVariant="success"
      maxWidth="440px"
      disableClose={loading}
      footer={
        <>
          <button
            type="button"
            className="kod-btn kod-btn-sm kod-btn-secondary px-3"
            disabled={loading}
            onClick={() => onClose?.()}
          >
            {cancelLabel}
          </button>
          <button
            type="submit"
            form={formId}
            className="kod-btn kod-btn-sm kod-btn-success font-bold px-4"
            disabled={loading}
          >
            {loading ? '⏳ Ressuscitando...' : '✨ Confirmar Ressurreição'}
          </button>
        </>
      }
    >
      <form id={formId} onSubmit={onSubmit} className="space-y-4">
        {promptContent}

        <div>
          <span className="block text-xs font-semibold text-kod-main mb-1.5">Atalhos rápidos de Vida</span>
          <div className="grid grid-cols-4 gap-2">
            {HP_PRESETS.map((preset) => {
              const isSelected = Number(hpValue) === preset;
              return (
                <button
                  key={preset}
                  type="button"
                  disabled={loading}
                  aria-pressed={isSelected}
                  className={`kod-btn kod-btn-sm font-bold ${
                    isSelected ? 'kod-btn-success' : 'kod-btn-secondary'
                  }`}
                  onClick={() => onHpChange?.(preset)}
                >
                  ❤️ {preset}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label htmlFor={inputId} className="block text-xs font-semibold text-kod-main mb-1">
            Vida ao ressuscitar
          </label>
          <input
            id={inputId}
            type="number"
            className="kod-input font-bold text-center"
            min={1}
            max={999}
            value={hpValue}
            disabled={loading}
            onChange={(e) => onHpChange?.(e.target.value)}
            required
          />
        </div>

        <div className="rounded-kod-btn border border-kod-info/40 bg-kod-info/10 px-3 py-2 text-xs text-kod-main leading-relaxed">
          {infoText || (
            <>
              ℹ️ Quem te eliminou <strong>mantém o abate</strong>. Você voltará à fila de turnos e seu pino no
              mapa será reativado.
            </>
          )}
        </div>
      </form>
    </BaseModal>
  );
};

export default RevivePlayerModal;
