/** @jest-environment node */
/**
 * The change journal end to end: the real schema migrations (with the journal
 * triggers), the real IPC handlers and the journal observer the app installs,
 * on a real SQLite engine. Every user action must appear in the event's
 * history once, with readable sentences, in the order it happened.
 */
import { call, openDb } from './helpers/mainProcess';
import { setCallObserver } from '../main/ipcHandlers/handle';
import { qualifyingRows } from '../main/functions/libraryStandings';
import { journalObserver } from '../main/functions/changeJournal';
import {
  HistoryAction,
  actionLabel,
  summarizeAction,
} from '../shared/history/describe';

jest.mock('electron', () =>
  jest.requireActual('./helpers/mainProcess').electronMock(),
);

jest.mock('../main/database/DBManager', () =>
  jest.requireActual('./helpers/mainProcess').dbManagerMock(),
);

// eslint-disable-next-line import/first, import/order

async function createEvent(name: string): Promise<number> {
  const result = await call(
    'insertEvent',
    name,
    'Split',
    '2026-05-01',
    '2026-05-03',
  );
  return Number(result.lastInsertRowid);
}

async function enterBoats(db: any, eventId: number, sails: number[]) {
  for (const sail of sails) {
    const boatId = Number(
      db
        .prepare(
          "INSERT INTO Boats (sail_number, country, model) VALUES (?, 'CRO', 'IOM')",
        )
        .run(sail).lastInsertRowid,
    );
    // eslint-disable-next-line no-await-in-loop
    await call('associateBoatWithEvent', boatId, eventId);
  }
}

const heatId = (db: any, eventId: number, name: string): number =>
  db
    .prepare('SELECT heat_id FROM Heats WHERE event_id = ? AND heat_name = ?')
    .get(eventId, name).heat_id;

const sailsIn = (db: any, id: number): number[] =>
  db
    .prepare(
      'SELECT b.sail_number FROM Heat_Boat hb JOIN Boats b ON b.boat_id = hb.boat_id WHERE hb.heat_id = ? ORDER BY b.sail_number',
    )
    .all(id)
    .map((row: { sail_number: number }) => row.sail_number);

/** Score a heat; boats finish in sail-number order unless `reversed`. */
async function scoreHeat(
  db: any,
  eventId: number,
  name: string,
  reversed = false,
) {
  const id = heatId(db, eventId, name);
  const sails = sailsIn(db, id);
  if (reversed) sails.reverse();
  const result = await call('submitHeatRaceScoresAtomic', {
    heat_id: id,
    placeNumbers: sails.map((sail, index) => ({
      boatNumber: sail,
      place: index + 1,
      status: 'FINISHED',
    })),
  });
  expect(result.ok).toBe(true);
  return result.raceId as number;
}

/** Correct one boat's result in a race, as the leaderboard's Save does. */
const editResult = (
  eventId: number,
  raceId: number,
  boatId: number,
  position: number,
  status: string,
) =>
  call('saveLeaderboardRaceResultsAtomic', eventId, [
    { raceId, cells: [{ boatId, position, status }] },
  ]);

const history = (eventId: number): Promise<HistoryAction[]> =>
  call('readEventHistory', eventId);

const labels = (actions: HistoryAction[]) =>
  actions.map((action) => actionLabel(action.channel));

const sentences = (action: HistoryAction) => summarizeAction(action).lines;

