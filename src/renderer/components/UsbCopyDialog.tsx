import Dialog from './shared/Dialog';
import useUsbCopy from '../hooks/useUsbCopy';
import {
  USB_PROBLEM_TEXT,
  USB_RESULTS_SAFE,
  lastUsbCopy,
} from '../utils/usbCopyText';
import { USB_COPY_FOLDER, type UsbCopyStatus } from '../../shared/usbCopy';
import { say, t } from '../../shared/i18n';
import T from './shared/T';

/** Whether the stick has everything, in one box; what to do when it has not. */
function UsbCopyState({ status }: { status: UsbCopyStatus }) {
  const last = lastUsbCopy(status);
  const lastLine = last && (
    <p>
      <T text="Last copy: **{when}**" values={{ when: last }} />
    </p>
  );
  if (status.problem) {
    const { title, advice } = USB_PROBLEM_TEXT[status.problem];
    return (
      <div className="notice notice--warn" role="status">
        <i className="fa fa-triangle-exclamation" aria-hidden="true" />
        <div>
          <p>
            <strong>{say(title)}.</strong> {say(USB_RESULTS_SAFE)}
          </p>
          <p>{say(advice)}</p>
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
            <T text="**This folder is on the computer itself,** so the copy would be lost together with it. Choose a USB stick instead." />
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
          <T text="**All your events are on the stick.** The app copies every change by itself." />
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
      title={t('Copy on a USB stick')}
      className="dialog--form usb-copy-dialog"
      onClose={onClose}
    >
      <div className="dialog-body">
        {folder === null ? (
          <>
            <p>
              {t(
                'If this computer breaks or gets lost, the results on it are lost too. With a USB stick in the computer, the app keeps a copy of all your events on it, by itself, after every change.',
              )}
            </p>
            <p>{t('Put the stick in the computer, then choose it here.')}</p>
            <button
              type="button"
              className="btn-success"
              onClick={choose}
              disabled={busy}
            >
              <i className="fa fa-hard-drive" aria-hidden="true" />{' '}
              {busy ? t('Copying…') : t('Choose the USB stick…')}
            </button>
          </>
        ) : (
          <>
            <UsbCopyState status={status} />
            <p className="usb-copy-folder">
              {t('The copies are in the folder “{folder}” in', {
                folder: USB_COPY_FOLDER,
              })}{' '}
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
                {busy ? t('Copying…') : t('Copy now')}
              </button>
              <button
                type="button"
                className="btn-outline"
                onClick={choose}
                disabled={busy}
              >
                {t('Choose another stick…')}
              </button>
              <button
                type="button"
                className="btn-ghost"
                onClick={stop}
                disabled={busy}
                title={t('The copies already on the stick stay there')}
              >
                {t('Stop copying')}
              </button>
            </div>
          </>
        )}

        <h4>{t('If this computer breaks')}</h4>
        <ol className="usb-copy-steps">
          <li>{t('Open IOM Regatta Manager on another computer.')}</li>
          <li>
            <T text="Put the stick in, and on the first screen press **Import from backup…**" />
          </li>
          <li>
            {t(
              'Open the folder “{folder}” on the stick and choose the file with the name of your event.',
              { folder: USB_COPY_FOLDER },
            )}
          </li>
        </ol>
      </div>
      <div className="dialog-foot">
        <button type="button" className="btn-outline" onClick={onClose}>
          {t('Close')}
        </button>
      </div>
    </Dialog>
  );
}
