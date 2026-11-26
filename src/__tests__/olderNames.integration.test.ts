/** @jest-environment node */
/**
 * An event stored by an earlier version, through the real handlers on real
 * SQLite, read with today's names:
 *
 *  - the fifth final fleet, stored as "Final Fleet 5" with decisions that
 *    name "Fleet 5", is Iron (IOM Class Championship Regulations 14.1);
 *  - a result stored as DGM is DNE (RRS A10, 2025-2028).
 *
 * Nothing is lost on the way: the heat keeps its row, its races and their
 * ids, and the stored decisions are not rewritten.
 */
import type {
  FinalLeaderboardRow,
  QualifyingLeaderboardRow,
} from '../shared/rows';

// eslint-disable-next-line @typescript-eslint/no-var-requires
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
  // eslint-disable-next-line global-require
  const { createSqliteDbMock } = require('./fixtures/eventLifecycleSchema');
  // eslint-disable-next-line no-use-before-define
  return { db: createSqliteDbMock(mockDbHolderRef) };
});
const mockDbHolderRef = mockDbHolder;

/* eslint-disable import/first, import/order */
import { realEvent } from './fixtures/realEvent';
/* eslint-enable import/first, import/order */

// eslint-disable-next-line @typescript-eslint/no-var-requires
const { migrate } = require('../main/database/schema');

const call = (channel: string, ...args: any[]) =>
  handlerRegistry[channel]({}, ...args);

let db: any;
let event: ReturnType<typeof realEvent>;
let eventId: number;

beforeAll(() => {
  jest.spyOn(console, 'log').mockImplementation(() => {});
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  jest.spyOn(console, 'error').mockImplementation(() => {});
  require('../main/ipcHandlers/EventHandler');
  require('../main/ipcHandlers/HeatRaceHandler');
});
afterAll(() => jest.restoreAllMocks());

beforeEach(async () => {
  db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys = ON');
  migrate(db);
  mockDbHolder.current = db;
  event = realEvent(db, call);
  eventId = await event.createEvent('Older names');
});
afterEach(() => db.close());

const heatNames = (): string[] =>
  db
    .prepare('SELECT heat_name FROM Heats WHERE event_id = ? ORDER BY heat_id')
    .all(eventId)
    .map((row: { heat_name: string }) => row.heat_name);
const heatRow = (name: string) =>
  db
    .prepare('SELECT heat_id FROM Heats WHERE event_id = ? AND heat_name = ?')
    .get(eventId, name) as { heat_id: number } | undefined;
const raceIds = (heatId: number): number[] =>
  db
    .prepare('SELECT race_id FROM Races WHERE heat_id = ? ORDER BY race_number')
    .all(heatId)
    .map((row: { race_id: number }) => row.race_id);
const decisionBodies = (): string[] =>
  db
    .prepare(
      'SELECT body FROM Decisions WHERE event_id = ? AND withdrawn_by IS NULL ORDER BY seq',
    )
    .all(eventId)
    .map((row: { body: string }) => row.body);

