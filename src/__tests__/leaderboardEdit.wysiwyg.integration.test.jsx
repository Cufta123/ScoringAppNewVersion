/** @jest-environment jsdom */

/**
 * What the race officer sees in leaderboard edit mode is what Save writes.
 *
 * Random sequences of corrections (new places, penalty codes, ZFP) are made through the real useLeaderboard hook,
 * saved through the real handler into real SQLite, and every boat of every
 * touched race must then hold exactly the place, code and points the edit
 * screen showed before Save.
 *
 * Then single corrections are checked against the rules: correcting one
 * result must give the race exactly the points it would have had if the
 * corrected finish had been entered on the scoring screen in the first place.
 */
import '@testing-library/jest-dom';
import { NO_PLACE_CODES, PENALTY_CODES, holdsPlace } from 'regatta-core';
import { act, renderHook, waitFor } from './helpers/renderWithQuery';
import { call, openDb } from './helpers/mainProcess';
import useLeaderboard from '../renderer/hooks/useLeaderboard';
import {
  DEFAULT_RESULTS_OPTIONS,
  buildResultsModel,
} from '../renderer/exports/resultsModel';
import { LEVEL, NOT_LEVEL } from '../renderer/utils/leaderboardEdit';
import {
  reportError,
  reportInfo,
  reportWarning,
} from '../renderer/utils/userFeedback';
import { realEvent } from './fixtures/realEvent';
import {
  oraclePoints,
  payloadFor,
  prng,
  randomOutcome,
  tenth,
} from './fixtures/scoringOracle';

jest.mock('electron', () =>
  jest.requireActual('./helpers/mainProcess').electronMock(),
);

jest.mock('../main/database/DBManager', () =>
  jest.requireActual('./helpers/mainProcess').dbManagerMock(),
);

jest.mock('exceljs', () => jest.fn());

const mockChoice = { current: 'extra' };
jest.mock('../renderer/utils/userFeedback', () => ({
  ...jest.requireActual('../renderer/utils/userFeedback'),
  confirmAction: jest.fn().mockResolvedValue(true),
  confirmChoice: jest.fn(() => Promise.resolve(mockChoice.current)),
  reportError: jest.fn(),
  reportInfo: jest.fn(),
  reportSuccess: jest.fn(),
  reportWarning: jest.fn(),
}));

const CODES = ['DNF', 'DSQ', 'OCS', 'BFD', 'RET', 'DNS', 'UFD', 'NSC'];
/** The sail of the boat entered after round 1 (`lateEntry`). */
const LATE_SAIL = 7;

let db;
let outcomesByRace;

beforeAll(() => {
  jest.spyOn(console, 'log').mockImplementation(() => {});
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  jest.spyOn(console, 'error').mockImplementation(() => {});
  require('../main/ipcHandlers/EventHandler');
  require('../main/ipcHandlers/HeatRaceHandler');
  const group = new Proxy(
    {},
    {
      get:
        (_target, method) =>
        (...args) =>
          call(method, ...args),
    },
  );
  window.electron = {
    sqlite: { eventDB: group, heatRaceDB: group, sailorDB: group },
  };
});

afterAll(() => jest.restoreAllMocks());

/** A scored event: `rounds` complete rounds over `heats` heats. */
async function scoredEvent(rand, { boats, heats, rounds, lateEntry = false }) {
  db = openDb();
  const event = realEvent(db, call);
  const eventId = await event.createEvent('Edit check');
  const sails = Array.from({ length: boats }, (_, i) => 10 + i * 3);
  await event.enterBoats(eventId, sails);
  await call('createInitialHeatsAtomic', eventId, heats);
  outcomesByRace = new Map();
  for (let round = 1; round <= rounds; round += 1) {
    const heatRows = db
      .prepare(
        'SELECT heat_id, heat_name FROM Heats WHERE event_id = ? AND heat_name GLOB ?',
      )
      .all(eventId, `Heat [A-Z]${round}`);
    for (const heat of heatRows) {
      const heatSails = event.sailsIn(heat.heat_id);
      const outcome = randomOutcome(rand, heat.heat_name, heatSails);
      // eslint-disable-next-line no-await-in-loop
      const result = await call('submitHeatRaceScoresAtomic', {
        heat_id: heat.heat_id,
        placeNumbers: payloadFor(outcome, heatSails),
      });
      outcomesByRace.set(Number(result.raceId), {
        outcome,
        sails: heatSails,
      });
    }
    if (round < rounds) {
      // eslint-disable-next-line no-await-in-loop
      await call('createNewHeatsBasedOnLeaderboard', eventId);
      if (lateEntry && round === 1) {
        // A boat entered after round 1: she has no heat there (DNC, RRS
        // A5.1) and sails from round 2 on.
        // eslint-disable-next-line no-await-in-loop
        await event.enterBoats(eventId, [LATE_SAIL]);
        // eslint-disable-next-line no-await-in-loop
        await call(
          'insertHeatBoat',
          event.heatId(eventId, 'Heat A2'),
          db
            .prepare('SELECT boat_id FROM Boats WHERE sail_number = ?')
            .get(LATE_SAIL).boat_id,
        );
      }
    }
  }
  return eventId;
}

const largestHeat = (eventId) =>
  Math.max(
    ...db
      .prepare(
        `SELECT COUNT(*) AS n FROM Heat_Boat hb JOIN Heats h ON h.heat_id = hb.heat_id
         WHERE h.event_id = ? AND h.heat_type = 'Qualifying' GROUP BY hb.heat_id`,
      )
      .all(eventId)
      .map((row) => row.n),
  );

const sailOf = (boatId) =>
  Number(
    db.prepare('SELECT sail_number FROM Boats WHERE boat_id = ?').get(boatId)
      .sail_number,
  );

/** The saved race, per boat: place, code, points. */
const savedRace = (raceId) =>
  Object.fromEntries(
    db
      .prepare(
        "SELECT boat_id, position, points, COALESCE(status, 'FINISHED') AS status FROM Scores WHERE race_id = ?",
      )
      .all(raceId)
      .map((row) => [
        row.boat_id,
        {
          position: tenth(row.position),
          status: row.status,
          points: tenth(row.points),
        },
      ]),
  );

/** Every saved result of the event: `race boat` -> its code, place and points. */
const savedResults = () =>
  new Map(
    db
      .prepare(
        "SELECT race_id, boat_id, position, points, COALESCE(status, 'FINISHED') AS status FROM Scores",
      )
      .all()
      .map((row) => [
        `${row.race_id} ${row.boat_id}`,
        [
          row.status,
          holdsPlace(row.status) ? row.position : '',
          tenth(row.points),
        ].join(' '),
      ]),
  );

/** What the edit screen shows for one race, per boat. */
const shownRace = (rows, raceId) => {
  const shown = {};
  rows.forEach((entry) => {
    const i = (entry.race_ids || []).findIndex(
      (id) => String(id) === String(raceId),
    );
    if (i === -1) return;
    shown[entry.boat_id] = {
      position: tenth(parseFloat(String(entry.races[i]).replace(/[()]/g, ''))),
      status: entry.race_statuses[i] || 'FINISHED',
      points: tenth(
        parseFloat(String(entry.race_points[i]).replace(/[()]/g, '')),
      ),
    };
  });
  return shown;
};

async function openEditor(eventId) {
  const hook = renderHook(() => useLeaderboard(eventId));
  await waitFor(() => expect(hook.result.current.loading).toBe(false));
  await act(async () => {
    await hook.result.current.toggleEditMode();
  });
  return hook;
}

