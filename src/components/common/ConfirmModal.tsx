import { translateMessage } from '../../i18n/translateMessage.ts';
import { useI18n } from '../../i18n/useI18n.ts';
import { useRef, useState } from 'react';
import { useFocusTrap } from '../../utils/useFocusTrap.ts';
import { CloseIcon, AlertTriangleIcon } from './Icons.tsx';

interface ConfirmModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => boolean | void;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'danger' | 'warning' | 'primary';
}

export function ConfirmModal({
  isOpen,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  variant = 'danger',
}: ConfirmModalProps) {
  const { t } = useI18n();
  const containerRef = useRef<HTMLDivElement>(null);
  const cancelBtnRef = useRef<HTMLButtonElement>(null);
  const [confirmError, setConfirmError] = useState('');

  const handleClose = () => {
    setConfirmError('');
    onClose();
  };

  useFocusTrap(containerRef, {
    isOpen,
    onClose: handleClose,
    initialFocusRef: cancelBtnRef,
  });

  if (!isOpen) return null;

  return (
    <div className="modal-backdrop" onClick={handleClose} role="presentation">
      <div
        ref={containerRef}
        className="modal-container modal-container--sm"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-modal-title"
        aria-describedby="confirm-modal-desc"
      >
        <div className="modal-header">
          <div className="confirm-modal-header-group">
            <div className={`confirm-modal-icon confirm-modal-icon--${variant}`}>
              <AlertTriangleIcon size={20} />
            </div>
            <h2 id="confirm-modal-title" className={`modal-title ${variant === 'danger' ? 'text-rose' : ''}`}>
              {title}
            </h2>
          </div>
          <button
            type="button"
            className="modal-close-btn"
            onClick={handleClose}
            aria-label={t('confirmModal.closeConfirmationDialog')}
          >
            <CloseIcon size={18} />
          </button>
        </div>

        <p id="confirm-modal-desc" className="modal-body-text">
          {description}
        </p>
        {confirmError && <p className="form-error-msg" role="alert">{translateMessage(t, confirmError)}</p>}

        <div className="modal-actions">
          <button
            ref={cancelBtnRef}
            type="button"
            className="btn btn--outline"
            onClick={handleClose}
          >
            {translateMessage(t, cancelLabel)}
          </button>
          <button
            type="button"
            className={`btn btn--primary ${variant === 'danger' ? 'btn--danger' : ''}`}
            onClick={() => {
              if (onConfirm() !== false) handleClose();
              else setConfirmError('Unable to complete this change. Resolve the storage issue and try again.');
            }}
          >
            {translateMessage(t, confirmLabel)}
          </button>
        </div>
      </div>
    </div>
  );
}

