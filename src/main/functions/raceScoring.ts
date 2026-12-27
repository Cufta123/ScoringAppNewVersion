/**
 * Race rows for the library path: the edit screen's whole race checked and
 * scored (`checkedRaceColumn`, what a leaderboard Save hands to
 * libraryCorrection), the largest heat, the DNS / DNC rows older write paths
 * left out (completed before an event's tables are converted to its log),
 * and the re-score the row-based undo needs.
 */
import {
  holdsPlace,
  keepsProvidedPoints,
  slotOf,
  scoreRaceColumn,
  type RaceCell,
} from 'regatta-core';
import { db } from '../database/DBManager';
import { logError } from '../errorLog';
import { getHeatRoundFromName } from '../../shared/heatNames';
import { normalizeScoreStatus } from './scoreStatus';
import { sanitizePositiveFinite, sanitizePositiveInteger } from './validation';
import { boatLabel, raceLabel } from './labels';

/**
 * SHRS 5.2: the boats in the event's largest heat (of one heat type, when
 * given), counted from the projected Heat_Boat rows; a code with no place
 * scores this + 1. Read by the leaderboard edit screen (IPC), the check of a
 * saved race (`checkedRaceColumn`), the completion of old tables below and
 * `rescoreRace`.
 */
export function getMaxHeatSize(event_id: number, heat_type?: string): number {
  const heatTypeFilter = heat_type ? `AND h.heat_type = ?` : '';
  const sql = `
    SELECT MAX(boat_count) AS max_boats
    FROM (
      SELECT COUNT(*) AS boat_count
      FROM Heat_Boat hb
      JOIN Heats h ON hb.heat_id = h.heat_id
      WHERE h.event_id = ? ${heatTypeFilter}
      GROUP BY hb.heat_id
    )
  `;
  const row = heat_type
    ? (db.prepare(sql).get(event_id, heat_type) as
        | { max_boats: number | null }
        | undefined)
    : (db.prepare(sql).get(event_id) as
        | { max_boats: number | null }
        | undefined);
  return row?.max_boats ?? 0;
}

/**
 * Completes an event's old tables before they are converted to a decision
 * log (through `ensureCompleteRaceScoresForEvent`): an entered boat with no
 * row in a completed qualifying race gets a DNC row at (largest qualifying
 * heat + 1). RRS A5.1 (as changed by SHRS 5.2) and SHRS 5.3: a boat entered
 * in the series is scored for every race in it, and a boat that sailed in no
 * heat for a round did not come to the starting area.
 *
 * A race of the series is keyed by the heat's round (its name suffix) and the
 * race_number inside the heat. `Races.race_number` counts races WITHIN a
 * heat and each qualifying round is a new set of heats, so in a multi-heat
 * event nearly every qualifying race is race_number 1:
 *   - multi-heat:  A1/B1 race 1, A2/B2 race 1, … -> (1,1), (2,1), …
 *   - single heat: A1 race 1, A1 race 2, …       -> (1,1), (1,2), …
 * Keyed on race_number alone, every round of a multi-heat event would be one
 * race, and a boat who missed three rounds would get one DNC.
 *
 * A round is completed only once EVERY heat of it has sailed the race.
 * Mid-round (Heat A3 scored, Heat B3 not yet) the B3 boats have not raced; a
 * DNC would be wrong, and would leave them two scores for the round once B3
 * is entered.
 *
 * A boat who sailed in no heat of a round has no race that is naturally hers;
 * the row is anchored to the round's first race only because Scores needs a
 * race_id.
 *
 * Qualifying only. In the Final Series a boat races in one fleet (SHRS 4.1)
 * and fleets may sail different numbers of races (4.5), so a Gold boat must
 * not collect DNCs for Silver's races; the boats of a final fleet get their
 * DNS rows from `ensureCompleteRaceScoresForEvent`, which walks Heat_Boat.
 */
