/**
 * The event's history in its backup file (shared/eventSnapshot.ts), so an
 * event opened on another computer, or after it was deleted, can still be
 * taken back to any point.
 *
 * The file has every decision ever made, also the ones taken back, every
 * correction of the event's name, place and dates and of its sailors and
 * boats, and the action each belongs to. The import makes them again in that
 * order, each action under its own name and time: the journal then records
 * the rows itself, with this database's ids, and everything that reads the
 * history works on the event as on one that was scored here.
 *
 * Not in it: anything from before the event was converted to a log, the
 * export logo, and a boat given to another sailor.
 */
import { replay, type Decision } from 'regatta-core';
import { db } from '../database/DBManager';
import type {
  SnapshotDetail,
  SnapshotHistory,
} from '../../shared/eventSnapshot';
import { DETAIL_TABLES } from '../../shared/history/revert';
import { lastChangeId, markTakenBack, tagChanges } from './changeJournal';
import {
  conversionAction,
  decisionRows,
  replaceLog,
  saveLog,
} from './decisionStore';
import projectEvent from './projectEvent';

type Row = Record<string, unknown>;
type Values = SnapshotDetail['now'];

/** The table and its own columns that a correction in the file is about. */
const CORRECTED = {
  event: {
    table: 'Events',
    key: 'event_id',
    columns: ['event_name', 'event_location', 'start_date', 'end_date'],
  },
  boat: {
    table: 'Boats',
    key: 'boat_id',
    columns: ['country', 'sail_number', 'model'],
  },
  sailor: {
    table: 'Sailors',
    key: 'sailor_id',
    columns: ['name', 'surname', 'birthday'],
  },
} as const;
type Corrected = keyof typeof CORRECTED;
const kindOf = (table: string) =>
  (Object.keys(CORRECTED) as Corrected[]).find(
    (kind) => CORRECTED[kind].table === table,
  )!;

// ── Writing the file ───────────────────────────────────────────────────

/** A row's image in the journal as the file has it: names, not ids. */
function valuesOf(kind: Corrected, row: Row): Values {
  const values: Values = {};
  CORRECTED[kind].columns.forEach((column) => {
    const value = row[column];
    if (value != null) values[column] = String(value);
  });
  if (kind === 'sailor') {
    const club = db
      .prepare('SELECT club_name AS name, country FROM Clubs WHERE club_id = ?')
      .get(row.club_id ?? null) as Row | undefined;
    if (club) {
      values.club = String(club.name);
      values.clubCountry = String(club.country);
    }
    if (row.category != null) values.category = String(row.category);
  }
  return values;
}

interface Correction extends Omit<SnapshotDetail, 'by'> {
  action: number;
}

/** Every correction of the event's details, oldest first. */
function corrections(eventId: number): Correction[] {
  const rows = db
    .prepare(
      `SELECT action_id, table_name, row_key, old_row, new_row FROM ChangeLog
       WHERE event_id = ? AND op = 'update' AND action_id IS NOT NULL
         AND table_name IN (${['Events', ...DETAIL_TABLES].map(() => '?').join(', ')})
       ORDER BY change_id`,
    )
    .all(eventId, 'Events', ...DETAIL_TABLES) as {
    action_id: number;
    table_name: string;
    row_key: string;
    old_row: string;
    new_row: string;
  }[];
  return rows.flatMap((row) => {
    const of = kindOf(row.table_name);
    const was = valuesOf(of, JSON.parse(row.old_row));
    const now = valuesOf(of, JSON.parse(row.new_row));
    const changed = [
      ...new Set([...Object.keys(was), ...Object.keys(now)]),
    ].filter((field) => was[field] !== now[field]);
    if (changed.length === 0) return [];
    const only = (values: Values) =>
      Object.fromEntries(changed.map((field) => [field, values[field] ?? '']));
    return [
      {
        action: Number(row.action_id),
        of,
        ...(of === 'event' ? {} : { id: Number(row.row_key) }),
        was: only(was),
        now: only(now),
      },
    ];
  });
}

interface ActionRow {
  channel: string | null;
  at: string;
  reverts: number | null;
  restores_to: number | null;
  made_in: number | null;
}