describe('change journal through the real handlers', () => {
  let db: any;

  beforeAll(() => {
    jest.spyOn(console, 'log').mockImplementation(() => {});
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    require('../main/ipcHandlers/EventHandler');
    require('../main/ipcHandlers/HeatRaceHandler');
    setCallObserver(journalObserver);
  });

  afterAll(() => {
    setCallObserver(null);
    jest.restoreAllMocks();
  });

  beforeEach(() => {
    db = openDb();
  });

  afterEach(() => db.close());

  it('records each action once, newest first, in readable sentences', async () => {
    const eventId = await createEvent('Kup');
    await enterBoats(db, eventId, [1, 2, 3, 4]);
    await call('createInitialHeatsAtomic', eventId, 2);
    const raceId = await scoreHeat(db, eventId, 'Heat A1');
    const [firstSail] = sailsIn(db, heatId(db, eventId, 'Heat A1'));
    await editResult(eventId, raceId, firstSail, 1, 'DSQ');
    await call('undoLastScoredRaceForHeat', heatId(db, eventId, 'Heat A1'));

    const actions = await history(eventId);
    expect(labels(actions)).toEqual([
      'Last race of a heat undone',
      'Results edited on the leaderboard',
      'Race scored',
      'Heats created',
      'Boat entered',
      'Boat entered',
      'Boat entered',
      'Boat entered',
      'Event created',
    ]);

    const [undo, protest, scored, heats] = actions;
    expect(sentences(scored)).toEqual(
      expect.arrayContaining([
        'Heat A1 race 1 added',
        `CRO ${firstSail}, Heat A1 race 1: place 1 (1 point)`,
      ]),
    );
    expect(sentences(protest)).toContainEqual(
      expect.stringMatching(
        new RegExp(
          `^CRO ${firstSail}, Heat A1 race 1: place 1 \\(1 point\\) → DSQ`,
        ),
      ),
    );
    expect(sentences(undo)).toContain('Heat A1 race 1 removed');
    expect(sentences(heats)).toEqual(
      expect.arrayContaining(['Heat A1 (Qualifying) created']),
    );
    expect(sentences(actions[actions.length - 1])).toEqual([
      'Event "Kup" created',
    ]);
    // Every row of this event went to exactly one action.
    const untagged = db
      .prepare('SELECT COUNT(*) AS n FROM ChangeLog WHERE action_id IS NULL')
      .get().n;
    expect(untagged).toBe(0);
  });

  it('keeps the derived standings out of the history', async () => {
    const eventId = await createEvent('Kup');
    await enterBoats(db, eventId, [1, 2, 3, 4]);
    await call('createInitialHeatsAtomic', eventId, 2);
    await scoreHeat(db, eventId, 'Heat A1');
    await scoreHeat(db, eventId, 'Heat B1');
    await call('readLeaderboard', eventId);
    const tables = db
      .prepare('SELECT DISTINCT table_name FROM ChangeLog')
      .all()
      .map((row: { table_name: string }) => row.table_name);
    expect(tables).not.toContain('Leaderboard');
    expect(tables).not.toContain('FinalLeaderboard');
  });

  it('a refused action leaves no trace', async () => {
    const eventId = await createEvent('Kup');
    await enterBoats(db, eventId, [1, 2]);
    const before = await history(eventId);
    await expect(
      call('submitHeatRaceScoresAtomic', {
        heat_id: 999,
        placeNumbers: [{ boatNumber: 1, place: 1, status: 'FINISHED' }],
      }),
    ).rejects.toThrow('This heat no longer exists');
    expect(await history(eventId)).toEqual(before);
  });

  it('deleting an event deletes its history, and only its history', async () => {
    const kept = await createEvent('Kept');
    const gone = await createEvent('Gone');
    await enterBoats(db, kept, [1]);
    await enterBoats(db, gone, [2]);
    const keptHistory = await history(kept);

    await call('deleteEvent', gone);
    await call('deleteEventForGood', gone);

    expect(await history(gone)).toEqual([]);
    expect(await history(kept)).toEqual(keptHistory);
    const actions = db
      .prepare('SELECT channel FROM ChangeActions ORDER BY action_id')
      .all()
      .map((row: { channel: string }) => row.channel);
    expect(actions).toEqual(['insertEvent', 'associateBoatWithEvent']);
  });

  it('records event settings changes field by field', async () => {
    const eventId = await createEvent('Kup');
    await call(
      'updateEvent',
      eventId,
      'Kup Jadrana',
      'Split',
      '2026-05-01',
      '2026-05-04',
      'progressive',
      'standard',
      'standard',
      'auto-increase',
    );
    const [update] = await history(eventId);
    expect(actionLabel(update.channel)).toBe('Event settings changed');
    expect(sentences(update)).toEqual([
      'Name: Kup → Kup Jadrana; End date: 03.05.2026 → 04.05.2026',
    ]);
  });
});

