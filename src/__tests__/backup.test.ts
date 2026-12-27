/** @jest-environment node */
export {};

// eslint-disable-next-line @typescript-eslint/no-var-requires, import/order
const { DatabaseSync } = require('node:sqlite');
// eslint-disable-next-line @typescript-eslint/no-var-requires, import/order
const fs = require('fs');
// eslint-disable-next-line @typescript-eslint/no-var-requires, import/order
const os = require('os');
// eslint-disable-next-line @typescript-eslint/no-var-requires, import/order
const path = require('path');
// eslint-disable-next-line @typescript-eslint/no-var-requires, import/order
const backup = require('../main/database/backup');

describe('automatic backups', () => {
  let workDir: string;
  let dbPath: string;
  let db: any;

  beforeEach(() => {
    workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'scoring-backup-'));
    dbPath = path.join(workDir, 'scoring_app.db');
    db = new DatabaseSync(dbPath);
    db.exec(`
      CREATE TABLE Events (event_id INTEGER PRIMARY KEY, event_name TEXT);
      CREATE TABLE Sailors (sailor_id INTEGER PRIMARY KEY, name TEXT);
    `);
  });

  afterEach(() => {
    db.close();
    fs.rmSync(workDir, { recursive: true, force: true });
  });

  const backupFiles = () =>
    fs.existsSync(backup.backupDirFor(dbPath))
      ? fs.readdirSync(backup.backupDirFor(dbPath)).sort()
      : [];

  it('writes a complete, readable copy of the live database', () => {
    db.exec("INSERT INTO Events VALUES (1, 'Kup Rogoznice')");

    const file = backup.writeBackup(db, backup.backupDirFor(dbPath), 'auto');

    const copy = new DatabaseSync(file);
    expect(copy.prepare('SELECT event_name FROM Events').get()).toEqual({
      event_name: 'Kup Rogoznice',
    });
    copy.close();
  });

  it('leaves nothing behind when the disk fills up half way', () => {
    db.exec("INSERT INTO Events VALUES (1, 'Kup')");
    const dir = backup.backupDirFor(dbPath);
    const good = backup.writeBackup(db, dir, 'auto');
    // What SQLite does on a full disk: a part of the copy, its journal, and
    // the error (seen on a 4 MB disk image).
    const fullDisk = {
      exec: (sql: string) => {
        const file = sql.match(/VACUUM INTO '(.*)'/)![1];
        fs.writeFileSync(file, 'SQLite format 3 - and no more');
        fs.writeFileSync(`${file}-journal`, 'x');
        throw new Error('database or disk is full');
      },
    };
    expect(() => backup.writeBackup(fullDisk, dir, 'auto')).toThrow(/full/);
    expect(backupFiles()).toEqual([path.basename(good)]);
  });

  it('clears away a copy the last power cut left unfinished', () => {
    const dir = backup.backupDirFor(dbPath);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'auto-2026.db.unfinished'), 'half');
    const file = backup.writeBackup(db, dir, 'auto');
    expect(backupFiles()).toEqual([path.basename(file)]);
  });

  it('skips an empty database — a fresh install has nothing to lose', () => {
    const auto = backup.createAutoBackup(db, dbPath);
    expect(auto.backupNow()).toBeNull();
    expect(backupFiles()).toEqual([]);
  });

  it('backs up again only after something changed', () => {
    db.exec("INSERT INTO Events VALUES (1, 'Kup')");
    const auto = backup.createAutoBackup(db, dbPath);

    expect(auto.backupIfChanged()).not.toBeNull();
    expect(auto.backupIfChanged()).toBeNull();

    db.exec("INSERT INTO Sailors VALUES (1, 'Ana')");
    expect(auto.backupIfChanged()).not.toBeNull();
    expect(backupFiles()).toHaveLength(2);
  });

  it('says once when backups stop working, and again when they work', () => {
    db.exec("INSERT INTO Events VALUES (1, 'Kup')");
    const statuses: boolean[] = [];
    const auto = backup.createAutoBackup(db, dbPath);
    auto.onStatus(({ ok }: { ok: boolean }) => statuses.push(ok));
    jest.spyOn(console, 'error').mockImplementation(() => {});

    // The backups folder cannot be created: a file is in its way.
    const dir = backup.backupDirFor(dbPath);
    fs.writeFileSync(dir, 'in the way');
    expect(auto.backupNow()).toBeNull();
    expect(auto.backupNow()).toBeNull();
    expect(statuses).toEqual([false]);

    fs.rmSync(dir);
    expect(auto.backupNow()).not.toBeNull();
    expect(auto.backupNow()).not.toBeNull();
    expect(statuses).toEqual([false, true]);
    jest.restoreAllMocks();
  });

  it('keeps the recent copies plus the last copy of each earlier day', () => {
    const dir = backup.backupDirFor(dbPath);
    fs.mkdirSync(dir, { recursive: true });
    const names = [
      'auto-2026-10-25T09-00-00-000Z.db',
      'auto-2026-10-25T17-00-00-000Z.db', // last of 25th -> kept
      'auto-2026-10-26T09-00-00-000Z.db',
      'auto-2026-10-26T18-00-00-000Z.db', // last of 26th -> kept
      'auto-2026-10-27T09-00-00-000Z.db', // recent -> kept
      'auto-2026-10-27T09-05-00-000Z.db', // recent -> kept
      'pre-migration-v0-to-v2-2026-01-01T00-00-00-000Z.db', // never pruned
    ];
    names.forEach((name) => fs.writeFileSync(path.join(dir, name), ''));

    backup.pruneAutoBackups(dir, 2);

    expect(backupFiles()).toEqual([
      'auto-2026-10-25T17-00-00-000Z.db',
      'auto-2026-10-26T18-00-00-000Z.db',
      'auto-2026-10-27T09-00-00-000Z.db',
      'auto-2026-10-27T09-05-00-000Z.db',
      'pre-migration-v0-to-v2-2026-01-01T00-00-00-000Z.db',
    ]);
  });

  it('keeps the copies made last, whatever the clock says', () => {
    db.exec("INSERT INTO Events VALUES (1, 'Kup')");
    const dir = backup.backupDirFor(dbPath);
    const made: string[] = [];
    const makeCopies = (moment: string, count: number) => {
      jest.useFakeTimers({ now: new Date(moment) });
      for (let i = 0; i < count; i += 1) {
        jest.advanceTimersByTime(60_000);
        made.push(path.basename(backup.writeBackup(db, dir, 'auto')));
      }
      jest.useRealTimers();
    };
    makeCopies('2026-10-27T09:00:00Z', 4);
    // The clock battery is dead: after a power cut it is 2009 again, twice.
    makeCopies('2009-01-01T00:00:00Z', 2);
    makeCopies('2009-01-01T00:00:00Z', 2);

    backup.pruneAutoBackups(dir, 3);

    // The last three, and of those before them the last of each day.
    expect(backupFiles().sort(backup.byAge)).toEqual([
      made[3],
      made[4],
      ...made.slice(-3),
    ]);
  });
});