/** The event's history for its file, or null when it cannot be told whole. */
export function historyForFile(eventId: number): SnapshotHistory | null {
  const first = conversionAction(eventId);
  if (first == null) return null;
  // A conversion (once more after going back to before the first one) began
  // the log anew. Its decisions have no action of their own.
  const rows = decisionRows(eventId)
    .map((row) => ({ ...row, action_id: row.action_id ?? first }))
    .filter((row) => row.withdrawn_by == null || row.withdrawn_by > first);
  const details = corrections(eventId).filter(({ action }) => action > first);
  const ids = [
    ...new Set([
      ...rows.flatMap((row) =>
        row.withdrawn_by == null
          ? [row.action_id]
          : [row.action_id, row.withdrawn_by],
      ),
      ...details.map(({ action }) => action),
    ]),
  ].sort((a, b) => a - b);
  if (ids[0] !== first) return null;

  const readAction = db.prepare(
    `SELECT channel, at, reverts_action_id AS reverts,
            restores_to_action_id AS restores_to, event_id AS made_in
     FROM ChangeActions WHERE action_id = ?`,
  );
  const actions = ids.map((id) => readAction.get(id) as ActionRow | undefined);
  if (!actions.every((action) => action != null)) return null;
  /** The action, or the last one in the file before it. */
  const upTo = (id: number) => ids.filter((other) => other <= id).length - 1;
  return {
    actions: (actions as ActionRow[]).map((action) => {
      const { channel, at, reverts, restores_to: restoresTo } = action;
      // Taken back in another event: here only her details changed.
      if (action.made_in != null && Number(action.made_in) !== eventId) {
        return { channel: 'updateSailor', at };
      }
      return {
        channel: channel ?? '',
        at,
        ...(reverts != null && ids.includes(reverts)
          ? { undid: ids.indexOf(reverts) }
          : {}),
        ...(restoresTo != null && upTo(restoresTo) >= 0
          ? { wentBackTo: upTo(restoresTo) }
          : {}),
      };
    }),
    decisions: rows.map((row) => ({
      decision: JSON.parse(row.body) as Decision,
      madeBy: ids.indexOf(row.action_id),
      ...(row.withdrawn_by == null
        ? {}
        : { takenOutBy: ids.indexOf(row.withdrawn_by) }),
    })),
    details: details.map(({ action, ...detail }) => ({
      by: ids.indexOf(action),
      ...detail,
    })),
  };
}

// ── Reading it ─────────────────────────────────────────────────────────

const isValues = (value: unknown): value is Values =>
  value != null &&
  typeof value === 'object' &&
  Object.values(value).every((field) => typeof field === 'string');

/** A file is not trusted: whether its history has the shape written above. */
export function isHistory(value: unknown): value is SnapshotHistory {
  const {
    actions,
    decisions,
    details = [],
  } = (value ?? {}) as Partial<SnapshotHistory>;
  if (![actions, decisions, details].every(Array.isArray)) return false;
  const count = actions!.length;
  const isAction = (index: unknown, from = 0, to = count) =>
    Number.isInteger(index) && Number(index) >= from && Number(index) < to;
  return (
    count > 0 &&
    actions!.every(
      (action, i) =>
        typeof action?.channel === 'string' &&
        typeof action.at === 'string' &&
        !Number.isNaN(Date.parse(action.at)) &&
        (action.undid === undefined || isAction(action.undid, 0, i)) &&
        (action.wentBackTo === undefined || isAction(action.wentBackTo, 0, i)),
    ) &&
    decisions!.every(
      (row) =>
        typeof row?.decision?.type === 'string' &&
        isAction(row.madeBy) &&
        (row.takenOutBy === undefined || isAction(row.takenOutBy, row.madeBy)),
    ) &&
    details.every(
      (detail) =>
        isAction(detail?.by, 1) &&
        Object.keys(CORRECTED).includes(detail.of) &&
        isValues(detail.was) &&
        isValues(detail.now),
    )
  );
}

/** The decisions in force right after the `index`-th action. */
const logAfter = ({ decisions }: SnapshotHistory, index: number) =>
  decisions
    .filter(
      (row) =>
        row.madeBy <= index &&
        (row.takenOutBy === undefined || row.takenOutBy > index),
    )
    .map((row) => row.decision);

/** Whether the history ends with this log. */
export const endsWith = (history: SnapshotHistory, log: Decision[]) =>
  JSON.stringify(logAfter(history, history.actions.length - 1)) ===
  JSON.stringify(log);

/** What the file's event, boats and sailors are in this database. */
export interface Here {
  eventId: number;
  /**
   * By the file's id, only the ones the import added: a boat or a sailor who
   * was here already keeps what this computer has of her.
   */
  boats: Map<number, number>;
  sailors: Map<number, number>;
  /** The id of a club or a subgroup, by name. */
  clubId: (name: string, country: string) => number;
  categoryId: (name: string) => number | null;
}

