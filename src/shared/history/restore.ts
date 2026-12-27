/**
 * Which history entries are in effect now, and what going back to one of them
 * would change. Pure; the history dialog uses it to mark undone entries and
 * to say, before anything happens, exactly what a "Go back to here" undoes
 * and what it brings back.
 *
 * The event's state is always the effect of a set of actions:
 *  - an ordinary action adds itself;
 *  - an undo (reverts_action_id = X) takes X out — and if X was itself an
 *    undo of Z, Z is back in;
 *  - going back to T (restores_to_action_id = T) makes the set exactly what
 *    it was right after T.
 */
import { isShown, netChanges, type HistoryAction } from './describe';
import { AUTOMATIC_CHANNELS } from './revert';

/**
 * Going back to before the first recorded action, for an event older than
 * its history (the entry that created an event is itself such a point).
 */
export const START_OF_HISTORY = 0;

/** Whether the history began after the event did, so its start is a point. */
export function startsBeforeHistory(actions: HistoryAction[]): boolean {
  return (
    actions.some((action) => action.action_id != null) &&
    !actions.some((action) =>
      action.changes.some(
        (change) => change.table_name === 'Events' && change.op === 'insert',
      ),
    )
  );
}

type ActionRef = Pick<
  HistoryAction,
  'action_id' | 'reverts_action_id' | 'restores_to_action_id'
>;

/** Action ids in effect right after each action, oldest first. */
function liveAfterEach(actions: ActionRef[]): Map<number, Set<number>> {
  const chronological = actions
    .filter((a): a is ActionRef & { action_id: number } => a.action_id != null)
    .sort((a, b) => a.action_id - b.action_id);
  const liveAfter = new Map<number, Set<number>>();
  const undid = new Map<number, number>();
  let live = new Set<number>();
  chronological.forEach((action) => {
    const id = action.action_id;
    if (action.restores_to_action_id != null) {
      live = new Set(liveAfter.get(action.restores_to_action_id) ?? []);
    } else if (action.reverts_action_id != null) {
      const target = action.reverts_action_id;
      live = new Set(live);
      if (live.has(target)) {
        live.delete(target);
        const undoneByTarget = undid.get(target);
        if (undoneByTarget != null) live.add(undoneByTarget);
      }
      live.add(id);
      undid.set(id, target);
    } else {
      live = new Set(live);
      live.add(id);
    }
    liveAfter.set(id, live);
  });
  return liveAfter;
}

const isRestore = (action: ActionRef) => action.restores_to_action_id != null;

/** Actions whose effect is no longer in the event (shown as "Undone"). */
export function undoneActions(actions: ActionRef[]): Set<number> {
  const liveAfter = liveAfterEach(actions);
  const ids = [...liveAfter.keys()];
  const now = ids.length ? liveAfter.get(Math.max(...ids))! : new Set();
  return new Set(
    actions
      .filter((a) => a.action_id != null && !isRestore(a))
      .map((a) => a.action_id as number)
      .filter((id) => !now.has(id)),
  );
}

export interface RestorePreview<T> {
  /** In effect now, gone after going back (newest first). */
  undo: T[];
  /** Undone now, back in effect after going back (oldest first). */
  redo: T[];
}

/** What going back to right after `targetId` changes. */
export function restorePreview<T extends ActionRef>(
  actions: T[],
  targetId: number,
): RestorePreview<T> {
  const liveAfter = liveAfterEach(actions);
  const ids = [...liveAfter.keys()];
  const now = ids.length ? liveAfter.get(Math.max(...ids))! : new Set();
  const then = liveAfter.get(targetId) ?? new Set<number>();
  const byId = (a: T, b: T) => Number(a.action_id) - Number(b.action_id);
  const listed = actions.filter((a) => a.action_id != null && !isRestore(a));
  return {
    undo: listed
      .filter(
        (a) =>
          now.has(a.action_id as number) && !then.has(a.action_id as number),
      )
      .sort(byId)
      .reverse(),
    redo: listed
      .filter(
        (a) =>
          then.has(a.action_id as number) && !now.has(a.action_id as number),
      )
      .sort(byId),
  };
}

export interface TimelineRow {
  /** Something done in the event, or (between them) that it was taken back. */
  kind: 'change' | 'wentBack';
  action: HistoryAction;
  /** wentBack: the point it went to (START_OF_HISTORY for the start). */
  to?: number;
  /** change: no longer in effect. */
  takenBack: boolean;
}

export interface Timeline {
  /** Newest first. */
  rows: TimelineRow[];
  /**
   * Where the event stands: it is as it was right after this action. Going
   * back moves this point; START_OF_HISTORY is before the first action.
   */
  at: number;
  /** The point just before `at`, or null when there is nothing to undo. */
  before: number | null;
  /**
   * After going back, with nothing done since: the newest change; going to it
   * brings back everything the goings back took. Otherwise null.
   */
  cameFrom: number | null;
}

type Recorded = HistoryAction & { action_id: number };

/**
 * The history as the dialog shows it: one row per thing done, and one place
 * where the event stands now. A going back is not one more change on top: it
 * moves that place, and what it took back is marked. Goings back in a row are
 * one, and none when they ended where they began. Actions that changed
 * nothing a person can see are left out, and are never a point to go to.
 */
export function timeline(actions: HistoryAction[]): Timeline {
  const undone = undoneActions(actions);
  const visible = (action: HistoryAction) =>
    netChanges(action.changes).some(isShown);
  const chronological = actions
    .filter((a): a is Recorded => a.action_id != null)
    .sort((a, b) => a.action_id - b.action_id);
  const start = startsBeforeHistory(actions) ? START_OF_HISTORY : null;
  const shown = new Set(
    chronological
      .filter((a) => !isRestore(a) && visible(a))
      .map((a) => a.action_id),
  );

  /** The point the event was at right after each action. */
  const placeAfter = new Map<number, number | null>();
  let place: number | null = start;
  chronological.forEach((action) => {
    if (isRestore(action)) {
      const to = action.restores_to_action_id as number;
      place = placeAfter.get(to) ?? start;
    } else if (shown.has(action.action_id)) {
      place = action.action_id;
    }
    placeAfter.set(action.action_id, place);
  });
  const at = place ?? START_OF_HISTORY;

  const index = chronological.findIndex((a) => a.action_id === at);
  const last = chronological[index];
  // The app would make its own changes again: they are not "the last change".
  const canUndo =
    last != null && !AUTOMATIC_CHANNELS.includes(last.channel ?? '');
  const earlier =
    index > 0
      ? (placeAfter.get(chronological[index - 1].action_id) ?? null)
      : start;

  const newestShown = Math.max(...shown, START_OF_HISTORY);

  const rows: TimelineRow[] = [];
  let placeBeforeRun: number | null = start;
  actions
    .slice()
    .reverse()
    .forEach((action, i, oldestFirst) => {
      if (!isRestore(action)) {
        if (action.action_id != null) {
          placeBeforeRun = placeAfter.get(action.action_id) ?? null;
        }
        if (visible(action)) {
          rows.push({
            kind: 'change',
            action,
            takenBack: action.action_id != null && undone.has(action.action_id),
          });
        }
        return;
      }
      const next = oldestFirst[i + 1];
      if (!next || isRestore(next)) return; // the dialog says this one itself
      const to = placeAfter.get(action.action_id as number) ?? null;
      if (to == null || to === placeBeforeRun) return;
      rows.push({ kind: 'wentBack', action, to, takenBack: false });
    });

  return {
    rows: rows.reverse(),
    at,
    before: canUndo ? earlier : null,
    cameFrom: newestShown !== at ? newestShown : null,
  };
}
