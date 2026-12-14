import React from 'react';

const ViewLoader = ({ label = 'Carregando...' }) => (
  <div
    className="flex flex-col items-center justify-center py-12 text-kod-muted min-h-[240px]"
    role="status"
    aria-live="polite"
  >
    <span className="kod-spinner text-kod-info mb-2" aria-hidden="true" />
    <small className="text-xs">{label}</small>
  </div>
);

export default ViewLoader;