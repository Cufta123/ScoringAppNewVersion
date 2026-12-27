import { dialog, type BrowserWindow } from 'electron';

/**
 * Ask before the window closes over unsaved work (a finish order not yet
 * submitted, leaderboard edits not yet saved).
 *
 * The pages stop the closing with `beforeunload`, as on a web site. A browser
 * then asks the user; Electron asks nothing and simply does not close, so the
 * X, Alt+F4 and Cmd+Q seemed dead until the entry was finished or thrown away.
 */
export default function guardUnsavedWork(window: BrowserWindow): void {
  window.webContents.on('will-prevent-unload', (event) => {
    const choice = dialog.showMessageBoxSync(window, {
      type: 'warning',
      title: 'Results not saved',
      message: 'There are results on this page that are not saved.',
      detail:
        'Go back to submit or save them. If you close now, changes to the leaderboard are lost. A finish order you have started is here when you score that heat again.',
      buttons: ['Go back', 'Close without saving'],
      defaultId: 0,
      cancelId: 0,
      noLink: true,
    });
    // Preventing THIS event lets the page go.
    if (choice === 1) event.preventDefault();
  });
}
