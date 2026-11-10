/**
 * What every series standing is made of: a boat's scores, which of them are
 * excluded, and her total.
 */
import type { BoatId, RaceRef } from '../types';
import { excludedScores } from '../rules/discards';
import { redressAverage, sum } from '../rules/points';
import type { TieScore } from '../rules/ranking';
import type { BoatResult } from '../event/score';

export interface Score extends TieScore {
  /** The race she sailed; null for a DNC in a race she had no heat for. */
  ref: RaceRef | null;
  /** Qualifying round (0 in the Final Series) and race in that round. */
  round: number;
  raceNumber: number;
  place?: number;
  code?: string;
  /** Left out of her series score (SHRS 5.4). */
  excluded: boolean;
}

export interface Standing {
  boat: BoatId;
  place: number;
  total: number;
  scores: Score[];
  /** Placed by plain RRS A8 because the 5.7 tie-break went in a circle. */
  circular?: boolean;
}

export interface ScoredRace {
  ref: RaceRef | null;
  round: number;
  raceNumber: number;
  /** Tie-break identity: boats with the same `race` met in one heat. */
  race: string;
  order: number;
  result: BoatResult;
}

const sameRef = (a: RaceRef | null, b: RaceRef) =>
  a !== null && a.heat === b.heat && a.race === b.race;

/** The qualifying round a heat belongs to (undefined for a final fleet). */
export type RoundOfHeat = (heat: string) => number | undefined;

/**
 * Is `score` the boat's score in the race the committee named with `ref`?
 *
 * RRS A9 averages "her points in" races, and in radio sailing a race
 * consists of one or more heats (RRS E1.2(c)): in the Qualifying Series
 * every heat of a round sails the same race. So a race named by any heat
 * of its round is that race, and her score in it is hers whether she
 * sailed it in that heat, in another heat, or had no heat and is DNC
 * (RRS A5, A2.2: she is scored for the whole series). In the Final Series
 * each fleet's race is its own (SHRS 4.4), so only the race itself matches.
 */
export function isScoreOfRace(
  score: Pick<ScoredRace, 'ref' | 'round' | 'raceNumber'>,
  ref: RaceRef,
  roundOf?: RoundOfHeat,
): boolean {
  if (sameRef(score.ref, ref)) return true;
  const round = roundOf?.(ref.heat);
  return (
    round !== undefined &&
    round > 0 &&
    score.round === round &&
    score.raceNumber === ref.race
  );
}

/**
 * Fill in average redress (RRS A9, SHRS 5.6): the average of her other
 * races in `pool` (the counted races of the same series), or of the races
 * the committee chose (`roundOf`: see `isScoreOfRace`). With nothing to
 * average she scores as a boat with no place until there is.
 */
export function settleRedress(
  races: ScoredRace[],
  pool: ScoredRace[],
  noPlace: number,
  roundOf?: RoundOfHeat,
): Score[] {
  return races.map(({ result, ...race }) => {
    let { points } = result;
    if (result.pending) {
      const { races: chosen } = result.pending;
      const others = pool.filter(
        (other) =>
          other.race !== race.race &&
          (chosen === 'all' ||
            chosen.some((ref) => isScoreOfRace(other, ref, roundOf))),
      );
      points =
        redressAverage(
          others.map((other) => ({
            points: other.result.points,
            averaged: other.result.pending !== undefined,
          })),
        ) ?? noPlace;
    }
    return {
      ...race,
      place: result.place,
      code: result.code,
      points,
      excluded: false,
    };
  });
}

/** Mark her excluded scores and total the rest. */
export function total(
  scores: Score[],
  discards: number,
): { total: number; scores: Score[] } {
  const excluded = excludedScores(scores, discards);
  const marked = scores.map((score, index) => ({
    ...score,
    excluded: excluded.has(index),
  }));
  return {
    total: sum(marked.filter((s) => !s.excluded).map((s) => s.points)),
    scores: marked,
  };
}

export const kept = (scores: Score[]) =>
  scores.filter((score) => !score.excluded).map((score) => score.points);