/** One random correction, as the edit screen makes it. */
function randomEdit(rand, rows) {
  const entry = rows[Math.floor(rand() * rows.length)];
  const raceIndex = Math.floor(rand() * entry.races.length);
  const raceId = String(entry.race_ids[raceIndex]);
  const boatsInRace = rows.filter(
    (row) => String(row.race_ids[raceIndex]) === raceId,
  ).length;
  const status = entry.race_statuses[raceIndex] || 'FINISHED';
  const r = rand();
  if (status === 'FINISHED' && r > 0.9) {
    const value = null;
    return { entry, raceIndex, raceId, value, status: LEVEL };
  }
  if (r < 0.5) {
    return {
      entry,
      raceIndex,
      raceId,
      value: String(1 + Math.floor(rand() * boatsInRace)),
      status: 'FINISHED',
    };
  }
  if (r < 0.8 || status !== 'FINISHED') {
    return {
      entry,
      raceIndex,
      raceId,
      value: null,
      status: CODES[Math.floor(rand() * CODES.length)],
    };
  }
  return { entry, raceIndex, raceId, value: null, status: 'ZFP' };
}

describe('leaderboard edits: Save writes exactly what the screen shows', () => {
  const SEEDS = Array.from(
    { length: Number(process.env.EDIT_SEEDS || 30) },
    (_, i) => i + 1,
  );

  it.each(SEEDS)('random corrections, seed %i', async (seed) => {
    const rand = prng(seed * 104729);
    const eventId = await scoredEvent(rand, {
      boats: 8 + Math.floor(rand() * 16),
      heats: 2 + Math.floor(rand() * 2),
      rounds: 1 + Math.floor(rand() * 3),
    });
    const { result, unmount } = await openEditor(eventId);

    const touched = new Set();
    const edits = 1 + Math.floor(rand() * 6);
    for (let k = 0; k < edits; k += 1) {
      const edit = randomEdit(rand, result.current.editableLeaderboard);
      touched.add(edit.raceId);
      act(() => {
        result.current.handleRaceChange(
          edit.entry.boat_id,
          edit.raceIndex,
          edit.value,
          edit.status,
        );
      });
    }
    const shown = [...touched].map((raceId) => ({
      raceId,
      boats: shownRace(result.current.editableLeaderboard, raceId),
    }));

    mockChoice.current = 'extra'; // keep a deliberate tie as shown
    await act(async () => {
      await result.current.handleSave();
    });
    expect(reportError).not.toHaveBeenCalled();

    shown.forEach(({ raceId, boats }) => {
      expect({ seed, raceId, race: savedRace(raceId) }).toEqual({
        seed,
        raceId,
        race: boats,
      });
    });
    unmount();
    db.close();
  });
});

// What the leaderboard shows for a boat, edit mode or not.
const shownRow = (row) => ({
  boat: row.boat_id,
  races: row.races,
  points: row.race_points,
  statuses: row.race_statuses,
  held: row.race_held_places ?? null,
  total: row.computed_total,
  place: row.place ?? null,
  overall: row.total_points_combined ?? null,
  overallRank: row.overall_rank ?? null,
});
const settle = () =>
  act(async () => {
    for (let i = 0; i < 5; i += 1) {
      // eslint-disable-next-line no-await-in-loop
      await new Promise((resolve) => {
        setTimeout(resolve, 0);
      });
    }
  });

/** The leaderboard after Save shows what the draft showed, boat by boat. */
function expectDraftSaved(seed, draft, rows) {
  const byBoat = new Map(rows.map((row) => [row.boat_id, shownRow(row)]));
  expect({ seed, rows: draft }).toEqual({
    seed,
    rows: draft.map((row) => byBoat.get(row.boat)),
  });
}

describe('the draft is the leaderboard Save gives (the library previews every edit)', () => {
  const SEEDS = Array.from(
    { length: Number(process.env.EDIT_SEEDS || 30) },
    (_, i) => i + 1,
  );
  it.each(SEEDS)('seed %i', async (seed) => {
    const rand = prng(seed * 7919);
    const eventId = await scoredEvent(rand, {
      boats: 8 + Math.floor(rand() * 16),
      heats: 2 + Math.floor(rand() * 2),
      rounds: 1 + Math.floor(rand() * 3),
    });
    const { result, unmount } = await openEditor(eventId);

    const edits = 1 + Math.floor(rand() * 6);
    for (let k = 0; k < edits; k += 1) {
      const edit = randomEdit(rand, result.current.editableLeaderboard);
      act(() => {
        result.current.handleRaceChange(
          edit.entry.boat_id,
          edit.raceIndex,
          edit.value,
          edit.status,
        );
      });
      // eslint-disable-next-line no-await-in-loop
      await settle();
    }
    const draft = result.current.editableLeaderboard.map(shownRow);

    // The results marked as changed: those the save then changes, no other.
    const raceIds = new Map(
      result.current.editableLeaderboard.map((row) => [
        String(row.boat_id),
        row.race_ids,
      ]),
    );
    const marked = [...result.current.changes.cells].map((cell) => {
      const [boatId, raceIndex] = cell.split('-');
      return `${raceIds.get(boatId)[Number(raceIndex)]} ${boatId}`;
    });
    const before = savedResults();

    mockChoice.current = 'extra';
    await act(async () => {
      await result.current.handleSave();
    });
    expect(reportError).not.toHaveBeenCalled();
    await waitFor(() => expect(result.current.editMode).toBe(false));

    expectDraftSaved(seed, draft, result.current.leaderboard);
    const changed = [...savedResults()]
      .filter(([key, value]) => before.get(key) !== value)
      .map(([key]) => key);
    expect({ seed, marked: marked.sort() }).toEqual({
      seed,
      marked: changed.sort(),
    });
    unmount();
    db.close();
  });
});

describe('a dead heat made in the edit', () => {
  const SEEDS = Array.from({ length: 12 }, (_, i) => i + 1);

  it.each(SEEDS)('is the race scored with that tie, seed %i', async (seed) => {
    const rand = prng(seed * 3571);
    const eventId = await scoredEvent(rand, {
      boats: 10,
      heats: 1,
      rounds: 1,
    });
    const { result, unmount } = await openEditor(eventId);
    const rowsNow = () => result.current.editableLeaderboard;
    // Every boat with a place, the last plain finisher, and the one ahead
    // of her (who may have a ZFP).
    const placed = rowsNow()
      .filter((row) => holdsPlace(row.race_statuses[0]))
      .sort((a, b) => parseFloat(a.races[0]) - parseFloat(b.races[0]));
    const last = placed
      .filter((row) => row.race_statuses[0] === 'FINISHED')
      .at(-1);
    const ahead = placed
      .filter((row) => parseFloat(row.races[0]) < parseFloat(last.races[0]))
      .at(-1);
    const raceId = last.race_ids[0];
    const before = shownRace(rowsNow(), raceId);
    act(() => {
      result.current.handleRaceChange(last.boat_id, 0, null, LEVEL);
    });
    const shown = shownRace(rowsNow(), raceId);
    const place = shown[ahead.boat_id].position;
    expect(shown[last.boat_id].position).toBe(place);
    const level = Object.values(shown).filter(
      (cell) => cell.position === place && holdsPlace(cell.status),
    ).length;
    expect(shown[last.boat_id].points).toBe(tenth(place + (level - 1) / 2));
    await act(async () => {
      await result.current.handleSave();
    });
    expect(savedRace(raceId)).toEqual(shown);

    // Parted again: she is right behind them, as she was.
    await waitFor(() => expect(result.current.editMode).toBe(false));
    await act(async () => {
      await result.current.toggleEditMode();
    });
    act(() => {
      result.current.handleRaceChange(last.boat_id, 0, null, NOT_LEVEL);
    });
    const wasAlone =
      Object.values(before).filter(
        (cell) => cell.position === before[last.boat_id].position,
      ).length === 1;
    if (wasAlone) expect(shownRace(rowsNow(), raceId)).toEqual(before);
    unmount();
    db.close();
  });

  it('is refused with a reason for the first boat', async () => {
    const eventId = await scoredEvent(prng(5), {
      boats: 6,
      heats: 1,
      rounds: 1,
    });
    const { result, unmount } = await openEditor(eventId);
    const first = result.current.editableLeaderboard.find(
      (row) => parseFloat(row.races[0]) === 1,
    );
    act(() => {
      result.current.handleRaceChange(first.boat_id, 0, null, LEVEL);
    });
    expect(reportInfo).toHaveBeenCalledWith(
      expect.stringContaining('No boat finished ahead'),
      'She is first',
    );
    expect(result.current.hasUnsavedChanges).toBe(false);
    unmount();
    db.close();
  });
});