describe('undoing a change from the history (real handlers)', () => {
  let db: any;

  beforeAll(() => {
    jest.spyOn(console, 'log').mockImplementation(() => {});
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    jest.spyOn(console, 'error').mockImplementation(() => {});
    require('../main/ipcHandlers/EventHandler');
    require('../main/ipcHandlers/HeatRaceHandler');
    setCallObserver(journalObserver);
  });

  afterAll(() => {
    setCallObserver(null);
    jest.restoreAllMocks();
  });

  beforeEach(() => {
    db = openDb();
  });

  afterEach(() => db.close());

  /** Everything an undo must put back: results, SHRS 3.1.5 rows, standings. */
  const state = () => ({
    scores: db
      .prepare(
        'SELECT score_id, race_id, boat_id, position, points, status, rdg_race_ids FROM Scores ORDER BY score_id',
      )
      .all()
      .map((row: any) => ({ ...row })),
    shields: db
      .prepare('SELECT * FROM RaceAssignmentSnapshots ORDER BY race_id, rank')
      .all()
      .map((row: any) => ({ ...row })),
    // The standings as the leaderboard reads them (regatta-core).
    standings: db
      .prepare('SELECT event_id FROM Events ORDER BY event_id')
      .all()
      .flatMap((event: any) =>
        qualifyingRows(event.event_id).map((row: any) => ({
          boat_id: row.boat_id,
          total_points_event: row.total_points_event,
          place: row.place,
        })),
      ),
  });

  const newest = async (eventId: number) => (await history(eventId))[0];

  /** Two heats of two, both scored; returns heat A1's race. */
  async function scoredEvent() {
    const eventId = await createEvent('Kup');
    await enterBoats(db, eventId, [1, 2, 3, 4]);
    await call('createInitialHeatsAtomic', eventId, 2);
    const raceA = await scoreHeat(db, eventId, 'Heat A1');
    await scoreHeat(db, eventId, 'Heat B1');
    const [winner] = sailsIn(db, heatId(db, eventId, 'Heat A1'));
    return { eventId, raceA, winner };
  }

  it('undoes a protest decision exactly, and the undo can be undone', async () => {
    const { eventId, raceA, winner } = await scoredEvent();
    const before = state();

    await editResult(eventId, raceA, winner, 1, 'DSQ');
    const decided = state();
    expect(decided.shields.length).toBeGreaterThan(0);
    const decision = await newest(eventId);

    await call('revertHistoryAction', eventId, decision.action_id);
    expect(state()).toEqual(before);

    const actions = await history(eventId);
    expect(summarizeAction(actions[0]).label).toBe(
      'Undid “Results edited on the leaderboard”',
    );
    expect(summarizeAction(actions[0]).lines).toContainEqual(
      expect.stringMatching(/→ place 1 \(1 point\)$/),
    );

    await call('revertHistoryAction', eventId, actions[0].action_id);
    expect(state()).toEqual(decided);
  });

  it('refuses to overwrite a later change to the same result', async () => {
    const { eventId, raceA, winner } = await scoredEvent();
    await editResult(eventId, raceA, winner, 1, 'DSQ');
    const first = await newest(eventId);
    await editResult(eventId, raceA, winner, 1, 'DNF');
    const second = await newest(eventId);
    const afterBoth = state();
    const historyBefore = await history(eventId);

    await expect(
      call('revertHistoryAction', eventId, first.action_id),
    ).rejects.toThrow(
      /was changed again later by “Results edited on the leaderboard”\. Undo that change first\./,
    );
    // A refused undo changes nothing and leaves no trace.
    expect(state()).toEqual(afterBoth);
    expect(await history(eventId)).toEqual(historyBefore);

    await call('revertHistoryAction', eventId, second.action_id);
    await call('revertHistoryAction', eventId, first.action_id);
    expect(
      db
        .prepare('SELECT status FROM Scores WHERE race_id = ? AND boat_id = ?')
        .get(raceA, winner).status,
    ).toBe('FINISHED');
  });

  it('redress averages moving with later races do not block the undo', async () => {
    const eventId = await createEvent('Kup');
    await enterBoats(db, eventId, [1, 2, 3, 4]);
    await call('createInitialHeatsAtomic', eventId, 1);
    const race1 = await scoreHeat(db, eventId, 'Heat A1');
    await scoreHeat(db, eventId, 'Heat A1');
    const before = state();

    // Sail 4 gets average-points redress for race 1...
    await editResult(eventId, race1, 4, 4, 'RDG1');
    const redress = await newest(eventId);
    const rdgPoints = () =>
      db
        .prepare('SELECT points FROM Scores WHERE race_id = ? AND boat_id = 4')
        .get(race1).points;
    const pointsThen = rdgPoints();
    // ...and a later race moves that average.
    const race3 = await scoreHeat(db, eventId, 'Heat A1', true);
    expect(rdgPoints()).not.toBe(pointsThen);

    await call('revertHistoryAction', eventId, redress.action_id);
    const restored = state();
    const race1Rows = (s: any) =>
      s.scores.filter((r: any) => r.race_id === race1);
    expect(race1Rows(restored)).toEqual(race1Rows(before));
    expect(
      restored.scores.filter((r: any) => r.race_id === race3),
    ).toHaveLength(4);
  });

  /** Every heat of the event with its boats: what an undo must not change. */
  const heatBoats = (eventId: number) =>
    db
      .prepare(
        `SELECT h.heat_name, hb.boat_id FROM Heats h
         JOIN Heat_Boat hb ON hb.heat_id = h.heat_id
         WHERE h.event_id = ? ORDER BY h.heat_name, hb.boat_id`,
      )
      .all(eventId)
      .map((row: any) => `${row.heat_name}:${row.boat_id}`);

  it('never re-draws the next round: a correction the round was built on is not undone from here', async () => {
    const eventId = await createEvent('Kup');
    await enterBoats(db, eventId, [1, 2, 3, 4, 5, 6, 7, 8]);
    await call('createInitialHeatsAtomic', eventId, 2);
    const raceA = await scoreHeat(db, eventId, 'Heat A1');
    await scoreHeat(db, eventId, 'Heat B1');
    // The race office corrects heat A1: its winner finished last.
    const sails = sailsIn(db, heatId(db, eventId, 'Heat A1'));
    await editResult(eventId, raceA, sails[0], sails.length, 'FINISHED');
    const correction = await newest(eventId);
    // Round 2 is built from the corrected results and published.
    await call('createNewHeatsBasedOnLeaderboard', eventId);
    const published = heatBoats(eventId);
    const before = state();

    const refusal = await call(
      'revertHistoryAction',
      eventId,
      correction.action_id,
    ).then(
      () => null,
      (error: Error) => error.message,
    );
    // The published heats stay, and the undo says why it did nothing.
    expect(heatBoats(eventId)).toEqual(published);
    expect(refusal).toMatch(/Cannot undo/);
    expect(state()).toEqual(before);
  });

  it('never re-splits the final fleets: a decision the split was made on is not undone from here', async () => {
    const eventId = await createEvent('Kup');
    await enterBoats(db, eventId, [1, 2, 3, 4, 5, 6, 7, 8]);
    await call('createInitialHeatsAtomic', eventId, 2);
    const raceA = await scoreHeat(db, eventId, 'Heat A1');
    await scoreHeat(db, eventId, 'Heat B1');
    // The protest committee disqualifies the winner of heat A1.
    const [winner] = sailsIn(db, heatId(db, eventId, 'Heat A1'));
    await editResult(eventId, raceA, winner, 1, 'DSQ');
    const decision = await newest(eventId);
    await call('startFinalSeriesAtomic', eventId, true, false);
    const published = heatBoats(eventId);
    expect(published.some((row: string) => row.startsWith('Final '))).toBe(
      true,
    );

    const refusal = await call(
      'revertHistoryAction',
      eventId,
      decision.action_id,
    ).then(
      () => null,
      (error: Error) => error.message,
    );
    // The published fleets stay, and the undo says why it did nothing.
    expect(heatBoats(eventId)).toEqual(published);
    expect(refusal).toMatch(/Cannot undo/);
  });

  it('an undo is never a silent no-op: a change made after the move to the new scoring is still undone once an older change was undone', async () => {
    const { eventId, raceA, winner } = await scoredEvent();
    const raceB = db
      .prepare('SELECT race_id FROM Races WHERE heat_id = ?')
      .get(heatId(db, eventId, 'Heat B1')).race_id;
    const [winnerB] = sailsIn(db, heatId(db, eventId, 'Heat B1'));
    // A protest decision made with the old app, before the event had a log...
    await editResult(eventId, raceB, winnerB, 1, 'DSQ');
    const old = await newest(eventId);
    db.prepare('DELETE FROM Decisions WHERE event_id = ?').run(eventId);
    db.prepare('DELETE FROM EventLogs WHERE event_id = ?').run(eventId);
    // eslint-disable-next-line global-require
    require('../main/functions/startupConversion').default();
    // ...and one made since, in another race.
    const beforeNew = state();
    await editResult(eventId, raceA, winner, 1, 'DSQ');
    const recent = await newest(eventId);
    expect(recent.action_id).not.toBe(old.action_id);

    // The old one is undone (row by row, and the log converted again).
    await call('revertHistoryAction', eventId, old.action_id);
    const statusOf = (raceId: number, boatId: number) =>
      db
        .prepare('SELECT status FROM Scores WHERE race_id = ? AND boat_id = ?')
        .get(raceId, boatId).status;
    expect(statusOf(raceB, winnerB)).toBe('FINISHED');
    expect(statusOf(raceA, winner)).toBe('DSQ');

    // Undoing the recent one must take her DSQ away, or say why it cannot.
    await call('revertHistoryAction', eventId, recent.action_id);
    expect(statusOf(raceA, winner)).toBe('FINISHED');
    expect(
      state().standings.find((row: any) => row.boat_id === winner),
    ).toEqual(beforeNew.standings.find((row: any) => row.boat_id === winner));
  });

  it('scoring a whole race is undone on the scoring page, not here', async () => {
    const { eventId } = await scoredEvent();
    const scored = (await history(eventId)).find(
      (action) => action.channel === 'submitHeatRaceScoresAtomic',
    ) as HistoryAction;
    await expect(
      call('revertHistoryAction', eventId, scored.action_id),
    ).rejects.toThrow(/scoring page \(Undo last race\)/);
  });

  it('refuses an action of another event', async () => {
    const { eventId, raceA, winner } = await scoredEvent();
    await editResult(eventId, raceA, winner, 1, 'DSQ');
    const decision = await newest(eventId);
    const other = await createEvent('Other');
    await expect(
      call('revertHistoryAction', other, decision.action_id),
    ).rejects.toThrow('This change belongs to another event.');
  });
});