describe('the fifth final fleet', () => {
  // 10 boats in 5 heats of 2: five fleets.
  async function fiveFleets() {
    await event.enterBoats(
      eventId,
      Array.from({ length: 10 }, (_, i) => 10 + i),
    );
    await call('createInitialHeatsAtomic', eventId, 5);
    for (const letter of ['A', 'B', 'C', 'D', 'E']) {
      // eslint-disable-next-line no-await-in-loop
      await event.scoreHeat(eventId, `Heat ${letter}1`);
    }
    await call('startFinalSeriesAtomic', eventId, false, false);
  }

  it('is named Iron', async () => {
    await fiveFleets();
    expect(heatNames().filter((name) => name.startsWith('Final'))).toEqual([
      'Final Gold',
      'Final Silver',
      'Final Bronze',
      'Final Copper',
      'Final Iron',
    ]);
    const rows: FinalLeaderboardRow[] = await call(
      'readFinalLeaderboard',
      eventId,
    );
    expect([...new Set(rows.map((row) => row.placement_group))]).toEqual([
      'Gold',
      'Silver',
      'Bronze',
      'Copper',
      'Iron',
    ]);
  });

  describe('stored by an earlier version as "Fleet 5"', () => {
    let heatId: number;
    let firstRace: number;

    beforeEach(async () => {
      await fiveFleets();
      firstRace = await event.scoreHeat(eventId, 'Final Iron');
      heatId = heatRow('Final Iron')!.heat_id;
      // As the earlier version left it: the heat's name in the tables and
      // the fleet's name in the decisions about its races.
      db.prepare('UPDATE Heats SET heat_name = ? WHERE heat_id = ?').run(
        'Final Fleet 5',
        heatId,
      );
      db.prepare(
        `UPDATE Decisions SET body = REPLACE(body, '"heat":"Iron"', '"heat":"Fleet 5"')
         WHERE event_id = ?`,
      ).run(eventId);
      // The set-up itself: the log now names "Fleet 5" and never Iron.
      const bodies = decisionBodies().join('\n');
      if (!bodies.includes('"heat":"Fleet 5"') || bodies.includes('Iron')) {
        throw new Error('The stored decisions were not put back to "Fleet 5".');
      }
    });

    it('reads: the fleet is Iron, with its race', async () => {
      const rows: FinalLeaderboardRow[] = await call(
        'readFinalLeaderboard',
        eventId,
      );
      const iron = rows.filter((row) => row.placement_group === 'Iron');
      expect(iron).toHaveLength(2);
      expect(iron.map((row) => row.race_ids.join(','))).toEqual([
        String(firstRace),
        String(firstRace),
      ]);
      expect(iron.map((row) => row.race_positions.join(','))).toEqual([
        '1',
        '2',
      ]);
      expect(rows.some((row) => row.placement_group === 'Fleet 5')).toBe(false);
      // Reading changes nothing.
      expect(heatRow('Final Fleet 5')!.heat_id).toBe(heatId);
    });

    it('the next race renames the heat and keeps its row and its races', async () => {
      const secondRace = await event.scoreHeat(eventId, 'Final Fleet 5', true);
      expect(heatRow('Final Fleet 5')).toBeUndefined();
      expect(heatRow('Final Iron')!.heat_id).toBe(heatId);
      expect(raceIds(heatId)).toEqual([firstRace, secondRace]);
      const rows: FinalLeaderboardRow[] = await call(
        'readFinalLeaderboard',
        eventId,
      );
      const iron = rows.filter((row) => row.placement_group === 'Iron');
      expect(iron.map((row) => row.race_positions.join(',')).sort()).toEqual([
        '1,2',
        '2,1',
      ]);
      // The stored decisions stay as they were stored; the new one is Iron.
      const bodies = decisionBodies().join('\n');
      expect(bodies).toContain('"heat":"Fleet 5","race":1');
      expect(bodies).toContain('"heat":"Iron","race":2');
    });

    it('the stored race can be undone', async () => {
      const result = await call('undoLastScoredRaceForHeat', heatId);
      expect(result.success).toBe(true);
      expect(raceIds(heatId)).toEqual([]);
      expect(decisionBodies().join('\n')).not.toContain('"heat":"Fleet 5"');
    });

    it('a result of the stored race can be corrected from the leaderboard', async () => {
      const rows: FinalLeaderboardRow[] = await call(
        'readFinalLeaderboard',
        eventId,
      );
      const [winner, second] = rows.filter(
        (row) => row.placement_group === 'Iron',
      );
      await call(
        'saveLeaderboardRaceResultsAtomic',
        eventId,
        [
          {
            raceId: String(firstRace),
            cells: [
              {
                boatId: winner.boat_id,
                position: 1,
                status: 'DNF',
                edited: true,
              },
              {
                boatId: second.boat_id,
                position: 1,
                status: 'FINISHED',
                edited: false,
              },
            ],
          },
        ],
        true,
      );
      const after: FinalLeaderboardRow[] = await call(
        'readFinalLeaderboard',
        eventId,
      );
      const byBoat = new Map(after.map((row) => [row.boat_id, row]));
      expect(byBoat.get(winner.boat_id)!.race_statuses.join(',')).toBe('DNF');
      expect(byBoat.get(second.boat_id)!.race_positions.join(',')).toBe('1');
      expect(raceIds(heatId)).toEqual([firstRace]);
    });
  });
});

