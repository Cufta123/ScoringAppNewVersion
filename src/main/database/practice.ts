/**
 * The practice regatta of the tutorial has a database of its own, in memory:
 * nothing done in it touches the results on this computer, its sailors are
 * never among the boats on file, and it is gone when the practice ends.
 * `DBManager` puts it in the place of the data file meanwhile.
 */
import type { SqlConnection } from './connection';

let practising = false;
let times = 0;

/** Whether the app works on the practice regatta now. */
export const isPractice = (): boolean => practising;

export const setPractice = (on: boolean): void => {
  practising = on;
};

/** Every table whose rows the window knows by their number. */
const NUMBERED = [
  'Events',
  'Sailors',
  'Boats',
  'Clubs',
  'Heats',
  'Races',
  'Scores',
];

/**
 * Its rows are numbered far above any real one, and differently each time. A
 * call that was still on its way when the practice began or ended then finds
 * nothing, instead of the wrong event.
 */
export function numberApart(practiceDb: SqlConnection): void {
  times += 1;
  const from = 1_000_000_000 + times * 1_000_000;
  const set = practiceDb.prepare(
    'INSERT INTO sqlite_sequence (name, seq) VALUES (?, ?)',
  );
  NUMBERED.forEach((table) => set.run(table, from));
}
