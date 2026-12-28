/** @jest-environment node */
/**
 * "Save backup file…" and opening one again: the file is whole or not touched,
 * a backup that is saved is reported as saved, and a stick that cannot be read
 * is not called a wrong file. Real handler, real SQLite, real files.
 */
import fs from 'fs';
import os from 'os';
import path from 'path';
import { dialog } from 'electron';
import { call, openDb } from './helpers/mainProcess';
import { realEvent } from './fixtures/realEvent';

jest.mock('electron', () => ({
  ...jest.requireActual('./helpers/mainProcess').electronMock(),
  dialog: { showSaveDialog: jest.fn(), showOpenDialog: jest.fn() },
}));
jest.mock('../main/database/DBManager', () =>
  jest.requireActual('./helpers/mainProcess').dbManagerMock(),
);

let db: any;
let eventId: number;
let folder: string;
let file: string;

beforeAll(() => {
  require('../main/ipcHandlers/EventHandler');
  require('../main/ipcHandlers/HeatRaceHandler');
  require('../main/ipcHandlers/SnapshotHandler');
});
beforeEach(async () => {
  jest.spyOn(console, 'error').mockImplementation(() => {});
  db = openDb();
  const event = realEvent(db, call);
  eventId = await event.createEvent('Backup');
  await event.enterBoats(eventId, [101, 102]);
  folder = fs.mkdtempSync(path.join(os.tmpdir(), 'iom-backup-'));
  file = path.join(folder, 'Backup_snapshot.json');
  jest
    .mocked(dialog.showSaveDialog)
    .mockResolvedValue({ canceled: false, filePath: file });
});
afterEach(() => {
  jest.restoreAllMocks();
  fs.rmSync(folder, { recursive: true });
});

const save = () => call('exportEventSnapshotToFile', eventId);
const files = () => fs.readdirSync(folder);

it('saves the event, over the last backup', async () => {
  fs.writeFileSync(file, 'the last backup');
  expect(await save()).toEqual({ success: true, filePath: file });
  expect(JSON.parse(fs.readFileSync(file, 'utf8')).tables.Events).toHaveLength(
    1,
  );
  expect(files()).toEqual([path.basename(file)]);
  expect(await call('readBackupFiles', eventId)).toMatchObject([
    { filePath: file, exists: true },
  ]);
});

it('a stick pulled out half-way: the last backup is still whole', async () => {
  fs.writeFileSync(file, 'the last backup');
  const open = fs.promises.open.bind(fs.promises);
  jest.spyOn(fs.promises, 'open').mockImplementation(async (...args) => {
    const handle = await open(...args);
    const write = handle.writeFile.bind(handle);
    handle.writeFile = async (text) => {
      await write(String(text).slice(0, 100));
      throw Object.assign(new Error('i/o error'), { code: 'EIO' });
    };
    return handle;
  });
  await expect(save()).rejects.toThrow();
  expect(fs.readFileSync(file, 'utf8')).toBe('the last backup');
  expect(files()).toEqual([path.basename(file)]);
});

it('is saved even when the app cannot note it in its list', async () => {
  const prepare = db.prepare.bind(db);
  jest.spyOn(db, 'prepare').mockImplementation(((sql: string) => {
    if (sql.includes('INSERT INTO BackupFiles')) {
      throw Object.assign(new Error('database or disk is full'), {
        code: 'SQLITE_FULL',
      });
    }
    return prepare(sql);
  }) as any);
  expect(await save()).toEqual({ success: true, filePath: file });
  expect(files()).toEqual([path.basename(file)]);
});

describe('opening a backup file', () => {
  beforeEach(() => {
    jest
      .mocked(dialog.showOpenDialog)
      .mockResolvedValue({ canceled: false, filePaths: [file] });
  });
  const open = () => call('importEventSnapshotFromFile');

  it('a stick that cannot be read: says so, not that the file is wrong', async () => {
    await save();
    const read = fs.readFileSync.bind(fs);
    jest.spyOn(fs, 'readFileSync').mockImplementation(((
      from: string,
      ...rest: any[]
    ) => {
      if (from === file) {
        throw Object.assign(new Error('EIO: i/o error, read'), {
          code: 'EIO',
        });
      }
      return (read as any)(from, ...rest);
    }) as any);
    await expect(open()).rejects.toThrow(/take the stick out, put it back in/);
  });

  it('a stick that is gone', async () => {
    await expect(open()).rejects.toThrow(/USB stick may have been taken out/);
  });

  it('half a file: another copy may be whole', async () => {
    await save();
    const text = fs.readFileSync(file, 'utf8');
    fs.writeFileSync(file, text.slice(0, text.length / 2));
    await expect(open()).rejects.toThrow(
      /not a whole event backup.*Choose another copy/,
    );
  });
});

it('the file to open is looked for where the last one was, while that is there', async () => {
  const opened = () =>
    jest.mocked(dialog.showOpenDialog).mock.lastCall?.at(-1) as {
      defaultPath?: string;
    };
  const canceled = { canceled: true, filePaths: [] };
  jest.mocked(dialog.showOpenDialog).mockResolvedValue(canceled);
  await call('importEventSnapshotFromFile');
  expect(opened()).not.toHaveProperty('defaultPath');

  // Where it was saved…
  await save();
  await call('importEventSnapshotFromFile');
  expect(opened().defaultPath).toBe(folder);

  // …or opened from, once one was.
  const stick = fs.mkdtempSync(path.join(os.tmpdir(), 'iom-stick-'));
  const copy = path.join(stick, 'copy.json');
  fs.writeFileSync(copy, 'not a backup');
  jest
    .mocked(dialog.showOpenDialog)
    .mockResolvedValueOnce({ canceled: false, filePaths: [copy] });
  await expect(call('importEventSnapshotFromFile')).rejects.toThrow(
    /not a whole/,
  );
  await call('importEventSnapshotFromFile');
  expect(opened().defaultPath).toBe(stick);

  // The stick is out.
  fs.rmSync(stick, { recursive: true });
  await call('importEventSnapshotFromFile');
  expect(opened().defaultPath).toBe(folder);
});