export function ensureDncScoresForMissedQualifyingRaces(
  event_id: number,
): number {
  const heats = db
    .prepare(
      `SELECT heat_id, heat_name FROM Heats
       WHERE event_id = ? AND heat_type = 'Qualifying'`,
    )
    .all(event_id) as { heat_id: number; heat_name: string }[];

  if (heats.length === 0) {
    return 0;
  }

  const roundOfHeat = new Map<number, number>();
  heats.forEach((heat) => {
    const round = getHeatRoundFromName(heat.heat_name);
    if (round === null) return;
    roundOfHeat.set(Number(heat.heat_id), round);
  });

  const races = db
    .prepare(
      `SELECT r.race_id, r.race_number, r.heat_id
       FROM Races r
       JOIN Heats h ON h.heat_id = r.heat_id
       WHERE h.event_id = ? AND h.heat_type = 'Qualifying'
       ORDER BY r.race_id ASC`,
    )
    .all(event_id) as {
    race_id: number;
    race_number: number;
    heat_id: number;
  }[];

  // Series race key -> its races; race_id -> series race key.
  const seriesRaces = new Map<
    string,
    { anchorRaceId: number; round: number; heatIds: Set<number> }
  >();
  const keyOfRace = new Map<number, string>();
  races.forEach((race) => {
    const round = roundOfHeat.get(Number(race.heat_id));
    if (round === undefined) return;
    const key = `${round}:${race.race_number}`;
    keyOfRace.set(Number(race.race_id), key);
    const entry = seriesRaces.get(key);
    if (entry) {
      entry.heatIds.add(Number(race.heat_id));
    } else {
      seriesRaces.set(key, {
        anchorRaceId: Number(race.race_id),
        round,
        heatIds: new Set([Number(race.heat_id)]),
      });
    }
  });

  // A series race is completed once every heat of its round has sailed it:
  // CountedRaces (database/views.ts), which counts a round as regatta-core
  // does.
  const counted = new Set(
    (
      db
        .prepare(
          `SELECT race_id FROM CountedRaces
           WHERE event_id = ? AND heat_type = 'Qualifying'`,
        )
        .all(event_id) as { race_id: number }[]
    ).map((row) => Number(row.race_id)),
  );
  const completedKeys = [...seriesRaces.entries()]
    .filter(([, entry]) => counted.has(entry.anchorRaceId))
    .map(([key]) => key);
  if (completedKeys.length === 0) {
    return 0;
  }

  const scoredKeysByBoat = new Map<string, Set<string>>();
  (
    db
      .prepare(
        `SELECT s.boat_id, s.race_id
         FROM Scores s
         JOIN Races r ON r.race_id = s.race_id
         JOIN Heats h ON h.heat_id = r.heat_id
         WHERE h.event_id = ? AND h.heat_type = 'Qualifying'`,
      )
      .all(event_id) as { boat_id: number; race_id: number }[]
  ).forEach((row) => {
    const key = keyOfRace.get(Number(row.race_id));
    if (!key) return;
    const boatKey = String(row.boat_id);
    if (!scoredKeysByBoat.has(boatKey))
      scoredKeysByBoat.set(boatKey, new Set());
    scoredKeysByBoat.get(boatKey)!.add(key);
  });

  const enteredBoats = db
    .prepare('SELECT DISTINCT boat_id FROM Boat_Event WHERE event_id = ?')
    .all(event_id) as { boat_id: number }[];

  const missingRounds: { boat_id: number; race_id: number }[] = [];
  enteredBoats.forEach(({ boat_id }) => {
    const scored = scoredKeysByBoat.get(String(boat_id));
    completedKeys.forEach((key) => {
      if (scored?.has(key)) return;
      missingRounds.push({
        boat_id,
        race_id: seriesRaces.get(key)!.anchorRaceId,
      });
    });
  });

  if (missingRounds.length === 0) {
    return 0;
  }

  const penaltyPosition = getMaxHeatSize(event_id, 'Qualifying') + 1;
  const insertDnc = db.prepare(
    `INSERT INTO Scores (race_id, boat_id, position, points, status)
     VALUES (?, ?, ?, ?, 'DNC')`,
  );

  const transaction = db.transaction(() => {
    missingRounds.forEach((row) => {
      insertDnc.run(row.race_id, row.boat_id, penaltyPosition, penaltyPosition);
    });
  });

  transaction();
  // A repair is a data anomaly worth a line in the error log (ids only).
  logError(
    'Data integrity',
    `Scored ${missingRounds.length} missed qualifying race(s) as DNC for event ${event_id} (RRS A5.1 / SHRS 5.3).`,
  );
  return missingRounds.length;
}

