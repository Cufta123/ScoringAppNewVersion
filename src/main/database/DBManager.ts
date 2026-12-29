/* eslint-disable no-console */
import Database from 'better-sqlite3';
import path from 'path';
import fs from 'fs';
import { app, dialog } from 'electron';
import { migrate, LATEST_SCHEMA_VERSION } from './schema';
import {
  classifyDatabaseFailure,
  type DatabaseFailure,
} from '../../shared/errors/explainError';
import {
  backupDirFor,
  createAutoBackup,
  hasUserData,
  writeBackup,
} from './backup';
import openDatabase from './openDatabase';
import startupState from '../startupState';
import { isOwnMessage, say } from '../../shared/i18n';
import { setAppLanguage } from '../../shared/i18n/language';
import { readAppLanguage } from '../functions/appLanguage';
import { isPractice, numberApart, setPractice } from './practice';
import { DB_FILE, resolveDataDir, resolveDevDataDir } from './dataLocation';

/**
 * The app's connection. Typed, so the compiler checks how it is used; a
 * statement's rows are `unknown` until the call site that reads them says
 * which row type of the IPC contract (`src/shared/rows.ts`, `ipc.ts`) the
 * SQL returns, e.g. `db.prepare(sql).all(eventId) as EventBoatRow[]`.
 */
type Db = Database.Database;

// Define the path for the database file.
//
// SCORING_APP_DB_PATH overrides both locations. It exists for the end-to-end
// tests, which drive the real app and would otherwise write into the developer
// database: every run left its events, sailors and races behind, so runs grew
// slower and later ones tripped over identity rules (a sail number registered
// by an earlier run) that have nothing to do with the test at hand. Pointing
// each run at a throwaway file makes it start from an empty database.
//
// Installed, the data lives in Electron's data folder, or in the folder an
// earlier build (named after the template) used, if that is where the
// results are (dataLocation.ts). The app's own browser data follows it.
// Run from the repository (`npm start`), it lives in the repository
// (resolveDevDataDir), whichever build tool built the main process.
const packagedDbPath = (): string => {
  const dir = resolveDataDir({
    userData: app.getPath('userData'),
    appData: app.getPath('appData'),
    exists: fs.existsSync,
  });
  if (dir !== app.getPath('userData')) app.setPath('userData', dir);
  return path.join(dir, DB_FILE);
};

const devDbPath = (): string =>
  path.join(
    resolveDevDataDir({ repoRoot: app.getAppPath(), exists: fs.existsSync }),
    DB_FILE,
  );

export const dbPath: string =
  process.env.SCORING_APP_DB_PATH ||
  (app.isPackaged ? packagedDbPath() : devDbPath());

const dataDir = path.dirname(dbPath);
console.log(`Database path: ${dbPath}`);

// What to tell the person when the app cannot start, by kind of failure. The
// kinds come from the shared explainer (the same recognition as the messages
// in the window); the advice is worded for startup, when no menu is reachable.
const CANNOT_WRITE =
  'The data file cannot be opened for writing. Check that the drive is connected and not read-only.\n\n';
const STARTUP_ADVICE: Record<DatabaseFailure, string> = {
  damaged:
    'The data file is damaged. There is no good safety copy of it on this computer. If you have a copy on a USB stick: move the data file below to another folder, start the app again and press "Import from backup…".\n\n',
  busy: 'The data file is in use, probably because the app is already open. Close the other window and start the app again.\n\n',
  full: 'The disk is full. Free some space and start the app again.\n\n',
  readonly: CANNOT_WRITE,
  unreadable: CANNOT_WRITE,
};
/** The database engine itself could not be loaded. */
const ENGINE_MISSING =
  'A part of the app is missing or was blocked by another program, for example an antivirus. Install the app again.\n\n';
const UNKNOWN_CAUSE =
  'The app could not open its data. Restart the computer and start the app again.\n\n';

const startupAdvice = (error: unknown, detail: string): string => {
  const kind = classifyDatabaseFailure(error);
  if (kind) return STARTUP_ADVICE[kind];
  const code = (error as { code?: unknown } | null)?.code;
  if (code === 'ERR_DLOPEN_FAILED' || code === 'MODULE_NOT_FOUND') {
    return ENGINE_MISSING;
  }
  return isOwnMessage(detail) ? '' : UNKNOWN_CAUSE;
};