// A call's decisions are grouped under that call's action, and under no
// other (review follow-up: "decisions left without their action").
describe('the decisions of a call belong to that call', () => {
  let db: any;

  beforeAll(() => {
    jest.spyOn(console, 'log').mockImplementation(() => {});
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    require('../main/ipcHandlers/EventHandler');
    require('../main/ipcHandlers/HeatRaceHandler');
    setCallObserver(journalObserver);
  });
  afterAll(() => {
    setCallObserver(null);
    jest.restoreAllMocks();
  });
  beforeEach(() => {
    db = openDb();
  });
  afterEach(() => db.close());

  /** Each decision in force: its kind and the channel of its action. */
  const decisionActions = (eventId: number): [string, string | null][] =>
    db
      .prepare(
        `SELECT d.body, d.action_id, a.channel FROM Decisions d
         LEFT JOIN ChangeActions a ON a.action_id = d.action_id
         WHERE d.event_id = ? ORDER BY d.seq`,
      )
      .all(eventId)
      .map((row: any) => [
        JSON.parse(row.body).type,
        row.channel ?? (row.action_id == null ? null : `mark ${row.action_id}`),
      ]);
  const unmarked = () =>
    db
      .prepare(
        `SELECT COUNT(*) AS n FROM Decisions
         WHERE action_id < 0 OR withdrawn_by < 0`,
      )
      .get().n;

  async function eventWithHeats(name: string) {
    const eventId = await createEvent(name);
    await enterBoats(db, eventId, [10, 11, 12, 13]);
    await call('createInitialHeatsAtomic', eventId, 2);
    return eventId;
  }

  it('a call that writes and then waits keeps its decisions; a call that finishes meanwhile takes only its own', async () => {
    const eventId = await eventWithHeats('Waiting');
    // A call that writes a decision and then waits, as "Save backup file…"
    // does when it first converts an older event and then shows its dialog.
    const { default: handle } = require('../main/ipcHandlers/handle');
    const { applyToEvent } = require('../main/functions/libraryWrite');
    let release!: () => void;
    const dialog = new Promise<void>((resolve) => {
      release = resolve;
    });
    handle('testWriteThenWait', async (_event: unknown, id: number) => {
      applyToEvent(id, {
        decide: () => [
          {
            type: 'settingsChanged',
            settings: { finalOverflow: 'allow-oversize' },
          },
        ],
      });
      await dialog;
      return { success: true };
    });

    const waiting = call('testWriteThenWait', eventId);
    // Meanwhile a race is scored, and a read is made: both finish first.
    await scoreHeat(db, eventId, 'Heat A1');
    await history(eventId);
    release();
    await waiting;

    const byChannel = decisionActions(eventId).slice(-2);
    expect(byChannel).toEqual([
      ['settingsChanged', 'testWriteThenWait'],
      ['raceScored', 'submitHeatRaceScoresAtomic'],
    ]);
    expect(unmarked()).toBe(0);
    // The history has the race under its own entry, with nothing else.
    const scored = (await history(eventId)).find(
      (action) => action.channel === 'submitHeatRaceScoresAtomic',
    )!;
    expect(
      db
        .prepare('SELECT COUNT(*) AS n FROM Decisions WHERE action_id = ?')
        .get(scored.action_id).n,
    ).toBe(1);
  });

  it('a write stored when the app stopped, before it was grouped: at the next start it is an entry of its own', async () => {
    const eventId = await eventWithHeats('Stopped');
    // The app stops between storing the race and giving it its action.
    setCallObserver(null);
    const raceId = await scoreHeat(db, eventId, 'Heat A1');
    setCallObserver(journalObserver);
    expect(unmarked()).toBe(1);

    // The next start.
    const {
      settleUnfinishedCalls,
      UNFINISHED_CHANNEL,
    } = require('../main/functions/changeJournal');
    const settled = settleUnfinishedCalls();
    expect(settled).not.toBeNull();
    expect(unmarked()).toBe(0);
    // Nothing left to settle the second time.
    expect(settleUnfinishedCalls()).toBeNull();

    // The first calls after the start: a read, then another race.
    await history(eventId);
    await call('readLeaderboard', eventId);
    await scoreHeat(db, eventId, 'Heat B1');

    expect(decisionActions(eventId).slice(-2)).toEqual([
      ['raceScored', UNFINISHED_CHANNEL],
      ['raceScored', 'submitHeatRaceScoresAtomic'],
    ]);
    // The history shows it, in words, with the race's results.
    const entry = (await history(eventId)).find(
      (action) => action.action_id === settled,
    )!;
    expect(actionLabel(entry.channel)).toBe(
      'Change saved just before the app last stopped',
    );
    expect(sentences(entry).join('\n')).toContain('Heat A1 race 1');
    expect(
      entry.changes.some(
        (change) =>
          change.table_name === 'Scores' &&
          Number(change.new_row?.race_id) === raceId,
      ),
    ).toBe(true);
    // No read ever became an action.
    expect(
      db
        .prepare(
          "SELECT COUNT(*) AS n FROM ChangeActions WHERE channel LIKE 'read%'",
        )
        .get().n,
    ).toBe(0);
  });

  it('races stored on a disk too full for their entries get them, in order, once there is room', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    const eventId = await eventWithHeats('Full disk');
    const start = (await history(eventId))[0].action_id as number;
    const prepare = db.prepare.bind(db);
    const full = jest.spyOn(db, 'prepare').mockImplementation(((
      sql: string,
    ) => {
      if (sql.includes('INSERT INTO ChangeActions')) {
        throw Object.assign(new Error('database or disk is full'), {
          code: 'SQLITE_FULL',
        });
      }
      return prepare(sql);
    }) as any);
    // Both are saved, and said to be: only their entries are missing.
    await scoreHeat(db, eventId, 'Heat A1');
    await scoreHeat(db, eventId, 'Heat B1');
    await call('readLeaderboard', eventId);
    expect(unmarked()).toBe(2);
    full.mockRestore();

    const [second, first, before] = await history(eventId);
    expect(unmarked()).toBe(0);
    expect(before.action_id).toBe(start);
    expect(first.channel).toBe('submitHeatRaceScoresAtomic');
    expect(second.channel).toBe('submitHeatRaceScoresAtomic');
    expect(sentences(first).join('\n')).toContain('Heat A1 race 1');
    expect(sentences(first).join('\n')).not.toContain('Heat B1');
    expect(sentences(second).join('\n')).toContain('Heat B1 race 1');

    // Going back to the first keeps it, and takes only the second away.
    await call('restoreEventToHistoryPoint', eventId, first.action_id);
    expect(
      db
        .prepare(
          `SELECT h.heat_name FROM Races r JOIN Heats h ON h.heat_id = r.heat_id
           WHERE h.event_id = ?`,
        )
        .all(eventId)
        .map((row: any) => row.heat_name),
    ).toEqual(['Heat A1']);
  });

  it('going back past the settled entry takes its race back', async () => {
    const eventId = await eventWithHeats('Stopped, then back');
    const before = (await history(eventId))[0].action_id as number;
    setCallObserver(null);
    await scoreHeat(db, eventId, 'Heat A1');
    setCallObserver(journalObserver);
    require('../main/functions/changeJournal').settleUnfinishedCalls();
    const races = () =>
      db
        .prepare(
          `SELECT COUNT(*) AS n FROM Races r JOIN Heats h ON h.heat_id = r.heat_id
           WHERE h.event_id = ?`,
        )
        .get(eventId).n;
    expect(races()).toBe(1);

    await call('restoreEventToHistoryPoint', eventId, before);
    expect(races()).toBe(0);
    // And "Undo going back" brings it back.
    const settled = (await history(eventId)).find(
      (action) => action.channel === 'unfinishedCall',
    )!;
    await call('restoreEventToHistoryPoint', eventId, settled.action_id);
    expect(races()).toBe(1);
  });
});
