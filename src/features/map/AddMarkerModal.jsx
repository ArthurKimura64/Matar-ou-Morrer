import BaseModal from '../../components/BaseModal';
import { MARKER_PRESETS, PLAYER_COLORS } from './mapMath';

/**
 * Modal de criação de marcador extra no mapa da sala (criaturas, ilusões, torretas, bombas, portais).
 */
const AddMarkerModal = ({
  show,
  onClose,
  onSubmit,
  markerIcon,
  onChangeIcon,
  markerLabel,
  onChangeLabel,
  markerColor,
  onChangeColor
}) => {
  return (
    <BaseModal
      show={show}
      onClose={onClose}
      title="📍 Novo Marcador no Mapa"
      subtitle="Use para monstros, ilusões, torretas, bombas ou portais"
      borderVariant="success"
      maxWidth="420px"
      footer={
        <>
          <button type="button" className="kod-btn kod-btn-sm kod-btn-secondary" onClick={onClose}>
            Cancelar
          </button>
          <button
            type="submit"
            form="add-map-marker-form"
            className="kod-btn kod-btn-sm kod-btn-success font-bold px-3"
          >
            ➕ Adicionar
          </button>
        </>
      }
    >
      <form id="add-map-marker-form" onSubmit={onSubmit} className="space-y-4">
        <div>
          <span className="block text-xs font-semibold text-kod-main mb-1.5">Atalhos rápidos</span>
          <div className="flex flex-wrap gap-1.5">
            {MARKER_PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                className="kod-btn kod-btn-sm kod-btn-outline text-xs"
                onClick={() => {
                  onChangeIcon(preset.icon);
                  onChangeLabel(preset.label);
                  onChangeColor(preset.color);
                }}
              >
                {preset.icon} {preset.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-4 gap-2">
          <div>
            <label htmlFor="marker-icon-input" className="block text-xs font-semibold text-kod-main mb-1">
              Ícone
            </label>
            <input
              id="marker-icon-input"
              type="text"
              className="kod-input py-1.5 text-center"
              value={markerIcon}
              onChange={(e) => onChangeIcon(e.target.value)}
              maxLength={4}
            />
          </div>
          <div className="col-span-3">
            <label htmlFor="marker-label-input" className="block text-xs font-semibold text-kod-main mb-1">
              Nome do Marcador
            </label>
            <input
              id="marker-label-input"
              type="text"
              className="kod-input py-1.5"
              value={markerLabel}
              onChange={(e) => onChangeLabel(e.target.value)}
              placeholder="Ex: Zumbi 1, Torreta..."
              maxLength={30}
              required
            />
          </div>
        </div>

        <div>
          <span className="block text-xs font-semibold text-kod-main mb-1.5">Cor</span>
          <div className="flex flex-wrap gap-2">
            {PLAYER_COLORS.slice(0, 8).map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => onChangeColor(c)}
                aria-label={`Cor ${c}`}
                aria-pressed={markerColor === c}
                className="w-7 h-7 rounded-full cursor-pointer transition-transform hover:scale-105"
                style={{
                  backgroundColor: c,
                  border: markerColor === c ? '3px solid #ffffff' : '1px solid rgba(255,255,255,0.3)'
                }}
              />
            ))}
          </div>
        </div>
      </form>
    </BaseModal>
  );
};

export default AddMarkerModal;
