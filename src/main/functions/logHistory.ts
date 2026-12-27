/**
 * Undo and "go back to a point" on the event's decision log (phase 4 of
 * docs/regatta-core-switch.md). Nothing is deleted: an undo withdraws the
 * action's decisions and brings back, as its own, the ones it withdrew, so
 * an undo is itself undone the same way; going back makes the log what it
 * was right after the chosen action. regatta-core replays the result (and
 * refuses, in words, a log the rules do not allow); the tables follow.
 */
import {
  allHeats,
  canonicalHeatId,
  replay,
  type Decision,
  type EventState,
  type RaceRef,
} from 'regatta-core';
import { db } from '../database/DBManager';
import {
  decisionsOfAction,
  laterDecisions,
  loadLog,
  logAfterAction,
  logWithoutAction,
  saveLog,
} from './decisionStore';
import projectEvent from './projectEvent';
import { boatOnFile } from './entryDetails';
import { actionLabel } from '../../shared/history/describe';

/** The races a decision is about. */
function racesOf(decision: Decision): RaceRef[] {
  switch (decision.type) {
    case 'raceScored':
    case 'raceCorrected':
      return [decision.race];
    case 'protestDecided':
      return decision.outcome.kind === 'RDG2'
        ? [decision.race, ...decision.outcome.races]
        : [decision.race];
    default:
      return [];
  }
}

// A stored decision may still name the fifth fleet "Fleet 5" (now Iron).
const sameRace = (a: RaceRef, b: RaceRef) =>
  canonicalHeatId(a.heat) === canonicalHeatId(b.heat) && a.race === b.race;

/** Every heat and final fleet with its boats, as one comparable text. */
const heatsOf = (state: EventState) =>
  JSON.stringify(
    allHeats(state).map((heat) => [
      heat.series,
      heat.id,
      [...heat.boats].sort(),
    ]),
  );

/**
 * `keepHeats`: refuse a log whose heats or final fleets are not the event's
 * as it stands. A round and the Final split are worked out, on every
 * replay, from the results before them in the log, so taking an earlier
 * result change out would draw them again: boats would change heats, or
 * move between Gold and Silver, after the lists were published.
 */
function applyLog(
  eventId: number,
  next: Decision[],
  what: string,
  keepHeats = false,
) {
  const result = replay(next);
  if (!result.ok) throw new Error(`${what}: ${result.reason}`);
  if (keepHeats) {
    const now = replay(loadLog(eventId));
    if (now.ok && heatsOf(now.state) !== heatsOf(result.state)) {
      throw new Error(
        `${what}: the heats of a later round, or the final fleets, were made from the results as this change left them, and undoing it would move boats between them. Correct the result on the leaderboard instead; the heats and fleets stay as they are.`,
      );
    }
  }
  saveLog(eventId, next);
  projectEvent(eventId, result.state);
}

/**
 * Undo one action on the log. A race a later action changed again is
 * refused (undo that change first), as the row-based undo did.
 */
export function undoActionOnLog(eventId: number, actionId: number) {
  const { added, withdrawn } = decisionsOfAction(eventId, actionId);
  if (added.length === 0 && withdrawn.length === 0) {
    // Its decisions were taken back already (an undo, or going back to a
    // point before it): say so, rather than report an undo that did nothing.
    throw new Error(
      'This change is no longer in effect, so there is nothing to undo.',
    );
  }
  const races = [...added, ...withdrawn].flatMap(racesOf);
  const later = laterDecisions(eventId, actionId).find(({ decision }) =>
    racesOf(decision).some((race) => races.some((r) => sameRace(r, race))),
  );
  if (later) {
    const race = racesOf(later.decision).find((r) =>
      races.some((mine) => sameRace(mine, r)),
    )!;
    const action = db
      .prepare('SELECT channel FROM ChangeActions WHERE action_id = ?')
      .get(later.actionId) as { channel: string | null } | undefined;
    throw new Error(
      `Cannot undo: the result of ${race.heat} race ${race.race} was changed again later by “${actionLabel(action?.channel ?? null)}”. Undo that change first.`,
    );
  }
  applyLog(eventId, logWithoutAction(eventId, actionId), 'Cannot undo', true);
}

/**
 * A log from an earlier point names each boat as she was then, and so do
 * the details on file, taken back just before (entryDetails). Where they
 * still differ (details changed before the history recorded them, or shared
 * with another event), a `boatChanged` makes the event order its seeding
 * and SHRS's ties by the boat the screens show.
 */
function boatsAsOnFile(state: EventState): Decision[] {
  return state.boats.flatMap((boat): Decision[] => {
    const onFile = boatOnFile(Number(boat.id));
    if (
      !onFile ||
      (boat.nat === onFile.nat &&
        boat.sail === onFile.sail &&
        (onFile.name === undefined || (boat.name ?? '') === onFile.name))
    ) {
      return [];
    }
    return [{ type: 'boatChanged', boat: boat.id, ...onFile }];
  });
}

/** Make the log what it was right after `actionId`. */
export function restoreLogToAction(eventId: number, actionId: number) {
  const then = logAfterAction(eventId, actionId);
  const result = replay(then);
  const renamed = result.ok ? [...then, ...boatsAsOnFile(result.state)] : then;
  // Going back never fails over a name: the log as it was then stands.
  applyLog(eventId, replay(renamed).ok ? renamed : then, 'Cannot go back');
}
