import { db } from '../database/DBManager';
import {
  hasPendingDecisions,
  hasUnfinishedDecisions,
  inCall,
  newCallMark,
  pendingMark,
  tagDecisions,
  tagUnfinishedDecisions,
} from './decisionStore';
import type {
  HistoryAction,
  HistoryChange,
} from '../../shared/history/describe';

import { isDetailsOnly } from '../../shared/history/revert';

// The change journal's rows are written by SQLite triggers
// (main/database/journal.ts). This module groups the rows one user action
// wrote under a ChangeActions row, and reads an event's history back.

/** The newest journal row so far; changes after it belong to the next action. */
export function lastChangeId(): number {
  const row = db
    .prepare('SELECT COALESCE(MAX(change_id), 0) AS id FROM ChangeLog')
    .get() as { id: number };
  return Number(row.id);
}

/**
 * Put every journal row written since `afterChangeId` that no action has
 * claimed yet under one new action named after the IPC channel, with the
 * decisions the call wrote or withdrew (`decisionMark`: the call's mark; by
 * default the call running now). `upTo` leaves out what later calls wrote.
 * Returns the action id, or null when the call changed nothing.
 */
export function tagChanges(
  afterChangeId: number,
  channel: string,
  decisionMark = pendingMark(),
  upTo = lastChangeId(),
) {
  return db.transaction(() => {
    const pending = db
      .prepare(
        'SELECT COUNT(*) AS n FROM ChangeLog WHERE change_id > ? AND change_id <= ? AND action_id IS NULL',
      )
      .get(afterChangeId, upTo) as { n: number };
    // The decisions the call wrote or withdrew (decisionStore) belong to
    // the same action as its row changes.
    const decided = hasPendingDecisions(decisionMark);
    if (Number(pending.n) === 0 && !decided) return null;
    const actionId = Number(
      db.prepare('INSERT INTO ChangeActions (channel) VALUES (?)').run(channel)
        .lastInsertRowid,
    );
    db.prepare(
      'UPDATE ChangeLog SET action_id = ? WHERE change_id > ? AND change_id <= ? AND action_id IS NULL',
    ).run(actionId, afterChangeId, upTo);
    if (decided) tagDecisions(actionId, decisionMark);
    return actionId;
  })();
}

/** The history's name for what `settleUnfinishedCalls` groups. */
export const UNFINISHED_CHANNEL = 'unfinishedCall';

/**
 * At start-up: a write that was stored but never grouped, because the app
 * stopped (a crash, the power) between storing it and giving it its
 * action. Its decisions still carry a call's mark, and its journal rows are
 * the unclaimed ones after the last grouped row. They become one action of
 * their own, so the history shows it and going back past it works. Left
 * alone, the first call after the start (even a read) would have claimed
 * the decisions as its own. Returns the action id, or null when nothing
 * was left unfinished.
 */
export function settleUnfinishedCalls(): number | null {
  if (!hasUnfinishedDecisions()) return null;
  return db.transaction(() => {
    const lastGrouped = db
      .prepare(
        'SELECT COALESCE(MAX(change_id), 0) AS id FROM ChangeLog WHERE action_id IS NOT NULL',
      )
      .get() as { id: number };
    const actionId = Number(
      db
        .prepare('INSERT INTO ChangeActions (channel) VALUES (?)')
        .run(UNFINISHED_CHANNEL).lastInsertRowid,
    );
    db.prepare(
      'UPDATE ChangeLog SET action_id = ? WHERE change_id > ? AND action_id IS NULL',
    ).run(actionId, Number(lastGrouped.id));
    tagUnfinishedDecisions(actionId);
    return actionId;
  })();
}

/** Where the journal stood when a call began, and the call's own mark. */
interface CallMark {
  changeId: number;
  decisionMark: number;
  /** The database it began on: starting or ending a practice changes it. */
  data: typeof db;
}

/**
 * Finished calls that are not grouped yet, oldest first. Usually none: a call
 * stays here when the disk took its change but was full for its action.
 */
const ungrouped: (CallMark & { channel: string; upTo: number })[] = [];

/**
 * Group them in the order they were made, so the history has them in that
 * order. One that fails stays, with those after it, for the next call; what is
 * still here when the app stops is settled at the next start.
 */
function groupFinishedCalls(): void {
  // Those of the data file wait while a practice runs.
  let at = ungrouped.findIndex(({ data }) => data === db);
  while (at >= 0) {
    const { changeId, channel, decisionMark, upTo } = ungrouped[at];
    tagChanges(changeId, channel, decisionMark, upTo);
    ungrouped.splice(at, 1);
    at = ungrouped.findIndex(({ data }) => data === db);
  }
}

/**
 * Hooks for the IPC wrapper (handle.ts): note where the journal stood before a
 * call, run the call under its own mark for the decisions it writes, and
 * group what it wrote once it is done. A call whose handler waits on
 * something (a file dialog) only claims rows nobody else claimed and only
 * its own decisions, so an action that finishes in between keeps its own,
 * and cannot take this call's. A call left ungrouped is tried again before
 * the next one, which may be the undo of it.
 */
export const journalObserver = {
  before: (): CallMark => {
    try {
      groupFinishedCalls();
    } catch {
      // Logged when it first failed (handle.ts); tried again after this call.
    }
    return {
      changeId: lastChangeId(),
      decisionMark: newCallMark(),
      data: db,
    };
  },
  run: <T>(mark: CallMark, work: () => T): T => inCall(mark.decisionMark, work),
  after: (mark: CallMark, channel: string) => {
    if (mark.data !== db) return;
    ungrouped.push({ ...mark, channel, upTo: lastChangeId() });
    groupFinishedCalls();
  },
};

