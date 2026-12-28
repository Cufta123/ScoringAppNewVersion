/** The copy of every event on a USB stick (functions/usbCopy.ts). */
import path from 'path';
import { BrowserWindow, dialog } from 'electron';
import handle from './handle';
import { say } from '../../shared/i18n';
import { db, dbPath, onSavedData } from '../database/DBManager';
import { totalChanges } from '../database/backup';
import { logError } from '../errorLog';
import { buildEventSnapshot } from '../functions/eventSnapshot';
import createUsbCopy, { type UsbCopy } from '../functions/usbCopy';

let copy: UsbCopy | null = null;

/** Made when first asked for: the database is open by then. */
export default function usbCopy(): UsbCopy {
  copy ??= createUsbCopy({
    settingsFile: path.join(path.dirname(dbPath), 'usb-copy.json'),
    dbPath,
    listEvents: () =>
      onSavedData(() =>
        (
          db
            .prepare(
              `SELECT event_id, event_name FROM Events
               WHERE deleted_at IS NULL ORDER BY event_id DESC`,
            )
            .all() as { event_id: number; event_name: string }[]
        ).map((row) => ({ eventId: row.event_id, name: row.event_name })),
      ),
    buildFile: (eventId) => onSavedData(() => buildEventSnapshot(eventId)),
    changeCount: () => onSavedData(() => totalChanges(db)),
    onError: (error) => logError('copy on the USB stick', error),
  });
  return copy;
}

handle('readUsbCopyStatus', () => usbCopy().status());

handle('chooseUsbCopyFolder', async (event) => {
  const options = {
    title: say('Choose the USB stick'),
    buttonLabel: say('Use this stick'),
    properties: ['openDirectory' as const],
  };
  const parent = BrowserWindow.fromWebContents(event.sender);
  const picked = parent
    ? await dialog.showOpenDialog(parent, options)
    : await dialog.showOpenDialog(options);
  if (picked.canceled || picked.filePaths.length === 0) {
    return usbCopy().status();
  }
  return usbCopy().use(picked.filePaths[0]);
});

handle('copyToUsbNow', () => usbCopy().copyNow());

handle('stopUsbCopy', () => usbCopy().stop());
