/**
 * An event as its tables hold it, for the conversion of an event made before
 * the app kept a decision log (`eventLog.ts`): the rows as stored, in ids
 * regatta-core uses, with nothing decided about them yet.
 */
import type { Boat, BoatId, Decision } from 'regatta-core';
import { db } from '../database/DBManager';
import { enteredBoats } from './boatOnFile';
import settingsDecision from './settingsDecision';

export interface HeatRow {
  heat_id: number;
  heat_name: string;
  heat_type: string;
}

export interface ScoreRow {
  race_id: number;
  boat_id: number;
  position: number;
  points: number;
  status: string;
  held_place: number | null;
  rdg_race_ids: string | null;
}

/** A boat's place and code before the committee's decision (SHRS 3.1(5)). */
interface FrozenRow {
  boat_id: number;
  frozen_position: number | null;
  frozen_status: string | null;
}

interface StoredEvent {
  settings: Decision;
  entries: Boat[];
  /** In the order they were made. */
  heats: HeatRow[];
  /** The boats of each heat, by heat id. */
  listed: Map<number, BoatId[]>;
  racesOf: (heatId: number) => { race_id: number; race_number: number }[];
  scoresOf: (raceId: number) => ScoreRow[];
  frozenOf: (raceId: number) => Map<BoatId, FrozenRow>;
}

/** A boat's id in regatta-core. */
export const coreBoatId = (boatId: number): BoatId => String(boatId);

export default function readStoredEvent(eventId: number): StoredEvent {
  const event = db
    .prepare(
      `SELECT shrs_qualifying_assignment_mode AS mode,
              shrs_discard_profile_qualifying AS q,
              shrs_discard_profile_final AS f,
              shrs_heat_overflow_policy AS overflow
       FROM Events WHERE event_id = ?`,
    )
    .get(eventId) as
    { mode: string; q: string; f: string; overflow: string } | undefined;
  if (!event)
    throw new Error(
      'This event no longer exists (it may have been deleted in the meantime). Go back to the event list.',
    );

  const heats = db
    .prepare(
      `SELECT heat_id, heat_name, heat_type FROM Heats WHERE event_id = ?
       ORDER BY heat_id`,
    )
    .all(eventId) as HeatRow[];
  const boatsOfHeat = db.prepare(
    'SELECT boat_id FROM Heat_Boat WHERE heat_id = ?',
  );
  const racesOfHeat = db.prepare(
    'SELECT race_id, race_number FROM Races WHERE heat_id = ? ORDER BY race_number',
  );
  const scoresOfRace = db.prepare(
    `SELECT race_id, boat_id, position, points, status, held_place, rdg_race_ids
     FROM Scores WHERE race_id = ?`,
  );
  const frozenOfRace = db.prepare(
    // Older versions kept every race's heat order as rank-only rows (no
    // frozen place, no frozen code): nothing was frozen there, and the race
    // is read from its places.
    `SELECT boat_id, frozen_position, frozen_status
     FROM RaceAssignmentSnapshots
     WHERE race_id = ?
       AND (frozen_position IS NOT NULL OR frozen_status IS NOT NULL)`,
  );

  return {
    settings: settingsDecision(event.mode, event.q, event.f, event.overflow),
    entries: enteredBoats(eventId),
    heats,
    listed: new Map(
      heats.map(({ heat_id }) => [
        heat_id,
        (boatsOfHeat.all(heat_id) as { boat_id: number }[]).map((row) =>
          coreBoatId(row.boat_id),
        ),
      ]),
    ),
    racesOf: (heatId) =>
      racesOfHeat.all(heatId) as { race_id: number; race_number: number }[],
    scoresOf: (raceId) => scoresOfRace.all(raceId) as ScoreRow[],
    frozenOf: (raceId) =>
      new Map(
        (frozenOfRace.all(raceId) as FrozenRow[]).map((row) => [
          coreBoatId(row.boat_id),
          row,
        ]),
      ),
  };
}
