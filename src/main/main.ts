// First: it tells the user when anything after it cannot be loaded.
import './loadGuard';
import os from 'os';
import path from 'path';
import { app, BrowserWindow, shell, dialog, session, ipcMain } from 'electron';
import MenuBuilder from './menu';
import {
  isSameAppPage,
  isWebLink,
  resolveHtmlPath,
  resolvePreloadPath,
} from './util';
import './ipcHandlers/SailorHandler';
import './ipcHandlers/EventHandler';
import './ipcHandlers/HeatRaceHandler';
import './ipcHandlers/ExportHandler';
import startProblemReportOutbox from './ipcHandlers/ProblemReportHandler';
import './ipcHandlers/FinishDraftHandler';
import './ipcHandlers/RecoveredDataHandler';
import textSize from './ipcHandlers/TextSizeHandler';
import startAppLanguage from './ipcHandlers/LanguageHandler';
import { say } from '../shared/i18n';
import { onAppLanguage } from '../shared/i18n/language';
import usbCopy from './ipcHandlers/UsbCopyHandler';
import { setCallObserver } from './ipcHandlers/handle';
import './ipcHandlers/PracticeHandler';
import {
  autoBackup,
  closePractice,
  dbPath,
  recovered,
} from './database/DBManager';
import {
  journalObserver,
  settleUnfinishedCalls,
} from './functions/changeJournal';
import convertEventsAtStartup from './functions/startupConversion';
import reportProblem, {
  tellUser,
  windowIsAway,
  windowListens,
} from './backgroundProblems';
import startupState from './startupState';
import { runEnds, runStarts } from './functions/lastRun';
import { errorLogDir, logError, setErrorLogDir } from './errorLog';
import { newErrorRef } from '../shared/errors/explainError';
import type { BackupStatus } from '../shared/ipc';
import guardUnsavedWork from './unsavedWorkGuard';
import sendToWindow from './windowMessages';

// Every error is written to logs/errors.log next to the database.
setErrorLogDir(path.join(path.dirname(dbPath), 'logs'), app.getVersion());

// Group what each IPC call writes into one entry of the event history, then
// put it on the USB stick, when there is one.
setCallObserver({
  ...journalObserver,
  after: (mark: Parameters<typeof journalObserver.after>[0], channel) => {
    try {
      journalObserver.after(mark, channel);
    } finally {
      // The change is stored even when its history entry is not yet.
      usbCopy().changed();
    }
  },
});

// An unexpected error outside an IPC call (each call already reports its own
// failure to the screen) must not take the app down mid-race: results are
// written in transactions, so say it, log it and keep running.
const reportUncaught = (where: string) => (error: unknown) =>
  reportProblem({
    where: `main process (${where})`,
    error,
    title: 'Something in the app did not work.',
    meaning:
      'Results you saved before are safe. Check that the last thing you did is on the screen before going on.',
  });
process.on('uncaughtException', reportUncaught('uncaught exception'));
process.on('unhandledRejection', reportUncaught('unhandled rejection'));
startupState.isLoaded = true;

// Errors in the window itself (see renderer/utils/userFeedback.ts). The
// contract's `WindowErrorEntry` (shared/ipc.ts) is what a correct window
// sends; the entry is read as untrusted input all the same.
ipcMain.on('app:logError', (_event, entry: unknown) => {
  const { where, message, stack, ref } = (entry ?? {}) as {
    where?: string;
    message?: string;
    stack?: string;
    ref?: string;
  };
  const error = new Error(String(message ?? '').slice(0, 2000));
  if (stack) error.stack = String(stack).slice(0, 8000);
  logError(`window: ${String(where ?? 'unknown').slice(0, 300)}`, error, {
    ref: ref ? String(ref).slice(0, 20) : undefined,
    kind: 'window',
  });
});

