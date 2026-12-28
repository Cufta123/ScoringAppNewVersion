import { useState } from 'react';
import useUsbCopy from '../hooks/useUsbCopy';
import { USB_PROBLEM_TEXT, lastUsbCopy } from '../utils/usbCopyText';
import type { UsbCopyStatus } from '../../shared/usbCopy';
import UsbCopyDialog from './UsbCopyDialog';
import { say, t } from '../../shared/i18n';

const lineOf = (status: UsbCopyStatus): string => {
  if (status.folder === null) {
    return t('Your events are only on this computer.');
  }
  if (status.problem) return `${say(USB_PROBLEM_TEXT[status.problem].title)}.`;
  const last = lastUsbCopy(status);
  return last
    ? t('Last copy on the USB stick: {when}', { when: last })
    : t('Copying…');
};

/** Under the events: whether there is a copy of them outside the computer. */
export default function UsbCopyRow() {
  const { status } = useUsbCopy();
  const [open, setOpen] = useState(false);
  const fine = status.folder !== null && !status.problem;

  return (
    <div className={`usb-copy-row${status.problem ? ' is-problem' : ''}`}>
      <i
        className={`fa ${fine ? 'fa-circle-check' : 'fa-hard-drive'}`}
        aria-hidden="true"
      />
      <span>{lineOf(status)}</span>
      <button
        type="button"
        className="btn-outline btn-sm"
        onClick={() => setOpen(true)}
      >
        {status.folder === null ? t('Copy to a USB stick…') : t('USB copy…')}
      </button>
      {open && <UsbCopyDialog onClose={() => setOpen(false)} />}
    </div>
  );
}