/**
 * Stop instead of running on a database whose schema could not be brought up
 * to date. Carrying on would let the app read and write a half-migrated file
 * and turn one failed step into wrong results; the pre-migration backup is
 * untouched and the message says where to find it.
 */
function failStartup(error: unknown): never {
  console.error('Database could not be opened:', error);
  const detail =
    error && (error as Error).message
      ? (error as Error).message
      : String(error);
  // Before the app is ready Electron does not know the computer's language.
  const locale =
    app.getLocale() || Intl.DateTimeFormat().resolvedOptions().locale;
  setAppLanguage(readAppLanguage(dataDir, locale));
  const plain = startupAdvice(error, detail);
  // Only for whoever looks into it; a message of the app's own stands as it is.
  const words = isOwnMessage(detail) ? detail : `Technical detail: ${detail}`;
  dialog.showErrorBox(
    say('IOM Regatta Manager cannot open its database'),
    say(
      `${plain}${words}\n\n` +
        `Database: ${dbPath}\n` +
        `Backups: ${backupDirFor(dbPath)}\n\n` +
        'No changes have been made after the last successful step. ' +
        'Please report this, and keep the backups folder.',
    ),
  );
  startupState.isTold = true;
  app.exit(1);
  throw error;
}

const connect = (file: string): Db => {
  const connection = new Database(file);
  try {
    connection.pragma('journal_mode = WAL');
    // Wait for the disk at every commit. better-sqlite3 does not in WAL mode,
    // and a laptop whose battery dies would then lose the last races it had
    // saved.
    connection.pragma('synchronous = FULL');
  } catch (error) {
    connection.close();
    throw error;
  }
  return connection;
};

const openOrStop = () => {
  try {
    fs.mkdirSync(dataDir, { recursive: true });
    return openDatabase(dbPath, connect);
  } catch (error) {
    return failStartup(error);
  }
};
const opened = openOrStop();

/** The data file: what is on this computer. */
const saved = opened.db;
/**
 * The database the app works on: the data file, or the practice regatta of the
 * tutorial (practice.ts). Read it where it is used, never keep it.
 */
// eslint-disable-next-line import/no-mutable-exports -- every reader sees the change
export let db = saved;
/** Set when the data file was damaged or gone and a safety copy was opened. */
export const { recovered } = opened;

try {
  const result = migrate(saved, {
    beforeMigrating: (from, to) => {
      // Only an existing database with real data needs protecting; a fresh
      // install has nothing to lose.
      if (from > 0 || hasUserData(saved)) {
        const file = writeBackup(
          saved,
          backupDirFor(dbPath),
          `pre-migration-v${from}-to-v${to}`,
        );
        console.log(`Pre-migration backup written to ${file}`);
      }
    },
  });
  if (result.applied.length > 0) {
    console.log(
      `Database schema migrated from v${result.from} to v${result.to}.`,
    );
  } else {
    console.log(`Database schema is current (v${LATEST_SCHEMA_VERSION}).`);
  }
} catch (error) {
  failStartup(error);
}

// Rolling safety copies while the app runs; main.ts starts and stops them.
export const autoBackup = createAutoBackup(saved, dbPath);

/** Back to the data file; the practice regatta is gone. */
export function closePractice(): void {
  if (!isPractice()) return;
  const practiceDb = db;
  db = saved;
  setPractice(false);
  practiceDb.close();
}

/** Work on a new, empty database in memory until `closePractice`. */
export function openPractice(): void {
  closePractice();
  const practiceDb = new Database(':memory:');
  migrate(practiceDb);
  numberApart(practiceDb);
  db = practiceDb;
  setPractice(true);
}

/**
 * Do this on the data file, also during a practice: the copy on the USB stick
 * goes on. `work` must not wait for anything.
 */
export function onSavedData<T>(work: () => T): T {
  const now = db;
  db = saved;
  try {
    return work();
  } finally {
    db = now;
  }
}
