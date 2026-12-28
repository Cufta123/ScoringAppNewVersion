/**
 * A boat entered after racing has started: where she can sail, the races
 * she has missed, and the decisions that enter her in one go.
 *
 * She is scored for the whole series (RRS A2.2), DNC in every race she
 * missed (RRS A5.1); only redress from the protest committee changes that
 * (RRS A9). Nothing seeds her into the next round, which is made from the
 * results of the one before: she joins the smallest heat (SHRS 2.2).
 */
import type { Boat, Decision, HeatId, RaceRef } from '../types';
import { MAX_HEAT_SIZE } from '../rules/fleets';
import { noPlacePoints } from '../rules/points';
import { compareBoats } from '../rules/seeding';
import { tryDecision } from './replay';
import { currentRound, largestHeat, type EventState, type Heat } from './state';

/** What a late entry scores in the races she missed. */
export type MissedRaces =
  | { kind: 'DNC' }
  /** Redress: the average of the races she sails (RRS A9(a)). */
  | { kind: 'RDG1' }
  /** Redress: the same points in each, as the committee set (RRS A9(c)). */
  | { kind: 'RDG3'; points: number };

/** A heat she can still join. */
export interface LateEntryHeat {
  heat: HeatId;
  /** Boats in it now. */
  boats: number;
  /** The race she would sail first in it. */
  nextRace: number;
  /** A boat with no place scores this once she is in it (SHRS 5.2). */
  noPlacePoints: number;
}

export interface LateEntryPlan {
  /** The heats of the round being sailed that she can still join. */
  heats: LateEntryHeat[];
  /** The smallest of them (SHRS 2.2); null: she sails from the next round. */
  suggested: HeatId | null;
  /** The races she has missed, in the order sailed. */
  missed: RaceRef[];
  /** What a boat with no place scores now (SHRS 5.2). */
  noPlacePoints: number;
  /**
   * Every heat has 20 boats (SHRS 2.3) and the next round has no room either:
   * she is DNC until the Final Series, which makes the fleets anew (4.1).
   */
  noRoom: boolean;
  /** Why she cannot be entered any more. */
  refused?: string;
}

const smallest = (heats: readonly Heat[]): Heat | undefined =>
  heats.reduce<Heat | undefined>(
    (best, heat) =>
      best === undefined || heat.boats.length < best.boats.length ? heat : best,
    undefined,
  );

const hasRoom = (heat: Heat) => heat.boats.length < MAX_HEAT_SIZE;

/**
 * The heats of the current round a boat can join and still sail in: the
 * ones that have not raced, or the one heat a single fleet sails race after
 * race in. A heat left with no boats is not sailed.
 */
function joinable(state: EventState): Heat[] {
  const heats = currentRound(state).filter((heat) => heat.boats.length > 0);
  return heats.filter(
    (heat) => hasRoom(heat) && (heats.length === 1 || heat.races.length === 0),
  );
}

/** Entered boats with no heat in the round being sailed. */
function withoutHeat(state: EventState): Boat[] {
  const placed = new Set(currentRound(state).flatMap((heat) => heat.boats));
  return state.boats.filter((boat) => !placed.has(boat.id)).sort(compareBoats);
}

/**
 * What entering a boat now means; null while no race is scored (she is
 * simply entered, and the heats are drawn again with her).
 */
export function lateEntryPlan(state: EventState): LateEntryPlan | null {
  const started = state.rounds.some((round) =>
    round.some((heat) => heat.races.length > 0),
  );
  if (!started) return null;
  const heats = joinable(state);
  const round = currentRound(state);
  // The current round of several heats is not missed by a boat that still
  // joins one of them; a single fleet's races so far are.
  const single = round.filter((heat) => heat.boats.length > 0).length === 1;
  const passed =
    heats.length > 0 && !single ? state.rounds.slice(0, -1) : state.rounds;
  const missed = passed.flatMap((sailed) => {
    const races = Math.max(0, ...sailed.map((heat) => heat.races.length));
    return Array.from({ length: races }, (_v, n) => ({
      heat: sailed.find((heat) => heat.races.length > n)!.id,
      race: n + 1,
    }));
  });
  const largest = largestHeat(state.rounds.flat());
  const plan: LateEntryPlan = {
    heats: heats.map((heat) => ({
      heat: heat.id,
      boats: heat.boats.length,
      nextRace: heat.races.length + 1,
      noPlacePoints: noPlacePoints(Math.max(largest, heat.boats.length + 1)),
    })),
    suggested: smallest(heats)?.id ?? null,
    missed,
    noPlacePoints: noPlacePoints(largest),
    noRoom:
      heats.length === 0 && state.boats.length >= round.length * MAX_HEAT_SIZE,
  };
  if (state.fleets !== null) {
    return {
      ...plan,
      refused: 'The Final Series has started, so no more boats can be entered.',
    };
  }
  // One fleet has no next round and no Final Series (SHRS 1.1).
  if (heats.length === 0 && single) {
    return {
      ...plan,
      refused: `The heat has ${MAX_HEAT_SIZE} boats, the most the rules allow (SHRS 2.3), so there is no room for another boat.`,
    };
  }
  return plan;
}

/**
 * Enter `boat` late: her entry, the heat she joins (null: none now, the
 * next round takes her, `newRoundDecisions`), and redress for the races she
 * missed when the protest committee gave it.
 */
export function lateEntryDecisions(
  state: EventState,
  boat: Boat,
  choice: { heat: HeatId | null; missed: MissedRaces },
): Decision[] {
  const { missed } = choice;
  const redress: Decision[] =
    missed.kind === 'DNC'
      ? []
      : (lateEntryPlan(state)?.missed ?? []).map((race) => ({
          type: 'protestDecided',
          race,
          boat: boat.id,
          outcome:
            missed.kind === 'RDG1'
              ? { kind: 'RDG1' }
              : { kind: 'RDG3', points: missed.points },
        }));
  return [
    { type: 'boatEntered', boat },
    ...(choice.heat === null
      ? []
      : [
          {
            type: 'boatAssigned' as const,
            boat: boat.id,
            heat: choice.heat,
          },
        ]),
    ...redress,
  ];
}

/**
 * The next round, with the boats that had no heat in the last one (late
 * entries) each put in its smallest heat (SHRS 2.2). Boats the heats have no
 * room for stay without one.
 */
export function newRoundDecisions(state: EventState): Decision[] {
  const decisions: Decision[] = [{ type: 'roundCreated' }];
  const made = tryDecision(state, decisions[0]);
  // Refused: replay says why.
  if (!made.ok) return decisions;
  let next = made.state;
  withoutHeat(next).forEach((boat) => {
    const heats = currentRound(next).filter(hasRoom);
    const sailing = heats.filter((heat) => heat.boats.length > 0);
    const heat = smallest(sailing.length > 0 ? sailing : heats);
    if (!heat) return;
    const decision: Decision = {
      type: 'boatAssigned',
      boat: boat.id,
      heat: heat.id,
    };
    const placed = tryDecision(next, decision);
    if (!placed.ok) return;
    decisions.push(decision);
    next = placed.state;
  });
  return decisions;
}
