/** @jest-environment node */
export {};

/**
 * Sailor and boat details in an event's history: recorded, undone one by
 * one, taken back, and entered again as if for the first time. Real handlers,
 * real SQLite.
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
  dialog: { showSaveDialog: jest.fn(), showOpenDialog: jest.fn() },
  app: { getPath: jest.fn(() => '/tmp') },
}));

const mockDbHolder: { current: any } = { current: null };
jest.mock('../main/database/DBManager', () => {
  // eslint-disable-next-line global-require, @typescript-eslint/no-var-requires
  const { createSqliteDbMock } = require('./fixtures/eventLifecycleSchema');
  // eslint-disable-next-line no-use-before-define
  return { db: createSqliteDbMock(mockDbHolderRef) };
});
const mockDbHolderRef = mockDbHolder;

/* eslint-disable import/first, import/order */
import { setCallObserver } from '../main/ipcHandlers/handle';
import { journalObserver } from '../main/functions/changeJournal';
import { summarizeAction } from '../shared/history/describe';
import {
  START_OF_HISTORY,
  startsBeforeHistory,
  undoneActions,
} from '../shared/history/restore';
import { whyNotRevertable } from '../shared/history/revert';
/* eslint-enable import/first, import/order */

// eslint-disable-next-line @typescript-eslint/no-var-requires
const { MIGRATIONS, migrate } = require('../main/database/schema');

const call = async (channel: string, ...args: any[]) =>
  handlerRegistry[channel]({}, ...args);

let db: any;

const newEvent = async (name: string) =>
  Number(
    (await call('insertEvent', name, 'Split', '2026-05-01', '2026-05-03'))
      .lastInsertRowid,
  );
const IVANA = {
  name: 'Ivana',
  surname: 'Horvat',
  clubName: 'JK Split',
  country: 'CRO',
  sailNumber: '5',
  model: 'Kantun',
  categoryId: 3,
};
const entries = async (eventId: number) =>
  (await call('readBoatsByEvent', eventId))
    .map((b: any) =>
      [
        `${b.boat_country} ${b.sail_number}`,
        `${b.name} ${b.surname}`,
        b.club_name,
        b.category_name,
        b.model,
      ].join(', '),
    )
    .sort();
const edit = async (eventId: number, sail: string, change: object) => {
  const b = (await call('readBoatsByEvent', eventId)).find(
    (row: any) => String(row.sail_number) === sail,
  );
  await call('updateSailor', {
    name: b.name,
    surname: b.surname,
    category_name: b.category_name,
    club_name: b.club_name,
    originalClubName: b.club_name,
    boat_id: b.boat_id,
    sail_number: b.sail_number,
    country: b.boat_country,
    model: b.model,
    event_id: eventId,
    ...change,
  });
};
const history = (eventId: number) => call('readEventHistory', eventId);
const lines = async (eventId: number) =>
  (await history(eventId)).map((action: any) => {
    const { label, lines: said } = summarizeAction(action);
    return [label, ...said].join(' | ');
  });

beforeAll(() => {
  jest.spyOn(console, 'log').mockImplementation(() => {});
  jest.spyOn(console, 'error').mockImplementation(() => {});
  require('../main/ipcHandlers/SailorHandler');
  require('../main/ipcHandlers/EventHandler');
  require('../main/ipcHandlers/HeatRaceHandler');
  setCallObserver(journalObserver);
});
afterAll(() => {
  setCallObserver(null);
  jest.restoreAllMocks();
});
beforeEach(() => {
  db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys = ON');
  migrate(db);
  mockDbHolder.current = db;
});
afterEach(() => db.close());

it('a correction is in the history in words, and is undone and redone from there', async () => {
  const event = await newEvent('Kup');
  await call('enterSailorInEvent', IVANA, event);
  const before = await entries(event);
  await edit(event, '5', {
    name: 'Ivna',
    club_name: 'JK Zadar',
    category_name: 'MASTER',
    sail_number: '7',
  });
  const after = await entries(event);
  expect(after).toEqual(['CRO 7, Ivna Horvat, JK Zadar, MASTER, Kantun']);
  expect((await lines(event))[0]).toBe(
    'Sailor or boat details changed | CRO 5: First name: Ivana → Ivna; Club: JK Split → JK Zadar; Subgroup: SENIOR → MASTER | CRO 5: Sail number: 5 → 7',
  );

  const [change] = await history(event);
  expect(whyNotRevertable(change)).toBeNull();
  const undo = await call('revertHistoryAction', event, change.action_id);
  expect(await entries(event)).toEqual(before);
  expect(undoneActions(await history(event))).toEqual(
    new Set([change.action_id]),
  );
  await call('revertHistoryAction', event, undo.actionId);
  expect(await entries(event)).toEqual(after);
});