describe('a result stored as DGM', () => {
  let raceId: number;
  let boatId: number;

  beforeEach(async () => {
    await event.enterBoats(eventId, [10, 11, 12, 13]);
    await call('createInitialHeatsAtomic', eventId, 1);
    raceId = await event.scoreHeat(eventId, 'Heat A1');
    boatId = Number(
      db.prepare('SELECT boat_id FROM Boats WHERE sail_number = 13').get()
        .boat_id,
    );
    // The protest committee's decision, saved from the leaderboard…
    await call(
      'saveLeaderboardRaceResultsAtomic',
      eventId,
      [
        {
          raceId: String(raceId),
          cells: db
            .prepare('SELECT boat_id, position FROM Scores WHERE race_id = ?')
            .all(raceId)
            .map((row: { boat_id: number; position: number }) => ({
              boatId: row.boat_id,
              position: row.position,
              status: row.boat_id === boatId ? 'DNE' : 'FINISHED',
              edited: row.boat_id === boatId,
            })),
        },
      ],
      false,
    );
    // …as an earlier version stored it: DGM in the tables and in the log.
    db.prepare(
      "UPDATE Scores SET status = 'DGM' WHERE race_id = ? AND boat_id = ?",
    ).run(raceId, boatId);
    db.prepare(
      `UPDATE Decisions SET body = REPLACE(body, '"kind":"DNE"', '"kind":"DGM"')
       WHERE event_id = ?`,
    ).run(eventId);
    if (!decisionBodies().join('\n').includes('"kind":"DGM"')) {
      throw new Error('The stored decision was not put back to DGM.');
    }
  });

  it('is read as DNE on the leaderboard and in the explanation', async () => {
    const rows: QualifyingLeaderboardRow[] = await call(
      'readLeaderboard',
      eventId,
    );
    const hers = rows.find((row) => row.boat_id === boatId)!;
    expect(hers.race_statuses.join(',')).toBe('DNE');
    expect(hers.race_points.join(',')).toBe('5');
    const explained = await call('explainBoatScore', eventId, boatId);
    const text = JSON.stringify(explained);
    expect(text).toContain('DNE');
    expect(text).not.toContain('DGM');
  });

  it('a later save of the race stores DNE', async () => {
    await call(
      'saveLeaderboardRaceResultsAtomic',
      eventId,
      [
        {
          raceId: String(raceId),
          cells: db
            .prepare(
              'SELECT boat_id, position, status FROM Scores WHERE race_id = ?',
            )
            .all(raceId)
            .map(
              (row: { boat_id: number; position: number; status: string }) => ({
                boatId: row.boat_id,
                position: row.position,
                // The screen shows her DNE; another boat gets a penalty.
                status:
                  // eslint-disable-next-line no-nested-ternary
                  row.boat_id === boatId
                    ? 'DNE'
                    : row.position === 1
                      ? 'ZFP'
                      : 'FINISHED',
                edited: row.position === 1,
              }),
            ),
        },
      ],
      false,
    );
    const stored = db
      .prepare('SELECT status FROM Scores WHERE race_id = ? AND boat_id = ?')
      .get(raceId, boatId);
    expect(stored.status).toBe('DNE');
  });

  it('DGM sent by an older screen is stored as DNE', async () => {
    const other = Number(
      db.prepare('SELECT boat_id FROM Boats WHERE sail_number = 12').get()
        .boat_id,
    );
    await call(
      'saveLeaderboardRaceResultsAtomic',
      eventId,
      [
        {
          raceId: String(raceId),
          cells: db
            .prepare('SELECT boat_id, position FROM Scores WHERE race_id = ?')
            .all(raceId)
            .map((row: { boat_id: number; position: number }) => ({
              boatId: row.boat_id,
              position: row.position,
              // eslint-disable-next-line no-nested-ternary
              status:
                row.boat_id === other
                  ? 'DGM'
                  : row.boat_id === boatId
                    ? 'DNE'
                    : 'FINISHED',
              edited: row.boat_id === other,
            })),
        },
      ],
      false,
    );
    const stored = db
      .prepare('SELECT status FROM Scores WHERE race_id = ? AND boat_id = ?')
      .get(raceId, other);
    expect(stored.status).toBe('DNE');
    expect(
      db.prepare("SELECT COUNT(*) AS n FROM Scores WHERE status = 'DGM'").get()
        .n,
    ).toBe(0);
  });
});
