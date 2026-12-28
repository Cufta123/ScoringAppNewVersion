import React from 'react';
import Dialog from './Dialog';
import { t } from '../../../shared/i18n';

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
  // At the other end of the row, away from the button most people press: what
  // throws something away (by default), or what is only offered beside.
  extraApart?: boolean;
}

function AppModal({
  open,
  title,
  children,
  confirmLabel = t('Confirm'),
  cancelLabel = t('Cancel'),
  onConfirm,
  onCancel,
  confirmClassName = 'btn-success',
  extraLabel = undefined,
  extraClassName = 'btn-danger',
  onExtra = undefined,
  extraApart = extraClassName === 'btn-danger',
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
          <button
            type="button"
            className={`${extraClassName}${extraApart ? ' dialog-foot-apart' : ''}`}
            onClick={onExtra}
          >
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
