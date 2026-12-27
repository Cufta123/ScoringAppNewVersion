/**
 * The details of an entered boat and her sailor (name, club, subgroup,
 * national letters, sail number, model). They are one record for every
 * event (Boats, Sailors); each event also has her letters, number and name
 * in its log (they order the seeding and SHRS's ties). This module keeps
 * the two together, and takes details back with an event's history
 * (the journal's Boats and Sailors rows, database/journal.ts).
 */
import { db } from '../database/DBManager';
import { logError } from '../errorLog';
import { applyToEvent, currentEvent } from './libraryWrite';
import { laterActionOn } from './changeJournal';
import { actionLabel, netChanges } from '../../shared/history/describe';
import type { HistoryChange } from '../../shared/history/describe';
import { DETAIL_TABLES } from '../../shared/history/revert';

type Row = Record<string, unknown>;

const KEY: Record<string, string> = { Boats: 'boat_id', Sailors: 'sailor_id' };

const IN_DETAIL_TABLES = `table_name IN (${DETAIL_TABLES.map((t) => `'${t}'`).join(', ')})`;

/** Her letters, sail number and name on file, as a log names them. */
export function boatOnFile(boatId: number) {
  const row = db
    .prepare(
      `SELECT b.country, b.sail_number,
              TRIM(COALESCE(s.name, '') || ' ' || COALESCE(s.surname, '')) AS name
       FROM Boats b LEFT JOIN Sailors s ON s.sailor_id = b.sailor_id
       WHERE b.boat_id = ?`,
    )
    .get(boatId) as
    | { country: string | null; sail_number: unknown; name: string }
    | undefined;
  if (!row) return null;
  return {
    nat: String(row.country ?? '').trim(),
    sail: String(row.sail_number ?? '').trim(),
    // A boatChanged without a name leaves the name as it is, so a boat with
    // no sailor on file has nothing to say about hers.
    ...(row.name ? { name: row.name } : {}),
  };
}

/** A boatChanged decision in one event, when its log names her otherwise. */
function recordBoatInEvent(boatId: number, eventId: number) {
  const onFile = boatOnFile(boatId);
  if (!onFile) return;
  applyToEvent(eventId, {
    decide: (state) => {
      const before = state.boats.find((b) => b.id === String(boatId));
      if (
        !before ||
        (before.nat === onFile.nat &&
          before.sail === onFile.sail &&
          (onFile.name === undefined || (before.name ?? '') === onFile.name))
      ) {
        return [];
      }
      return [{ type: 'boatChanged', boat: String(boatId), ...onFile }];
    },
  });
}

/**
 * Tell every event the boat is entered in what she is called now.
 *
 * `inEvent`: the event the change is made in. What its rules refuse (another
 * entry with the same letters and number) refuses the change. Another event
 * never does: events are independent, so one that cannot take the change
 * keeps the boat as its results have her, and the log file says so. Without
 * `inEvent` every event is asked. `othersOnly`: `inEvent` already knows (its
 * log was just taken back).
 */
export function recordBoatInEvents(
  boatId: number,
  inEvent: number | null,
  { othersOnly = false }: { othersOnly?: boolean } = {},
) {
  const events = db
    .prepare(
      `SELECT be.event_id, e.deleted_at FROM Boat_Event be
       JOIN Events e ON e.event_id = be.event_id
       WHERE be.boat_id = ? ORDER BY be.event_id`,
    )
    .all(boatId) as { event_id: number; deleted_at: string | null }[];
  events.forEach(({ event_id, deleted_at }) => {
    const eventId = Number(event_id);
    if (othersOnly && eventId === inEvent) return;
    const keptAsItIs = (error: unknown) =>
      logError(
        `Boat ${boatId}'s details not recorded in event ${eventId}`,
        error,
      );
    // An event whose results cannot be worked out as they stand (older
    // records the rules cannot read) says so on its own pages. It must not
    // refuse the correction of a sailor.
    try {
      currentEvent(eventId);
    } catch (error) {
      keptAsItIs(error);
      return;
    }
    const mustAgree = inEvent == null ? !deleted_at : eventId === inEvent;
    if (mustAgree) {
      recordBoatInEvent(boatId, eventId);
      return;
    }
    try {
      db.transaction(() => recordBoatInEvent(boatId, eventId))();
    } catch (error) {
      keptAsItIs(error);
    }
  });
}

const parse = (json: string | null) =>
  json == null ? null : (JSON.parse(json) as Row);

/** Only the table's own columns: a row's image also carries labels. */
function writeColumns(table: string, id: number, row: Row, only?: string[]) {
  const columns = (
    db.prepare(`PRAGMA table_info('${table}')`).all() as { name: string }[]
  )
    .map((column) => column.name)
    .filter(
      (name) =>
        name !== KEY[table] && name in row && (!only || only.includes(name)),
    );
  if (columns.length === 0) return;
  db.prepare(
    `UPDATE ${table} SET ${columns.map((c) => `${c} = ?`).join(', ')}
     WHERE ${KEY[table]} = ?`,
  ).run(...columns.map((c) => row[c]), id);
}

