import { db } from '../database/DBManager';

const HEATS = 'SELECT heat_id FROM Heats WHERE event_id = ?';
const RACES = `SELECT race_id FROM Races WHERE heat_id IN (${HEATS})`;

/**
 * Delete an event's entries, heats, races and results (its row, settings and
 * log stay). The order matters: foreign keys are enforced and the schema has
 * no ON DELETE CASCADE, so a table missed here does not leave orphans, it
 * fails the whole delete with "FOREIGN KEY constraint failed". (That once made
 * every event with a protest decision impossible to delete.) Run inside a
 * transaction.
 */
export default function deleteEventRows(eventId: number): void {
  [
    `DELETE FROM RaceAssignmentSnapshots WHERE race_id IN (${RACES})`,
    `DELETE FROM Scores WHERE race_id IN (${RACES})`,
    `DELETE FROM Races WHERE heat_id IN (${HEATS})`,
    `DELETE FROM Heat_Boat WHERE heat_id IN (${HEATS})`,
    'DELETE FROM Heats WHERE event_id = ?',
    'DELETE FROM Boat_Event WHERE event_id = ?',
  ].forEach((sql) => db.prepare(sql).run(eventId));
}