// One copy of the app at a time: a second window on the same data file
// would keep its own view of the heats and the two would write over each
// other. Opening the app again (a double double-click) brings the open
// window to the front instead. The automated tests run several copies, each
// on its own data file, so they skip this.
const singleInstance =
  Boolean(process.env.SCORING_APP_DB_PATH) || app.requestSingleInstanceLock();

let mainWindow: BrowserWindow | null = null;

/** There while the app runs (functions/lastRun.ts). */
const runningFile = path.join(path.dirname(dbPath), 'running');

/**
 * Whether the automatic backups work. When they stop (disk full, folder not
 * writable) the window shows a warning that stays until they work again;
 * the status is sent again whenever the page (re)loads.
 */
let backupStatus: BackupStatus = { ok: true };

const backupFailureReason = (error: unknown): string => {
  const text = `${(error as { code?: unknown })?.code ?? ''} ${
    (error as Error)?.message ?? ''
  }`;
  if (/FULL|ENOSPC|disk is full/i.test(text)) {
    return 'The disk is full. Free some space on this computer.';
  }
  if (/READONLY|CANTOPEN|EACCES|EPERM|EROFS|read-only/i.test(text)) {
    return 'The backups folder cannot be written to. Check that the drive is connected and not read-only.';
  }
  return 'Check the free disk space. Details are in the error log (Help menu > Open Error Log).';
};

autoBackup.onStatus(({ ok, error }: { ok: boolean; error?: unknown }) => {
  if (!ok) {
    logError('automatic backup', error, {
      ref: newErrorRef(),
      kind: 'backup',
    });
  }
  backupStatus = ok ? { ok } : { ok, reason: backupFailureReason(error) };
  sendToWindow(mainWindow?.webContents, 'app:backupStatus', backupStatus);
});

// Not at 'did-finish-load': the page may not listen yet then, and what was told
// was lost (seen after a window that had stopped).
ipcMain.on('app:listening', (event) => {
  if (!backupStatus.ok) {
    sendToWindow(event.sender, 'app:backupStatus', backupStatus);
  }
  windowListens((problem) =>
    sendToWindow(event.sender, 'app:problem', problem),
  );
});

usbCopy().onStatus((status) =>
  sendToWindow(mainWindow?.webContents, 'app:usbCopyStatus', status),
);

if (process.env.NODE_ENV === 'production') {
  const sourceMapSupport = require('source-map-support');
  sourceMapSupport.install();
}

const isDebug =
  process.env.NODE_ENV === 'development' || process.env.DEBUG_PROD === 'true';

if (isDebug) {
  require('electron-debug').default();
}

// Content-Security-Policy applied to every renderer response. The renderer only
// loads same-origin bundles plus data: URIs (inline flag SVGs, fonts Vite
// inlined) and uses inline style attributes, so we can keep this tight. In
// development the Vite dev server's hot reload needs looser rules: its React
// Refresh preamble is an inline script, and it talks over a websocket.
const buildContentSecurityPolicy = (): string => {
  const scriptSrc = isDebug
    ? "script-src 'self' 'unsafe-inline' 'unsafe-eval'"
    : "script-src 'self'";
  const connectSrc = isDebug
    ? "connect-src 'self' ws://localhost:* http://localhost:*"
    : "connect-src 'self'";

  return [
    "default-src 'self'",
    scriptSrc,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data:",
    "font-src 'self' data:",
    connectSrc,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join('; ');
};

const applyContentSecurityPolicy = () => {
  session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
    callback({
      responseHeaders: {
        ...details.responseHeaders,
        'Content-Security-Policy': [buildContentSecurityPolicy()],
      },
    });
  });
};

const installExtensions = async () => {
  const installer = require('electron-devtools-installer');
  const forceDownload = !!process.env.UPGRADE_EXTENSIONS;
  const extensions = ['REACT_DEVELOPER_TOOLS'];

  return (
    installer
      .default(
        extensions.map((name: string) => installer[name]),
        forceDownload,
      )
      // eslint-disable-next-line no-console -- dev-only devtools install; failure is not worth a user-facing error
      .catch(console.log)
  );
};

