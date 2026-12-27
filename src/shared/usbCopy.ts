/** `missing`: the stick is not in the computer (or the folder is gone). */
export type UsbCopyProblem = 'missing' | 'full' | 'readonly' | 'failed';

/**
 * The copy of every event on a USB stick (main/functions/usbCopy.ts), as the
 * window shows it.
 */
export interface UsbCopyStatus {
  /** The folder the user picked (the stick); null while none is set up. */
  folder: string | null;
  /**
   * When a change was last copied there, or a copy asked for by hand (ISO);
   * null before the first.
   */
  lastCopyAt: string | null;
  /**
   * Why the stick does not have everything now; null when it does. The
   * results are on the computer either way.
   */
  problem: UsbCopyProblem | null;
  /** The folder is on the computer's own disk, so it would be lost with it. */
  sameDisk: boolean;
}

export const USB_COPY_OFF: UsbCopyStatus = {
  folder: null,
  lastCopyAt: null,
  problem: null,
  sameDisk: false,
};

/** The folder the app makes on the stick. */
export const USB_COPY_FOLDER = 'IOM Regatta Manager';