describe('a code chosen by mistake and changed again', () => {
  const SEEDS = Array.from({ length: 12 }, (_, i) => i + 1);

  it.each(SEEDS)('is as if it was never chosen, seed %i', async (seed) => {
    const rand = prng(seed * 48611);
    const eventId = await scoredEvent(rand, {
      boats: 14 + Math.floor(rand() * 8),
      heats: 2,
      rounds: 2,
    });
    const { result, unmount } = await openEditor(eventId);
    const change = (cell, value, status) =>
      act(() => {
        result.current.handleRaceChange(
          cell.entry.boat_id,
          cell.raceIndex,
          value,
          status,
        );
      });
    for (let k = 0; k < 8; k += 1) {
      const rows = result.current.editableLeaderboard;
      const entry = rows[Math.floor(rand() * rows.length)];
      const raceIndex = Math.floor(rand() * 2);
      const cell = { entry, raceIndex };
      const raceId = entry.race_ids[raceIndex];
      const status = entry.race_statuses[raceIndex] || 'FINISHED';
      if (!NO_PLACE_CODES.includes(status)) {
        const before = shownRace(rows, raceId);
        // Two wrong codes, then the one she had: nothing has changed.
        change(cell, null, CODES[Math.floor(rand() * CODES.length)]);
        change(cell, null, CODES[Math.floor(rand() * CODES.length)]);
        change(cell, null, status);
        expect(shownRace(result.current.editableLeaderboard, raceId)).toEqual(
          before,
        );
        // A wrong code, then redress: the same as redress at once (A6.2).
        change(cell, null, 'RDG3');
        const atOnce = shownRace(result.current.editableLeaderboard, raceId);
        change(cell, null, status);
        change(cell, null, 'DSQ');
        change(cell, null, 'RDG3');
        expect(shownRace(result.current.editableLeaderboard, raceId)).toEqual(
          atOnce,
        );
        change(cell, null, status);
      }
      // Another correction, so the next boat meets ties and gaps.
      const edit = randomEdit(rand, result.current.editableLeaderboard);
      change(edit, edit.value, edit.status);
    }
    unmount();
    db.close();
  });

  it.each(SEEDS)('a saved DSQ taken back, seed %i', async (seed) => {
    const rand = prng(seed * 15551);
    const eventId = await scoredEvent(rand, {
      boats: 14,
      heats: 2,
      rounds: 1,
    });
    const editor = await openEditor(eventId);
    const { result } = editor;
    const save = async (boat, status) => {
      act(() => {
        result.current.handleRaceChange(boat, 0, null, status);
      });
      await settle();
      await act(async () => {
        await result.current.handleSave();
      });
      await waitFor(() => expect(result.current.editMode).toBe(false));
      await act(async () => {
        await result.current.toggleEditMode();
      });
    };
    const finishers = result.current.editableLeaderboard.filter(
      (row) => row.race_statuses[0] === 'FINISHED',
    );
    const row = finishers[Math.floor(rand() * finishers.length)];
    const before = savedRace(row.race_ids[0]);
    await save(row.boat_id, seed % 2 ? 'DSQ' : 'DNE');
    expect(savedRace(row.race_ids[0])).not.toEqual(before);
    await save(row.boat_id, 'FINISHED');
    expect(reportError).not.toHaveBeenCalled();
    expect(savedRace(row.race_ids[0])).toEqual(before);
    editor.unmount();
    db.close();
  });

  it('puts her back between the same boats after another correction', async () => {
    const eventId = await scoredEvent(() => 0.5, {
      boats: 8,
      heats: 1,
      rounds: 1,
    });
    const { result, unmount } = await openEditor(eventId);
    const byPlace = (rows) =>
      [...rows]
        .sort((x, y) => parseFloat(x.races[0]) - parseFloat(y.races[0]))
        .map((row) => row.boat_id);
    const order = byPlace(result.current.editableLeaderboard);
    const choose = (boat, status) =>
      act(() => {
        result.current.handleRaceChange(boat, 0, null, status);
      });
    choose(order[2], 'DSQ'); // meant for the boat in 7th
    choose(order[6], 'DSQ');
    choose(order[2], 'FINISHED');
    const race = shownRace(
      result.current.editableLeaderboard,
      result.current.editableLeaderboard[0].race_ids[0],
    );
    expect(order.map((boat) => race[boat].position)).toEqual([
      1, 2, 3, 4, 5, 6, 9, 7,
    ]);
    unmount();
    db.close();
  });
});

describe('a single correction scores the race as if it had been entered so', () => {
  const SEEDS = Array.from(
    { length: Number(process.env.EDIT_SEEDS || 30) },
    (_, i) => i + 1,
  );

  it.each(SEEDS)('seed %i', async (seed) => {
    const rand = prng(seed * 15485863);
    const eventId = await scoredEvent(rand, {
      boats: 8 + Math.floor(rand() * 16),
      heats: 2,
      rounds: 1,
    });
    const { result, unmount } = await openEditor(eventId);
    const rows = result.current.editableLeaderboard;

    // A boat that crossed the line, in a race with at least 3 such boats.
    const races = [...outcomesByRace.entries()].filter(
      ([, { outcome }]) => outcome.crossed.length >= 3,
    );
    if (races.length === 0) return;
    const [raceId, { outcome, sails }] =
      races[Math.floor(rand() * races.length)];
    const boatIdOf = new Map(
      rows.map((row) => [Number(row.boat_number), row.boat_id]),
    );
    const sail = outcome.crossed[Math.floor(rand() * outcome.crossed.length)];
    const entry = rows.find((row) => row.boat_id === boatIdOf.get(sail));
    const raceIndex = entry.race_ids.findIndex(
      (id) => String(id) === String(raceId),
    );

    // The corrected finish, as it would have been entered.
    const corrected = {
      ...outcome,
      crossed: [...outcome.crossed],
      penalty: new Map(outcome.penalty),
      tiedWithAbove: new Set(outcome.tiedWithAbove),
    };
    const kind = rand();
    let value = null;
    let status;
    if (kind < 0.6) {
      // Found later to have had no finishing place: OCS, BFD, DNF, DSQ…
      status = CODES[Math.floor(rand() * CODES.length)];
      corrected.crossed = corrected.crossed.filter((s) => s !== sail);
      corrected.penalty.set(sail, status);
      corrected.tiedWithAbove.delete(sail);
      // The boat below, if tied with her alone, is no longer tied; in a
      // larger dead heat she stays tied with the boat above her.
      const i = outcome.crossed.indexOf(sail);
      const below = outcome.crossed[i + 1];
      if (below != null && !outcome.tiedWithAbove.has(sail)) {
        corrected.tiedWithAbove.delete(below);
      }
    } else {
      // Moved to another place: the boats in between make room.
      const from = outcome.crossed.indexOf(sail);
      let to = Math.floor(rand() * outcome.crossed.length);
      if (to === from) to = (to + 1) % outcome.crossed.length;
      // Keep the check to clean, untied finishes.
      if (
        outcome.penalty.has(sail) ||
        outcome.tiedWithAbove.size > 0 ||
        [...outcome.penalty.keys()].some((s) => outcome.crossed.includes(s))
      ) {
        unmount();
        db.close();
        return;
      }
      status = 'FINISHED';
      value = String(to + 1);
      corrected.crossed.splice(from, 1);
      corrected.crossed.splice(to, 0, sail);
    }

    act(() => {
      result.current.handleRaceChange(entry.boat_id, raceIndex, value, status);
    });
    mockChoice.current = 'extra';
    await act(async () => {
      await result.current.handleSave();
    });

    const expected = oraclePoints(corrected, largestHeat(eventId), sails);
    const saved = savedRace(raceId);
    const savedPoints = Object.fromEntries(
      Object.entries(saved).map(([boatId, cell]) => [
        sailOf(Number(boatId)),
        cell.points,
      ]),
    );
    expect({ seed, sail, status, value, points: savedPoints }).toEqual({
      seed,
      sail,
      status,
      value,
      points: Object.fromEntries(expected),
    });
    unmount();
    db.close();
  });
});