const parse = (json: string | null) => (json == null ? null : JSON.parse(json));

/** A ChangeLog row as stored: the row images are JSON text. */
interface ChangeLogRow {
  change_id: number;
  action_id: number | null;
  event_id: number | null;
  at: string;
  table_name: string;
  op: HistoryChange['op'];
  row_key: string;
  old_row: string | null;
  new_row: string | null;
  context: string | null;
}

/** ChangeLog joined to the action it belongs to (see readEventHistory). */
interface ChangeLogWithAction extends ChangeLogRow {
  channel: string | null;
  action_at: string | null;
  reverts_action_id: number | null;
  reverts_channel: string | null;
  restores_to_action_id: number | null;
  /** The event an undo or a go-back was made in (migration 15). */
  made_in: number | null;
}

const toChange = (row: ChangeLogRow): HistoryChange => ({
  change_id: row.change_id,
  table_name: row.table_name,
  op: row.op,
  row_key: row.row_key,
  old_row: parse(row.old_row),
  new_row: parse(row.new_row),
  context: parse(row.context) ?? {},
});

/** Say what an undo or a go-back took back, and in which event it was made. */
export function markTakenBack(
  actionId: number | null,
  eventId: number,
  what: { reverts: number } | { restoresTo: number },
) {
  if (actionId == null) return;
  const [column, target] =
    'reverts' in what
      ? ['reverts_action_id', what.reverts]
      : ['restores_to_action_id', what.restoresTo];
  db.prepare(
    `UPDATE ChangeActions SET ${column} = ?, event_id = ? WHERE action_id = ?`,
  ).run(target, eventId, actionId);
}

/** One action with every row it wrote (in any event), oldest first. */
export function readAction(
  action_id: number,
  inEvent?: number,
): (HistoryAction & { eventIds: number[] }) | null {
  const action = db
    .prepare(
      'SELECT action_id, channel, at FROM ChangeActions WHERE action_id = ?',
    )
    .get(action_id) as
    { action_id: number; channel: string; at: string } | undefined;
  if (!action) return null;
  const rows = db
    .prepare('SELECT * FROM ChangeLog WHERE action_id = ? ORDER BY change_id')
    .all(action_id) as ChangeLogRow[];
  return {
    ...action,
    changes: rows
      .filter((row) => inEvent == null || Number(row.event_id) === inEvent)
      .map(toChange),
    eventIds: [...new Set(rows.map((row) => Number(row.event_id)))],
  };
}

/** The first action after `afterChangeId` that wrote the given row. */
export function laterActionOn(
  table: string,
  rowKey: string,
  afterChangeId: number,
): { channel: string | null; at: string } | null {
  const row = db
    .prepare(
      `SELECT a.channel, c.at FROM ChangeLog c
       LEFT JOIN ChangeActions a ON a.action_id = c.action_id
       WHERE c.table_name = ? AND c.row_key = ? AND c.change_id > ?
       ORDER BY c.change_id LIMIT 1`,
    )
    .get(table, rowKey, afterChangeId) as
    { channel: string | null; at: string } | undefined;
  return row ?? null;
}

/**
 * An event's history, newest action first. Rows no action claimed (written
 * outside an IPC call) are grouped by consecutive runs as `channel: null`.
 */
export function readEventHistory(event_id: number): HistoryAction[] {
  const rows = db
    .prepare(
      `SELECT c.change_id, c.action_id, c.at, c.table_name, c.op, c.row_key,
              c.old_row, c.new_row, c.context, a.channel, a.at AS action_at,
              a.reverts_action_id, ra.channel AS reverts_channel,
              a.restores_to_action_id, a.event_id AS made_in
       FROM ChangeLog c
       LEFT JOIN ChangeActions a ON a.action_id = c.action_id
       LEFT JOIN ChangeActions ra ON ra.action_id = a.reverts_action_id
       WHERE c.event_id = ?
       ORDER BY c.change_id DESC`,
    )
    .all(event_id) as ChangeLogWithAction[];

  const actions: HistoryAction[] = [];
  rows.forEach((row) => {
    const change = toChange(row);
    const last = actions[actions.length - 1];
    if (last && last.action_id === row.action_id) {
      last.changes.push(change);
      return;
    }
    actions.push({
      action_id: row.action_id,
      channel: row.channel ?? null,
      at: row.action_at ?? row.at,
      changes: [change],
      reverts_action_id: row.reverts_action_id ?? null,
      reverts_channel: row.reverts_channel ?? null,
      restores_to_action_id: row.restores_to_action_id ?? null,
    });
  });
  // Inside an action, show the changes in the order they were made.
  actions.forEach((action) => action.changes.reverse());
  // Something done in another event that changed a sailor or a boat of this
  // one is, here, a change of her details: not an entry, nor a go-back.
  const madeIn = new Map(rows.map((row) => [row.action_id, row.made_in]));
  return actions.map((action) => {
    const own = madeIn.get(action.action_id) ?? null;
    const takenBack =
      action.reverts_action_id != null || action.restores_to_action_id != null;
    const fromElsewhere = takenBack && own != null && own !== event_id;
    if (!isDetailsOnly(action.changes) || (takenBack && !fromElsewhere)) {
      return action;
    }
    return {
      ...action,
      channel: 'updateSailor',
      reverts_action_id: null,
      reverts_channel: null,
      restores_to_action_id: null,
    };
  });
}
