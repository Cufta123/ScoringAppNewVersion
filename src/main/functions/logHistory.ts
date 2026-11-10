/**
 * Undo and "go back to a point" on the event's decision log (phase 4 of
 * docs/regatta-core-switch.md). Nothing is deleted: an undo withdraws the
 * action's decisions and brings back, as its own, the ones it withdrew, so
 * an undo is itself undone the same way; going back makes the log what it
 * was right after the chosen action. regatta-core replays the result (and
 * refuses, in words, a log the rules do not allow); the tables follow.
 */
import {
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
    [...state.rounds.flat(), ...(state.fleets ?? [])].map((heat) => [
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
 * Sailor and boat details are the app's, not one event's, and are never
 * taken back (they are not in the event's history). A log from an earlier
 * point names each boat as she was then: a `boatChanged` for every boat
 * whose letters, sail number or name the app holds differently now, so the
 * event orders its seeding and SHRS's ties by the boat the screens show.
 */
function boatsAsOnFile(state: EventState): Decision[] {
  const onFile = db.prepare(
    `SELECT b.country, b.sail_number,
            TRIM(COALESCE(s.name, '') || ' ' || COALESCE(s.surname, '')) AS name
     FROM Boats b LEFT JOIN Sailors s ON s.sailor_id = b.sailor_id
     WHERE b.boat_id = ?`,
  );
  return state.boats.flatMap((boat): Decision[] => {
    const row = onFile.get(Number(boat.id)) as
      | { country: string | null; sail_number: unknown; name: string }
      | undefined;
    if (!row) return [];
    const nat = String(row.country ?? '').trim();
    const sail = String(row.sail_number ?? '').trim();
    // A boatChanged without a name leaves the name as it is, so a boat
    // with no sailor on file has nothing to say about hers.
    const sameName = row.name === '' || (boat.name ?? '') === row.name;
    if (boat.nat === nat && boat.sail === sail && sameName) return [];
    return [
      {
        type: 'boatChanged',
        boat: boat.id,
        nat,
        sail,
        ...(row.name ? { name: row.name } : {}),
      },
    ];
  });
}

/** Make the log what it was right after `actionId`. */
export function restoreLogToAction(eventId: number, actionId: number) {
  const then = logAfterAction(eventId, actionId);
  const result = replay(then);
  applyLog(
    eventId,
    result.ok ? [...then, ...boatsAsOnFile(result.state)] : then,
    'Cannot go back',
  );
}
