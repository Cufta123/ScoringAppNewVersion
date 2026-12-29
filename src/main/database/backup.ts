/* eslint-disable no-console */
/**
 * Automatic database backups.
 *
 * A regatta's results live in one SQLite file on one laptop. These copies are
 * the safety net for a crash, a bad migration, or a wrong click in the race
 * office:
 *
 *  - `pre-migration-*`  taken before any schema migration runs. Never pruned.
 *  - `auto-*`           taken on start-up, every few minutes while data is
 *                       changing, and on quit. The newest MAX_AUTO_BACKUPS
 *                       are kept, plus the last one of each earlier day.
 *
 * Each copy has the next number, "auto-<time>-n000123.db", and the numbers say
 * which is newer: a laptop with a dead clock battery is back in 2009 after a
 * power cut, just when the newest copy may be needed.
 *
 * Copies are made with `VACUUM INTO`, which writes a consistent, compacted
 * snapshot of the live database (WAL included) without closing it. To restore
 * one, quit the app and copy the backup over `scoring_app.db`.
 */
import fs from 'fs';
import path from 'path';
import { logError } from '../errorLog';
import { moveFileSync } from '../moveFile';
import type { SqlConnection } from './connection';

// Recent rolling copies (about two hours of busy scoring at the 5-minute
// interval). Older ones thin out to one per day — see pruneAutoBackups.
const MAX_AUTO_BACKUPS = 24;

const timestamp = (date: Date = new Date()): string =>
  // 2026-10-27T14-05-09-123Z — sortable, and legal in Windows file names.
  date.toISOString().replace(/[:.]/g, '-');

/** The copy's number; a copy from before they had one is older than all. */
const numberOf = (name: string): number =>
  Number(/-n(\d+)\.db$/.exec(name)?.[1] ?? 0);

/** The time in a copy's name, sortable, without what kind of copy it is. */
const timeOf = (name: string): string =>
  /\d{4}-\d\d-\d\dT.*$/.exec(name)?.[0] ?? '';

/** Orders the names of safety copies of any kind, the oldest first. */
export const byAge = (a: string, b: string): number =>
  numberOf(a) - numberOf(b) || timeOf(a).localeCompare(timeOf(b));

const sqlString = (value: string): string =>
  `'${String(value).replace(/'/g, "''")}'`;

export function backupDirFor(dbPath: string): string {
  return path.join(path.dirname(dbPath), 'backups');
}

/** Grows with every row this connection writes. */
export const totalChanges = (db: SqlConnection): number =>
  Number((db.prepare('SELECT total_changes() AS n').get() as { n: number }).n);

/** True when the database holds anything worth keeping. */
export function hasUserData(db: SqlConnection): boolean {
  try {
    const row = db
      .prepare(
        `SELECT (SELECT COUNT(*) FROM Events) + (SELECT COUNT(*) FROM Sailors) AS n`,
      )
      .get() as { n: number } | undefined;
    return Number(row?.n) > 0;
  } catch {
    // Tables missing: a brand-new or pre-schema file. Nothing to protect.
    return false;
  }
}

/** What a copy still being written ends with (SQLite adds its own `-journal`). */
const UNFINISHED = '.unfinished';

function removeUnfinished(dir: string): void {
  try {
    fs.readdirSync(dir)
      .filter((name) => name.includes(`.db${UNFINISHED}`))
      .forEach((name) => fs.rmSync(path.join(dir, name), { force: true }));
  } catch (error) {
    logError('removing an unfinished backup', error);
  }
}

/**
 * Write a snapshot of `db` into `dir` and return its path.
 * `kind` becomes the file-name prefix ('auto', 'pre-migration-v1-to-v2', …).
 */
export function writeBackup(
  db: SqlConnection,
  dir: string,
  kind: string,
): string {
  fs.mkdirSync(dir, { recursive: true });
  const next =
    fs.readdirSync(dir).reduce((n, name) => Math.max(n, numberOf(name)), 0) + 1;
  const target = path.join(
    dir,
    `${kind}-${timestamp()}-n${String(next).padStart(6, '0')}.db`,
  );
  // Written under another name and renamed when complete: a copy cut short
  // (full disk, power cut) must neither pass for a backup nor stay behind and
  // take the last free space, which the results themselves need.
  removeUnfinished(dir);
  try {
    db.exec(`VACUUM INTO ${sqlString(`${target}${UNFINISHED}`)}`);
    moveFileSync(`${target}${UNFINISHED}`, target);
  } catch (error) {
    removeUnfinished(dir);
    throw error;
  }
  return target;
}