describe('final series edits: Save writes exactly what the screen shows', () => {
  const SEEDS = Array.from(
    { length: Number(process.env.EDIT_SEEDS || 30) },
    (_, i) => i + 1,
  );

  it.each(SEEDS)('random corrections in the fleets, seed %i', async (seed) => {
    const rand = prng(seed * 7727);
    const eventId = await scoredEvent(rand, {
      boats: 8 + Math.floor(rand() * 16),
      heats: 2 + Math.floor(rand() * 2),
      rounds: 1 + Math.floor(rand() * 3),
    });
    await call('startFinalSeriesAtomic', eventId, false, false);
    const fleets = db
      .prepare(
        "SELECT heat_id, heat_name FROM Heats WHERE event_id = ? AND heat_type = 'Final'",
      )
      .all(eventId);
    for (const heat of fleets) {
      const races = 1 + Math.floor(rand() * 3);
      for (let r = 0; r < races; r += 1) {
        const heatSails = db
          .prepare(
            'SELECT b.sail_number FROM Heat_Boat hb JOIN Boats b ON b.boat_id = hb.boat_id WHERE hb.heat_id = ?',
          )
          .all(heat.heat_id)
          .map((row) => Number(row.sail_number));
        const outcome = randomOutcome(rand, heat.heat_name, heatSails);
        // eslint-disable-next-line no-await-in-loop
        await call('submitHeatRaceScoresAtomic', {
          heat_id: heat.heat_id,
          placeNumbers: payloadFor(outcome, heatSails),
        });
      }
    }

    const { result, unmount } = await openEditor(eventId);
    await waitFor(() => expect(result.current.finalSeriesStarted).toBe(true));
    await waitFor(() =>
      expect(
        result.current.editableLeaderboard.every((row) => row.races.length > 0),
      ).toBe(true),
    );
    if (!result.current.editMode) {
      await act(async () => {
        await result.current.toggleEditMode();
      });
    }

    const touched = new Set();
    const edits = 1 + Math.floor(rand() * 6);
    for (let k = 0; k < edits; k += 1) {
      const edit = randomEdit(rand, result.current.editableLeaderboard);
      touched.add(edit.raceId);
      act(() => {
        result.current.handleRaceChange(
          edit.entry.boat_id,
          edit.raceIndex,
          edit.value,
          edit.status,
        );
      });
      // eslint-disable-next-line no-await-in-loop
      await settle();
    }
    const shown = [...touched].map((raceId) => ({
      raceId,
      boats: shownRace(result.current.editableLeaderboard, raceId),
    }));
    const draft = result.current.editableLeaderboard.map(shownRow);
    await act(async () => {
      await result.current.handleSave();
    });
    expect(reportError).not.toHaveBeenCalled();
    await waitFor(() => expect(result.current.editMode).toBe(false));
    expectDraftSaved(seed, draft, result.current.leaderboard);
    shown.forEach(({ raceId, boats }) => {
      expect({ seed, raceId, race: savedRace(raceId) }).toEqual({
        seed,
        raceId,
        race: boats,
      });
    });
    unmount();
    db.close();
  });
});

describe('qualifying results corrected after the Final Series has started', () => {
  const SEEDS = Array.from(
    { length: Number(process.env.EDIT_SEEDS || 15) },
    (_, i) => i + 1,
  );
  const fleetsOf = (eventId) =>
    db
      .prepare(
        "SELECT h.heat_name, hb.boat_id FROM Heat_Boat hb JOIN Heats h ON h.heat_id = hb.heat_id WHERE h.event_id = ? AND h.heat_type = 'Final' ORDER BY 1, 2",
      )
      .all(eventId)
      .map((row) => `${row.heat_name}:${row.boat_id}`);

  it.each(SEEDS)('random corrections, seed %i', async (seed) => {
    const rand = prng(seed * 6007);
    const eventId = await scoredEvent(rand, {
      boats: 8 + Math.floor(rand() * 16),
      heats: 2 + Math.floor(rand() * 2),
      rounds: 1 + Math.floor(rand() * 3),
    });
    await call('startFinalSeriesAtomic', eventId, false, false);
    // Half of the events have sailed a final race, half have not yet.
    if (seed % 2 === 0) {
      const heats = db
        .prepare(
          "SELECT heat_id, heat_name FROM Heats WHERE event_id = ? AND heat_type = 'Final'",
        )
        .all(eventId);
      for (const heat of heats) {
        const heatSails = db
          .prepare(
            'SELECT b.sail_number FROM Heat_Boat hb JOIN Boats b ON b.boat_id = hb.boat_id WHERE hb.heat_id = ?',
          )
          .all(heat.heat_id)
          .map((row) => Number(row.sail_number));
        const outcome = randomOutcome(rand, heat.heat_name, heatSails);
        // eslint-disable-next-line no-await-in-loop
        await call('submitHeatRaceScoresAtomic', {
          heat_id: heat.heat_id,
          placeNumbers: payloadFor(outcome, heatSails),
        });
      }
    }
    const fleetsBefore = fleetsOf(eventId);

    const { result, unmount } = renderHook(() => useLeaderboard(eventId));
    await waitFor(() => expect(result.current.loading).toBe(false));
    await waitFor(() => expect(result.current.finalSeriesStarted).toBe(true));
    await act(async () => {
      await result.current.toggleEditMode('qualifying');
    });
    expect(result.current.editingQualifying).toBe(true);
    // The qualifying races, not the final ones.
    expect(result.current.editableLeaderboard.map((row) => row.races)).toEqual(
      result.current.eventLeaderboard.map((row) => row.races),
    );
    expect(result.current.hasUnsavedChanges).toBe(false);

    const touched = new Set();
    const edits = 1 + Math.floor(rand() * 4);
    for (let k = 0; k < edits; k += 1) {
      const edit = randomEdit(rand, result.current.editableLeaderboard);
      touched.add(edit.raceId);
      act(() => {
        result.current.handleRaceChange(
          edit.entry.boat_id,
          edit.raceIndex,
          edit.value,
          edit.status,
        );
      });
      // eslint-disable-next-line no-await-in-loop
      await settle();
    }
    const shown = [...touched].map((raceId) => ({
      raceId,
      boats: shownRace(result.current.editableLeaderboard, raceId),
    }));
    const draft = result.current.editableLeaderboard.map(shownRow);
    await act(async () => {
      await result.current.handleSave();
    });
    expect(reportError).not.toHaveBeenCalled();
    expect(reportWarning).not.toHaveBeenCalled();
    await waitFor(() => expect(result.current.editMode).toBe(false));
    expectDraftSaved(seed, draft, result.current.eventLeaderboard);
    shown.forEach(({ raceId, boats }) => {
      expect({ seed, raceId, race: savedRace(raceId) }).toEqual({
        seed,
        raceId,
        race: boats,
      });
    });
    // SHRS 4.1: the fleets are made once.
    expect(fleetsOf(eventId)).toEqual(fleetsBefore);

    // The next plain edit is of the final races again.
    await act(async () => {
      await result.current.toggleEditMode();
    });
    expect(result.current.editingQualifying).toBe(false);
    unmount();
    db.close();
  });
});

