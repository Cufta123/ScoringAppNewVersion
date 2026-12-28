/** @jest-environment node */
/**
 * Entering a boat after a race has been scored, through the real handlers on
 * a real database: nothing is written before the race office has answered,
 * the answer is one action in the history, and it can be taken back whole.
 */
import { actionTitle } from '../shared/history/describe';
import { setCallObserver } from '../main/ipcHandlers/handle';
import { journalObserver } from '../main/functions/changeJournal';
import { call, mockDbHolder, openDb } from './helpers/mainProcess';

jest.mock('electron', () =>
  jest.requireActual('./helpers/mainProcess').electronMock(),
);

jest.mock('../main/database/DBManager', () =>
  jest.requireActual('./helpers/mainProcess').dbManagerMock(),
);

let db: any;
let eventId: number;
const all = (sql: string, ...args: unknown[]) =>
  db.prepare(sql).all(...args) as any[];
const heatId = (name: string) =>
  all('SELECT heat_id FROM Heats WHERE heat_name = ?', name)[0].heat_id;
const crew = (name: string) =>
  all(
    `SELECT b.sail_number FROM Heat_Boat hb
     JOIN Heats h ON h.heat_id = hb.heat_id
     JOIN Boats b ON b.boat_id = hb.boat_id WHERE h.heat_name = ?`,
    name,
  ).map((row) => Number(row.sail_number));
/** Everything the event has, to show that a refusal or question wrote none. */
const contents = () =>
  JSON.stringify(
    [
      'Sailors',
      'Boats',
      'Clubs',
      'Boat_Event',
      'Heats',
      'Heat_Boat',
      'Races',
      'Scores',
      'ChangeActions',
    ].map((table) => all(`SELECT * FROM ${table}`)),
  );

const entry = (sail: number, more: Record<string, unknown> = {}) => ({
  name: `Name${sail}`,
  surname: 'Test',
  clubName: 'JK Split',
  country: 'CRO',
  sailNumber: String(sail),
  model: 'IOM',
  categoryId: 3,
  ...more,
});
const enter = (sail: number, lateEntry?: unknown, more = {}) =>
  call(
    'enterSailorInEvent',
    entry(sail, more),
    eventId,
    lateEntry ? { lateEntry } : {},
  );
const score = async (name: string) => {
  const boats = await call('readBoatsByHeat', heatId(name));
  await call('submitHeatRaceScoresAtomic', {
    heat_id: heatId(name),
    placeNumbers: boats.map((boat: any, i: number) => ({
      boatNumber: `${boat.country} ${boat.sail_number}`,
      place: i + 1,
      status: 'FINISHED',
    })),
  });
};
const setUp = async (boats: number, heats: number) => {
  eventId = Number(
    (await call('insertEvent', 'Kup', 'Split', '2026-05-01', '2026-05-03'))
      .lastInsertRowid,
  );
  for (let sail = 1; sail <= boats; sail += 1) {
    // eslint-disable-next-line no-await-in-loop
    await enter(sail);
  }
  await call('createInitialHeatsAtomic', eventId, heats);
};
const row = async (sail: number) =>
  (await call('readLeaderboard', eventId)).find(
    (line: any) => Number(line.boat_number) === sail,
  );
const titles = async () =>
  (await call('readEventHistory', eventId)).map((action: any) =>
    actionTitle(action),
  );
const DNC = { kind: 'DNC' };

beforeAll(() => {
  require('../main/ipcHandlers/SailorHandler');
  require('../main/ipcHandlers/EventHandler');
  require('../main/ipcHandlers/HeatRaceHandler');
  setCallObserver(journalObserver);
});
afterAll(() => setCallObserver(null));
beforeEach(() => {
  db = openDb();
  mockDbHolder.current = db;
});
afterEach(() => db.close());

