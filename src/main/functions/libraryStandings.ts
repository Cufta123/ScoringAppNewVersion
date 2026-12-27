/**
 * The standings the leaderboard reads return, worked out by regatta-core
 * from the event's decision log (phase 2 of docs/regatta-core-switch.md).
 *
 * The rows keep the shape the screens read: the boat columns, and per race
 * (one array each, in race order) the place, points, race id, status, kept
 * place and whether the score is excluded. Places, totals, every race's
 * points and the excluded scores come from the library; the place, status
 * and kept place shown in a race come from the stored result (what the
 * race office and the committee entered), which the library scores.
 */
import {
  currentCode,
  finalStandings,
  findHeat,
  overallStandings,
  qualifyingStandings,
  replay,
  scoreRace,
  type EventState,
  type RaceRef,
} from 'regatta-core';
import { db } from '../database/DBManager';
import { appHeatName, coreHeatId } from './eventLog';
import { loadLog } from './decisionStore';
import { getHeatRoundFromName } from '../../shared/heatNames';
import type { PendingRace } from '../../shared/raceProgress';
import type {
  FinalLeaderboardRow,
  LeaderboardRaceColumns,
  OrderSlot,
  OverallLeaderboardRow,
  QualifyingLeaderboardRow,
} from '../../shared/rows';

/** The event replayed from its decision log, with the app's race ids. */
export function replayEvent(eventId: number) {
  const result = replay(loadLog(eventId));
  if (!result.ok) {
    throw new Error(
      `The results of this event cannot be worked out: ${result.reason}`,
    );
  }
  const raceIds = new Map<string, number>(
    (
      db
        .prepare(
          `SELECT r.race_id, r.race_number, h.heat_name FROM Races r
           JOIN Heats h ON h.heat_id = r.heat_id WHERE h.event_id = ?`,
        )
        .all(eventId) as {
        race_id: number;
        race_number: number;
        heat_name: string;
      }[]
    ).map((row) => [
      `${coreHeatId(row.heat_name)}#${row.race_number}`,
      Number(row.race_id),
    ]),
  );
  return {
    state: result.state as EventState,
    raceIdOf: (ref: RaceRef) => raceIds.get(`${ref.heat}#${ref.race}`),
  };
}

interface BoatColumns {
  boat_id: number;
  boat_number: string | number | null;
  boat_type: string | null;
  name: string | null;
  surname: string | null;
  country: string | null;
}

function boatColumns(eventId: number) {
  const rows = db
    .prepare(
      `SELECT b.boat_id, b.sail_number AS boat_number, b.model AS boat_type,
              s.name, s.surname, b.country
       FROM Boat_Event be
       JOIN Boats b ON b.boat_id = be.boat_id
       LEFT JOIN Sailors s ON s.sailor_id = b.sailor_id
       WHERE be.event_id = ?`,
    )
    .all(eventId) as BoatColumns[];
  const byId = new Map(rows.map((row) => [String(row.boat_id), row]));
  return (boat: string): BoatColumns =>
    byId.get(boat) ?? {
      boat_id: Number(boat),
      boat_number: null,
      boat_type: null,
      name: null,
      surname: null,
      country: null,
    };
}

/** One stored result: a Scores row with its race and heat. */
export interface StoredResult {
  race_id: number;
  boat_id: number;
  race_number: number;
  position: number | null;
  status: string;
  held_place: number | null;
  rdg_race_ids: string | null;
  heat_name: string;
  heat_type: string;
}

/**
 * Every stored result of the event: by race id and boat, and (qualifying)
 * by round and race number, where the app files the DNC of a boat that had
 * no heat in a race. Read by the standings here and by the explanations
 * (libraryExplain).
 */
export function storedResults(eventId: number) {
  const rows = db
    .prepare(
      `SELECT sc.race_id, sc.boat_id, r.race_number, sc.position, sc.status,
              sc.held_place, sc.rdg_race_ids, h.heat_name, h.heat_type
       FROM Scores sc
       JOIN Races r ON r.race_id = sc.race_id
       JOIN Heats h ON h.heat_id = r.heat_id
       WHERE h.event_id = ?`,
    )
    .all(eventId) as StoredResult[];
  const byRace = new Map<string, StoredResult>();
  const byRound = new Map<string, StoredResult>();
  rows.forEach((row) => {
    byRace.set(`${row.race_id}|${row.boat_id}`, row);
    if (row.heat_type === 'Qualifying') {
      const round = getHeatRoundFromName(row.heat_name) || 1;
      byRound.set(`${round}#${row.race_number}|${row.boat_id}`, row);
    }
  });
  return { byRace, byRound };
}

type Score = {
  ref: RaceRef | null;
  round: number;
  raceNumber: number;
  points: number;
  /** Excluded (SHRS 5.4), as the library decided. */
  excluded?: boolean;
};

/**
 * Where a boat the committee disqualified (DSQ, DNE) stands in the finishing
 * order if the decision is taken back: her place on the race office's sheet,
 * with the committee's other decisions as they are. Null for a boat that is
 * not disqualified, or that has a code of the race office too.
 */