export function ensureCompleteRaceScoresForEvent(
  event_id: number,
  heatType: 'Qualifying' | 'Final',
): number {
  const missingRows = db
    .prepare(
      `SELECT r.race_id, hb.boat_id
       FROM Races r
       JOIN Heats h ON h.heat_id = r.heat_id
       JOIN Heat_Boat hb ON hb.heat_id = h.heat_id
       LEFT JOIN Scores s ON s.race_id = r.race_id AND s.boat_id = hb.boat_id
       WHERE h.event_id = ? AND h.heat_type = ? AND s.score_id IS NULL`,
    )
    .all(event_id, heatType) as { race_id: number; boat_id: number }[];

  // The DNS repair covers boats the heat already knows about; the DNC pass
  // covers entered boats the heat never listed. Both must run, so neither can
  // return early on the other's behalf, and DNS runs first so a boat who WAS in
  // the heat is recorded as having failed to start rather than never appearing.
  const dncScored =
    heatType === 'Qualifying'
      ? () => ensureDncScoresForMissedQualifyingRaces(event_id)
      : () => 0;

  if (missingRows.length === 0) {
    return dncScored();
  }

  const penaltyPosition = getMaxHeatSize(event_id, heatType) + 1;
  const insertMissingScore = db.prepare(
    `INSERT INTO Scores (race_id, boat_id, position, points, status)
     VALUES (?, ?, ?, ?, 'DNS')`,
  );

  const transaction = db.transaction(() => {
    missingRows.forEach((row) => {
      insertMissingScore.run(
        row.race_id,
        row.boat_id,
        penaltyPosition,
        penaltyPosition,
      );
    });
  });

  transaction();
  logError(
    'Data integrity',
    `Repaired ${missingRows.length} missing score row(s) as DNS for event ${event_id} (${heatType}).`,
  );
  return missingRows.length + dncScored();
}

/** Protest-committee points (RDG3, DPI) above this are a typing mistake. */
const MAX_PROVIDED_POINTS = 99;

/** One boat's result in a race, as the leaderboard edit screen shows it. */
export interface RaceColumnCell {
  boatId: number;
  /** Finishing place, or the points for RDG3/DPI (ignored for other codes). */
  position: number;
  status: string;
  /** RDG2 only: the races averaged. */
  rdgRaceIds?: unknown;
  /**
   * RDG / DPI only: the finishing place she keeps (RRS A6.2), as the edit
   * screen shows it, or null for none. Absent from older clients: then the
   * place she held before this save is kept.
   */
  heldPlace?: unknown;
  /**
   * The user typed in this cell on the edit screen, as opposed to the boat only
   * moving because another cell was edited (RRS A6.1 promotion, a place
   * ripple). Only edited cells are protest decisions or race-office
   * corrections for SHRS 3.1(5) (`libraryCorrection`). Absent from older
   * clients: a changed status counts as typed.
   */
  edited?: boolean;
}

/** A stored score as a race cell (with the place an RDG / DPI kept). */
function storedCell(row: {
  position: number;
  points: number;
  status: string;
  held_place?: number | null;
}): RaceCell {
  const status = normalizeScoreStatus(row.status);
  return {
    position: row.position,
    points: row.points,
    status,
    ...(keepsProvidedPoints(status) && row.held_place != null
      ? { heldPlace: Number(row.held_place) }
      : {}),
  };
}

const boatsSailed = (count: number) =>
  count === 1 ? '1 boat' : `${count} boats`;

/**
 * The finishing place an RDG / DPI cell keeps (RRS A6.2): as sent by the
 * edit screen, or, from an older client, the place she held before.
 */
function keptPlace(
  sent: RaceColumnCell,
  before: RaceCell,
  boats: number,
  context: string,
): { heldPlace?: number } {
  if (sent.heldPlace === undefined) {
    const slot = slotOf(before);
    return slot != null ? { heldPlace: slot } : {};
  }
  if (sent.heldPlace === null) return {};
  const place = sanitizePositiveInteger(
    sent.heldPlace,
    `The finishing place of ${context}`,
  );
  if (place > boats) {
    throw new Error(
      `${context}: place ${place} is not possible, only ${boatsSailed(boats)} sailed this race.`,
    );
  }
  return { heldPlace: place };
}

/**
 * A race as the leaderboard's Save sends it (whole, as the edit screen shows
 * it), checked (each boat of the race once; places from 1 to the boats in
 * the race; RDG3 / DPI points above 0 and at most 99) and scored again with
 * regatta-core's `scoreRaceColumn` (RRS A7, 44.3(c), SHRS 5.2), so nothing
 * depends on numbers the renderer computed; with the stored rows it
 * replaces. `libraryCorrection` turns the result into decisions.
 */
