/** @jest-environment node */
/** A damaged or lost data file, on real files and a real SQLite. */
import fs from 'fs';
import os from 'os';
import path from 'path';
import { DatabaseSync } from 'node:sqlite';
import openDatabase from '../main/database/openDatabase';
import { backupDirFor, writeBackup } from '../main/database/backup';

let dir: string;
let dbPath: string;

const open = (file: string) => {
  const db = new DatabaseSync(file);
  db.exec('PRAGMA journal_mode = WAL');
  return db;
};
const names = (db: DatabaseSync) =>
  db
    .prepare('SELECT event_name FROM Events ORDER BY event_id')
    .all()
    .map((row) => (row as { event_name: string }).event_name);

/** A file with enough rows to have many pages, and `copies` beside it. */
const makeFile = (copies = 1) => {
  const db = open(dbPath);
  db.exec(`CREATE TABLE Events (event_id INTEGER PRIMARY KEY, event_name TEXT, pad TEXT);
           CREATE TABLE Sailors (sailor_id INTEGER PRIMARY KEY);`);
  for (let i = 1; i <= copies; i += 1) {
    db.prepare('INSERT INTO Events VALUES (?, ?, ?)').run(
      i,
      `Kup ${i}`,
      'x'.repeat(20000),
    );
    // One a day: copies of one millisecond have no newest.
    fs.renameSync(
      writeBackup(db as never, backupDirFor(dbPath), 'auto'),
      path.join(backupDirFor(dbPath), `auto-2026-10-0${i}T14-05-09-123Z.db`),
    );
  }
  db.prepare("INSERT INTO Events VALUES (99, 'after the copy', '')").run();
  db.close();
};
const damage = (file: string, from = 0) => {
  const bytes = fs.readFileSync(file);
  bytes.fill(7, from, bytes.length);
  fs.writeFileSync(file, bytes);
};
const copies = () => fs.readdirSync(backupDirFor(dbPath)).sort();
const beside = () =>
  fs.readdirSync(dir).filter((name) => /damaged|missing/.test(name));

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'iom-open-'));
  dbPath = path.join(dir, 'scoring_app.db');
  jest.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => {
  jest.restoreAllMocks();
  fs.rmSync(dir, { recursive: true, force: true });
});

it('opens a good file as it is', () => {
  makeFile();
  const { db, recovered } = openDatabase(dbPath, open);
  expect(recovered).toBeNull();
  expect(names(db)).toEqual(['Kup 1', 'after the copy']);
  db.close();
});

it('keeps a file that only has unused space or an odd value in it', () => {
  makeFile();
  const before = open(dbPath);
  before.exec(`CREATE TABLE Gone (x TEXT);
               CREATE TABLE Odd (x TEXT);
               INSERT INTO Odd VALUES (NULL);`);
  before.prepare('INSERT INTO Gone VALUES (?)').run('y'.repeat(50000));
  // node:sqlite guards the schema table unless told otherwise.
  (
    before as unknown as { enableDefensive?: (on: boolean) => void }
  ).enableDefensive?.(false);
  before.exec(`PRAGMA writable_schema = ON;
               DELETE FROM sqlite_schema WHERE name = 'Gone';
               UPDATE sqlite_schema SET sql = 'CREATE TABLE Odd (x TEXT NOT NULL)'
                WHERE name = 'Odd';`);
  before.close();
  const { db, recovered } = openDatabase(dbPath, open);
  const said = JSON.stringify(db.prepare('PRAGMA quick_check').all());
  expect(said).toContain('never used');
  expect(said).toContain('NULL value in Odd.x');
  expect(recovered).toBeNull();
  expect(names(db)).toEqual(['Kup 1', 'after the copy']);
  db.close();
});

it('makes a new file at the first start', () => {
  const { db, recovered } = openDatabase(dbPath, open);
  expect(recovered).toBeNull();
  db.close();
  expect(fs.existsSync(dbPath)).toBe(true);
});

it.each([
  ['from its first byte', 0],
  ['in the middle', 4096],
])('opens the newest copy when the file is damaged %s', (_where, from) => {
  makeFile(2);
  damage(dbPath, from);
  const { db, recovered } = openDatabase(dbPath, open);
  expect(names(db)).toEqual(['Kup 1', 'Kup 2']);
  expect(recovered).toEqual({
    why: 'damaged',
    copyFrom: '2026-10-02T14:05:09.123Z',
  });
  // The damaged file is kept, and the copies are untouched.
  expect(beside()).toHaveLength(1);
  expect(copies()).toHaveLength(2);
  db.close();
  expect(openDatabase(dbPath, open).recovered).toBeNull();
});

it('passes over a copy that is damaged too', () => {
  makeFile(3);
  damage(dbPath);
  damage(path.join(backupDirFor(dbPath), copies()[2]), 4096);
  const { db } = openDatabase(dbPath, open);
  expect(names(db)).toEqual(['Kup 1', 'Kup 2']);
  db.close();
});

it.each([
  ['gone', () => fs.rmSync(dbPath)],
  ['empty', () => fs.truncateSync(dbPath, 0)],
])('opens the newest copy when the file is %s', (_how, lose) => {
  makeFile();
  lose();
  // What SQLite kept beside the lost file must not get into the copy.
  fs.writeFileSync(`${dbPath}-wal`, 'left behind');
  const { db, recovered } = openDatabase(dbPath, open);
  expect(recovered?.why).toBe('missing');
  expect(names(db)).toEqual(['Kup 1']);
  expect(beside().some((name) => name.endsWith('-wal'))).toBe(true);
  db.close();
});

it('fails with the reason when there is no good copy, and changes nothing', () => {
  makeFile(1);
  damage(dbPath);
  damage(path.join(backupDirFor(dbPath), copies()[0]));
  const before = fs.readFileSync(dbPath);
  expect(() => openDatabase(dbPath, open)).toThrow(/not a database/);
  expect(fs.readFileSync(dbPath).equals(before)).toBe(true);
  expect(fs.readdirSync(dir).sort()).toEqual(['backups', 'scoring_app.db']);
});

it('leaves a file alone that is only busy', () => {
  makeFile();
  const busy = Object.assign(new Error('database is locked'), {
    code: 'SQLITE_BUSY',
  });
  expect(() =>
    openDatabase(dbPath, () => {
      throw busy;
    }),
  ).toThrow('database is locked');
  expect(beside()).toEqual([]);
});

it('opens the last copy made, also when the clock went back to 2009', () => {
  // Three copies of an earlier version, without a number.
  makeFile(3);
  const db = open(dbPath);
  jest.useFakeTimers({ now: new Date('2009-01-01T00:03:00Z') });
  try {
    writeBackup(db as never, backupDirFor(dbPath), 'auto');
    db.exec("INSERT INTO Events VALUES (100, 'last race', '')");
    writeBackup(db as never, backupDirFor(dbPath), 'before-going-back');
  } finally {
    jest.useRealTimers();
  }
  db.close();
  damage(dbPath);

  const opened = openDatabase(dbPath, open);
  expect(names(opened.db)).toEqual([
    'Kup 1',
    'Kup 2',
    'Kup 3',
    'after the copy',
    'last race',
  ]);
  expect(opened.recovered?.copyFrom).toMatch(/^2009-01-01T00:03/);
  opened.db.close();
});
