import { useCallback, useEffect, useRef, useState } from 'react';
import AppModal from './AppModal';
import {
  registerConfirmHandler,
  type ConfirmChoice,
  type ConfirmRequest,
} from '../../utils/confirmController';
import { say } from '../../../shared/i18n';

// Renders confirmation dialogs requested via `confirmAction(...)`. Only one
// dialog is shown at a time; concurrent requests resolve to `false`.
//
// The dialog chrome (overlay, focus trap, Escape handling, backdrop dismiss)
// lives in the shared <AppModal />; this host only owns the imperative bridge
// (the pending resolver and single-instance guard).
export default function ConfirmDialogHost() {
  const [request, setRequest] = useState<ConfirmRequest | null>(null);
  const resolverRef = useRef<((value: ConfirmChoice) => void) | null>(null);

  const close = useCallback((value: ConfirmChoice) => {
    const resolve = resolverRef.current;
    resolverRef.current = null;
    setRequest(null);
    if (resolve) {
      resolve(value);
    }
  }, []);

  useEffect(() => {
    const handler = (incoming: ConfirmRequest) =>
      new Promise<ConfirmChoice>((resolve) => {
        // A second request while one is open is rejected rather than queued.
        if (resolverRef.current) {
          resolve('cancel');
          return;
        }
        resolverRef.current = resolve;
        setRequest(incoming);
      });

    return registerConfirmHandler(handler);
  }, []);

  if (!request) {
    return null;
  }

  const {
    title = 'Please confirm',
    body = 'Are you sure you want to continue?',
    confirmLabel = 'Confirm',
    cancelLabel = 'Cancel',
    confirmClassName = 'btn-danger',
    extraLabel,
    extraClassName,
  } = request;

  return (
    <AppModal
      open
      title={say(title)}
      confirmLabel={say(confirmLabel)}
      cancelLabel={say(cancelLabel)}
      confirmClassName={confirmClassName}
      extraLabel={extraLabel && say(extraLabel)}
      extraClassName={extraClassName}
      onConfirm={() => close('confirm')}
      onCancel={() => close('cancel')}
      onExtra={extraLabel ? () => close('extra') : undefined}
    >
      {typeof body === 'string' ? say(body) : body}
    </AppModal>
  );
}
