/**
 * Write an event as regatta-core worked it out into the app's tables
 * (phase 3 of docs/regatta-core-switch.md): the entries, the settings, the
 * heats with their boats, the races and every result row, in the shapes
 * the screens and the conversion (functions/eventLog.ts) read.
 *
 * The tables are a projection of the library's state: nothing here decides
 * anything. Rows keep their ids (matched by event + heat name, heat + race
 * number, race + boat), and only rows that change are written, so the
 * change journal records what really changed.
 *
 * Round trip: projecting a state and converting the tables back with
 * eventToLog gives a log that replays to the same heats and results
 * (checked in the tests). For that, the projection writes what the
 * conversion reads: a committee DSQ / DNE with her place before the
 * decision in RaceAssignmentSnapshots, an RDG / DPI with the place she kept
 * in held_place, and a DNC for a boat with no heat in a counted race.
 */
import {
  allHeats,
  canonicalHeatId,
  largestHeat,
  noPlacePoints,
  scoreRace,
  sheetPlaces,
  type BoatId,
  type DiscardProfile,
  type EventState,
  type Heat,
  type ProtestOutcome,
  type Race,
} from 'regatta-core';
import { db } from '../database/DBManager';
import { normalizeDiscardConfigString } from '../../shared/discardProfile';
import { appHeatName } from './eventLog';
import { heatIdsByName } from './heatQueries';
import settledPoints from './settledPoints';

type Row = Record<string, unknown>;

/** Finds the app's id of a race; undefined when the event has no such race. */
type RaceIdOf = (heat: string, race: number) => number | undefined;

/** The boats a statement gives, by the ids regatta-core uses. */
const boatIds = (sql: string, id: number): Set<BoatId> =>
  new Set(
    (db.prepare(sql).all(id) as { boat_id: number }[]).map((row) =>
      String(row.boat_id),
    ),
  );

const heatType = (heat: Heat) =>
  heat.series === 'final' ? 'Final' : 'Qualifying';

function storedDiscards(profile: DiscardProfile): string {
  switch (profile.kind) {
    case 'none':
      return normalizeDiscardConfigString({ thresholds: [] });
    case 'thresholds':
      return normalizeDiscardConfigString({ thresholds: profile.at });
    case 'custom':
      return normalizeDiscardConfigString({
        firstDiscardAt: profile.first,
        secondDiscardAt: profile.second,
        additionalEvery: profile.every,
      });
    default:
      return normalizeDiscardConfigString('standard');
  }
}

/** The result row a boat gets in one race, as the app stores it. */
interface Cell {
  position: number;
  points: number;
  status: string;
  held_place: number | null;
  rdg_race_ids: string | null;
  /** SHRS 3.1(5): her sheet row before a committee decision moved her. */
  frozen?: { position: number; status: string };
}

/** The races an RDG2 averages, as the app stores them; null for the rest. */
const averagedRaces = (
  outcome: ProtestOutcome | undefined,
  raceIdOf: RaceIdOf,
): string | null =>
  outcome?.kind === 'RDG2'
    ? JSON.stringify(
        outcome.races
          .map((ref) => raceIdOf(ref.heat, ref.race))
          .filter((id) => id !== undefined),
      )
    : null;

/**
 * Every boat's row in one race. `settled` holds the points the standings
 * count (average redress worked out); `raceIds` maps races to app ids.
 */