it('undoing an older correction keeps a later one of another field, and never overwrites the same field', async () => {
  const event = await newEvent('Kup');
  await call('enterSailorInEvent', IVANA, event);
  await edit(event, '5', { name: 'Ivna' });
  const [rename] = await history(event);
  await edit(event, '5', { surname: 'Kos' });
  await call('revertHistoryAction', event, rename.action_id);
  expect(await entries(event)).toEqual([
    'CRO 5, Ivana Kos, JK Split, SENIOR, Kantun',
  ]);

  await edit(event, '5', { name: 'Iva' });
  const [toIva] = await history(event);
  await edit(event, '5', { name: 'Ina' });
  await expect(
    call('revertHistoryAction', event, toIva.action_id),
  ).rejects.toThrow(/details of CRO 5 were changed again later/);
});

it('a wrong name, taken back, can be entered again right: the boat is nobody’s then', async () => {
  const event = await newEvent('Kup');
  const [created] = await history(event);
  await call(
    'enterSailorInEvent',
    { ...IVANA, name: 'Marko', model: 'Britpop' },
    event,
  );
  await call('restoreEventToHistoryPoint', event, created.action_id);
  expect(
    await call('previewSailorImport', [
      { name: 'Ivana', surname: 'Horvat', sail_number: '5', country: 'CRO' },
    ]),
  ).toEqual({ conflicts: [] });
  expect(await call('enterSailorInEvent', IVANA, event)).toMatchObject({
    status: 'entered',
  });
  expect(await entries(event)).toEqual([
    'CRO 5, Ivana Horvat, JK Split, SENIOR, Kantun',
  ]);
  // In an event, she is somebody's: the question is still asked.
  expect(
    await call(
      'enterSailorInEvent',
      { ...IVANA, name: 'Marko' },
      await newEvent('Drugi'),
    ),
  ).toMatchObject({ status: 'ownerConflict', ownerName: 'Ivana Horvat' });
});

it('an import, taken back and repeated, gives the same entries', async () => {
  const event = await newEvent('Kup');
  const [created] = await history(event);
  const rows = ['5', '6'].map((sail) => ({
    name: `Ime${sail}`,
    surname: 'Prezime',
    club_name: '',
    sail_number: sail,
    country: 'CRO',
    model: '',
    category_name: '',
    eventId: event,
  }));
  await call('importSailors', rows);
  const first = await entries(event);
  await edit(event, '5', { category_name: 'MASTER', club_name: 'JK Bol' });
  await call('restoreEventToHistoryPoint', event, created.action_id);
  expect(await entries(event)).toEqual([]);
  await call('importSailors', rows);
  expect(await entries(event)).toEqual(first);
  expect((await lines(event))[0]).toMatch(/^Boats imported from a file \| /);
});

it('two events with one boat: each keeps its own history, and neither blocks the other', async () => {
  const a = await newEvent('A');
  const b = await newEvent('B');
  await call('enterSailorInEvent', IVANA, a);
  await call('enterSailorInEvent', IVANA, b);
  await call(
    'enterSailorInEvent',
    { ...IVANA, name: 'Ana', sailNumber: '7' },
    b,
  );
  const [entered] = await history(a);
  const inB = await history(b);
  // CRO 7 is taken in B, not in A: B does not refuse A's correction.
  await edit(a, '5', { sail_number: '7' });
  expect(await entries(a)).toEqual([
    'CRO 7, Ivana Horvat, JK Split, SENIOR, Kantun',
  ]);
  await call('restoreEventToHistoryPoint', a, entered.action_id);
  expect(await entries(a)).toEqual([
    'CRO 5, Ivana Horvat, JK Split, SENIOR, Kantun',
  ]);
  // In B the go-back in A is a change of her details, not a go-back of B.
  const now = await history(b);
  expect(now.slice(2)).toEqual(inB);
  expect((await lines(b)).slice(0, 2)).toEqual([
    'Sailor or boat details changed | CRO 7: Sail number: 7 → 5',
    'Sailor or boat details changed | CRO 5: Sail number: 5 → 7',
  ]);
  expect(undoneActions(now).size).toBe(0);
});

it('two boats on file with one identity: the typed sailor finds her own', async () => {
  const a = await newEvent('A');
  const b = await newEvent('B');
  const c = await newEvent('C');
  await call(
    'enterSailorInEvent',
    { ...IVANA, name: 'Ivan', sailNumber: '12' },
    a,
  );
  await call(
    'enterSailorInEvent',
    { ...IVANA, name: 'Ana', sailNumber: '13' },
    b,
  );
  await edit(b, '13', { sail_number: '12' });
  expect(
    await call(
      'enterSailorInEvent',
      { ...IVANA, name: 'Ana', sailNumber: '12' },
      c,
    ),
  ).toMatchObject({ status: 'entered', createdBoat: false });
  expect(await entries(c)).toEqual([
    'CRO 12, Ana Horvat, JK Split, SENIOR, Kantun',
  ]);
});

