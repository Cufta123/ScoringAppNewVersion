/** @jest-environment node */
// A bulk import reports a row as failed ("invalid") and carries on with the
// next one. The rows that failed must leave nothing behind: a sailor and a boat
// created before the failing statement stayed in the database, and the boat was
// still counted as created, so the summary counted one row twice.
import { handlerRegistry, mockDbHolder, openDb } from './helpers/mainProcess';

jest.mock('electron', () =>
  jest.requireActual('./helpers/mainProcess').electronMock(),
);

jest.mock('../main/database/DBManager', () =>
  jest.requireActual('./helpers/mainProcess').dbManagerMock(),
);

const count = (db: any, table: string): number =>
  db.prepare(`SELECT COUNT(*) AS c FROM ${table}`).get().c;

describe('importSailors: a failed row leaves nothing behind', () => {
  let db: any;

  beforeAll(() => {
    jest.spyOn(console, 'log').mockImplementation(() => {});
    require('../main/ipcHandlers/SailorHandler');
  });
  afterAll(() => jest.restoreAllMocks());

  beforeEach(() => {
    db = openDb();
    db.exec(`
      INSERT INTO Events (event_id, event_name, event_location, start_date, end_date)
        VALUES (1, 'Kup', 'Split', '2026-05-01', '2026-05-03');
    `);
    mockDbHolder.current = db;
  });

  afterEach(() => {
    db.close();
  });

  const row = (name: string, sail: number, eventId: number) => ({
    name,
    surname: 'Test',
    birthday: '1990-01-01',
    sail_number: sail,
    country: 'CRO',
    model: 'IOM',
    club_name: 'JK Split',
    category_name: 'SENIOR',
    eventId,
  });

  it('a row whose entry in the event fails is rolled back and counted once', async () => {
    // Event 99 does not exist, so the Boat_Event insert (after the sailor and
    // the boat were written) violates its foreign key.
    const summary = await handlerRegistry.importSailors({}, [
      row('Ana', 1, 1),
      row('Bor', 2, 99),
      row('Cvita', 3, 1),
    ]);

    expect(summary.invalid).toBe(1);
    expect(summary.created).toBe(2);
    expect(summary.errors).toHaveLength(1);
    // Only the two good rows exist: no sailor or boat without an entry.
    expect(count(db, 'Sailors')).toBe(2);
    expect(count(db, 'Boats')).toBe(2);
    expect(count(db, 'Boat_Event')).toBe(2);
  });

  it('rows without a club share one "Unknown" club, and cells are trimmed', async () => {
    const summary = await handlerRegistry.importSailors({}, [
      { ...row('Ana', 1, 1), club_name: '' },
      { ...row('Bor', 2, 1), club_name: '   ' },
      // Same boat as the first row, typed with stray spaces and lower case.
      {
        ...row('Ana', 1, 1),
        sail_number: ' 1 ',
        country: ' cro ',
        club_name: '',
      },
    ]);

    expect(summary.invalid).toBe(0);
    expect(summary.created).toBe(2);
    expect(summary.alreadyInEvent).toBe(1);
    expect(db.prepare('SELECT club_name, country FROM Clubs').all()).toEqual([
      { club_name: 'Unknown', country: 'CRO' },
    ]);
    expect(db.prepare('SELECT DISTINCT country FROM Boats').all()).toEqual([
      { country: 'CRO' },
    ]);
  });

  it('a club of the same name in another country is a different club', async () => {
    await handlerRegistry.importSailors({}, [
      row('Ana', 1, 1),
      { ...row('Bor', 2, 1), country: 'SLO' },
    ]);
    expect(
      db.prepare('SELECT club_name, country FROM Clubs ORDER BY country').all(),
    ).toEqual([
      { club_name: 'JK Split', country: 'CRO' },
      { club_name: 'JK Split', country: 'SLO' },
    ]);
  });
});