describe('SHRS 3.1.5: the edit screen tells the main process which cells were typed', () => {
  it.each([1, 2, 3, 4, 5])(
    'a typed DSQ of the winner does not change the next round, seed %i',
    async (seed) => {
      const rand = prng(seed * 7919);
      const eventId = await scoredEvent(rand, {
        boats: 8,
        heats: 2,
        rounds: 1,
      });
      const { result, unmount } = await openEditor(eventId);
      const rows = result.current.editableLeaderboard;

      // A race whose winner crossed the line and whose heat has other finishers
      // behind her, who the DSQ then promotes (RRS A6.1).
      const raceId = [...outcomesByRace.entries()].find(
        ([id]) =>
          Object.values(savedRace(id)).filter(
            (cell) => cell.status === 'FINISHED',
          ).length >= 3,
      )?.[0];
      expect(raceId).toBeDefined();
      const before = savedRace(raceId);
      const winner = Number(
        Object.keys(before).find((boat) => before[boat].position === 1),
      );
      const entry = rows.find((row) => row.boat_id === winner);
      const raceIndex = entry.race_ids.findIndex(
        (id) => String(id) === String(raceId),
      );

      act(() => {
        result.current.handleRaceChange(winner, raceIndex, null, 'DSQ');
      });
      mockChoice.current = 'extra';
      await act(async () => {
        await result.current.handleSave();
      });
      expect(reportError).not.toHaveBeenCalled();

      const after = savedRace(raceId);
      const promoted = Object.keys(before).filter(
        (boat) => after[boat].position !== before[boat].position,
      );
      expect(promoted.length).toBeGreaterThanOrEqual(2);

      // The DSQ is the protest committee's (it was typed): it must not
      // change the next round's heats (SHRS 3.1(5)). The heats move from
      // the order before it: the winner stays in her heat as 1st, the boat
      // that was 2nd (now 1st in the results) goes to the other heat.
      // The boat on the next place alone behind her (a tie there would put
      // the movement table's 2nd by sail number).
      const behind = Object.keys(before)
        .filter((boat) => before[boat].status === 'FINISHED')
        .map((boat) => [Number(boat), before[boat].position])
        .filter(([, position]) => position > 1)
        .sort((a, b) => a[1] - b[1]);
      const [second, secondPlace] = behind[0];
      if (behind[1]?.[1] === secondPlace || secondPlace !== 2) return;
      const heatOf = (boat, round) =>
        db
          .prepare(
            `SELECT h.heat_name FROM Heat_Boat hb JOIN Heats h ON h.heat_id = hb.heat_id
             WHERE hb.boat_id = ? AND h.heat_name GLOB ?`,
          )
          .get(boat, `Heat [A-Z]${round}`).heat_name;
      await call('createNewHeatsBasedOnLeaderboard', eventId);
      const letter = (name) => name.replace(/^Heat ([A-Z])\d+$/, '$1');
      expect(letter(heatOf(winner, 2))).toBe(letter(heatOf(winner, 1)));
      expect(letter(heatOf(second, 2))).not.toBe(letter(heatOf(second, 1)));
      unmount();
      db.close();
    },
  );
});

// ── Review part 3: the committee's edits, every code, a late entry ──────────

/** The refusals the library's preview gave since the last call. */
const refusals = () => {
  const reasons = reportWarning.mock.calls
    .filter(([, title]) => title === 'This change cannot be saved')
    .map(([reason]) => reason);
  reportWarning.mockClear();
  return reasons;
};

/**
 * One random edit made the way the edit screen makes it (ScoreCell): a place
 * or points typed, any code or penalty chosen, redress (RDG1, RDG3, and RDG2
 * through its race picker) and DPI. `noHeat(entry, raceIndex)` says the cell
 * is the DNC of a boat that had no heat in that race, where only redress may
 * be given (parity R12).
 */
async function richEdit(rand, result, noHeat = () => false, previewed = true) {
  const rows = result.current.editableLeaderboard.filter(
    (row) => row.races.length > 0,
  );
  const entry = rows[Math.floor(rand() * rows.length)];
  const raceIndex = Math.floor(rand() * entry.races.length);
  const raceId = String(entry.race_ids[raceIndex]);
  const boatsInRace = rows.filter(
    (row) => String(row.race_ids[raceIndex]) === raceId,
  ).length;
  const status = entry.race_statuses[raceIndex] || 'FINISHED';
  const pick = (list) => list[Math.floor(rand() * list.length)];
  const change = (value, newStatus) =>
    act(() => {
      result.current.handleRaceChange(
        entry.boat_id,
        raceIndex,
        value,
        newStatus,
      );
    });
  const points = () => String((1 + Math.floor(rand() * 150)) / 10);
  const rdg2 = () => {
    const others = entry.races.map((_, i) => i).filter((i) => i !== raceIndex);
    if (others.length === 0) return change(null, 'RDG1');
    const chosen = others.filter(() => rand() < 0.5);
    if (chosen.length === 0) chosen.push(pick(others));
    act(() => {
      result.current.setRdg2Picker({
        boatId: entry.boat_id,
        raceIndex,
        selectedIndices: new Set(chosen),
        anchorRect: null,
      });
    });
    return act(() => {
      result.current.confirmRdg2();
    });
  };

  const r = rand();
  let did;
  if (noHeat(entry, raceIndex)) {
    if (r < 0.3) did = ['RDG1', change(null, 'RDG1')];
    else if (r < 0.6) did = ['RDG2', rdg2()];
    else if (r < 0.9) {
      change(null, 'RDG3');
      did = ['RDG3 typed', change(points(), 'RDG3')];
    } else did = ['DNC', change(null, 'DNC')];
  } else if (r < 0.3) {
    // Typed into the number field: points for RDG3 / DPI, a place for a
    // finish or ZFP / SCP / T1; a locked cell (a code, RDG1/2) takes a code.
    if (status === 'RDG3' || status === 'DPI') {
      did = [`${status} typed`, change(points(), status)];
    } else if (status === 'FINISHED' || PENALTY_CODES.includes(status)) {
      did = [
        'place',
        change(String(1 + Math.floor(rand() * boatsInRace)), status),
      ];
    } else did = ['code', change(null, pick(NO_PLACE_CODES))];
  } else if (r < 0.5) did = ['code', change(null, pick(NO_PLACE_CODES))];
  else if (r < 0.6) did = ['penalty', change(null, pick(PENALTY_CODES))];
  else if (r < 0.7) did = ['finish', change(null, 'FINISHED')];
  else if (r < 0.85) {
    const code = pick(['RDG3', 'DPI']);
    change(null, code);
    did = [`${code} typed`, change(points(), code)];
  } else if (r < 0.93) did = ['RDG1', change(null, 'RDG1')];
  else did = ['RDG2', rdg2()];
  if (previewed) await settle();
  return { kind: did[0], entry, raceIndex, status, raceId };
}

/**
 * Random edits; a change the rules refuse is thrown away with the whole
 * draft (Cancel Editing), as the race officer would. Returns the refusals.
 */
