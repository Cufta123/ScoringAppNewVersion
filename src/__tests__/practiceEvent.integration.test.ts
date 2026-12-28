/** @jest-environment node */
/** The practice regatta: what it starts with, and that it stays apart. */
import {
  call,
  handlerRegistry,
  mockDbHolder,
  openDb,
} from './helpers/mainProcess';
import { numberApart, setPractice } from '../main/database/practice';
import { journalObserver } from '../main/functions/changeJournal';
import fillPractice from '../main/functions/practiceEvent';
import { actionTitle } from '../shared/history/describe';

jest.mock('electron', () =>
  jest.requireActual('./helpers/mainProcess').electronMock(),
);
jest.mock('../main/database/DBManager', () =>
  jest.requireActual('./helpers/mainProcess').dbManagerMock(),
);

beforeAll(() => {
  require('../main/ipcHandlers/EventHandler');
  require('../main/ipcHandlers/SnapshotHandler');
  require('../main/ipcHandlers/FinishDraftHandler');
});
afterEach(() => setPractice(false));

it('has eight boats, one to correct and one to remove, and a short history', async () => {
  openDb();
  const { eventId, eventName } = fillPractice('basics', new Date(2026, 11, 31));
  const [event] = await call('readAllEvents');
  expect(event).toMatchObject({
    event_name: eventName,
    start_date: '2026-12-31',
    end_date: '2027-01-01',
  });
  const entries = await call('readBoatsByEvent', eventId);
  expect(entries).toHaveLength(8);
  expect(entries).toContainEqual(
    expect.objectContaining({ sail_number: 41, surname: 'Hrovat' }),
  );
  expect(entries).toContainEqual(expect.objectContaining({ sail_number: 99 }));
  const history = await call('readEventHistory', eventId);
  expect(history.map((action: any) => actionTitle(action))).toHaveLength(2);
});

it('has more boats than one heat takes for the lesson with two', async () => {
  openDb();
  const { eventId } = fillPractice('heats');
  const entries = await call('readBoatsByEvent', eventId);
  expect(entries).toHaveLength(24);
  // Typed without their country, so no number is there twice.
  expect(new Set(entries.map((boat: any) => boat.sail_number)).size).toBe(24);
});

it('is numbered above every real event, and differently each time', () => {
  const ids = [1, 2].map(() => {
    numberApart(openDb());
    return fillPractice('basics').eventId;
  });
  expect(ids[0]).toBeGreaterThan(1_000_000_000);
  expect(ids[1]).toBeGreaterThan(ids[0]);
});

it('refuses to begin in it what would be lost with it', async () => {
  openDb();
  setPractice(true);
  const add = () =>
    call('insertEvent', 'Real', 'Here', '2026-06-01', '2026-06-02');
  await expect(add()).rejects.toThrow(/nothing made in it is kept/);
  await expect(call('importEventSnapshotFromFile')).rejects.toThrow(
    /nothing made in it is kept/,
  );
  setPractice(false);
  await expect(add()).resolves.toEqual({ lastInsertRowid: 1 });
});

it('keeps a finish order typed in it away from the real ones', async () => {
  openDb();
  const race = { heatName: 'Heat A1', raceNumber: 0 };
  const draft = { ...race, savedAt: new Date().toISOString() };
  setPractice(true);
  await call('keepFinishDraft', 1, race, draft);
  expect(await call('readFinishDraft', 1, race)).toEqual(draft);
  setPractice(false);
  expect(await call('readFinishDraft', 1, race)).toBeNull();
});

it('gives a call that crossed over to the other data no line in the history', () => {
  // The app gives each database an object of its own; the mock is one object.
  const { db } = jest.requireMock('../main/database/DBManager');
  openDb();
  const mark = journalObserver.before();
  expect(mark.data).toBe(db);
  fillPractice('basics');
  mockDbHolder.current
    .prepare("UPDATE Events SET event_location = 'Elsewhere'")
    .run();
  const actions = () =>
    mockDbHolder.current
      .prepare('SELECT COUNT(*) AS n FROM ChangeActions')
      .get().n;
  const before = actions();
  journalObserver.after({ ...mark, data: {} as typeof mark.data }, 'x');
  expect(actions()).toBe(before);
  journalObserver.after(mark, 'updateEvent');
  expect(actions()).toBe(before + 1);
  expect(Object.keys(handlerRegistry)).toContain('insertEvent');
});