/**
 * Prune `auto-*` backups. Keeps the newest `keepRecent` copies, plus the last
 * copy of every earlier day — so a three-day regatta still has an end-of-day
 * snapshot for each day after the recent window has rolled past it.
 * Returns the deleted paths.
 */
export function pruneAutoBackups(
  dir: string,
  keepRecent: number = MAX_AUTO_BACKUPS,
): string[] {
  if (!fs.existsSync(dir)) return [];
  const autos = fs
    .readdirSync(dir)
    .filter((name) => name.startsWith('auto-') && name.endsWith('.db'))
    .sort(byAge);
  const older = autos.slice(0, Math.max(0, autos.length - keepRecent));
  const lastOfDay = new Map<string, string>();
  older.forEach((name) => {
    // auto-2026-10-27T14-05-09-123Z-n000123.db -> 2026-10-27
    lastOfDay.set(name.slice('auto-'.length, 'auto-'.length + 10), name);
  });
  const dailyKeepers = new Set(lastOfDay.values());
  return older
    .filter((name) => !dailyKeepers.has(name))
    .map((name) => {
      const full = path.join(dir, name);
      fs.rmSync(full, { force: true });
      return full;
    });
}

/**
 * Rolling backups for a live database.
 *
 * `backupIfChanged()` writes an `auto-*` copy only when the connection has
 * made changes since the last one (`total_changes()`), so an idle app does
 * not churn out identical files. Call `start()` once the app is running and
 * `stop()` + `backupIfChanged()` on quit.
 */
interface BackupStatusReport {
  ok: boolean;
  error?: unknown;
}

type BackupStatusListener = (status: BackupStatusReport) => void;

interface AutoBackupOptions {
  intervalMs?: number;
  onStatus?: BackupStatusListener | null;
}

interface AutoBackup {
  /** The backups folder. */
  dir: string;
  /** Called with { ok, error } when backups fail, and when they recover. */
  onStatus(listener: BackupStatusListener): void;
  /** Write an `auto-*` copy now (when there is data); its path, or null. */
  backupNow(): string | null;
  /** Write an `auto-*` copy only if the data changed since the last one. */
  backupIfChanged(): string | null;
  start(): void;
  stop(): void;
}

export function createAutoBackup(
  db: SqlConnection,
  dbPath: string,
  { intervalMs = 5 * 60 * 1000, onStatus = null }: AutoBackupOptions = {},
): AutoBackup {
  const dir = backupDirFor(dbPath);
  // Tell the app when backups start failing and when they work again, so
  // the person at the screen is not relying on copies that are not there.
  let statusListener = onStatus;
  let failing = false;
  const report = (ok: boolean, error?: unknown): void => {
    if (ok === !failing) return;
    failing = !ok;
    if (statusListener) {
      try {
        statusListener({ ok, error });
      } catch (listenerError) {
        console.error('Backup status listener failed:', listenerError);
      }
    }
  };
  let lastBackedUpAt: number | null = null;
  let timer: ReturnType<typeof setInterval> | null = null;

  const backup = (): string | null => {
    try {
      if (!hasUserData(db)) return null;
      const file = writeBackup(db, dir, 'auto');
      lastBackedUpAt = totalChanges(db);
      report(true);
      try {
        pruneAutoBackups(dir);
      } catch (error) {
        logError('removing old automatic backups', error);
      }
      return file;
    } catch (error) {
      // A failed backup must never take scoring down with it.
      console.error('Automatic backup failed:', error);
      report(false, error);
      return null;
    }
  };

  return {
    dir,
    onStatus(listener) {
      statusListener = listener;
    },
    backupNow: backup,
    backupIfChanged() {
      if (lastBackedUpAt !== null && totalChanges(db) === lastBackedUpAt) {
        return null;
      }
      return backup();
    },
    start() {
      if (timer) return;
      timer = setInterval(() => this.backupIfChanged(), intervalMs);
      // Do not keep the process alive just for backups.
      if (typeof timer.unref === 'function') timer.unref();
    },
    stop() {
      if (timer) clearInterval(timer);
      timer = null;
    },
  };
}
