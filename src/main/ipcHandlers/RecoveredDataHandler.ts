/**
 * The data file was damaged or gone at the start and a safety copy was opened
 * instead (database/openDatabase.ts): the window asks for it once, and says
 * it to the user (renderer/components/RecoveredNotice.tsx).
 */
import handle from './handle';
import usbCopy from './UsbCopyHandler';
import { recovered } from '../database/DBManager';
import { logError } from '../errorLog';
import type { RecoveredData } from '../../shared/recoveredData';

let untold: RecoveredData | null = null;

if (recovered) {
  logError(
    'opening the data file',
    new Error(
      `The file was ${recovered.why}; the safety copy of ${recovered.copyFrom} was opened.`,
    ),
  );
  const { lastCopyAt } = usbCopy().status();
  untold = {
    ...recovered,
    newerOnUsb:
      lastCopyAt && lastCopyAt > recovered.copyFrom ? lastCopyAt : null,
  };
  // The stick may have what the safety copy has not.
  usbCopy().keepWhatIsThere();
}

handle('takeRecoveredData', () => {
  const data = untold;
  untold = null;
  return data;
});
