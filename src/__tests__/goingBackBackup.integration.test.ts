/** @jest-environment node */
export {};

/**
 * Which goings back save a copy of the database first: every one that takes
 * back something no saved copy has. Stepping on from a going back does not
 * write the whole database again (a slow disk does it at every click).
 */

// eslint-disable-next-line @typescript-eslint/no-var-requires, import/order
const { DatabaseSync } = require('node:sqlite');

const handlerRegistry: Record<string, (...args: any[]) => any> = {};

jest.mock('electron', () => ({
  ipcMain: {
    handle: jest.fn((channel: string, callback: (...args: any[]) => any) => {
      handlerRegistry[channel] = callback;
    }),
    on: jest.fn(),
  },
  dialog: {},
  app: { getPath: jest.fn(() => '/tmp') },
}));

const mockDbHolder: { current: any } = { current: null };
jest.mock('../main/database/DBManager', () => {
  // eslint-disable-next-line global-require, @typescript-eslint/no-var-requires
  const { createSqliteDbMock } = require('./fixtures/eventLifecycleSchema');
  return { db: createSqliteDbMock(mockDbHolder), dbPath: '/data/app.db' };
});
const mockWriteBackup = jest.fn();
jest.mock('../main/database/backup', () => ({
  ...jest.requireActual('../main/database/backup'),
  writeBackup: (...args: unknown[]) => mockWriteBackup(...args),
}));

/* eslint-disable import/first, import/order */
import { setCallObserver } from '../main/ipcHandlers/handle';
import { journalObserver } from '../main/functions/changeJournal';
/* eslint-enable import/first, import/order */

// eslint-disable-next-line @typescript-eslint/no-var-requires
const { migrate } = require('../main/database/schema');

it('saves a copy before going back, and not again while stepping on from there', async () => {
  jest.spyOn(console, 'log').mockImplementation(() => {});
  require('../main/ipcHandlers/EventHandler');
  setCallObserver(journalObserver);
  const db = new DatabaseSync(':memory:');
  migrate(db);
  mockDbHolder.current = db;
  const call = (channel: string, ...args: any[]) =>
    handlerRegistry[channel]({}, ...args);

  const id = Number(
    (await call('insertEvent', 'Kup', 'Split', '2026-05-01', '2026-05-03'))
      .lastInsertRowid,
  );
  const points: number[] = [];
  const settle = async (place: string) => {
    await call(
      'updateEvent',
      id,
      'Kup',
      place,
      '2026-05-01',
      '2026-05-03',
      'progressive',
      'standard',
      'standard',
      'auto-increase',
    );
    points.push((await call('readEventHistory', id))[0].action_id);
  };
  await settle('Zadar');
  await settle('Rijeka');
  await settle('Pula');

  await call('restoreEventToHistoryPoint', id, points[1]);
  expect(mockWriteBackup).toHaveBeenCalledTimes(1);
  await call('restoreEventToHistoryPoint', id, points[0]);
  await call('restoreEventToHistoryPoint', id, points[2]);
  expect(mockWriteBackup).toHaveBeenCalledTimes(1);

  // Something new was done: that is in no copy yet.
  await settle('Hvar');
  await call('restoreEventToHistoryPoint', id, points[0]);
  expect(mockWriteBackup).toHaveBeenCalledTimes(2);

  // Stepping back one by one: each step writes one change, not every earlier
  // step again (that doubled each time).
  for (let i = 0; i < 8; i += 1) {
    // eslint-disable-next-line no-await-in-loop
    await settle(`Town ${i}`);
  }
  const recorded = () =>
    Number(db.prepare('SELECT COUNT(*) AS n FROM ChangeLog').get().n);
  for (let i = points.length - 2; i > points.length - 8; i -= 1) {
    const before = recorded();
    // eslint-disable-next-line no-await-in-loop
    await call('restoreEventToHistoryPoint', id, points[i]);
    expect(recorded() - before).toBe(1);
  }

  setCallObserver(null);
  db.close();
  jest.restoreAllMocks();
});
