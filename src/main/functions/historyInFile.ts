/**
 * The event's history in its backup file (shared/eventSnapshot.ts), so an
 * event opened on another computer, or after it was deleted, can still be
 * taken back to any point.
 *
 * The file has every decision ever made, also the ones taken back, and the
 * action each belongs to. The import makes them again in that order, each
 * action under its own name and time: the journal then records the rows
 * itself, with this database's ids, and everything that reads the history
 * works on the event as on one that was scored here.
 *
 * Not in it: what is not a decision (the event's name and place, a sailor's
 * club), and anything from before the event was converted to a log.
 */
import { replay, type Decision } from 'regatta-core';
import { db } from '../database/DBManager';
import type { SnapshotHistory } from '../../shared/eventSnapshot';
import { lastChangeId, markTakenBack, tagChanges } from './changeJournal';
import {
  conversionAction,
  decisionRows,
  replaceLog,
  saveLog,
} from './decisionStore';
import projectEvent from './projectEvent';

interface ActionRow {
  channel: string | null;
  at: string;
  reverts: number | null;
  restores_to: number | null;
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
  const ids = [
    ...new Set(
      rows.flatMap((row) =>
        row.withdrawn_by == null
          ? [row.action_id]
          : [row.action_id, row.withdrawn_by],
      ),
    ),
  ].sort((a, b) => a - b);
  if (ids[0] !== first) return null;

  const readAction = db.prepare(
    `SELECT channel, at, reverts_action_id AS reverts,
            restores_to_action_id AS restores_to
     FROM ChangeActions WHERE action_id = ?`,
  );
  const actions = ids.map((id) => readAction.get(id) as ActionRow | undefined);
  if (!actions.every((action) => action != null)) return null;
  /** The action, or the last one in the file before it. */
  const upTo = (id: number) => ids.filter((other) => other <= id).length - 1;
  return {
    actions: (actions as ActionRow[]).map((action) => ({
      channel: action.channel ?? '',
      at: action.at,
      ...(action.reverts != null && ids.includes(action.reverts)
        ? { undid: ids.indexOf(action.reverts) }
        : {}),
      ...(action.restores_to != null && upTo(action.restores_to) >= 0
        ? { wentBackTo: upTo(action.restores_to) }
        : {}),
    })),
    decisions: rows.map((row) => ({
      decision: JSON.parse(row.body) as Decision,
      madeBy: ids.indexOf(row.action_id),
      ...(row.withdrawn_by == null
        ? {}
        : { takenOutBy: ids.indexOf(row.withdrawn_by) }),
    })),
  };
}

/** A file is not trusted: whether its history has the shape written above. */
export function isHistory(value: unknown): value is SnapshotHistory {
  const { actions, decisions } = (value ?? {}) as Partial<SnapshotHistory>;
  if (!Array.isArray(actions) || !Array.isArray(decisions)) return false;
  const isAction = (index: unknown, from = 0, to = actions.length) =>
    Number.isInteger(index) && Number(index) >= from && Number(index) < to;
  return (
    actions.length > 0 &&
    actions.every(
      (action, i) =>
        typeof action?.channel === 'string' &&
        typeof action.at === 'string' &&
        !Number.isNaN(Date.parse(action.at)) &&
        (action.undid === undefined || isAction(action.undid, 0, i)) &&
        (action.wentBackTo === undefined || isAction(action.wentBackTo, 0, i)),
    ) &&
    decisions.every(
      (row) =>
        typeof row?.decision?.type === 'string' &&
        isAction(row.madeBy) &&
        (row.takenOutBy === undefined || isAction(row.takenOutBy, row.madeBy)),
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

/**
 * Make the actions of `history` again in an event that has only its Events
 * row, written after `mark` (`lastChangeId`): that row belongs to the first
 * action. Throws when the rules refuse a step; call it in a transaction.
 */
export function makeAgain(
  eventId: number,
  history: SnapshotHistory,
  mark: number,
  note: string,
) {
  const ids: (number | null)[] = [];
  let from = mark;
  history.actions.forEach((action, i) => {
    const log = logAfter(history, i);
    const result = replay(log);
    if (!result.ok) throw new Error(result.reason);
    if (i === 0) replaceLog(eventId, log, note);
    else saveLog(eventId, log);
    projectEvent(eventId, result.state);

    const id = tagChanges(from, action.channel);
    from = lastChangeId();
    ids.push(id);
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
      action.wentBackTo === undefined ? null : ids[action.wentBackTo];
    if (undid != null) markTakenBack(id, eventId, { reverts: undid });
    else if (wentBackTo != null) {
      markTakenBack(id, eventId, { restoresTo: wentBackTo });
    }
  });
}