const createWindow = async () => {
  if (isDebug) {
    await installExtensions();
  }

  const RESOURCES_PATH = app.isPackaged
    ? path.join(process.resourcesPath, 'assets')
    : path.join(__dirname, '../../assets');

  const getAssetPath = (...paths: string[]): string => {
    return path.join(RESOURCES_PATH, ...paths);
  };

  // Automated GUI tests run the real app in a window that is shown (so the
  // page renders and animates normally) but fully transparent, never takes
  // focus and lets clicks through, so a local test run does not get in the
  // way. A truly hidden window does not run animation frames, and the toasts
  // then never finish leaving and cover the buttons. e2e/helpers.ts sets this.
  const hidden = process.env.SCORING_APP_HIDDEN === '1';
  if (hidden) app.dock?.hide();

  mainWindow = new BrowserWindow({
    show: false,
    width: 1024,
    height: 728,
    icon: getAssetPath('icon.ico'),
    webPreferences: {
      preload: resolvePreloadPath(),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      // An unfocused window must still run timers at full speed.
      backgroundThrottling: !hidden,
    },
  });

  // A page that cannot be drawn at all cannot say so itself.
  const sayNothingToShow = (where: string, error: unknown) => {
    logError(where, error, { ref: newErrorRef(), kind: 'unexpected' });
    dialog.showErrorBox(
      say('IOM Regatta Manager cannot show its window'),
      say(
        'A part of the app is missing or was blocked by another program, for example an antivirus. Your saved results are safe. Close the app and start it again; if that does not help, install the app again.',
      ),
    );
  };
  mainWindow.webContents.on(
    'did-fail-load',
    (_event, code, description, _url, isMainFrame) => {
      // -3: another page was asked for meanwhile.
      if (!isMainFrame || code === -3) return;
      sayNothingToShow('loading the window', `${description} (${code})`);
    },
  );
  mainWindow.webContents.on('preload-error', (_event, _file, error) =>
    sayNothingToShow('preparing the window', error),
  );
  // A failure is told by 'did-fail-load'.
  mainWindow.loadURL(resolveHtmlPath('index.html')).catch(() => {});

  mainWindow.on('ready-to-show', () => {
    if (!mainWindow) {
      throw new Error('"mainWindow" is not defined');
    }
    if (hidden) {
      mainWindow.setOpacity(0);
      mainWindow.setIgnoreMouseEvents(true);
      mainWindow.showInactive();
      return;
    }
    if (process.env.START_MINIMIZED) {
      mainWindow.minimize();
    } else {
      // Open filling the screen: on a 1366x768 laptop the old 1024x728
      // window cut the leaderboard, and not everyone knows to maximise it.
      mainWindow.maximize();
      mainWindow.show();
    }
  });

  guardUnsavedWork(mainWindow);

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  const menuBuilder = new MenuBuilder(mainWindow, {
    backupsDir: autoBackup.dir,
    errorLogDir: path.join(path.dirname(dbPath), 'logs'),
    onTextSize: (by) => {
      if (!mainWindow) return;
      textSize()
        .step(mainWindow.webContents, by)
        .catch((error) =>
          reportProblem({
            where: 'keeping the text size',
            error,
            title: 'Could not keep the text size.',
            meaning: 'It will be the old one when the app is started again.',
          }),
        );
    },
  });
  menuBuilder.buildMenu();
  // Its own window's menu: one that is closed no longer draws it.
  const stopRedrawing = onAppLanguage(() => menuBuilder.drawMenu());
  mainWindow.on('closed', stopRedrawing);

  // If the page itself dies (out of memory on a small laptop, a GPU fault),
  // the window would stay blank. Every result is already in the database,
  // so load the page again; a reload loop is stopped after a few tries.
  let reloads = 0;
  // Chromium keeps a zoom for each address (#/, #/event/…), so the chosen text
  // size is set again on every page: without it a page not seen since the
  // choice fell back to its old size at the next resize of the window.
  const drawInTextSize = () => {
    if (mainWindow) textSize().apply(mainWindow.webContents);
  };
  mainWindow.webContents.on('did-navigate-in-page', drawInTextSize);
  // A window that starts anew knows nothing of a practice: it opens the
  // events of this computer.
  mainWindow.webContents.on('did-start-navigation', (details) => {
    if (!details.isMainFrame || details.isSameDocument) return;
    closePractice();
    windowIsAway();
  });
  mainWindow.webContents.on('did-finish-load', () => {
    drawInTextSize();
  });

  // The page does not answer (a very slow computer, or a fault): without this
  // it just stood still.
  let asking: AbortController | null = null;
  let isAskedToReopen = false;
  mainWindow.on('unresponsive', async () => {
    if (asking || !mainWindow) return;
    logError('window', 'The window does not answer.', { ref: newErrorRef() });
    asking = new AbortController();
    const { response } = await dialog.showMessageBox(mainWindow, {
      type: 'warning',
      title: say('The app is not answering'),
      message: say('The app is not answering'),
      detail: say(
        'The computer may only be busy, so first wait a little. All saved results are safe. If nothing happens, open the window again: changes to the leaderboard that were not saved are then lost, and a finish order you have started is here when you score that heat again.',
      ),
      buttons: [say('Wait'), say('Open the window again')],
      defaultId: 0,
      cancelId: 0,
      noLink: true,
      // It answers again: the question goes away by itself.
      signal: asking.signal,
    });
    asking = null;
    if (response !== 1 || !mainWindow) return;
    isAskedToReopen = true;
    mainWindow.webContents.forcefullyCrashRenderer();
  });
  mainWindow.on('responsive', () => asking?.abort());

  // Windows is shutting down or the user signs out: 'will-quit' does not come.
  mainWindow.on('session-end', () => {
    autoBackup.backupIfChanged();
    runEnds(runningFile);
  });

  mainWindow.webContents.on('render-process-gone', (_event, details) => {
    logError('window stopped', details, {
      ref: newErrorRef(),
      kind: 'unexpected',
    });
    if (details.reason === 'clean-exit' || !mainWindow) return;
    windowIsAway();
    if (isAskedToReopen) {
      isAskedToReopen = false;
      mainWindow.reload();
      return;
    }
    reloads += 1;
    if (reloads <= 3) {
      const why =
        details.reason === 'oom'
          ? 'The computer ran out of memory. Close other programs.'
          : 'The window stopped because of a fault in the app. If it happens again, tell us with Help > Report a problem.';
      tellUser({
        kind: 'notice',
        title: 'The window closed by itself and was opened again',
        message: `${why} All saved results are here. Changes to the leaderboard that were not saved are lost; a finish order you had started is here when you score that heat again.`,
      });
      mainWindow.reload();
    } else {
      dialog.showErrorBox(
        say('IOM Regatta Manager stopped working'),
        say(
          'The window failed several times. All saved results are safe in the database. Please close and restart the app.',
        ),
      );
    }
  });

  mainWindow.webContents.setWindowOpenHandler((edata) => {
    if (isWebLink(edata.url)) shell.openExternal(edata.url);
    return { action: 'deny' };
  });

  // A file dropped anywhere on the window (a CSV meant for the import) made
  // the window navigate to that file: the app vanished and, with no Reload in
  // the packaged menu, only a restart brought it back.
  mainWindow.webContents.on('will-navigate', (navigation, url) => {
    const current = mainWindow?.webContents.getURL() ?? '';
    if (isSameAppPage(url, current)) return;
    navigation.preventDefault();
    if (isWebLink(url)) shell.openExternal(url);
  });
};

