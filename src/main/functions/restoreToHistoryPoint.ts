import { db, dbPath } from '../database/DBManager';
import { backupDirFor, writeBackup } from '../database/backup';
import { isPractice } from '../database/practice';
import { lastChangeId, markTakenBack, tagChanges } from './changeJournal';
import { recordBoatInEvents, restoreDetails } from './entryDetails';
import { DETAIL_TABLES } from '../../shared/history/revert';
import { START_OF_HISTORY } from '../../shared/history/restore';
import {
  conversionAction,
  laterActionsWithoutDecisions,
} from './decisionStore';
import { restoreLogToAction } from './logHistory';
import { freeEventName } from './eventSnapshot';
import { reconvertAndProject } from './libraryWrite';

/**
 * The columns that identify a row of each journalled table (journal.ts keys
 * its rows the same way). A table outside this list is never written here.
 */
const KEY_COLUMNS: Record<string, string[]> = {
  Events: ['event_id'],
  Boat_Event: ['boat_event_id'],
  Heats: ['heat_id'],
  Heat_Boat: ['heat_id', 'boat_id'],
  Races: ['race_id'],
  RaceAssignmentSnapshots: ['race_id', 'rank'],
  Scores: ['score_id'],
};

type Row = Record<string, unknown>;

interface JournalRow {
  change_id: number;
  table_name: string;
  row_key: string;
  op: 'insert' | 'update' | 'delete';
  old_row: string | null;
  new_row: string | null;
}

const columnsCache = new Map<string, Set<string>>();
const columnsOf = (table: string): Set<string> => {
  if (!columnsCache.has(table)) {
    columnsCache.set(
      table,
      new Set(
        (
          db.prepare(`PRAGMA table_info('${table}')`).all() as {
            name: string;
          }[]
        ).map((c) => c.name),
      ),
    );
  }
  return columnsCache.get(table) as Set<string>;
};

/** Only the table's own column names ever reach the SQL text. */
const known = (table: string, names: string[]) => {
  const columns = columnsOf(table);
  return names.filter((name) => columns.has(name));
};

const same = (a: unknown, b: unknown) =>
  (a ?? null) === (b ?? null) ||
  (typeof a === 'number' && typeof b === 'number' && Math.abs(a - b) < 1e-9);

/** The row as it is now, or null. */
function current(table: string, key: Row): Row | null {
  const keys = KEY_COLUMNS[table];
  return (
    (db
      .prepare(
        `SELECT * FROM ${table} WHERE ${keys.map((k) => `${k} = ?`).join(' AND ')}`,
      )
      .get(...keys.map((k) => key[k])) as Row | undefined) ?? null
  );
}

class HistoryMismatch extends Error {}

const parse = (json: string | null) =>
  json == null ? null : (JSON.parse(json) as Row);

/** Parents before children, so rows are put back in this order. */
const TABLE_ORDER = Object.keys(KEY_COLUMNS);

/**
 * The changes to put back, one per row: from how the newest change left it
 * straight to how it was before the oldest. Going back is journalled too, so
 * putting back change by change would repeat every earlier going back, and
 * each step of "undo one more" would write twice as much as the last.
 *
 * `newestFirst` in, and out in an order the database's rules accept: rows
 * that go, children first; then the others, parents first. An older record
 * that changed a row's own key is followed change by change, as it was made.
 */
