/**
 * Opens the app's data file, or, when it is damaged or gone, the newest good
 * safety copy in its place.
 *
 * A laptop that loses power or has a dying disk can leave a file SQLite
 * cannot read. The copies are right beside it (backup.ts), but the people who
 * use the app cannot be asked to find a hidden folder and copy a file over
 * another with a regatta waiting. The damaged file is kept, under another
 * name; what the copy does not have is said in the window (RecoveredData).
 */
import fs from 'fs';
import path from 'path';
import { moveFileSync } from '../moveFile';
import { classifyDatabaseFailure } from '../../shared/errors/explainError';
import { backupDirFor, byAge, hasUserData } from './backup';
import type { SqlConnection } from './connection';

interface Closable extends SqlConnection {
  close(): void;
}

interface Opened<D> {
  db: D;
  /** Set when a safety copy was opened. */
  recovered: { why: 'damaged' | 'missing'; copyFrom: string } | null;
}

/** "auto-2026-10-27T14-05-09-123Z-n000123.db" -> "2026-10-27T14:05:09.123Z" */
const madeAt = (name: string): string | null => {
  const found = /(\d{4}-\d\d-\d\d)T(\d\d)-(\d\d)-(\d\d)-(\d{3})Z.*\.db$/.exec(
    name,
  );
  if (!found) return null;
  const [, day, hours, minutes, seconds, ms] = found;
  return `${day}T${hours}:${minutes}:${seconds}.${ms}Z`;
};

/** Every finished safety copy, of any kind, newest first. */
const copiesIn = (dir: string): { file: string; copyFrom: string }[] => {
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .sort((a, b) => byAge(b, a))
    .flatMap((name) => {
      const copyFrom = madeAt(name);
      return copyFrom ? [{ file: path.join(dir, name), copyFrom }] : [];
    });
};

/**
 * What `quick_check` also reports but loses nothing: a value it would not
 * expect (a NULL where none belongs), and space in the file nothing uses.
 * Opening an older copy for these would lose results for no reason.
 */
const HARMLESS = [
  /^\*\*\* in database /,
  /^NULL value in /,
  /^CHECK constraint failed/,
  /^\w+ value in /,
  /^Page \d+(: | is )never used$/,
];

/** Throws when the file's pages are not whole. */
function checkWhole(db: SqlConnection): void {
  const rows = db.prepare('PRAGMA quick_check').all() as {
    quick_check: string;
  }[];
  const damage = rows
    .flatMap((row) => row.quick_check.split('\n'))
    .find(
      (line) =>
        line !== '' &&
        line !== 'ok' &&
        !HARMLESS.some((harmless) => harmless.test(line)),
    );
  if (damage) {
    throw Object.assign(new Error(`The file is damaged: ${damage}`), {
      code: 'SQLITE_CORRUPT',
    });
  }
}

/** The database file and what SQLite keeps beside it. */
const PARTS = ['', '-wal', '-shm'];

export default function openDatabase<D extends Closable>(
  dbPath: string,
  open: (file: string) => D,
): Opened<D> {
  const openWhole = (file: string): D => {
    const db = open(file);
    try {
      checkWhole(db);
      return db;
    } catch (error) {
      db.close();
      throw error;
    }
  };

  /** Put the newest good copy in place of the file; null when none is good. */
  const recover = (why: 'damaged' | 'missing'): Opened<D> | null => {
    const trial = `${dbPath}.restoring`;
    const clearTrial = () =>
      PARTS.forEach((part) => fs.rmSync(`${trial}${part}`, { force: true }));
    const good = copiesIn(backupDirFor(dbPath)).find(({ file }) => {
      clearTrial();
      try {
        fs.copyFileSync(file, trial);
        const copy = openWhole(trial);
        const holdsData = hasUserData(copy);
        copy.close();
        return holdsData;
      } catch (error) {
        console.error(`The safety copy ${file} cannot be used:`, error);
        return false;
      }
    });
    if (!good) {
      clearTrial();
      return null;
    }
    // The `-wal` beside a lost file belongs to that file: SQLite would write
    // it into the copy.
    const aside = `${dbPath.replace(/\.db$/, '')}.${why}-${new Date()
      .toISOString()
      .replace(/[:.]/g, '-')}.db`;
    PARTS.forEach((part) => {
      if (fs.existsSync(`${dbPath}${part}`)) {
        moveFileSync(`${dbPath}${part}`, `${aside}${part}`);
      }
    });
    moveFileSync(trial, dbPath);
    clearTrial();
    return { db: open(dbPath), recovered: { why, copyFrom: good.copyFrom } };
  };

  const empty = !fs.existsSync(dbPath) || fs.statSync(dbPath).size === 0;
  if (empty) {
    // The first start ever has no copies, and gets a new file.
    return recover('missing') ?? { db: open(dbPath), recovered: null };
  }
  try {
    return { db: openWhole(dbPath), recovered: null };
  } catch (error) {
    if (classifyDatabaseFailure(error) !== 'damaged') throw error;
    console.error('The data file is damaged:', error);
    const instead = recover('damaged');
    if (instead) return instead;
    throw error;
  }
}
