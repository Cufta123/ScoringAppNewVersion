/** @jest-environment node */
export {};

/**
 * Deleting an event's rows: everything of this event, nothing of another.
 * The app's schema on real SQLite with foreign keys on, as in the app.
 */

// eslint-disable-next-line @typescript-eslint/no-var-requires, import/order
const { DatabaseSync } = require('node:sqlite');

const mockDbHolder: { current: any } = { current: null };
jest.mock('../main/database/DBManager', () => {
  // eslint-disable-next-line global-require, @typescript-eslint/no-var-requires
  const { createSqliteDbMock } = require('./fixtures/eventLifecycleSchema');
  // eslint-disable-next-line no-use-before-define
  return { db: createSqliteDbMock(mockDbHolderRef) };
});
const mockDbHolderRef = mockDbHolder;

/* eslint-disable import/first */
import deleteEventRows from '../main/functions/deleteEventRows';
import { migrate } from '../main/database/schema';
/* eslint-enable import/first */

const TABLES = [
  'Boat_Event',
  'Heats',
  'Heat_Boat',
  'Races',
  'Scores',
  'RaceAssignmentSnapshots',
];
const counts = () =>
  TABLES.map((table) =>
    Number(
      mockDbHolder.current.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get()
        .n,
    ),
  );

beforeEach(() => {
  jest.spyOn(console, 'log').mockImplementation(() => {});
  const db = new DatabaseSync(':memory:');
  mockDbHolder.current = db;
  // eslint-disable-next-line global-require, @typescript-eslint/no-var-requires
  migrate(require('../main/database/DBManager').db);
  db.exec('PRAGMA foreign_keys = ON');
  db.exec(`INSERT INTO Boats (boat_id, sail_number, country, model)
    VALUES (1, 5, 'CRO', 'V12')`);
  [1, 2].forEach((event) =>
    db.exec(`
      INSERT INTO Events (event_id, event_name, event_location, start_date, end_date)
        VALUES (${event}, 'Event ${event}', 'Split', '2026-05-01', '2026-05-03');
      INSERT INTO Boat_Event (boat_id, event_id) VALUES (1, ${event});
      INSERT INTO Heats (heat_id, event_id, heat_name, heat_type)
        VALUES (${event}, ${event}, 'Heat A1', 'Qualifying');
      INSERT INTO Heat_Boat (heat_id, boat_id) VALUES (${event}, 1);
      INSERT INTO Races (race_id, heat_id, race_number)
        VALUES (${event}, ${event}, 1);
      INSERT INTO Scores (race_id, boat_id, position, points, status)
        VALUES (${event}, 1, 1, 1, 'FINISHED');
      INSERT INTO RaceAssignmentSnapshots (race_id, rank, boat_id)
        VALUES (${event}, 1, 1);
    `),
  );
});
afterEach(() => mockDbHolder.current.close());

it('empties the event and leaves the other one whole', () => {
  expect(counts()).toEqual([2, 2, 2, 2, 2, 2]);
  deleteEventRows(1);
  expect(counts()).toEqual([1, 1, 1, 1, 1, 1]);
  expect(
    mockDbHolder.current
      .prepare('SELECT event_id FROM Heats')
      .all()
      .map((row: any) => row.event_id),
  ).toEqual([2]);
  deleteEventRows(2);
  expect(counts()).toEqual([0, 0, 0, 0, 0, 0]);
});