function cellsOf(
  race: Race,
  largest: number,
  settled: (boat: BoatId) => number | undefined,
  raceIdOf: RaceIdOf,
): Map<BoatId, Cell> {
  const noPlace = noPlacePoints(largest);
  const cells = new Map<BoatId, Cell>();
  const results = scoreRace(race, largest);
  // Sheet places (finishing slots, ties sharing the first).
  const sheetPlace = sheetPlaces(race.lines);
  results.forEach((result) => {
    const line = race.lines.find((l) => l.boat === result.boat)!;
    const decided = race.protests[result.boat];
    const points = settled(result.boat) ?? result.points;
    const sheetStatus = line.code ?? line.penalty ?? 'FINISHED';
    if (decided && ['DSQ', 'DNE'].includes(decided.kind)) {
      cells.set(result.boat, {
        position: noPlace,
        points,
        status: decided.kind,
        held_place: null,
        rdg_race_ids: null,
        frozen: {
          position: line.code ? noPlace : sheetPlace.get(result.boat)!,
          status: sheetStatus,
        },
      });
      return;
    }
    if (decided && decided.kind !== 'cleared') {
      // RDG / DPI: the points are the committee's; the place she kept
      // stays beside them (RRS A6.2). A boat with no place keeps her code.
      cells.set(result.boat, {
        position: points,
        points,
        status: decided.kind,
        held_place: line.code ? null : (result.place ?? null),
        rdg_race_ids: averagedRaces(decided, raceIdOf),
        ...(line.code
          ? { frozen: { position: noPlace, status: line.code } }
          : {}),
      });
      return;
    }
    cells.set(result.boat, {
      position: result.place ?? noPlace,
      points,
      status: line.code ?? line.penalty ?? 'FINISHED',
      held_place: null,
      rdg_race_ids: null,
    });
  });
  // SHRS 3.1(5): with a committee decision in the race, every boat's sheet
  // row is kept beside the results (as the app always froze the whole
  // race), so the sheet is read back exactly: ties too, which the results
  // alone cannot tell from a move-up.
  if (Object.keys(race.protests).length > 0) {
    race.lines.forEach((line) => {
      cells.get(line.boat)!.frozen = {
        position: line.code ? noPlace : sheetPlace.get(line.boat)!,
        status: line.code ?? line.penalty ?? 'FINISHED',
      };
    });
  }
  return cells;
}

function projectSettings(eventId: number, settings: EventState['settings']) {
  const event = db
    .prepare(
      `SELECT shrs_qualifying_assignment_mode AS mode,
              shrs_discard_profile_qualifying AS q,
              shrs_discard_profile_final AS f,
              shrs_heat_overflow_policy AS overflow
       FROM Events WHERE event_id = ?`,
    )
    .get(eventId) as Row | undefined;
  if (!event)
    throw new Error(
      'This event no longer exists (it may have been deleted in the meantime). Go back to the event list.',
    );
  const wanted = {
    mode: settings.qualifyingMode,
    q: storedDiscards(settings.discards.qualifying),
    f: storedDiscards(settings.discards.final),
    overflow:
      settings.finalOverflow === 'add-fleets'
        ? 'auto-increase'
        : 'confirm-allow-oversize',
  };
  if (
    event.mode !== wanted.mode ||
    event.q !== wanted.q ||
    event.f !== wanted.f ||
    event.overflow !== wanted.overflow
  ) {
    db.prepare(
      `UPDATE Events SET shrs_qualifying_assignment_mode = ?,
         shrs_discard_profile_qualifying = ?, shrs_discard_profile_final = ?,
         shrs_heat_overflow_policy = ?
       WHERE event_id = ?`,
    ).run(wanted.mode, wanted.q, wanted.f, wanted.overflow, eventId);
  }
}

const deleteRaces = (raceIds: number[]) => {
  if (raceIds.length === 0) return;
  const list = raceIds.join(',');
  db.prepare(
    `DELETE FROM RaceAssignmentSnapshots WHERE race_id IN (${list})`,
  ).run();
  db.prepare(`DELETE FROM Scores WHERE race_id IN (${list})`).run();
  db.prepare(`DELETE FROM Races WHERE race_id IN (${list})`).run();
};

/**
 * A heat stored under a name of an earlier version (the fifth fleet was
 * "Final Fleet 5" before it was Iron) keeps its row, races and results: only
 * its name changes.
 */
const renameOldFleets = (
  stored: Map<string, number>,
  wantedNames: Set<string>,
) => {
  [...stored.entries()].forEach(([name, heatId]) => {
    const final = name.match(/^Final\s+(.*)$/);
    if (!final) return;
    const current = appHeatName({
      id: canonicalHeatId(final[1]),
      series: 'final',
    });
    if (current === name || stored.has(current) || !wantedNames.has(current)) {
      return;
    }
    db.prepare('UPDATE Heats SET heat_name = ? WHERE heat_id = ?').run(
      current,
      heatId,
    );
    stored.delete(name);
    stored.set(current, heatId);
  });
};

/** The heats that are no longer in the event, with everything in them. */
const dropHeats = (stored: Map<string, number>, wantedNames: Set<string>) => {
  stored.forEach((heatId, name) => {
    if (wantedNames.has(name)) return;
    deleteRaces(
      (
        db
          .prepare('SELECT race_id FROM Races WHERE heat_id = ?')
          .all(heatId) as { race_id: number }[]
      ).map((row) => Number(row.race_id)),
    );
    db.prepare('DELETE FROM Heat_Boat WHERE heat_id = ?').run(heatId);
    db.prepare('DELETE FROM Heats WHERE heat_id = ?').run(heatId);
    stored.delete(name);
  });
};

