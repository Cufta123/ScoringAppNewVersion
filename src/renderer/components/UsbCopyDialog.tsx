import Dialog from './shared/Dialog';
import useUsbCopy from '../hooks/useUsbCopy';
import {
  USB_PROBLEM_TEXT,
  USB_RESULTS_SAFE,
  lastUsbCopy,
} from '../utils/usbCopyText';
import { USB_COPY_FOLDER, type UsbCopyStatus } from '../../shared/usbCopy';

/** Whether the stick has everything, in one box; what to do when it has not. */
function UsbCopyState({ status }: { status: UsbCopyStatus }) {
  const last = lastUsbCopy(status);
  const lastLine = last && (
    <p>
      Last copy: <strong>{last}</strong>
    </p>
  );
  if (status.problem) {
    const { title, advice } = USB_PROBLEM_TEXT[status.problem];
    return (
      <div className="notice notice--warn" role="status">
        <i className="fa fa-triangle-exclamation" aria-hidden="true" />
        <div>
          <p>
            <strong>{title}.</strong> {USB_RESULTS_SAFE}
          </p>
          <p>{advice}</p>
          {lastLine}
        </div>
      </div>
    );
  }
  if (status.sameDisk) {
    return (
      <div className="notice notice--warn" role="status">
        <i className="fa fa-triangle-exclamation" aria-hidden="true" />
        <div>
          <p>
            <strong>This folder is on the computer itself,</strong> so the copy
            would be lost together with it. Choose a USB stick instead.
          </p>
          {lastLine}
        </div>
      </div>
    );
  }
  return (
    <div className="notice notice--ok" role="status">
      <i className="fa fa-circle-check" aria-hidden="true" />
      <div>
        <p>
          <strong>All your events are on the stick.</strong> The app copies
          every change by itself.
        </p>
        {lastLine}
      </div>
    </div>
  );
}

/**
 * "Copy on a USB stick": choose the stick once, see when the last copy was
 * made, and what to do with it when the computer breaks.
 */
export default function UsbCopyDialog({ onClose }: { onClose: () => void }) {
  const { status, busy, choose, copyNow, stop } = useUsbCopy();
  const { folder } = status;

  return (
    <Dialog
      title="Copy on a USB stick"
      className="dialog--form usb-copy-dialog"
      onClose={onClose}
    >
      <div className="dialog-body">
        {folder === null ? (
          <>
            <p>
              If this computer breaks or gets lost, the results on it are lost
              too. With a USB stick in the computer, the app keeps a copy of all
              your events on it, by itself, after every change.
            </p>
            <p>Put the stick in the computer, then choose it here.</p>
            <button
              type="button"
              className="btn-success"
              onClick={choose}
              disabled={busy}
            >
              <i className="fa fa-hard-drive" aria-hidden="true" />{' '}
              {busy ? 'Copying…' : 'Choose the USB stick…'}
            </button>
          </>
        ) : (
          <>
            <UsbCopyState status={status} />
            <p className="usb-copy-folder">
              The copies are in the folder “{USB_COPY_FOLDER}” in{' '}
              <span>{folder}</span>
            </p>
            <div className="usb-copy-actions">
              <button
                type="button"
                className="btn-success"
                onClick={copyNow}
                disabled={busy}
              >
                <i className="fa fa-copy" aria-hidden="true" />{' '}
                {busy ? 'Copying…' : 'Copy now'}
              </button>
              <button
                type="button"
                className="btn-outline"
                onClick={choose}
                disabled={busy}
              >
                Choose another stick…
              </button>
              <button
                type="button"
                className="btn-ghost"
                onClick={stop}
                disabled={busy}
                title="The copies already on the stick stay there"
              >
                Stop copying
              </button>
            </div>
          </>
        )}

        <h4>If this computer breaks</h4>
        <ol className="usb-copy-steps">
          <li>Open IOM Regatta Manager on another computer.</li>
          <li>
            Put the stick in, and on the first screen press{' '}
            <strong>Import from backup…</strong>
          </li>
          <li>
            Open the folder “{USB_COPY_FOLDER}” on the stick and choose the file
            with the name of your event.
          </li>
        </ol>
      </div>
      <div className="dialog-foot">
        <button type="button" className="btn-outline" onClick={onClose}>
          Close
        </button>
      </div>
    </Dialog>
  );
}
