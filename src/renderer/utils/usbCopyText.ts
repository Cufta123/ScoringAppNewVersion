/** The words for the copy on the USB stick, the same wherever it is shown. */
import type { UsbCopyProblem, UsbCopyStatus } from '../../shared/usbCopy';
import { formatDateTime, formatDay, formatTimeOfDay } from './formatDate';
import { t } from '../../shared/i18n';

/** What is wrong and what to do about it. */
export const USB_PROBLEM_TEXT: Record<
  UsbCopyProblem,
  { title: string; advice: string }
> = {
  missing: {
    title: 'The USB stick is not in the computer',
    advice: 'Put it in, and the app makes the copy by itself.',
  },
  full: {
    title: 'The USB stick is full',
    advice: 'Delete something from the stick, or choose another one.',
  },
  readonly: {
    title: 'The app may not write on the USB stick',
    advice:
      'If the stick has a small lock switch, turn it off. Otherwise choose another stick.',
  },
  failed: {
    title: 'The copy on the USB stick did not work',
    advice: 'Take the stick out and put it in again, or choose another one.',
  },
};

/** Said with every problem: nothing on the computer is in danger. */
export const USB_RESULTS_SAFE = 'Your results are saved on this computer.';

/** "Today 14:32", "Saturday 26.12.2026 09:10". */
export const lastUsbCopy = ({ lastCopyAt }: UsbCopyStatus): string | null =>
  lastCopyAt && `${formatDay(lastCopyAt)} ${formatTimeOfDay(lastCopyAt)}`;

/** The few words in the top bar: "USB copy 14:32". */
export const usbCopyLabel = (status: UsbCopyStatus): string => {
  if (status.problem) return t('No USB copy');
  if (!status.lastCopyAt) return t('USB copy…');
  const today =
    new Date(status.lastCopyAt).toDateString() === new Date().toDateString();
  return t('USB copy {when}', {
    when: today
      ? formatTimeOfDay(status.lastCopyAt)
      : formatDateTime(status.lastCopyAt).slice(0, 6),
  });
};