const projectMembers = (heatId: number, heat: Heat) => {
  const members = boatIds(
    'SELECT boat_id FROM Heat_Boat WHERE heat_id = ?',
    heatId,
  );
  heat.boats.forEach((boat) => {
    if (!members.has(boat)) {
      db.prepare('INSERT INTO Heat_Boat (heat_id, boat_id) VALUES (?, ?)').run(
        heatId,
        Number(boat),
      );
    }
  });
  members.forEach((boat) => {
    if (!heat.boats.includes(boat)) {
      db.prepare('DELETE FROM Heat_Boat WHERE heat_id = ? AND boat_id = ?').run(
        heatId,
        Number(boat),
      );
    }
  });
};

/** The heat's races, a (heat, race number) keeping its id; ids by number. */
const projectRaces = (heatId: number, heat: Heat): Map<number, number> => {
  const raceIds = new Map<number, number>();
  const existing = new Map(
    (
      db
        .prepare('SELECT race_id, race_number FROM Races WHERE heat_id = ?')
        .all(heatId) as { race_id: number; race_number: number }[]
    ).map((row) => [Number(row.race_number), Number(row.race_id)]),
  );
  deleteRaces(
    [...existing]
      .filter(([n]) => n > heat.races.length)
      .map(([, raceId]) => raceId),
  );
  heat.races.forEach((race) => {
    const raceId =
      existing.get(race.ref.race) ??
      Number(
        db
          .prepare('INSERT INTO Races (heat_id, race_number) VALUES (?, ?)')
          .run(heatId, race.ref.race).lastInsertRowid,
      );
    raceIds.set(race.ref.race, raceId);
  });
  return raceIds;
};

/** The event's heats, their boats and their races. */
function projectHeats(eventId: number, state: EventState): RaceIdOf {
  const heats = allHeats(state);
  const stored = heatIdsByName(eventId);
  const wantedNames = new Set(heats.map(appHeatName));
  renameOldFleets(stored, wantedNames);
  dropHeats(stored, wantedNames);

  const races = new Map<string, Map<number, number>>();
  heats.forEach((heat) => {
    const heatId =
      stored.get(appHeatName(heat)) ??
      Number(
        db
          .prepare(
            'INSERT INTO Heats (event_id, heat_name, heat_type) VALUES (?, ?, ?)',
          )
          .run(eventId, appHeatName(heat), heatType(heat)).lastInsertRowid,
      );
    projectMembers(heatId, heat);
    races.set(heat.id, projectRaces(heatId, heat));
  });
  return (heat, race) => races.get(heat)?.get(race);
}

