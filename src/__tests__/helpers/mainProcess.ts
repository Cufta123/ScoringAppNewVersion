/**
 * The main process for tests that run the real IPC handlers on a real SQLite
 * engine. A test file puts it in place of Electron and of the app's database:
 *
 *   jest.mock('electron', () =>
 *     jest.requireActual('./helpers/mainProcess').electronMock(),
 *   );
 *   jest.mock('../main/database/DBManager', () =>
 *     jest.requireActual('./helpers/mainProcess').dbManagerMock(),
 *   );
 *
 * then requires the handler files it needs, opens a database with `openDb`
 * and calls the handlers with `call`.
 */
import fs from 'fs';
import os from 'os';
import path from 'path';
import { createSqliteDbMock } from '../fixtures/eventLifecycleSchema';

type Handler = (...args: any[]) => any;

/** Every handler the required files registered, by channel. */
export const handlerRegistry: Record<string, Handler> = {};

/** The database the handlers work on. */
export const mockDbHolder: { current: any } = { current: null };

export const electronMock = () => ({
  ipcMain: {
    handle: jest.fn((channel: string, callback: Handler) => {
      handlerRegistry[channel] = callback;
    }),
    on: jest.fn(),
  },
  dialog: { showSaveDialog: jest.fn(), showOpenDialog: jest.fn() },
  app: { getPath: jest.fn(() => '/tmp') },
});

export const dbManagerMock = () => {
  // Where the app keeps its files beside the database: one per test file, as
  // one process runs several.
  const filesDir = path.join(
    os.tmpdir(),
    'iom-regatta-tests',
    path.basename(expect.getState().testPath ?? 'test'),
  );
  fs.mkdirSync(filesDir, { recursive: true });
  return {
    db: createSqliteDbMock(mockDbHolder),
    dbPath: path.join(filesDir, 'scoring_app.db'),
  };
};

/** Call a handler as the renderer does. */
export const call: Handler = (channel: string, ...args) =>
  handlerRegistry[channel]({}, ...args);

/** A new, empty database of the current version, which the handlers now use. */
export function openDb(): any {
  /* eslint-disable global-require */
  const { DatabaseSync } = require('node:sqlite');
  const { migrate } = require('../../main/database/schema');
  /* eslint-enable global-require */
  const db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys = ON');
  migrate(db);
  mockDbHolder.current = db;
  return db;
}

/** A late entry (after a race) in no heat, DNC so far: `LateEntryChoice`. */
export const IN_NO_HEAT = { heatId: null, missed: { kind: 'DNC' } };

/**
 * Enter a boat as the screen does: once, and when the answer is a question
 * (a race is scored already), again with what a seeded choice says: one of
 * the heats offered, and DNC, average or given points for the races missed.
 */
export async function enterAsAsked(
  enter: (late?: unknown) => Promise<any>,
  { heat, missed }: { heat: number; missed: number },
): Promise<any> {
  const answer = await enter();
  if (answer?.status !== 'racingStarted') return answer;
  const { heats } = answer.lateEntry;
  return enter({
    heatId: heats.length > 0 ? heats[heat % heats.length].heat_id : null,
    missed: [{ kind: 'DNC' }, { kind: 'RDG1' }, { kind: 'RDG3', points: 2.5 }][
      missed % 3
    ],
  });
}