export const boatsOfSailor = (sailorId: number) =>
  (
    db
      .prepare('SELECT boat_id FROM Boats WHERE sailor_id = ?')
      .all(sailorId) as { boat_id: number }[]
  ).map((row) => Number(row.boat_id));

/** The boats entered in the event right after journal row `changeId`. */
function enteredAfter(eventId: number, changeId: number): Set<number> {
  const entered = new Set(
    (
      db
        .prepare('SELECT boat_id FROM Boat_Event WHERE event_id = ?')
        .all(eventId) as { boat_id: number }[]
    ).map((row) => Number(row.boat_id)),
  );
  (
    db
      .prepare(
        `SELECT old_row, new_row FROM ChangeLog
         WHERE event_id = ? AND change_id > ? AND table_name = 'Boat_Event'
         ORDER BY change_id DESC`,
      )
      .all(eventId, changeId) as {
      old_row: string | null;
      new_row: string | null;
    }[]
  ).forEach((change) => {
    const after = parse(change.new_row);
    const before = parse(change.old_row);
    if (after) entered.delete(Number(after.boat_id));
    if (before) entered.add(Number(before.boat_id));
  });
  return entered;
}

/**
 * Going back: the details of the event's boats as they were right after
 * journal row `changeId`. A row's value then is what the first change made
 * to it since found there.
 *
 * Only for boats the event had then, and boats no event has (entered since,
 * for the first time: entering her again must give what it gave). A boat
 * that is now only in other events is theirs. Returns the boats changed.
 */
export function restoreDetails(eventId: number, changeId: number): number[] {
  const entered = enteredAfter(eventId, changeId);
  const elsewhere = db.prepare(
    'SELECT 1 FROM Boat_Event WHERE boat_id = ? AND event_id <> ?',
  );
  const ours = (boatId: number) =>
    entered.has(boatId) || !elsewhere.get(boatId, eventId);
  const first = new Map<string, { table: string; id: number; row: Row }>();
  (
    db
      .prepare(
        `SELECT table_name, row_key, old_row FROM ChangeLog
         WHERE event_id = ? AND change_id > ? AND ${IN_DETAIL_TABLES}
         ORDER BY change_id`,
      )
      .all(eventId, changeId) as {
      table_name: string;
      row_key: string;
      old_row: string;
    }[]
  ).forEach((change) => {
    const key = `${change.table_name}:${change.row_key}`;
    if (first.has(key)) return;
    first.set(key, {
      table: change.table_name,
      id: Number(change.row_key),
      row: parse(change.old_row) as Row,
    });
  });
  const of = (table: string) =>
    [...first.values()].filter((entry) => entry.table === table);
  const changed = new Set<number>();
  // The boats first: they say whose sailor is whose.
  of('Boats').forEach(({ id, row }) => {
    if (!ours(id)) return;
    writeColumns('Boats', id, row);
    changed.add(id);
  });
  of('Sailors').forEach(({ id, row }) => {
    const boats = boatsOfSailor(id);
    if (!boats.some((boat) => entered.has(boat)) && !boats.every(ours)) return;
    writeColumns('Sailors', id, row);
    boats.forEach((boat) => changed.add(boat));
  });
  return [...changed];
}

/** What an action changed of the details, for one event. */
export function detailChanges(changes: HistoryChange[]): HistoryChange[] {
  return netChanges(changes).filter((change) =>
    DETAIL_TABLES.includes(change.table_name),
  );
}

/**
 * Undo one change of details: the fields it changed go back, unless one was
 * changed again since. Fields it did not touch keep what they have now.
 */
export function undoDetails(eventId: number, changes: HistoryChange[]) {
  const last = Math.max(...changes.map((change) => change.change_id));
  const boats = new Set<number>();
  detailChanges(changes).forEach((change) => {
    const table = change.table_name;
    const id = Number(change.row_key);
    const before = change.old_row as Row;
    const after = change.new_row as Row;
    const now = db
      .prepare(`SELECT * FROM ${table} WHERE ${KEY[table]} = ?`)
      .get(id) as Row | undefined;
    const fields = Object.keys(before).filter(
      (field) => now && field in now && before[field] !== after[field],
    );
    if (!now || fields.some((field) => now[field] !== after[field])) {
      const later = laterActionOn(table, change.row_key, last);
      const by = later ? ` by “${actionLabel(later.channel)}”` : '';
      throw new Error(
        `Cannot undo: the details of ${change.context.sail ?? 'this boat'} were changed again later${by}. Undo that change first.`,
      );
    }
    writeColumns(table, id, before, fields);
    (table === 'Boats' ? [id] : boatsOfSailor(id)).forEach((boat) =>
      boats.add(boat),
    );
  });
  boats.forEach((boat) => recordBoatInEvents(boat, eventId));
}