/** Make one race's rows `wantedCells`. */
const writeCells = (raceId: number, wantedCells: Map<BoatId, Cell>) => {
  const existing = new Map(
    (
      db
        .prepare(
          `SELECT boat_id, position, points, status, held_place, rdg_race_ids
           FROM Scores WHERE race_id = ?`,
        )
        .all(raceId) as Row[]
    ).map((row) => [String(row.boat_id), row]),
  );
  wantedCells.forEach((cell, boat) => {
    const row = existing.get(boat);
    if (!row) {
      db.prepare(
        `INSERT INTO Scores (race_id, boat_id, position, points, status, held_place, rdg_race_ids)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      ).run(
        raceId,
        Number(boat),
        cell.position,
        cell.points,
        cell.status,
        cell.held_place,
        cell.rdg_race_ids,
      );
    } else if (
      Number(row.position) !== cell.position ||
      Number(row.points) !== cell.points ||
      row.status !== cell.status ||
      (row.held_place ?? null) !== cell.held_place ||
      (row.rdg_race_ids ?? null) !== cell.rdg_race_ids
    ) {
      db.prepare(
        `UPDATE Scores SET position = ?, points = ?, status = ?, held_place = ?, rdg_race_ids = ?
         WHERE race_id = ? AND boat_id = ?`,
      ).run(
        cell.position,
        cell.points,
        cell.status,
        cell.held_place,
        cell.rdg_race_ids,
        raceId,
        Number(boat),
      );
    }
  });
  existing.forEach((_row, boat) => {
    if (!wantedCells.has(boat)) {
      db.prepare('DELETE FROM Scores WHERE race_id = ? AND boat_id = ?').run(
        raceId,
        Number(boat),
      );
    }
  });
  // SHRS 3.1(5): the committee's decisions beside the sheet (rewritten
  // only when they change).
  const frozen = [...wantedCells]
    .filter(([, cell]) => cell.frozen)
    .map(([boat, cell], i) => [
      i + 1,
      Number(boat),
      cell.frozen!.position,
      cell.frozen!.status,
    ]);
  const storedFrozen = (
    db
      .prepare(
        `SELECT rank, boat_id, frozen_position, frozen_status
         FROM RaceAssignmentSnapshots WHERE race_id = ? ORDER BY rank`,
      )
      .all(raceId) as Row[]
  ).map((row) => [
    Number(row.rank),
    Number(row.boat_id),
    Number(row.frozen_position),
    row.frozen_status,
  ]);
  if (JSON.stringify(frozen) !== JSON.stringify(storedFrozen)) {
    db.prepare('DELETE FROM RaceAssignmentSnapshots WHERE race_id = ?').run(
      raceId,
    );
    frozen.forEach((values) =>
      db
        .prepare(
          `INSERT INTO RaceAssignmentSnapshots (race_id, rank, boat_id, frozen_position, frozen_status)
           VALUES (?, ?, ?, ?, ?)`,
        )
        .run(raceId, ...values),
    );
  }
};

/** Every race's rows as the standings count them, by the race's id. */
function cellsOfEvent(state: EventState, raceIdOf: RaceIdOf) {
  const settled = settledPoints(state);
  const largestQualifying = largestHeat(state.rounds.flat());
  const largestFinal = largestHeat(state.fleets ?? []);
  const cellsByRace = new Map<number, Map<BoatId, Cell>>();
  allHeats(state).forEach((heat) => {
    const largestHere =
      heat.series === 'final' ? largestFinal : largestQualifying;
    heat.races.forEach((race) => {
      const raceId = raceIdOf(heat.id, race.ref.race)!;
      cellsByRace.set(
        raceId,
        cellsOf(
          race,
          largestHere,
          (boat) => settled.of(race.ref, boat),
          raceIdOf,
        ),
      );
    });
  });
  const noHeat = settled.qualifying.standings.flatMap(({ boat, scores }) =>
    scores.filter((score) => !score.ref).map((score) => ({ boat, score })),
  );
  // A boat with no heat in a race her round sailed: DNC (or redress for it),
  // filed under that race of the round's first heat that sailed it.
  noHeat.forEach(({ boat, score }) => {
    const { round, raceNumber: race, points, code = 'DNC' } = score;
    const anchor = state.rounds[round - 1]?.find(
      (heat) => heat.races[race - 1],
    );
    if (!anchor) return;
    const raceId = raceIdOf(anchor.id, race)!;
    const outcome = state.rounds[round - 1]
      .map((heat) => heat.races[race - 1]?.protests[boat])
      .find((decided) => decided !== undefined);
    cellsByRace.get(raceId)!.set(boat, {
      position: points,
      points,
      status: code,
      held_place: null,
      rdg_race_ids: averagedRaces(outcome, raceIdOf),
    });
  });
  return cellsByRace;
}

/** Make the event's tables what `state` says. Call inside a transaction. */
export default function projectEvent(eventId: number, state: EventState) {
  projectSettings(eventId, state.settings);

  const entered = boatIds(
    'SELECT boat_id FROM Boat_Event WHERE event_id = ?',
    eventId,
  );
  const boats = new Set(state.boats.map((boat) => boat.id));
  boats.forEach((boat) => {
    if (!entered.has(boat)) {
      db.prepare(
        'INSERT OR IGNORE INTO Boat_Event (boat_id, event_id) VALUES (?, ?)',
      ).run(Number(boat), eventId);
    }
  });

  const raceIdOf = projectHeats(eventId, state);
  cellsOfEvent(state, raceIdOf).forEach((cells, raceId) =>
    writeCells(raceId, cells),
  );

  // Entries no longer in the event, after the heats lost them.
  entered.forEach((boat) => {
    if (!boats.has(boat)) {
      db.prepare(
        'DELETE FROM Boat_Event WHERE event_id = ? AND boat_id = ?',
      ).run(eventId, Number(boat));
    }
  });
}
