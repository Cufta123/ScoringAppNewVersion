/**
 * How a boat is called in an event's log: the letters, sail number and name
 * she and her sailor have on file (Boats, Sailors).
 */
import type { Boat, Decision } from 'regatta-core';
import { db } from '../database/DBManager';

type BoatName = Omit<Boat, 'id'>;

const NAME_COLUMNS = `b.boat_id, b.country, b.sail_number,
  TRIM(COALESCE(s.name, '') || ' ' || COALESCE(s.surname, '')) AS name`;

interface NameRow {
  boat_id: number;
  country: string | null;
  sail_number: number | string | null;
  name: string;
}

const nameOf = (row: NameRow): BoatName => ({
  nat: String(row.country ?? '').trim(),
  sail: String(row.sail_number ?? '').trim(),
  // A boat with no sailor on file has nothing to say about her name.
  ...(row.name ? { name: row.name } : {}),
});

/** One boat, or null when she is not on file. */
export function boatOnFile(boatId: number): BoatName | null {
  const row = db
    .prepare(
      `SELECT ${NAME_COLUMNS}
       FROM Boats b LEFT JOIN Sailors s ON s.sailor_id = b.sailor_id
       WHERE b.boat_id = ?`,
    )
    .get(boatId) as NameRow | undefined;
  return row ? nameOf(row) : null;
}

/** Every boat entered in the event, in the order of entry. */
export function enteredBoats(eventId: number): Boat[] {
  const rows = db
    .prepare(
      `SELECT ${NAME_COLUMNS}
       FROM Boat_Event be
       JOIN Boats b ON b.boat_id = be.boat_id
       LEFT JOIN Sailors s ON s.sailor_id = b.sailor_id
       WHERE be.event_id = ?
       ORDER BY be.boat_event_id`,
    )
    .all(eventId) as NameRow[];
  return rows.map((row) => ({ id: String(row.boat_id), ...nameOf(row) }));
}

/**
 * The decision that gives a boat of a log the name she has on file; none when
 * the log has it already. A missing name leaves the log's as it is.
 */
export function namedAsOnFile(boat: Boat): Decision[] {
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
}
