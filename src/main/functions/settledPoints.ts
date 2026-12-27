import {
  finalStandings,
  qualifyingStandings,
  type EventState,
  type RaceRef,
  type Score,
} from 'regatta-core';

/**
 * Every boat's points in every race as the standings count them: average
 * redress worked out, races of an unfinished round included. A DNC with no
 * heat belongs to no race and is not here.
 */
export default function settledPoints(state: EventState) {
  const points = new Map<string, number>();
  const key = (race: RaceRef, boat: string) =>
    `${race.heat}#${race.race}|${boat}`;
  const add = (boat: string, scores: readonly Score[]) =>
    scores.forEach((score) => {
      if (score.ref) points.set(key(score.ref, boat), score.points);
    });
  const qualifying = qualifyingStandings(state);
  qualifying.standings.forEach(({ boat, scores }) => add(boat, scores));
  Object.entries(qualifying.pending).forEach(([boat, scores]) =>
    add(boat, scores),
  );
  finalStandings(state).forEach((fleet) =>
    fleet.standings.forEach(({ boat, scores }) => add(boat, scores)),
  );
  return {
    qualifying,
    of: (race: RaceRef, boat: string) => points.get(key(race, boat)),
  };
}