/** The corrections that can be made here, with this database's ids. */
function correctionsHere(details: SnapshotDetail[], here: Here) {
  return details.flatMap(({ of, id, ...detail }) => {
    const local = {
      event: here.eventId,
      boat: here.boats.get(Number(id)),
      sailor: here.sailors.get(Number(id)),
    }[of];
    return local === undefined ? [] : [{ ...detail, of, id: local }];
  });
}
type CorrectionHere = ReturnType<typeof correctionsHere>[number];

/** Write a correction's values, before (`was`) or after it (`now`). */
function write({ of, id }: CorrectionHere, values: Values, here: Here) {
  const { table, key, columns } = CORRECTED[of];
  const row: Row = {};
  columns.forEach((column) => {
    if (column in values) row[column] = values[column];
  });
  if (of === 'sailor') {
    if ('club' in values || 'clubCountry' in values) {
      const now = db
        .prepare(
          `SELECT c.club_name AS name, c.country FROM Sailors s
           JOIN Clubs c ON c.club_id = s.club_id WHERE s.sailor_id = ?`,
        )
        .get(id) as { name: string; country: string } | undefined;
      row.club_id = here.clubId(
        values.club ?? now?.name ?? '',
        values.clubCountry ?? now?.country ?? '',
      );
    }
    if ('category' in values)
      row.category_id = here.categoryId(values.category);
  }
  const names = Object.keys(row);
  if (names.length === 0) return;
  db.prepare(
    `UPDATE ${table} SET ${names.map((name) => `${name} = ?`).join(', ')}
     WHERE ${key} = ?`,
  ).run(...names.map((name) => row[name]), id);
}

const rowNow = ({ of, id }: CorrectionHere) =>
  JSON.stringify(
    db
      .prepare(
        `SELECT * FROM ${CORRECTED[of].table} WHERE ${CORRECTED[of].key} = ?`,
      )
      .get(id),
  );

/**
 * Make the actions of `history` again in an event that has only its Events
 * row, written after `mark` (`lastChangeId`): that row belongs to the first
 * action. Throws when the rules refuse a step, or the details do not come out
 * as the file has them; call it in a transaction.
 */
export function makeAgain(
  history: SnapshotHistory,
  here: Here,
  mark: number,
  note: string,
) {
  const { eventId } = here;
  const details = correctionsHere(history.details ?? [], here);
  // Her details are the last ones, as the file has them: back to the first.
  const last = details.map(rowNow);
  details
    .slice()
    .reverse()
    .forEach((detail) => write(detail, detail.was, here));

  const isEntered = db.prepare('SELECT 1 FROM Boat_Event WHERE boat_id = ?');
  const ids: (number | null)[] = [];
  let from = mark;
  history.actions.forEach((action, i) => {
    const log = logAfter(history, i);
    const result = replay(log);
    if (!result.ok) throw new Error(result.reason);

    const mine = details.filter(({ by }) => by === i);
    // The journal records a boat's details for the events she is in: those
    // of one entered in this very action come after it.
    const after = mine.filter(
      ({ of, id }) => of === 'boat' && !isEntered.get(id),
    );
    const make = (detail: CorrectionHere) => write(detail, detail.now, here);
    mine.filter((detail) => !after.includes(detail)).forEach(make);
    if (i === 0) replaceLog(eventId, log, note);
    else saveLog(eventId, log);
    projectEvent(eventId, result.state);
    after.forEach(make);

    const id = tagChanges(from, action.channel);
    from = lastChangeId();
    ids.push(id);
    if (id == null) return; // only details of a boat that was here already
    db.prepare('UPDATE ChangeActions SET at = ? WHERE action_id = ?').run(
      action.at,
      id,
    );
    db.prepare('UPDATE ChangeLog SET at = ? WHERE action_id = ?').run(
      action.at,
      id,
    );
    const undid = action.undid === undefined ? null : ids[action.undid];
    const wentBackTo =
      action.wentBackTo === undefined
        ? undefined
        : ids
            .slice(0, action.wentBackTo + 1)
            .filter((made) => made != null)
            .at(-1);
    if (undid != null) markTakenBack(id, eventId, { reverts: undid });
    else if (wentBackTo != null) {
      markTakenBack(id, eventId, { restoresTo: wentBackTo });
    }
  });
  if (details.some((detail, i) => rowNow(detail) !== last[i])) {
    throw new Error('The details do not come out as the file has them.');
  }
}