it('going back to a name another event has taken since does not give two events one name', async () => {
  const event = await newEvent('Kup');
  const [created] = await history(event);
  await call(
    'updateEvent',
    event,
    'Kup 1',
    'Split',
    '2026-05-01',
    '2026-05-03',
  );
  await newEvent('Kup');
  await call('restoreEventToHistoryPoint', event, created.action_id);
  const names = (await call('readAllEvents')).map((e: any) => e.event_name);
  expect(names).toEqual(['Kup (restored)', 'Kup']);
  // And on to the later name again.
  const renamed = (await history(event))[1];
  await call('restoreEventToHistoryPoint', event, renamed.action_id);
  expect((await call('readAllEvents'))[0].event_name).toBe('Kup 1');
});

it('a deleted event comes back with its whole history, and can still go back', async () => {
  const event = await newEvent('Kup');
  await call('enterSailorInEvent', IVANA, event);
  const [entered] = await history(event);
  await edit(event, '5', { name: 'Ivna' });
  await call('createInitialHeatsAtomic', event, 1);
  const before = [await entries(event), await history(event)];
  await call('deleteEvent', event);
  await newEvent('Kup');
  expect(await call('restoreDeletedEvent', event)).toEqual({
    success: true,
    eventName: 'Kup (restored)',
  });
  expect([await entries(event), (await history(event)).slice(1)]).toEqual(
    before,
  );
  await call('restoreEventToHistoryPoint', event, entered.action_id);
  expect(await entries(event)).toEqual([
    'CRO 5, Ivana Horvat, JK Split, SENIOR, Kantun',
  ]);
  expect(await call('readAllHeats', event)).toEqual([]);
});

it('a database of the version before: its entries are taken back from the upgrade on', async () => {
  const old = new DatabaseSync(':memory:');
  old.exec('PRAGMA foreign_keys = ON');
  MIGRATIONS.filter((m: any) => m.version <= 14).forEach((m: any) => m.up(old));
  old.exec(`PRAGMA user_version = 14;
    INSERT INTO Clubs (club_id, club_name, country) VALUES (1, 'JK Split', 'CRO');
    INSERT INTO Sailors (sailor_id, name, surname, birthday, category_id, club_id)
      VALUES (1, 'Ivana', 'Horvat', '', 3, 1);
    INSERT INTO Boats (boat_id, sail_number, country, model, sailor_id)
      VALUES (1, '5', 'CRO', 'Kantun', 1);
    INSERT INTO Events (event_id, event_name, event_location, start_date, end_date)
      VALUES (1, 'Kup', 'Split', '2026-05-01', '2026-05-03');
    INSERT INTO Boat_Event (boat_id, event_id) VALUES (1, 1);
    DELETE FROM ChangeLog;`);
  migrate(old);
  mockDbHolder.current = old;
  await call('readLeaderboard', 1);
  const before = await entries(1);
  await edit(1, '5', {
    name: 'Ivna',
    sail_number: '7',
    category_name: 'MASTER',
  });
  await call('createInitialHeatsAtomic', 1, 1);
  expect(startsBeforeHistory(await history(1))).toBe(true);
  await call('restoreEventToHistoryPoint', 1, START_OF_HISTORY);
  expect(await entries(1)).toEqual(before);
  expect(await call('readAllHeats', 1)).toEqual([]);
  // The two changes are shown as undone, and going back can be undone.
  const now = await history(1);
  expect(undoneActions(now).size).toBe(2);
  await call('restoreEventToHistoryPoint', 1, now[1].action_id);
  expect(await entries(1)).toEqual([
    'CRO 7, Ivna Horvat, JK Split, MASTER, Kantun',
  ]);
  expect(await call('readAllHeats', 1)).toHaveLength(1);
  // An event the history saw being created has no "before".
  const fresh = await newEvent('Novi');
  expect(startsBeforeHistory(await history(fresh))).toBe(false);
  await expect(
    call('restoreEventToHistoryPoint', fresh, START_OF_HISTORY),
  ).rejects.toThrow(/no longer in the history/);
  // The change of a boat finds her events through the index.
  const plan = old
    .prepare(
      `EXPLAIN QUERY PLAN SELECT event_id FROM ChangeLog
       WHERE table_name = 'Boat_Event' AND
         CAST(json_extract(COALESCE(new_row, old_row), '$.boat_id') AS INTEGER) IN (1)`,
    )
    .all()
    .map((row: any) => row.detail)
    .join();
  expect(plan).toContain('idx_changelog_entry_boat');
  old.close();
});

it("a corrected name is on the sailor's other boats too", async () => {
  const last = await newEvent('Last year');
  await call('enterSailorInEvent', IVANA, last);
  const now = await newEvent('This year');
  await call('enterSailorInEvent', { ...IVANA, sailNumber: '6' }, now);
  expect(db.prepare('SELECT COUNT(*) n FROM Sailors').get().n).toBe(1);

  await edit(now, '6', { surname: 'Horvatić' });
  const nameIn = (eventId: number) =>
    // eslint-disable-next-line global-require, @typescript-eslint/no-var-requires
    require('../main/functions/libraryWrite')
      .currentEvent(eventId)
      .state.boats.map((boat: any) => boat.name);
  expect(nameIn(now)).toEqual(['Ivana Horvatić']);
  expect(nameIn(last)).toEqual(['Ivana Horvatić']);
});
