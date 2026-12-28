/** English or Croatian, chosen in the Help menu (functions/appLanguage.ts). */
import path from 'path';
import { app, ipcMain } from 'electron';
import handle from './handle';
import { dbPath } from '../database/DBManager';
import { keepAppLanguage, readAppLanguage } from '../functions/appLanguage';
import {
  appLanguage,
  isAppLanguage,
  setAppLanguage,
} from '../../shared/i18n/language';

const dataDir = () => path.dirname(dbPath);

/** Before the first window: the menu and the page are drawn in it. */
export default function startAppLanguage(): void {
  setAppLanguage(readAppLanguage(dataDir(), app.getLocale()));
}

// Asked by the preload, which waits for it: the page must not be drawn late,
// it would miss what the main process tells it once it has loaded.
ipcMain.on('app:language', (event) => {
  event.returnValue = appLanguage();
});

handle('setLanguage', async (_event, wanted) => {
  if (!isAppLanguage(wanted)) throw new Error('There is no such language.');
  await keepAppLanguage(dataDir(), wanted);
});
