/**
 * A race taken back (Undo on a heat, "Undo last change", "Go back to here")
 * is usually taken back to be entered again with one thing corrected. Its
 * finish order is kept as an offer for the next time that heat is scored
 * (finishDrafts.ts), so 20 boats are not typed again for two of them.
 *
 * It is only offered: the race is gone from the results, and the scoring
 * screen starts empty until the officer asks for the old order.
 */
import { db } from '../database/DBManager';
import reportProblem from '../backgroundProblems';
import type { FinishDrafts } from './finishDrafts';
import type { TakenBackRace } from '../../shared/finishDraft';

interface ScoreOfHeat {
  heat_name: string;
  race_number: number;
  boat_id: number;
  status: string;
  place: number | null;
}

/**
 * Every race of the event by "heat name / number", its boats in finishing
 * order. By name: going back in the history can give a heat another id. A
 * boat with redress has her points in `position` and her place in
 * `held_place`. A DNC of a boat with no heat in the round is not of this heat.
 */
function racesOf(eventId: number): Map<string, ScoreOfHeat[]> {
  const rows = db
    .prepare(
      `SELECT h.heat_name, r.race_number, s.boat_id,
              COALESCE(s.status, 'FINISHED') AS status,
              CASE WHEN s.status LIKE 'RDG%' OR s.status = 'DPI'
                   THEN s.held_place ELSE s.position END AS place
       FROM Scores s
       JOIN Races r ON r.race_id = s.race_id
       JOIN Heats h ON h.heat_id = r.heat_id
       JOIN Heat_Boat hb ON hb.heat_id = h.heat_id AND hb.boat_id = s.boat_id
       WHERE h.event_id = ?
       ORDER BY place, s.score_id`,
    )
    .all(eventId) as ScoreOfHeat[];
  const races = new Map<string, ScoreOfHeat[]>();
  rows.forEach((row) => {
    const key = `${row.heat_name}/${row.race_number}`;
    races.set(key, [...(races.get(key) ?? []), row]);
  });
  return races;
}

/** Each heat of the event, with the number of its last race. */
const heatsOf = (eventId: number) =>
  db
    .prepare(
      `SELECT h.heat_name,
              COALESCE(MAX(r.race_number), 0) AS last_race
       FROM Heats h LEFT JOIN Races r ON r.heat_id = h.heat_id
       WHERE h.event_id = ? GROUP BY h.heat_id`,
    )
    .all(eventId) as {
    heat_name: string;
    last_race: number;
  }[];

const lineOf = ({ boat_id, status, place }: ScoreOfHeat) => ({
  boatId: boat_id,
  status,
  place,
});

const notOffered = (where: string, error: unknown) =>
  reportProblem({
    where,
    error,
    title: 'The finish order of the race taken back is not kept',
    meaning:
      'The undo worked. When you score that heat again, type the whole finish order.',
  });

/**
 * Run `takeBack`, and offer the races it removed. Nothing here can fail the
 * undo itself.
 */
export default function offerTakenBack<T>(
  drafts: () => FinishDrafts,
  eventId: number,
  takeBack: () => T,
): T {
  let before = new Map<string, ScoreOfHeat[]>();
  try {
    before = racesOf(eventId);
  } catch (error) {
    notOffered('the races before an undo', error);
  }
  const result = takeBack();
  try {
    const kept = drafts();
    heatsOf(eventId).forEach((heat) => {
      // Of several, the first is the one the heat sails next.
      const race = before.get(`${heat.heat_name}/${heat.last_race + 1}`);
      if (!race) return;
      const offer: TakenBackRace = {
        heatName: heat.heat_name,
        raceNumber: heat.last_race,
        savedAt: new Date().toISOString(),
        takenBack: race.map(lineOf),
      };
      kept.keep(eventId, offer, offer).catch((error) => {
        notOffered('keeping a race taken back', error);
      });
    });
  } catch (error) {
    notOffered('the races an undo took back', error);
  }
  return result;
}