describe('one fleet, two races sailed', () => {
  beforeEach(async () => {
    await setUp(5, 1);
    await score('Heat A1');
    await score('Heat A1');
  });

  it('asks first, and has written nothing', async () => {
    const before = contents();
    expect(await enter(45)).toEqual({
      status: 'racingStarted',
      lateEntry: {
        heats: [
          {
            heat_id: heatId('Heat A1'),
            heat_name: 'Heat A1',
            boats: 5,
            nextRace: 3,
            noPlacePoints: 7,
          },
        ],
        suggested: heatId('Heat A1'),
        missedRaces: 2,
        noPlacePoints: 6,
        round: null,
        noRoom: false,
      },
    });
    expect(contents()).toBe(before);
  });

  it.each([
    [DNC, ['DNC', 'DNC'], [7, 7], [7, 7, 6]],
    [{ kind: 'RDG1' }, ['RDG1', 'RDG1'], [7, 7], [6, 6, 6]],
    [
      { kind: 'RDG3', points: 3.5 },
      ['RDG3', 'RDG3'],
      [3.5, 3.5],
      [3.5, 3.5, 6],
    ],
  ])(
    '%j: her races, and she sails the next',
    async (missed, codes, now, then) => {
      await enter(45, { heatId: heatId('Heat A1'), missed });
      let hers = await row(45);
      expect(hers.race_statuses).toEqual(codes);
      expect(hers.race_points.map(Number)).toEqual(now);
      await score('Heat A1');
      hers = await row(45);
      expect(hers.race_statuses).toEqual([...codes, 'FINISHED']);
      expect(hers.race_points.map(Number)).toEqual(then);
    },
  );

  it('is one action, and going back takes all of it back', async () => {
    const [{ action_id: before }] = await call('readEventHistory', eventId);
    const board = await call('readLeaderboard', eventId);
    await enter(45, { heatId: heatId('Heat A1'), missed: { kind: 'RDG1' } });
    expect((await titles())[0]).toBe('CRO 45 entered late, in Heat A1');
    await call('restoreEventToHistoryPoint', eventId, before);
    expect(await call('readLeaderboard', eventId)).toEqual(board);
    expect(crew('Heat A1')).toEqual([1, 2, 3, 4, 5]);
  });

  it('a boat on file: the same question and answer', async () => {
    db.exec(
      "INSERT INTO Boats (boat_id, sail_number, country, model) VALUES (90, 90, 'ITA', 'IOM')",
    );
    const asked = await call('associateBoatWithEvent', 90, eventId);
    expect(asked).toMatchObject({
      status: 'racingStarted',
      lateEntry: { missedRaces: 2 },
    });
    expect(
      await call('associateBoatWithEvent', 90, eventId, {
        heatId: asked.lateEntry.suggested,
        missed: DNC,
      }),
    ).toEqual({ status: 'entered' });
    expect(crew('Heat A1')).toContain(90);
    // Already entered: nothing to ask.
    expect(await call('associateBoatWithEvent', 90, eventId)).toEqual({
      status: 'entered',
    });
  });

  it('says what is wrong with the entry before asking anything', async () => {
    expect(await enter(3)).toMatchObject({ status: 'alreadyEntered' });
    expect(await enter(3, undefined, { name: 'Other' })).toMatchObject({
      status: 'ownerConflict',
    });
  });

  it.each([0, -1, 100, 2.55, 'a', null])(
    'points the committee cannot give (%p) are refused, and nothing is written',
    async (points) => {
      const before = contents();
      await expect(
        enter(45, {
          heatId: heatId('Heat A1'),
          missed: { kind: 'RDG3', points },
        }),
      ).rejects.toThrow(/more than 0 and at most 99/);
      expect(contents()).toBe(before);
    },
  );

  it('a wrong one is removed until she has raced', async () => {
    const board = await call('readLeaderboard', eventId);
    const { boatId } = await enter(45, {
      heatId: heatId('Heat A1'),
      missed: { kind: 'RDG3', points: 1 },
    });
    const status = await call('readEntryStatus', eventId);
    expect(status).toMatchObject({ racingStarted: true, closed: null });
    expect(status.sailed).toHaveLength(5);
    expect(status.sailed).not.toContain(boatId);
    await call('removeBoatFromEvent', boatId, eventId);
    expect(await call('readLeaderboard', eventId)).toEqual(board);

    // Entered again: without the points she had.
    await enter(45, { heatId: heatId('Heat A1'), missed: DNC });
    expect((await row(45)).race_statuses).toEqual(['DNC', 'DNC']);
    await score('Heat A1');
    await expect(call('removeBoatFromEvent', boatId, eventId)).rejects.toThrow(
      /has raced/,
    );
  });

  it('she was there all along: undone, the race is scored again with her', async () => {
    await enter(45, { heatId: heatId('Heat A1'), missed: DNC });
    await call('undoLastScoredRaceForHeat', heatId('Heat A1'));
    await score('Heat A1');
    expect((await row(45)).race_statuses).toEqual(['DNC', 'FINISHED']);
  });
});

describe('two heats', () => {
  beforeEach(async () => {
    await setUp(9, 2);
    await score('Heat A1');
  });

  it('joins the heat that has not raced, and has missed nothing', async () => {
    const { lateEntry } = await enter(45);
    expect(lateEntry).toMatchObject({
      heats: [{ heat_name: 'Heat B1', boats: 4, nextRace: 1 }],
      missedRaces: 0,
      round: 1,
    });
    await enter(45, { heatId: lateEntry.suggested, missed: DNC });
    await score('Heat B1');
    expect((await row(45)).race_statuses).toEqual(['FINISHED']);
  });

  it('a heat that raced while the question was open is refused', async () => {
    const { lateEntry } = await enter(45);
    await score('Heat B1');
    const before = contents();
    await expect(
      enter(45, { heatId: lateEntry.suggested, missed: DNC }),
    ).rejects.toThrow(/Heat B1 has raced or is full in the meantime/);
    expect(contents()).toBe(before);
  });

  it('between rounds: none now, and the next round has her', async () => {
    await score('Heat B1');
    const { lateEntry } = await enter(45);
    expect(lateEntry).toMatchObject({
      heats: [],
      suggested: null,
      missedRaces: 1,
    });
    await enter(45, { heatId: null, missed: DNC });
    expect((await titles())[0]).toBe('CRO 45 entered late');
    const made = await call('createNewHeatsBasedOnLeaderboard', eventId);
    expect(made.lateEntries).toEqual([
      { boat: 'CRO 45', heat_name: 'Heat B2' },
    ]);
    expect(crew('Heat A2')).toHaveLength(5);
    expect(crew('Heat B2')).toHaveLength(5);
    // The round taken back and made again: the same heats.
    const heats = [crew('Heat A2'), crew('Heat B2')];
    await call('undoLatestHeatRedistribution', eventId);
    await call('createNewHeatsBasedOnLeaderboard', eventId);
    expect([crew('Heat A2'), crew('Heat B2')]).toEqual(heats);
  });

  it('after the Final split: refused, in words', async () => {
    await score('Heat B1');
    await call('startFinalSeriesAtomic', eventId, false, false);
    expect((await call('readEntryStatus', eventId)).closed).toMatch(
      /Final Series has started/,
    );
    const before = contents();
    await expect(enter(45)).rejects.toThrow(/Final Series has started/);
    expect(contents()).toBe(before);
  });
});

it('before the first race nothing is asked', async () => {
  await setUp(4, 1);
  expect(await enter(45)).toMatchObject({ status: 'entered' });
  expect(await call('readEntryStatus', eventId)).toEqual({
    racingStarted: false,
    closed: null,
    sailed: [],
  });
});