// Final safety copy of anything scored since the last periodic backup. On
// `will-quit`, when the window has closed: at `before-quit` the user can still
// go back to unsaved results, and the app then ran on without backups.
let lastCopyDone = false;
app.on('will-quit', (event) => {
  if (!singleInstance || lastCopyDone) return;
  autoBackup.stop();
  const wereBackupsMade = backupStatus.ok;
  autoBackup.backupIfChanged();
  runEnds(runningFile);
  // Before, the window said it.
  if (wereBackupsMade && !backupStatus.ok) {
    dialog.showErrorBox(
      say('Automatic backup failed'),
      say(
        `${backupStatus.reason} Your results are saved, but the last safety copy could not be made.`,
      ),
    );
  }
  // The last results go to the USB stick too; a stick that does not answer
  // does not keep the app from closing.
  if (!usbCopy().isBehind()) return;
  event.preventDefault();
  const tooLong = new Promise((resolve) => {
    setTimeout(resolve, 5000);
  });
  const knewOfProblem = usbCopy().status().problem !== null;
  Promise.race([usbCopy().copyNow(), tooLong])
    .catch((error) => logError('last copy on the USB stick', error))
    .then(() => {
      if (usbCopy().isBehind() && !knewOfProblem) {
        dialog.showErrorBox(
          say('The last results are not on the USB stick'),
          say(
            'They are saved on this computer. To copy them, start the app again with the stick in the computer and wait until the top of the window says “USB copy” with the time.',
          ),
        );
      }
      lastCopyDone = true;
      return app.quit();
    })
    .catch(() => {});
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

if (!singleInstance) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (!mainWindow) return;
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.show();
    mainWindow.focus();
  });
}

