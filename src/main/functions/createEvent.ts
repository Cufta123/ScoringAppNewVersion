import { db } from '../database/DBManager';
import { applyToEvent } from './libraryWrite';
import settingsDecision from './settingsDecision';

interface NewEvent {
  name: string;
  location: string;
  startDate: string;
  endDate: string;
}

/** Assignment mode, both discard profiles, overflow policy. */
type Settings = [string?, string?, string?, string?];

/** A new event with its settings, or nothing at all. Returns its id. */
export default function createEvent(
  { name, location, startDate, endDate }: NewEvent,
  [
    assignmentMode = 'progressive',
    qualifyingDiscards = 'standard',
    finalDiscards = 'standard',
    overflowPolicy = 'auto-increase',
  ]: Settings = [],
): number {
  return db.transaction(() => {
    const eventId = Number(
      db
        .prepare(
          `INSERT INTO Events (event_name, event_location, start_date, end_date, shrs_version)
           VALUES (?, ?, ?, ?, '2026-1')`,
        )
        .run(name, location, startDate, endDate).lastInsertRowid,
    );
    // The scoring settings are the event's first decision; the Events columns
    // are their projection (written by projectEvent), never the source.
    applyToEvent(eventId, {
      decide: () => [
        settingsDecision(
          assignmentMode,
          qualifyingDiscards,
          finalDiscards,
          overflowPolicy,
        ),
      ],
    });
    return eventId;
  })();
}