function netRows(newestFirst: JournalRow[]): JournalRow[] {
  const rekeyed = newestFirst.some((change) => {
    const before = parse(change.old_row);
    const after = parse(change.new_row);
    return (
      before != null &&
      after != null &&
      (KEY_COLUMNS[change.table_name] ?? []).some(
        (column) => !same(before[column], after[column]),
      )
    );
  });
  if (rekeyed) return newestFirst;

  const byRow = new Map<string, JournalRow>();
  newestFirst.forEach((change) => {
    const id = `${change.table_name}:${change.row_key}`;
    const newest = byRow.get(id);
    if (newest) newest.old_row = change.old_row;
    else byRow.set(id, { ...change });
  });
  const depth = (change: JournalRow) => TABLE_ORDER.indexOf(change.table_name);
  const net = [...byRow.values()].flatMap((change): JournalRow[] => {
    if (change.old_row == null && change.new_row == null) return [];
    let op: JournalRow['op'] = 'update';
    if (change.old_row == null) op = 'insert';
    else if (change.new_row == null) op = 'delete';
    return [{ ...change, op }];
  });
  return [
    ...net
      .filter((change) => change.op === 'insert')
      .sort((a, b) => depth(b) - depth(a)),
    ...net
      .filter((change) => change.op !== 'insert')
      .sort((a, b) => depth(a) - depth(b)),
  ];
}

/** Put back the row as it was before one journalled change. */
function invert(change: JournalRow) {
  const table = change.table_name;
  const keys = KEY_COLUMNS[table];
  if (!keys) {
    throw new HistoryMismatch(`unknown table ${table} in the history`);
  }
  const before = change.old_row ? (JSON.parse(change.old_row) as Row) : null;
  const after = change.new_row ? (JSON.parse(change.new_row) as Row) : null;
  const key = (after ?? before) as Row;
  const now = current(table, key);

  // The row must be exactly as this change left it; otherwise something
  // outside this event's history changed it, and going back would be a
  // guess. Refuse instead (the whole step is rolled back).
  if (after == null) {
    if (now != null) throw new HistoryMismatch(`${table} row came back`);
  } else if (
    now == null ||
    Object.keys(after).some(
      (column) =>
        columnsOf(table).has(column) && !same(now[column], after[column]),
    )
  ) {
    throw new HistoryMismatch(`${table} row was changed outside the history`);
  }

  const where = keys.map((k) => `${k} = ?`).join(' AND ');
  const keyValues = keys.map((k) => key[k]);
  if (change.op === 'insert') {
    db.prepare(`DELETE FROM ${table} WHERE ${where}`).run(...keyValues);
  } else if (change.op === 'delete') {
    const columns = known(table, Object.keys(before as Row));
    db.prepare(
      `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${columns
        .map(() => '?')
        .join(', ')})`,
    ).run(...columns.map((c) => (before as Row)[c]));
  } else {
    const columns = known(table, Object.keys(before as Row));
    db.prepare(
      `UPDATE ${table} SET ${columns.map((c) => `${c} = ?`).join(', ')} WHERE ${where}`,
    ).run(...columns.map((c) => (before as Row)[c]), ...keyValues);
  }
}

/** A copy of the whole database first, kept with the backups (never pruned). */
function backupFirst() {
  // The tests' in-memory database (their DBManager mock) has no file.
  if (!dbPath) return null;
  // The practice regatta is not worth a file among the safety copies.
  if (isPractice()) return null;
  return writeBackup(db, backupDirFor(dbPath), 'before-going-back');
}

/** The journal row a point of the history ends with. */
function lastChangeOfPoint(event_id: number, action_id: number): number {
  const gone = new Error(
    'This point is no longer in the history of this event.',
  );
  if (action_id === START_OF_HISTORY) {
    // An event whose creation is recorded has no "before".
    const created = db
      .prepare(
        "SELECT 1 FROM ChangeLog WHERE event_id = ? AND table_name = 'Events' AND op = 'insert'",
      )
      .get(event_id);
    if (created) throw gone;
    return 0;
  }
  const row = db
    .prepare(
      'SELECT MAX(change_id) AS last FROM ChangeLog WHERE action_id = ? AND event_id = ?',
    )
    .get(action_id, event_id) as { last: number | null } | undefined;
  if (row?.last == null) throw gone;
  return Number(row.last);
}

/**
 * Take an event back to exactly how it was right after one action of its
 * history: every row changed after that action is put back as it was then,
 * in one transaction — all of it, or nothing. Results, heats, entries, rounds,
 * the final series, the event settings and the details of its sailors and
 * boats all go back. Details are one record for every event, so another event
 * with the same boat shows them too, as it does when they are edited.
 *
 * Safe by construction: each row must be exactly as the last change to it
 * left it, or nothing is changed. A copy of the database is saved first. The
 * step is itself recorded in the history (restores_to_action_id), so going
 * back can be reversed by going back to the entry just before it.
 */
