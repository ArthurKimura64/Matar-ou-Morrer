
const ViewLoader = ({ label = 'Carregando...' }) => (
  <div
    className="flex flex-col items-center justify-center py-12 text-kod-muted min-h-60"
    role="status"
    aria-live="polite"
  >
    <span className="kod-spinner text-kod-info mb-2" aria-hidden="true" />
    <small className="text-xs">{label}</small>
  </div>
);

export default ViewLoader;