async function editAndSave(seed, rand, result, noHeat) {
  reportWarning.mockClear();
  reportError.mockClear();
  const refused = [];
  const edits = 2 + Math.floor(rand() * 7);
  for (let k = 0; k < edits; k += 1) {
    // eslint-disable-next-line no-await-in-loop
    const edit = await richEdit(rand, result, noHeat);
    const reasons = refusals();
    if (reasons.length > 0) {
      refused.push({ kind: edit.kind, was: edit.status, reasons });
      // eslint-disable-next-line no-await-in-loop
      await act(async () => {
        await result.current.toggleEditMode();
      });
      // eslint-disable-next-line no-await-in-loop
      await act(async () => {
        await result.current.toggleEditMode();
      });
    }
  }
  const draft = result.current.editableLeaderboard.map(shownRow);
  await act(async () => {
    await result.current.handleSave();
  });
  expect({ seed, errors: reportError.mock.calls }).toEqual({
    seed,
    errors: [],
  });
  await waitFor(() => expect(result.current.editMode).toBe(false));
  expectDraftSaved(seed, draft, result.current.leaderboard);
  return refused;
}

describe('redress, DPI, every code, a late entry: the draft is the leaderboard Save gives', () => {
  const SEEDS = Array.from(
    { length: Number(process.env.EDIT_SEEDS || 30) },
    (_, i) => i + 1,
  );

  it.each(SEEDS)('qualifying, seed %i', async (seed) => {
    const rand = prng(seed * 31337);
    const eventId = await scoredEvent(rand, {
      boats: 8 + Math.floor(rand() * 12),
      heats: 2 + Math.floor(rand() * 2),
      rounds: 2 + Math.floor(rand() * 3),
      lateEntry: true,
    });
    const { result, unmount } = await openEditor(eventId);
    const late = result.current.editableLeaderboard.find(
      (row) => Number(row.boat_number) === LATE_SAIL,
    );
    expect(late.race_statuses[0]).toBe('DNC');
    const refused = await editAndSave(
      seed,
      rand,
      result,
      (entry, raceIndex) => entry.boat_id === late.boat_id && raceIndex === 0,
    );
    expect({ seed, refused }).toEqual({ seed, refused: [] });

    // A second Save of the same screen changes nothing.
    await act(async () => {
      await result.current.toggleEditMode();
    });
    const before = result.current.leaderboard.map(shownRow);
    await act(async () => {
      await result.current.handleSave();
    });
    expect(result.current.leaderboard.map(shownRow)).toEqual(before);

    // A later session, on top of the committee's decisions saved above.
    await act(async () => {
      await result.current.toggleEditMode();
    });
    expect(result.current.editMode).toBe(true);
    const refusedLater = await editAndSave(
      seed,
      rand,
      result,
      (entry, raceIndex) => entry.boat_id === late.boat_id && raceIndex === 0,
    );
    expect({ seed, refusedLater }).toEqual({ seed, refusedLater: [] });
    unmount();
    db.close();
  });

  it.each(SEEDS)('final fleets, seed %i', async (seed) => {
    const rand = prng(seed * 27449);
    const eventId = await scoredEvent(rand, {
      boats: 8 + Math.floor(rand() * 12),
      heats: 2 + Math.floor(rand() * 2),
      rounds: 2 + Math.floor(rand() * 2),
    });
    await call('startFinalSeriesAtomic', eventId, false, false);
    const fleets = db
      .prepare(
        "SELECT heat_id, heat_name FROM Heats WHERE event_id = ? AND heat_type = 'Final'",
      )
      .all(eventId);
    for (const [index, heat] of fleets.entries()) {
      // Gold always races; another fleet may not have raced yet (R10).
      const races =
        index === 0 ? 1 + Math.floor(rand() * 4) : Math.floor(rand() * 5);
      for (let r = 0; r < races; r += 1) {
        const heatSails = db
          .prepare(
            'SELECT b.sail_number FROM Heat_Boat hb JOIN Boats b ON b.boat_id = hb.boat_id WHERE hb.heat_id = ?',
          )
          .all(heat.heat_id)
          .map((row) => Number(row.sail_number));
        // eslint-disable-next-line no-await-in-loop
        await call('submitHeatRaceScoresAtomic', {
          heat_id: heat.heat_id,
          placeNumbers: payloadFor(
            randomOutcome(rand, heat.heat_name, heatSails),
            heatSails,
          ),
        });
      }
    }
    const { result, unmount } = await openEditor(eventId);
    await waitFor(() => expect(result.current.finalSeriesStarted).toBe(true));
    await waitFor(() =>
      expect(
        result.current.leaderboard.some((row) => row.races.length > 0),
      ).toBe(true),
    );
    if (!result.current.editMode) {
      await act(async () => {
        await result.current.toggleEditMode();
      });
    }
    const refused = await editAndSave(seed, rand, result);
    expect({ seed, refused }).toEqual({ seed, refused: [] });

    // A later session, on top of the committee's decisions saved above.
    await act(async () => {
      await result.current.toggleEditMode();
    });
    expect(result.current.editMode).toBe(true);
    const refusedLater = await editAndSave(seed, rand, result);
    expect({ seed, refusedLater }).toEqual({ seed, refusedLater: [] });
    unmount();
    db.close();
  });
});

describe('Save pressed before the preview answers: the races shown are the races saved', () => {
  const SEEDS = Array.from(
    { length: Number(process.env.EDIT_SEEDS || 30) },
    (_, i) => i + 1,
  );
  // RDG1 / RDG2 are averages the library works out: until its preview
  // answers, the cell shows the points from before (by design), so only
  // the code and the kept place are compared there.
  const average = (status) => status === 'RDG1' || status === 'RDG2';
  const comparable = (race) =>
    Object.fromEntries(
      Object.entries(race).map(([boat, cell]) => [
        boat,
        average(cell.status) ? { status: cell.status, held: cell.held } : cell,
      ]),
    );
  const heldOf = (value) =>
    value == null || value === '' ? null : Number(value);
  const shownWithHeld = (rows, raceId) => {
    const shown = shownRace(rows, raceId);
    rows.forEach((entry) => {
      const i = (entry.race_ids || []).findIndex(
        (id) => String(id) === String(raceId),
      );
      if (i === -1) return;
      shown[entry.boat_id].held = heldOf(entry.race_held_places?.[i]);
    });
    return shown;
  };
  const savedWithHeld = (raceId) => {
    const saved = savedRace(raceId);
    db.prepare('SELECT boat_id, held_place FROM Scores WHERE race_id = ?')
      .all(raceId)
      .forEach((row) => {
        saved[row.boat_id].held = heldOf(row.held_place);
      });
    return saved;
  };

  it.each(SEEDS)('seed %i', async (seed) => {
    const rand = prng(seed * 48611);
    const eventId = await scoredEvent(rand, {
      boats: 8 + Math.floor(rand() * 12),
      heats: 2 + Math.floor(rand() * 2),
      rounds: 2 + Math.floor(rand() * 2),
      lateEntry: true,
    });
    const { result, unmount } = await openEditor(eventId);
    const late = result.current.editableLeaderboard.find(
      (row) => Number(row.boat_number) === LATE_SAIL,
    );
    reportError.mockClear();
    const touched = new Set();
    const edits = 1 + Math.floor(rand() * 6);
    for (let k = 0; k < edits; k += 1) {
      // eslint-disable-next-line no-await-in-loop
      const edit = await richEdit(
        rand,
        result,
        (entry, raceIndex) => entry.boat_id === late.boat_id && raceIndex === 0,
        false,
      );
      touched.add(edit.raceId);
    }
    const shown = [...touched].map((raceId) => ({
      raceId,
      boats: shownWithHeld(result.current.editableLeaderboard, raceId),
    }));
    await act(async () => {
      await result.current.handleSave();
    });
    expect({ seed, errors: reportError.mock.calls }).toEqual({
      seed,
      errors: [],
    });
    shown.forEach(({ raceId, boats }) => {
      expect({
        seed,
        raceId,
        race: comparable(savedWithHeld(raceId)),
      }).toEqual({ seed, raceId, race: comparable(boats) });
    });
    unmount();
    db.close();
  });
});

// ── Review part 3: targeted cases ───────────────────────────────────────────

/**
 * Six boats in two heats, every heat finishing in sail order; a seventh
 * boat (sail 7) enters after round 1 and sails from round 2 on.
 */
