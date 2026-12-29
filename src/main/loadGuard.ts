/**
 * The first thing the app loads. When a part of it cannot be loaded (a file
 * taken away by an antivirus program, a half-finished installation) there is
 * no window yet to say so, and Electron shows its own English box full of code.
 * This says it in both languages, as the chosen one is not known yet.
 */
import { app, dialog } from 'electron';
import startupState from './startupState';

export default function cannotLoad(error: unknown): void {
  if (startupState.isLoaded || startupState.isTold) return;
  startupState.isTold = true;
  // eslint-disable-next-line no-console -- there may be no error log yet
  console.error('The app could not be loaded:', error);
  dialog.showErrorBox(
    'IOM Regatta Manager',
    'Aplikacija se ne može pokrenuti: neki njezin dio nedostaje ili ga je blokirao drugi program, na primjer antivirusni. Rezultati na ovom računalu nisu dirani. Ponovno pokreni računalo; ako ne pomogne, ponovno instaliraj aplikaciju.\n\n' +
      'The app cannot start: a part of it is missing, or was blocked by another program such as an antivirus. The results on this computer were not touched. Restart the computer; if that does not help, install the app again.\n\n' +
      `(${error instanceof Error ? error.message : String(error)})`,
  );
  app.exit(1);
}

process.on('uncaughtException', cannotLoad);
