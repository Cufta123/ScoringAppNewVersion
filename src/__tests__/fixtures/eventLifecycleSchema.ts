/**
 * Helpers for tests that run the real handlers on a real SQLite engine
 * (node:sqlite). The database itself comes from the real migrations:
 * `migrate(db)` from `src/main/database/schema`, with
 * `PRAGMA foreign_keys = ON`.
 *
 * The foreign keys are the point. better-sqlite3 is compiled with
 * SQLITE_DEFAULT_FOREIGN_KEYS=1 (see release/app/node_modules/better-sqlite3/
 * deps/defines.gypi), so foreign keys are ENFORCED in the app, and node:sqlite
 * defaults to the same. A hand-cascading delete that misses a referencing
 * table therefore does not leave an orphan row — it aborts the whole delete
 * with "FOREIGN KEY constraint failed". Tests that mock the database with
 * SQL-string matching cannot see that class of bug at all, which is why these
 * run against a real engine.
 */

/**
 * Every table holding an event's own rows that a delete or a restore of the
 * tables has to clear. Boats/Sailors are deliberately absent: they outlive
 * the event.
 */
export const PER_EVENT_TABLES = [
  'Boat_Event',
  'Heats',
  'Races',
  'Scores',
  'Heat_Boat',
  'RaceAssignmentSnapshots',
] as const;

/**
 * A stand-in for the DBManager `db` export, backed by a real node:sqlite
 * handle held in `holder.current`.
 *
 * `transaction` mirrors better-sqlite3: the body runs inside a real
 * transaction so a constraint failure rolls it back, and a nested call becomes
 * a SAVEPOINT rather than a second BEGIN (which SQLite rejects). Handlers that
 * wrap a helper which itself opens a transaction depend on that nesting.
 */
export function createSqliteDbMock(holder: { current: any }) {
  let depth = 0;
  return {
    prepare: (...args: any[]) => holder.current.prepare(...args),
    exec: (...args: any[]) => holder.current.exec(...args),
    pragma: (source: string) => holder.current.exec(`PRAGMA ${source}`),
    transaction:
      (fn: (...args: any[]) => any) =>
      (...args: any[]) => {
        const db = holder.current;
        const savepoint = `sp_${depth}`;
        db.exec(depth === 0 ? 'BEGIN' : `SAVEPOINT ${savepoint}`);
        depth += 1;
        try {
          const result = fn(...args);
          depth -= 1;
          db.exec(depth === 0 ? 'COMMIT' : `RELEASE ${savepoint}`);
          return result;
        } catch (error) {
          depth -= 1;
          db.exec(depth === 0 ? 'ROLLBACK' : `ROLLBACK TO ${savepoint}`);
          if (depth > 0) db.exec(`RELEASE ${savepoint}`);
          throw error;
        }
      },
  };
}