function leftSlot(
  state: EventState,
  ref: RaceRef | null,
  boat: string,
): OrderSlot | null {
  const race = ref && findHeat(state, ref.heat)?.races[ref.race - 1];
  const decided = race?.protests[boat];
  if (!race || !decided || !['DSQ', 'DNE'].includes(decided.kind)) return null;
  const { [boat]: _takenBack, ...protests } = race.protests;
  // Only the places are read: the size of the largest heat gives points.
  const results = scoreRace({ ...race, protests }, race.lines.length);
  const place = results.find((result) => result.boat === boat)?.place;
  if (place == null) return null;
  return {
    place,
    levelWith: results
      .filter((result) => result.boat !== boat && result.place === place)
      .map((result) => Number(result.boat)),
  };
}

/** The per-race columns for a boat's scores, in race order. */
function raceColumns(
  state: EventState,
  boat: string,
  scores: Score[],
  raceIdOf: (ref: RaceRef) => number | undefined,
  cells: ReturnType<typeof storedResults>,
): LeaderboardRaceColumns {
  const columns = scores.map((score) => {
    const raceId = score.ref ? raceIdOf(score.ref) : undefined;
    // A race she had no heat in: the app files her DNC under one of the
    // round's races.
    const cell =
      raceId !== undefined
        ? cells.byRace.get(`${raceId}|${boat}`)
        : cells.byRound.get(`${score.round}#${score.raceNumber}|${boat}`);
    return {
      race_id: cell?.race_id ?? raceId ?? null,
      position: cell?.position ?? null,
      // As stored; a code of an older rule book as it is today (DGM: DNE).
      status: currentCode(cell?.status ?? 'DNC'),
      held_place: cell?.held_place ?? null,
      left_slot: leftSlot(state, score.ref, boat),
      points: score.points,
      excluded: score.excluded === true,
    };
  });
  return {
    race_positions: columns.map((c) => c.position),
    race_points: columns.map((c) => c.points),
    race_ids: columns.map((c) => c.race_id),
    race_statuses: columns.map((c) => c.status),
    race_held_places: columns.map((c) => c.held_place),
    race_left_slots: columns.map((c) => c.left_slot),
    // True where the score is excluded (SHRS 5.4): the screens mark these
    // and never work the discards out themselves.
    race_excluded: columns.map((c) => c.excluded),
  };
}

/** readLeaderboard: the Qualifying Series (or the one-fleet event). */
export function qualifyingRows(eventId: number): QualifyingLeaderboardRow[] {
  const { state, raceIdOf } = replayEvent(eventId);
  const boat = boatColumns(eventId);
  const cells = storedResults(eventId);
  const { standings, pending } = qualifyingStandings(state);
  return standings.map((standing) => ({
    ...boat(standing.boat),
    total_points_event: standing.total,
    place: standing.place,
    ...raceColumns(state, standing.boat, standing.scores, raceIdOf, cells),
    // Races of the round still being sailed (each boat sailed them in her
    // own heat, so each has a race).
    pending_races: (pending[standing.boat] ?? []).map((score): PendingRace => {
      const raceId = raceIdOf(score.ref!)!;
      const cell = cells.byRace.get(`${raceId}|${standing.boat}`);
      return {
        boat_id: Number(standing.boat),
        race_id: raceId,
        position: Number(cell?.position ?? 0),
        points: score.points,
        status: currentCode(cell?.status ?? 'DNS'),
        heat_name: appHeatName({
          id: score.ref!.heat,
          series: 'qualifying',
        }),
        race_number: score.ref!.race,
      };
    }),
  }));
}

/** readFinalLeaderboard: every fleet, Gold first, each in its order. */
export function finalRows(eventId: number): FinalLeaderboardRow[] {
  const { state, raceIdOf } = replayEvent(eventId);
  const boat = boatColumns(eventId);
  const cells = storedResults(eventId);
  const qualifying = new Map(
    qualifyingStandings(state).standings.map((s) => [s.boat, s.total]),
  );
  return finalStandings(state).flatMap((fleet) =>
    fleet.standings.map((standing) => ({
      ...boat(standing.boat),
      total_points_final: standing.total,
      // Her place in the fleet (not shown; the rows come in that order).
      place: standing.place,
      event_id: eventId,
      placement_group: fleet.fleet,
      qualifying_points: qualifying.get(standing.boat) ?? 0,
      ...raceColumns(state, standing.boat, standing.scores, raceIdOf, cells),
    })),
  );
}

/** readOverallLeaderboard: qualifying until a final race is sailed (1.5). */
export function overallRows(eventId: number): OverallLeaderboardRow[] {
  const { state } = replayEvent(eventId);
  const boat = boatColumns(eventId);
  const finalRaced = (state.fleets ?? []).some((f) => f.races.length > 0);
  if (!finalRaced) {
    return qualifyingStandings(state).standings.map((standing) => ({
      ...boat(standing.boat),
      overall_points: standing.total,
      place: standing.place,
      placement_group: 'Qualifying',
    }));
  }
  const fleetPlace = new Map(
    finalStandings(state).flatMap((fleet) =>
      fleet.standings.map((s) => [s.boat, s.place]),
    ),
  );
  return overallStandings(state).map((row) => ({
    ...boat(row.boat),
    qualifying_points: row.qualifying,
    final_points: row.final,
    overall_points: row.total,
    placement_group: row.fleet ?? '',
    final_place: fleetPlace.get(row.boat) ?? null,
    overall_rank: row.place,
  }));
}
