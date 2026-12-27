import React from 'react';
import Dialog from './Dialog';

interface AppModalProps {
  open: boolean;
  title: string;
  children: React.ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
  confirmClassName?: string;
  // Optional third action, rendered between Cancel and Confirm.
  extraLabel?: string;
  extraClassName?: string;
  onExtra?: () => void;
}

function AppModal({
  open,
  title,
  children,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  onConfirm,
  onCancel,
  confirmClassName = 'btn-success',
  extraLabel = undefined,
  extraClassName = 'btn-danger',
  onExtra = undefined,
}: AppModalProps) {
  if (!open) return null;

  return (
    <Dialog title={title} onClose={onCancel}>
      <div className="dialog-body dialog-body--message">{children}</div>
      <div className="dialog-foot">
        <button type="button" className="btn-outline" onClick={onCancel}>
          {cancelLabel}
        </button>
        {extraLabel && onExtra && (
          <button type="button" className={extraClassName} onClick={onExtra}>
            {extraLabel}
          </button>
        )}
        <button type="button" className={confirmClassName} onClick={onConfirm}>
          {confirmLabel}
        </button>
      </div>
    </Dialog>
  );
}

export default AppModal;
