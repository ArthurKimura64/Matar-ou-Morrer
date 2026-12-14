import React from 'react';
import BaseModal from './BaseModal';

const CONFIRM_BTN_CLASSES = {
  primary: 'kod-btn-primary',
  success: 'kod-btn-success',
  danger: 'kod-btn-danger',
  warning: 'kod-btn-warning',
  info: 'kod-btn-info',
  secondary: 'kod-btn-secondary'
};

const ConfirmModal = ({
  show,
  title = 'Confirmar ação',
  message = '',
  confirmLabel = 'Confirmar',
  cancelLabel = 'Cancelar',
  confirmVariant = 'danger',
  onConfirm,
  onCancel
}) => (
  <BaseModal
    show={show}
    onClose={onCancel}
    title={title}
    borderVariant={confirmVariant}
    footer={
      <>
        <button type="button" className="kod-btn kod-btn-sm kod-btn-secondary px-3" onClick={onCancel}>
          {cancelLabel}
        </button>
        <button
          type="button"
          className={`kod-btn kod-btn-sm font-bold px-3 ${CONFIRM_BTN_CLASSES[confirmVariant] || 'kod-btn-danger'}`}
          onClick={onConfirm}
        >
          {confirmLabel}
        </button>
      </>
    }
  >
    <p className="text-sm text-kod-main m-0 leading-relaxed">{message}</p>
  </BaseModal>
);

export default ConfirmModal;