export function checkedRaceColumn(
  event_id: number,
  race_id: number,
  sentCells: RaceColumnCell[],
) {
  const raceId = Number(race_id);
  const heatRow = db
    .prepare(
      `SELECT h.heat_id, h.heat_type FROM Heats h
       JOIN Races r ON r.heat_id = h.heat_id
       WHERE r.race_id = ? AND h.event_id = ?`,
    )
    .get(raceId, event_id) as
    | { heat_id: number; heat_type: string }
    | undefined;
  if (!heatRow) {
    throw new Error(
      'One of the edited races is no longer part of this event (it may have been undone in the meantime). Reload the leaderboard and make the change again.',
    );
  }
  const maxBoats = getMaxHeatSize(event_id, heatRow.heat_type);

  const raceRows = db
    .prepare(
      `SELECT score_id, boat_id, position, points, status, held_place
       FROM Scores WHERE race_id = ? ORDER BY score_id ASC`,
    )
    .all(raceId) as {
    score_id: number;
    boat_id: number;
    position: number;
    points: number;
    status: string;
    held_place: number | null;
  }[];
  const indexOfBoat = new Map(
    raceRows.map((row, i) => [String(row.boat_id), i]),
  );

  const cells: RaceCell[] = raceRows.map(storedCell);
  const sentByIndex = new Map<number, RaceColumnCell>();
  sentCells.forEach((sent) => {
    const i = indexOfBoat.get(String(sent.boatId));
    if (i == null) {
      throw new Error(
        `${boatLabel(sent.boatId)} did not sail ${raceLabel(raceId)}, so it has no result there to change. Reload the leaderboard.`,
      );
    }
    if (sentByIndex.has(i)) {
      throw new Error(
        `${boatLabel(sent.boatId)} appears twice in ${raceLabel(raceId)}. Reload the leaderboard and make the change again.`,
      );
    }
    sentByIndex.set(i, sent);
    const status = normalizeScoreStatus(sent.status);
    const context = `${boatLabel(sent.boatId)} in ${raceLabel(raceId)}`;
    if (holdsPlace(status)) {
      const place = sanitizePositiveInteger(
        sent.position,
        `The place of ${context}`,
      );
      if (place > raceRows.length) {
        throw new Error(
          `${context}: place ${place} is not possible, only ${boatsSailed(raceRows.length)} sailed this race.`,
        );
      }
      cells[i] = { position: place, points: place, status };
    } else if (keepsProvidedPoints(status)) {
      const points = sanitizePositiveFinite(
        sent.position,
        `The points of ${context}`,
      );
      if (points > MAX_PROVIDED_POINTS) {
        throw new Error(
          `${context}: ${points} points is more than the ${MAX_PROVIDED_POINTS} allowed.`,
        );
      }
      cells[i] = {
        position: points,
        points,
        status,
        ...keptPlace(sent, cells[i], raceRows.length, context),
      };
    } else {
      cells[i] = { ...cells[i], status };
    }
  });

  const scored = scoreRaceColumn(cells, maxBoats);
  return { raceId, heatRow, raceRows, sentByIndex, scored, maxBoats };
}

/**
 * Score a stored race again from its places and codes (RRS A7 shared places,
 * 44.3(c), SHRS 5.2), writing only what changes. For writes that put rows
 * back one by one — an undo from the history restores each row as it was,
 * and two boats can then share a place that was not shared before.
 */
export function rescoreRace(race_id: number) {
  const heat = db
    .prepare(
      `SELECT h.event_id, h.heat_type FROM Races r JOIN Heats h ON h.heat_id = r.heat_id
       WHERE r.race_id = ?`,
    )
    .get(race_id) as { event_id: number; heat_type: string } | undefined;
  if (!heat) return;
  const rows = db
    .prepare(
      `SELECT score_id, position, points, status, held_place
       FROM Scores WHERE race_id = ? ORDER BY score_id ASC`,
    )
    .all(race_id) as {
    score_id: number;
    position: number;
    points: number;
    status: string;
    held_place: number | null;
  }[];
  const scored = scoreRaceColumn(
    rows.map(storedCell),
    getMaxHeatSize(heat.event_id, heat.heat_type),
  );
  const write = db.prepare(
    'UPDATE Scores SET position = ?, points = ? WHERE score_id = ?',
  );
  scored.forEach((cell, i) => {
    if (cell.position !== rows[i].position || cell.points !== rows[i].points) {
      write.run(cell.position, cell.points, rows[i].score_id);
    }
  });
}