async function eventWithLateEntry(rounds) {
  db = openDb();
  const event = realEvent(db, call);
  const eventId = await event.createEvent('Late entry');
  await event.enterBoats(eventId, [10, 13, 16, 19, 22, 25]);
  await call('createInitialHeatsAtomic', eventId, 2);
  for (let round = 1; round <= rounds; round += 1) {
    await event.scoreHeat(eventId, `Heat A${round}`);
    await event.scoreHeat(eventId, `Heat B${round}`);
    if (round < rounds) {
      await call('createNewHeatsBasedOnLeaderboard', eventId);
      if (round === 1) {
        await event.enterBoats(eventId, [LATE_SAIL]);
        await call(
          'insertHeatBoat',
          event.heatId(eventId, 'Heat A2'),
          db
            .prepare('SELECT boat_id FROM Boats WHERE sail_number = ?')
            .get(LATE_SAIL).boat_id,
        );
      }
    }
  }
  return eventId;
}

describe('RDG2 from the race picker (RRS A9)', () => {
  // Review part 3, F1 (part 1, F2): the picker offers the column of a
  // round in which the boat had no heat, and the legend says it is
  // averaged. The library used to leave it out without a word. RRS A9
  // averages her points in the races chosen, and her DNC is her score in
  // that race (A2.2, A5; E1.2(c): a race is all the heats of its round).
  it('averages a chosen race in which the boat had no heat (her DNC)', async () => {
    const eventId = await eventWithLateEntry(3);
    const { result, unmount } = await openEditor(eventId);
    const late = () =>
      result.current.editableLeaderboard.find(
        (row) => Number(row.boat_number) === LATE_SAIL,
      );
    // Round 1: no heat, DNC. The picker offers that column like any other.
    expect(late().race_statuses).toEqual(['DNC', 'FINISHED', 'FINISHED']);
    const dnc = Number(late().race_points[0]);
    const second = Number(late().race_points[1]);

    act(() => {
      result.current.setRdg2Picker({
        boatId: late().boat_id,
        raceIndex: 2,
        selectedIndices: new Set([0, 1]),
        anchorRect: null,
      });
    });
    act(() => {
      result.current.confirmRdg2();
    });
    await settle();

    // The legend on screen says Q1 and Q2 are averaged.
    expect(result.current.rdgMeta[`${late().boat_id}-2`]).toEqual({
      type: 'RDG2',
      selectedRaceLabels: ['Q1', 'Q2'],
    });
    expect(late().race_statuses[2]).toBe('RDG2');
    expect(Number(late().race_points[2])).toBe(tenth((dnc + second) / 2));
    unmount();
    db.close();
  });
});

describe('taking redress away again', () => {
  it.each(['RDG3', 'DPI'])(
    '"Finish" after %s gives the race back as it was sailed (RRS A6.2: redress moved no boat)',
    async (code) => {
      const eventId = await eventWithLateEntry(1);
      const { result, unmount } = await openEditor(eventId);
      // The boat that finished 2nd of 3 in her heat.
      const row = () =>
        result.current.editableLeaderboard.find(
          (entry) => entry.races[0] === '2',
        );
      const boatId = row().boat_id;
      const raceId = row().race_ids[0];
      const asSailed = savedRace(raceId);
      expect(asSailed[boatId]).toEqual({
        position: 2,
        status: 'FINISHED',
        points: 2,
      });

      // The committee gives her 1 point (she keeps her 2nd place, A6.2).
      const hers = () =>
        result.current.editableLeaderboard.find(
          (entry) => entry.boat_id === boatId,
        );
      act(() => {
        result.current.handleRaceChange(boatId, 0, null, code);
      });
      act(() => {
        result.current.handleRaceChange(boatId, 0, '1', code);
      });
      await settle();
      await act(async () => {
        await result.current.handleSave();
      });
      await waitFor(() => expect(result.current.editMode).toBe(false));
      expect(savedRace(raceId)[boatId]).toEqual({
        position: 1,
        status: code,
        points: 1,
      });
      expect(hers().race_held_places[0]).toBe('2');

      // The decision is taken back: the race officer picks "Finish" for the
      // cell and types nothing.
      await act(async () => {
        await result.current.toggleEditMode();
      });
      act(() => {
        result.current.handleRaceChange(boatId, 0, null, 'FINISHED');
      });
      // At once on screen, before the library's preview answers.
      expect(hers().races[0]).toBe('2');
      await settle();
      await act(async () => {
        await result.current.handleSave();
      });
      await waitFor(() => expect(result.current.editMode).toBe(false));
      expect(savedRace(raceId)).toEqual(asSailed);
      unmount();
      db.close();
    },
  );
});

describe('redress given and taken away again, random races (dead heats, penalties, codes)', () => {
  const SEEDS = Array.from(
    { length: Number(process.env.EDIT_SEEDS || 30) },
    (_, i) => i + 1,
  );
  it.each(SEEDS)(
    'the race is stored as it was sailed, seed %i',
    async (seed) => {
      const rand = prng(seed * 92821);
      const eventId = await scoredEvent(rand, {
        boats: 8 + Math.floor(rand() * 12),
        heats: 2,
        rounds: 1 + Math.floor(rand() * 2),
      });
      const { result, unmount } = await openEditor(eventId);
      // A boat that finished without a penalty, in a dead heat when there is one.
      const tiedPoints = (row, i) =>
        Number(row.race_points[i]) !==
        Number(row.races[i].replace(/[()]/g, ''));
      const candidates = result.current.editableLeaderboard.flatMap((row) =>
        row.race_statuses.flatMap((status, i) =>
          status === 'FINISHED' ? [{ row, i, tied: tiedPoints(row, i) }] : [],
        ),
      );
      const tied = candidates.filter((c) => c.tied);
      const pool = tied.length > 0 && rand() < 0.7 ? tied : candidates;
      const { row, i } = pool[Math.floor(rand() * pool.length)];
      const boatId = row.boat_id;
      const raceId = row.race_ids[i];
      const asSailed = savedRace(raceId);
      const code = rand() < 0.5 ? 'RDG3' : 'DPI';
      const points = String((1 + Math.floor(rand() * 150)) / 10);

      act(() => {
        result.current.handleRaceChange(boatId, i, null, code);
      });
      act(() => {
        result.current.handleRaceChange(boatId, i, points, code);
      });
      await settle();
      await act(async () => {
        await result.current.handleSave();
      });
      await waitFor(() => expect(result.current.editMode).toBe(false));
      // RRS A6.2: only her score changed.
      const redressed = savedRace(raceId);
      expect({ seed, race: { ...redressed, [boatId]: null } }).toEqual({
        seed,
        race: { ...asSailed, [boatId]: null },
      });
      expect(redressed[boatId].status).toBe(code);

      await act(async () => {
        await result.current.toggleEditMode();
      });
      act(() => {
        result.current.handleRaceChange(boatId, i, null, 'FINISHED');
      });
      // On screen at once, before the library's preview answers.
      expect({
        seed,
        race: shownRace(result.current.editableLeaderboard, raceId),
      }).toEqual({ seed, race: asSailed });
      await settle();
      await act(async () => {
        await result.current.handleSave();
      });
      await waitFor(() => expect(result.current.editMode).toBe(false));
      expect({ seed, race: savedRace(raceId) }).toEqual({
        seed,
        race: asSailed,
      });
      // Only the committee's decision went: the race office's sheet was not
      // corrected (SHRS 3.1(5)).
      const decisions = db
        .prepare('SELECT body FROM Decisions WHERE event_id = ? ORDER BY seq')
        .all(eventId)
        .map((d) => JSON.parse(d.body).type);
      expect({ seed, corrected: decisions.includes('raceCorrected') }).toEqual({
        seed,
        corrected: false,
      });
      unmount();
      db.close();
    },
  );
});