/** The app was not closed last time: say so, and that nothing is lost. */
const tellHowItEnded = () => {
  let last: ReturnType<typeof runStarts>;
  try {
    last = runStarts(runningFile, {
      now: Date.now(),
      computerStarted: Date.now() - os.uptime() * 1000,
    });
  } catch (error) {
    logError('noting that the app runs', error);
    return;
  }
  // A data file damaged by it is told in a dialog of its own.
  if (last === 'closed' || recovered) return;
  logError('last time', `The app was not closed (${last}).`);
  const why =
    last === 'computer'
      ? 'The computer was switched off or restarted while the app was open.'
      : 'The computer lost its power or was restarted, or the app stopped because of a fault.';
  tellUser({
    kind: 'notice',
    title: 'The app was not closed properly last time',
    message: `${why} Every result you saved is here. A finish order you had started is here when you score that heat again.`,
  });
};

app
  .whenReady()
  .then(() => {
    if (!singleInstance) return null;
    applyContentSecurityPolicy();
    startAppLanguage();
    tellHowItEnded();
    // Start-up copy, then rolling copies while results are being entered.
    autoBackup.backupNow();
    autoBackup.start();
    // Problem reports saved while offline go out once there is a connection.
    startProblemReportOutbox();
    try {
      // A write the app stored but could not group before it last stopped
      // gets its own entry in the history, before anything else writes.
      settleUnfinishedCalls();
    } catch (error) {
      reportProblem({
        where: 'Grouping a change left unfinished at the last stop',
        error,
        title: 'The last change from before is missing in the history',
        meaning:
          'The results themselves are saved. Check the last race you entered.',
      });
    }
    try {
      // Events from before regatta-core get their log now (each logs its
      // own failure; this only guards the start against the unexpected).
      convertEventsAtStartup();
    } catch (error) {
      reportProblem({
        where: 'Moving events to the new scoring',
        error,
        title: 'Events from an older version could not be prepared',
        meaning: 'Their results are as they were.',
      });
    }
    usbCopy().start();
    app.on('activate', () => {
      if (mainWindow === null) createWindow();
    });
    return createWindow();
  })
  .catch((error) => {
    logError('starting the app', error, {
      ref: newErrorRef(),
      kind: 'unexpected',
    });
    dialog.showErrorBox(
      say('IOM Regatta Manager could not start'),
      say(
        `The window could not be opened. Your saved results are safe. Restart the computer and start the app again; if it happens again, send us the error log, the file errors.log in this folder: ${errorLogDir()}`,
      ),
    );
    runEnds(runningFile);
    app.exit(1);
  });