export default function restoreToHistoryPoint(
  event_id: number,
  action_id: number,
) {
  const last = lastChangeOfPoint(event_id, action_id);
  const later = db
    .prepare(
      `SELECT change_id, table_name, row_key, op, old_row, new_row
       FROM ChangeLog
       WHERE event_id = ? AND change_id > ? ORDER BY change_id DESC`,
    )
    .all(event_id, last) as JournalRow[];
  if (later.length === 0) {
    throw new Error('Nothing was changed after this point.');
  }
  const laterActions = db
    .prepare(
      `SELECT COUNT(DISTINCT action_id) AS n FROM ChangeLog
       WHERE event_id = ? AND change_id > ? AND action_id IS NOT NULL`,
    )
    .get(event_id, last) as { n: number };

  // Straight after a going back, the copy saved before that one still has
  // everything anyone did: stepping back change by change on a slow disk does
  // not write the whole database every time.
  const newest = db
    .prepare(
      `SELECT restores_to_action_id AS went_back FROM ChangeActions
       WHERE action_id = (SELECT MAX(action_id) FROM ChangeLog WHERE event_id = ?)`,
    )
    .get(event_id) as { went_back: number | null } | undefined;
  try {
    if (newest?.went_back == null) backupFirst();
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error('Backup before going back failed:', error);
    throw new Error(
      'Could not save a backup first, so nothing was changed. Check that the disk is not full.',
      { cause: error },
    );
  }

  // Going back within the decision-log era works on the log (logHistory):
  // the event's own columns (name, place, dates) come back from the
  // journal, everything the results are made of from the log.
  const converted = conversionAction(event_id);
  const onLog =
    (converted == null || action_id >= converted) &&
    laterActionsWithoutDecisions(event_id, action_id).length === 0;

  const mark = lastChangeId();
  const rows = later.filter(
    (change) => !DETAIL_TABLES.includes(change.table_name),
  );
  try {
    return db.transaction(() => {
      // First: the log is compared with, or converted with, these names.
      const boats = restoreDetails(event_id, last);
      if (onLog) {
        netRows(
          rows.filter((change) => change.table_name === 'Events'),
        ).forEach(invert);
        restoreLogToAction(event_id, action_id);
      } else {
        netRows(rows).forEach(invert);
      }
      // A point before the log: the restored tables become the log, and
      // are then written from it (the rules' results, as after the move).
      if (!onLog) reconvertAndProject(event_id);

      // Events are opened by name: when another event has taken the name this
      // one had then, it comes back as "Name (restored)".
      const { name } = db
        .prepare('SELECT event_name AS name FROM Events WHERE event_id = ?')
        .get(event_id) as { name: string };
      const free = freeEventName(name, 'restored', event_id);
      if (free !== name) {
        db.prepare('UPDATE Events SET event_name = ? WHERE event_id = ?').run(
          free,
          event_id,
        );
      }
      boats.forEach((boat) =>
        recordBoatInEvents(boat, event_id, { othersOnly: true }),
      );

      const restoreId = tagChanges(mark, 'restoreEventToHistoryPoint');
      markTakenBack(restoreId, event_id, { restoresTo: action_id });
      return {
        success: true as const,
        actionId: restoreId,
        undoneActions: Number(laterActions.n),
      };
    })();
  } catch (error) {
    if (error instanceof HistoryMismatch) {
      throw new Error(
        'Cannot go back: the data no longer matches the history (it was changed another way). Nothing was changed; a backup was saved.',
        { cause: error },
      );
    }
    if (/FOREIGN KEY/i.test((error as Error)?.message ?? '')) {
      throw new Error(
        'Cannot go back: a boat or sailor this event used then has since been deleted from the app. Nothing was changed.',
        { cause: error },
      );
    }
    throw error;
  }
}