describe('the results sheet of the Final Series on its own', () => {
  it.each([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])(
    'ranks each fleet as the library ranks its final series, seed %i',
    async (seed) => {
      const rand = prng(seed * 60013);
      const eventId = await scoredEvent(rand, {
        boats: 10 + Math.floor(rand() * 10),
        heats: 2,
        rounds: 3,
      });
      await call('startFinalSeriesAtomic', eventId, false, false);
      const fleets = db
        .prepare(
          "SELECT heat_id, heat_name FROM Heats WHERE event_id = ? AND heat_type = 'Final'",
        )
        .all(eventId);
      for (const heat of fleets) {
        for (let r = 0; r < 2; r += 1) {
          const heatSails = db
            .prepare(
              'SELECT b.sail_number FROM Heat_Boat hb JOIN Boats b ON b.boat_id = hb.boat_id WHERE hb.heat_id = ?',
            )
            .all(heat.heat_id)
            .map((row) => Number(row.sail_number));
          // eslint-disable-next-line no-await-in-loop
          await call('submitHeatRaceScoresAtomic', {
            heat_id: heat.heat_id,
            placeNumbers: payloadFor(
              randomOutcome(rand, heat.heat_name, heatSails),
              heatSails,
            ),
          });
        }
      }
      const { result, unmount } = renderHook(() => useLeaderboard(eventId));
      await waitFor(() => expect(result.current.finalSeriesStarted).toBe(true));
      await waitFor(() =>
        expect(result.current.leaderboard.length).toBeGreaterThan(0),
      );

      const model = buildResultsModel(
        {
          finalSeriesStarted: true,
          leaderboard: result.current.leaderboard,
          eventLeaderboard: result.current.eventLeaderboard,
          clubs: {},
        },
        { ...DEFAULT_RESULTS_OPTIONS, series: 'final' },
      );
      // The library's final standings: each boat's place in her fleet and
      // her final series points.
      const library = new Map(
        (await call('readFinalLeaderboard', eventId)).map((row) => [
          `${row.placement_group} ${row.boat_number}`,
          { rank: row.place, net: row.total_points_final },
        ]),
      );
      let differsFromOverall = false;
      model.sections.forEach((section) => {
        section.rows.forEach((row, index) => {
          expect({
            seed,
            fleet: section.fleet,
            sail: row.sail,
            rank: row.rank,
            net: row.net,
          }).toEqual({
            seed,
            fleet: section.fleet,
            sail: row.sail,
            ...library.get(`${section.fleet} ${row.sail}`),
          });
          // Printed in the order of the ranks.
          if (index > 0) {
            expect(row.rank).toBeGreaterThanOrEqual(
              section.rows[index - 1].rank,
            );
          }
        });
        const screenOrder = result.current.leaderboard
          .filter((entry) => entry.placement_group === section.fleet)
          .map((entry) => String(entry.boat_number));
        if (screenOrder.join() !== section.rows.map((r) => r.sail).join()) {
          differsFromOverall = true;
        }
      });
      // The case under test: the final series alone orders some fleet
      // differently from the overall standings.
      expect(differsFromOverall).toBe(true);
      unmount();
      db.close();
    },
  );
});

describe('the results sheet after the fleet split, before any final race (SHRS 1.5)', () => {
  it.each([1, 2, 3, 4, 5])(
    'ranks every boat by her qualifying place, shared places shared, seed %i',
    async (seed) => {
      const rand = prng(seed * 15731);
      const eventId = await scoredEvent(rand, {
        boats: 10 + Math.floor(rand() * 10),
        heats: 2,
        rounds: 2,
      });
      await call('startFinalSeriesAtomic', eventId, false, false);
      const { result, unmount } = renderHook(() => useLeaderboard(eventId));
      await waitFor(() => expect(result.current.finalSeriesStarted).toBe(true));
      await waitFor(() =>
        expect(result.current.leaderboard.length).toBeGreaterThan(0),
      );
      const qualifying = new Map(
        (await call('readLeaderboard', eventId)).map((row) => [
          String(row.boat_number),
          { rank: row.place, net: row.total_points_event },
        ]),
      );
      const model = buildResultsModel(
        {
          finalSeriesStarted: true,
          leaderboard: result.current.leaderboard,
          eventLeaderboard: result.current.eventLeaderboard,
          clubs: {},
        },
        DEFAULT_RESULTS_OPTIONS,
      );
      expect(model.sections.map((section) => section.fleet)).toEqual([
        'Gold',
        'Silver',
      ]);
      model.sections.forEach((section) => {
        expect({
          seed,
          fleet: section.fleet,
          rows: section.rows.map(({ sail, rank, net }) => ({
            sail,
            rank,
            net,
          })),
        }).toEqual({
          seed,
          fleet: section.fleet,
          rows: section.rows.map(({ sail }) => ({
            sail,
            ...qualifying.get(sail),
          })),
        });
      });
      unmount();
      db.close();
    },
  );
});

describe('a place typed wrongly and typed back, in a dead heat', () => {
  const SEEDS = Array.from(
    { length: Number(process.env.EDIT_SEEDS || 30) },
    (_, i) => i + 1,
  );
  // The cell applies each valid keystroke. Typing 4 by mistake over a 3 and
  // then 3 again (or "10" as "1", "0" over a 10) must leave the race as it
  // was: the boat she finished level with still shares the place (RRS A7).
  it.each(SEEDS)('changes nothing, seed %i', async (seed) => {
    const rand = prng(seed * 35317);
    let eventId;
    let hook;
    let tied = [];
    // Events until one has a dead heat.
    for (let attempt = 0; attempt < 20 && tied.length === 0; attempt += 1) {
      if (hook) {
        hook.unmount();
        db.close();
      }
      // eslint-disable-next-line no-await-in-loop
      eventId = await scoredEvent(rand, {
        boats: 12 + Math.floor(rand() * 12),
        heats: 2,
        rounds: 2,
      });
      // eslint-disable-next-line no-await-in-loop
      hook = await openEditor(eventId);
      tied = hook.result.current.editableLeaderboard.flatMap((row) =>
        row.race_statuses.flatMap((status, i) =>
          status === 'FINISHED' &&
          Number(row.race_points[i]) !==
            Number(row.races[i].replace(/[()]/g, ''))
            ? [{ row, i }]
            : [],
        ),
      );
    }
    expect(tied.length).toBeGreaterThan(0);
    const { result, unmount } = hook;
    const { row, i } = tied[Math.floor(rand() * tied.length)];
    const raceId = row.race_ids[i];
    const own = Number(row.races[i].replace(/[()]/g, ''));
    const boats = Object.keys(savedRace(raceId)).length;
    const asSailed = savedRace(raceId);
    const before = result.current.editableLeaderboard.map(shownRow);
    let wrong = 1 + Math.floor(rand() * boats);
    if (wrong === own) wrong = (own % boats) + 1;

    reportError.mockClear();
    act(() => {
      result.current.handleRaceChange(
        row.boat_id,
        i,
        String(wrong),
        'FINISHED',
      );
    });
    if (rand() < 0.5) await settle();
    act(() => {
      result.current.handleRaceChange(row.boat_id, i, String(own), 'FINISHED');
    });
    await settle();

    expect({
      seed,
      wrong,
      race: shownRace(result.current.editableLeaderboard, raceId),
    }).toEqual({ seed, wrong, race: asSailed });
    expect(result.current.editableLeaderboard.map(shownRow)).toEqual(before);
    expect(result.current.hasUnsavedChanges).toBe(false);
    await act(async () => {
      await result.current.handleSave();
    });
    expect(reportError).not.toHaveBeenCalled();
    expect({ seed, race: savedRace(raceId) }).toEqual({ seed, race: asSailed });
    unmount();
    db.close();
  });
});
