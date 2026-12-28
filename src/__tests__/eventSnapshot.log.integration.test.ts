/** @jest-environment node */
/**
 * The backup file carries the event's decision log (schemaVersion 3). An
 * event is built through the real handlers (a tie, a race-office
 * correction, a committee DSQ, RDG2 on chosen races, a late entry, the
 * Final Series and a final race), saved to a file through the real export,
 * and then:
 * - restored into the same event after further changes: the log is the
 *   file's, the standings those of the file, one action in the history that
 *   can be gone back from, nothing converted;
 * - imported as a new event on another computer: the same standings by sail
 *   number, the log the original with the boats renamed;
 * - imported with its history: every step of it, and the event at each;
 * - refused in words, changing nothing, when the library refuses its log.
 * A version 2 file (no log) still restores and imports from its tables.
 * Real migrations, real handlers, the real journal, real SQLite.
 */
import fs from 'fs';
import os from 'os';
import path from 'path';
import { dialog } from 'electron';
import {
  applyRaceColumnEdit,
  boatsNamed,
  renameBoats,
  type Decision,
} from 'regatta-core';
import { IN_NO_HEAT, call, mockDbHolder, openDb } from './helpers/mainProcess';
import { setCallObserver } from '../main/ipcHandlers/handle';
import { journalObserver } from '../main/functions/changeJournal';
import { loadLog } from '../main/functions/decisionStore';
import {
  FROM_FILE_NOTE,
  restoreEventSnapshot,
} from '../main/functions/eventSnapshot';
import convertEventsAtStartup from '../main/functions/startupConversion';
import type {
  EventSnapshotFile,
  SnapshotHistory,
} from '../shared/eventSnapshot';
import { actionTitle, type HistoryAction } from '../shared/history/describe';

jest.mock('electron', () =>
  jest.requireActual('./helpers/mainProcess').electronMock(),
);

jest.mock('../main/database/DBManager', () =>
  jest.requireActual('./helpers/mainProcess').dbManagerMock(),
);

let db: any;
let dir: string;

const freshDb = () => {
  db = openDb();
};

beforeAll(() => {
  jest.spyOn(console, 'log').mockImplementation(() => {});
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  jest.spyOn(console, 'error').mockImplementation(() => {});
  require('../main/ipcHandlers/SailorHandler');
  require('../main/ipcHandlers/EventHandler');
  require('../main/ipcHandlers/HeatRaceHandler');
  setCallObserver(journalObserver);
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'event-snapshot-'));
});
afterAll(() => {
  setCallObserver(null);
  fs.rmSync(dir, { recursive: true, force: true });
  jest.restoreAllMocks();
});
afterEach(() => {
  db?.close();
  mockDbHolder.current = null;
});

const one = (sql: string, ...args: unknown[]) => db.prepare(sql).get(...args);
const all = (sql: string, ...args: unknown[]) =>
  db.prepare(sql).all(...args) as any[];

const heatId = (eventId: number, name: string): number =>
  one(
    'SELECT heat_id FROM Heats WHERE event_id = ? AND heat_name = ?',
    eventId,
    name,
  ).heat_id;
const boatOf = (sail: number): number =>
  one('SELECT boat_id FROM Boats WHERE sail_number = ?', sail).boat_id;
const sailsIn = (heat: number): number[] =>
  all(
    `SELECT b.sail_number FROM Heat_Boat hb JOIN Boats b ON b.boat_id = hb.boat_id
     WHERE hb.heat_id = ? ORDER BY b.sail_number`,
    heat,
  ).map((row) => Number(row.sail_number));
const raceOf = (heat: number): number =>
  one('SELECT race_id FROM Races WHERE heat_id = ? ORDER BY race_number', heat)
    .race_id;

/** Score a heat's next race: `places[i]` for the i-th boat by sail. */
async function score(eventId: number, heatName: string, places?: number[]) {
  const id = heatId(eventId, heatName);
  const sails = sailsIn(id);
  const result = await call('submitHeatRaceScoresAtomic', {
    heat_id: id,
    placeNumbers: sails.map((sail, i) => ({
      boatNumber: sail,
      place: places ? places[i] : i + 1,
      status: 'FINISHED',
    })),
  });
  expect(result.ok).toBe(true);
  return Number(result.raceId);
}

/**
 * Correct one boat's result as the leaderboard does: the race's column
 * through the edit rules, saved whole, her cell typed.
 */
async function correct(
  eventId: number,
  raceId: number,
  sail: number,
  newPosition: number,
  newStatus: string,
  extra: Record<string, unknown> = {},
) {
  const rows = all(
    `SELECT boat_id, position, points, COALESCE(status, 'FINISHED') AS status,
            held_place FROM Scores WHERE race_id = ? ORDER BY boat_id`,
    raceId,
  );
  const { heat_type: heatType } = one(
    'SELECT h.heat_type FROM Races r JOIN Heats h ON h.heat_id = r.heat_id WHERE r.race_id = ?',
    raceId,
  );
  const maxBoats = await call('getMaxHeatSize', eventId, heatType);
  const index = rows.findIndex((row) => row.boat_id === boatOf(sail));
  const cells = applyRaceColumnEdit(
    rows.map((row) => ({
      position: row.position,
      points: row.points,
      status: row.status,
      ...(row.held_place != null ? { heldPlace: row.held_place } : {}),
    })),
    {
      index,
      previousPosition: rows[index].position,
      previousStatus: rows[index].status,
      newPosition,
      newPoints: newPosition,
      newStatus,
      maxBoats,
    },
  );
  const result = await call('saveLeaderboardRaceResultsAtomic', eventId, [
    {
      raceId,
      cells: cells.map((cell, i) => ({
        boatId: rows[i].boat_id,
        position: cell.position,
        status: cell.status,
        edited: i === index,
        ...(/^(RDG|DPI)/.test(cell.status)
          ? { heldPlace: cell.heldPlace ?? null }
          : {}),
        ...(i === index ? extra : {}),
      })),
    },
  ]);
  expect(result.success).toBe(true);
}

const enter = (eventId: number, sail: number) =>
  call(
    'enterSailorInEvent',
    {
      name: `Sailor${sail}`,
      surname: 'Test',
      clubName: 'JK Split',
      country: 'CRO',
      sailNumber: String(sail),
      model: 'IOM',
      categoryId: null,
    },
    eventId,
    // Only used when a race is scored already.
    { lateEntry: IN_NO_HEAT },
  );

/** The event of every case: everything a backup must bring back. */
async function buildEvent(): Promise<number> {
  const eventId = Number(
    (
      await call(
        'insertEvent',
        'Kup Jadrana',
        'Split',
        '2026-05-01',
        '2026-05-03',
      )
    ).lastInsertRowid,
  );
  for (let sail = 1; sail <= 8; sail += 1) {
    // eslint-disable-next-line no-await-in-loop
    await enter(eventId, sail);
  }
  await call('createInitialHeatsAtomic', eventId, 2);
  // A tie at the finish (RRS A7): the 2nd and 3rd boats of A1 on place 2.
  const a1 = await score(eventId, 'Heat A1', [1, 2, 2, 4]);
  const b1 = await score(eventId, 'Heat B1');
  // A race-office correction: B1's winner was second.
  const [firstOfB1] = sailsIn(heatId(eventId, 'Heat B1'));
  await correct(eventId, b1, firstOfB1, 2, 'FINISHED');
  // The protest committee disqualifies A1's winner.
  const [firstOfA1] = sailsIn(heatId(eventId, 'Heat A1'));
  await correct(eventId, a1, firstOfA1, 1, 'DSQ');

  await call('createNewHeatsBasedOnLeaderboard', eventId);
  // A late entry joins Heat A2 before it races.
  const late = await enter(eventId, 9);
  await call('insertHeatBoat', heatId(eventId, 'Heat A2'), late.boatId);
  const a2 = await score(eventId, 'Heat A2');
  await score(eventId, 'Heat B2');
  // RDG2 for a boat of A2 that sailed round 1, on her round-1 race.
  const redressed = sailsIn(heatId(eventId, 'Heat A2')).find((sail) =>
    sailsIn(heatId(eventId, 'Heat A1')).includes(sail),
  )!;
  await correct(eventId, a2, redressed, 3, 'RDG2', { rdgRaceIds: [a1] });

  await call('startFinalSeriesAtomic', eventId);
  await score(eventId, 'Final Gold');
  return eventId;
}

/** The three standings, with the database's ids left out. */
async function standings(eventId: number) {
  const strip = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map(strip);
    if (value && typeof value === 'object') {
      return Object.fromEntries(
        Object.entries(value)
          .filter(([key]) => !/(^|_)ids?$|Id$/.test(key))
          .map(([key, v]) => [key, strip(v)]),
      );
    }
    return value;
  };
  return strip({
    qualifying: await call('readLeaderboard', eventId),
    final: await call('readFinalLeaderboard', eventId),
    overall: await call('readOverallLeaderboard', eventId),
  });
}

/** Each file alone: beside a newer copy the import asks which to open. */
const ownDir = () => fs.mkdtempSync(path.join(dir, 'file-'));

/** Save the event's backup file through the real handler; its contents. */
async function saveBackup(eventId: number, name: string) {
  const file = path.join(ownDir(), name);
  (dialog.showSaveDialog as jest.Mock).mockResolvedValueOnce({
    canceled: false,
    filePath: file,
  });
  const saved = await call('exportEventSnapshotToFile', eventId);
  expect(saved).toEqual({ success: true, filePath: file });
  return { file, contents: JSON.parse(fs.readFileSync(file, 'utf-8')) };
}

const pickFile = (file: string) =>
  (dialog.showOpenDialog as jest.Mock).mockResolvedValueOnce({
    canceled: false,
    filePaths: [file],
  });

const writeFile = (name: string, contents: unknown) => {
  const file = path.join(ownDir(), name);
  fs.writeFileSync(file, JSON.stringify(contents));
  return file;
};

const actions = () =>
  all('SELECT action_id, channel FROM ChangeActions ORDER BY action_id');
const eventLogRow = (eventId: number) =>
  one('SELECT * FROM EventLogs WHERE event_id = ?', eventId);
const decisionRows = (eventId: number) =>
  one('SELECT COUNT(*) AS n FROM Decisions WHERE event_id = ?', eventId).n;

const types = (log: Decision[]) => log.map((d) => d.type);

describe('a backup file with the decision log (schemaVersion 3)', () => {
  let eventId: number;
  let backup: { file: string; contents: EventSnapshotFile };
  let atBackup: unknown;

  beforeEach(async () => {
    freshDb();
    eventId = await buildEvent();
    atBackup = await standings(eventId);
    backup = await saveBackup(eventId, `kup-${Date.now()}.json`);
  });

  it('carries the log in force, everything the event is made of', () => {
    const { contents } = backup;
    expect(contents.schemaVersion).toBe(3);
    expect(contents.log).toEqual(loadLog(eventId));
    const log = contents.log as Decision[];
    // The event the file must bring back has every kind of decision.
    expect(types(log)).toEqual(
      expect.arrayContaining([
        'boatEntered',
        'heatsCreated',
        'raceScored',
        'raceCorrected',
        'protestDecided',
        'roundCreated',
        'boatAssigned',
        'finalSeriesStarted',
      ]),
    );
    const outcomes = log.flatMap((d) =>
      d.type === 'protestDecided' ? [d.outcome.kind] : [],
    );
    expect(outcomes).toEqual(expect.arrayContaining(['DSQ', 'RDG2']));
    expect(
      log.some(
        (d) => d.type === 'raceScored' && d.lines.some((line) => line.tied),
      ),
    ).toBe(true);
    expect(
      log.some((d) => d.type === 'raceScored' && d.race.heat === 'Gold'),
    ).toBe(true);
    // The tables are still written, for people and older versions.
    expect(contents.tables.Scores.length).toBeGreaterThan(0);
    expect(contents.people.Boats).toHaveLength(9);
  });

  it('restores into the same event: the log is the file’s, one action that can be gone back from', async () => {
    // Work after the backup: a Silver race, a correction, a new name.
    await score(eventId, 'Final Silver');
    const gold = raceOf(heatId(eventId, 'Final Gold'));
    const [goldWinner] = sailsIn(heatId(eventId, 'Final Gold'));
    await correct(eventId, gold, goldWinner, 1, 'DNF');
    await call(
      'updateEvent',
      eventId,
      'Renamed after the backup',
      'Zadar',
      '2026-05-01',
      '2026-05-03',
    );
    const logBefore = loadLog(eventId);
    const standingsBefore = await standings(eventId);
    expect(standingsBefore).not.toEqual(atBackup);
    const lastBefore = actions().at(-1).action_id;
    const conversion = eventLogRow(eventId);

    pickFile(backup.file);
    const restored = await call('restoreEventSnapshotFromFile', eventId);
    expect(restored).toEqual({ success: true, filePath: backup.file });

    expect(loadLog(eventId)).toEqual(backup.contents.log);
    expect(await standings(eventId)).toEqual(atBackup);
    expect(
      one(
        'SELECT event_name, event_location FROM Events WHERE event_id = ?',
        eventId,
      ),
    ).toEqual({
      event_name: 'Kup Jadrana',
      event_location: 'Split',
    });
    // One action: the decisions before withdrawn by it, the file's added.
    const after = actions().filter((a) => a.action_id > lastBefore);
    expect(after.map((a) => a.channel)).toEqual([
      'restoreEventSnapshotFromFile',
    ]);
    const restoreId = after[0].action_id;
    const { n: added } = one(
      'SELECT COUNT(*) AS n FROM Decisions WHERE event_id = ? AND action_id = ? AND withdrawn_by IS NULL',
      eventId,
      restoreId,
    );
    expect(added).toBe(backup.contents.log.length);
    const { n: withdrawn } = one(
      'SELECT COUNT(*) AS n FROM Decisions WHERE event_id = ? AND withdrawn_by = ?',
      eventId,
      restoreId,
    );
    expect(withdrawn).toBe(logBefore.length);
    // Nothing converted: the event's EventLogs row is as it was.
    expect(eventLogRow(eventId)).toEqual(conversion);

    // Going back to the entry before the restore brings the work back.
    await call('restoreEventToHistoryPoint', eventId, lastBefore);
    expect(loadLog(eventId)).toEqual(logBefore);
    expect(await standings(eventId)).toEqual(standingsBefore);
    expect(
      one('SELECT event_name FROM Events WHERE event_id = ?', eventId)
        .event_name,
    ).toBe('Renamed after the backup');
    expect(db.prepare('PRAGMA foreign_key_check').all()).toEqual([]);
  });

  it('imports as a new event on another computer: same standings, the log with the boats renamed', async () => {
    const original = backup.contents.log as Decision[];
    freshDb();
    // Another computer: other boats on file first, so every id differs.
    const other = Number(
      (await call('insertEvent', 'Other', 'Pula', '2026-04-01', '2026-04-02'))
        .lastInsertRowid,
    );
    for (let sail = 50; sail < 55; sail += 1) {
      // eslint-disable-next-line no-await-in-loop
      await enter(other, sail);
    }

    pickFile(backup.file);
    const imported = await call('importEventSnapshotFromFile');
    expect(imported).toMatchObject({
      status: 'imported',
      eventName: 'Kup Jadrana',
    });
    const newId = imported.eventId;

    expect(await standings(newId)).toEqual(atBackup);
    // The original log, each boat named by this computer's boat with her
    // letters and sail number.
    const fileBoats = new Map(
      backup.contents.people.Boats.map((b) => [
        String(b.boat_id),
        Number(b.sail_number),
      ]),
    );
    const names = Object.fromEntries(
      boatsNamed(original).map((id) => [
        id,
        String(boatOf(fileBoats.get(id)!)),
      ]),
    );
    expect(Object.keys(names).some((id) => names[id] !== id)).toBe(true);
    const renamed = renameBoats(original, names);
    expect(renamed.ok).toBe(true);
    expect(loadLog(newId)).toEqual(renamed.ok ? renamed.log : null);

    // Recorded as coming from a file: nothing converted, nothing to report,
    // and the start-up conversion leaves it alone.
    const record = eventLogRow(newId);
    expect(JSON.parse(record.notes)).toEqual([FROM_FILE_NOTE]);
    expect(JSON.parse(record.anomalies)).toEqual([]);
    expect(await call('readConversionReport', newId)).toBeNull();
    expect(convertEventsAtStartup()).toEqual({ converted: [], failed: [] });
    expect(imported.withHistory).toBe(true);
    expect(db.prepare('PRAGMA foreign_key_check').all()).toEqual([]);
  });

  it('imports an event whose removed boat had the number another boat has now', async () => {
    // Entered under a wrong number, removed, and the right boat corrected to
    // that number: the file has two boats CRO 30.
    const id = Number(
      (await call('insertEvent', 'Kup', 'Split', '2026-05-01', '2026-05-02'))
        .lastInsertRowid,
    );
    const wrong = await enter(id, 30);
    await call('removeBoatFromEvent', wrong.boatId, id);
    await enter(id, 31);
    await enter(id, 32);
    await call('updateSailor', {
      boat_id: boatOf(31),
      event_id: id,
      name: 'Sailor31',
      surname: 'Test',
      category_name: 'SENIOR',
      club_name: 'JK Split',
      originalClubName: 'JK Split',
      country: 'CRO',
      sail_number: '30',
      model: 'IOM',
    });
    await call('createInitialHeatsAtomic', id, 1);
    await score(id, 'Heat A1');
    const before = await standings(id);
    const { file } = await saveBackup(id, 'two-boats.json');

    freshDb();
    pickFile(file);
    const imported = await call('importEventSnapshotFromFile');
    expect(await standings(imported.eventId)).toEqual(before);
    expect(
      all(
        `SELECT b.sail_number, s.name FROM Boat_Event be
         JOIN Boats b USING (boat_id) JOIN Sailors s USING (sailor_id)
         ORDER BY 1`,
      ),
    ).toEqual([
      { sail_number: 30, name: 'Sailor31' },
      { sail_number: 32, name: 'Sailor32' },
    ]);
  });

  describe('its history', () => {
    const history = (id: number) =>
      call('readEventHistory', id) as Promise<HistoryAction[]>;
    /** What the history says was done, and when, oldest first. */
    const told = async (id: number) =>
      (await history(id))
        .map((action) => `${action.at} ${actionTitle(action)}`)
        .reverse();
    const importFile = async (file: string) => {
      freshDb();
      const other = Number(
        (await call('insertEvent', 'Other', 'Pula', '2026-04-01', '2026-04-02'))
          .lastInsertRowid,
      );
      // CRO 3 is on file here already, so the ids differ.
      await enter(other, 3);
      pickFile(file);
      return call('importEventSnapshotFromFile');
    };
    /** The standings at every point of the history, going back one by one. */
    const everyPoint = async (id: number) => {
      const points = (await history(id)).slice(1);
      const found: unknown[] = [];
      for (const { action_id: point } of points) {
        // eslint-disable-next-line no-await-in-loop
        await call('restoreEventToHistoryPoint', id, point);
        // eslint-disable-next-line no-await-in-loop
        found.push(await standings(id));
      }
      return found;
    };

    it('comes along: the same steps, and the same event at each of them', async () => {
      // One race undone and scored again, and a step back and forth.
      const silver = heatId(eventId, 'Final Silver');
      await score(eventId, 'Final Silver');
      await call('undoLastScoredRaceForHeat', silver);
      const [newest, , , before] = await history(eventId);
      await call('restoreEventToHistoryPoint', eventId, before.action_id);
      await call('restoreEventToHistoryPoint', eventId, newest.action_id);
      const { file } = await saveBackup(eventId, 'with-history.json');
      const steps = await told(eventId);
      const states = await everyPoint(eventId);
      expect(
        new Set(states.map((s) => JSON.stringify(s))).size,
      ).toBeGreaterThan(8);

      const first = await importFile(file);
      expect(first.withHistory).toBe(true);
      expect(await standings(first.eventId)).toEqual(atBackup);
      expect(await told(first.eventId)).toEqual(steps);
      // On to a third computer, and from there every step again.
      const next = await saveBackup(first.eventId, 'with-history-again.json');
      const second = await importFile(next.file);
      expect(await told(second.eventId)).toEqual(steps);
      expect(await everyPoint(second.eventId)).toEqual(states);
    });

    describe('with corrected details', () => {
      const edit = (id: number, sail: number, to: Record<string, unknown>) =>
        call('updateSailor', {
          boat_id: boatOf(sail),
          event_id: id,
          name: `Sailor${sail}`,
          surname: 'Test',
          category_name: 'SENIOR',
          club_name: 'JK Split',
          originalClubName: 'JK Split',
          country: 'CRO',
          sail_number: String(sail),
          model: 'IOM',
          ...to,
        });
      /** The event's name, place and boats at every point, newest first. */
      const details = (id: number) => ({
        event: one(
          'SELECT event_name, event_location, start_date FROM Events WHERE event_id = ?',
          id,
        ),
        boats: all(
          `SELECT b.country, b.sail_number, b.model, s.name, s.surname,
                  c.club_name, k.category_name
           FROM Boat_Event be JOIN Boats b USING (boat_id)
           JOIN Sailors s USING (sailor_id) JOIN Clubs c USING (club_id)
           JOIN Categories k USING (category_id)
           WHERE be.event_id = ? ORDER BY s.name`,
          id,
        ),
      });
      const detailsAtEveryPoint = async (id: number) => {
        const points = (await history(id)).slice(1);
        const found = [];
        for (const { action_id: point } of points) {
          // eslint-disable-next-line no-await-in-loop
          await call('restoreEventToHistoryPoint', id, point);
          found.push(details(id));
        }
        return found;
      };
      const dates = ['2026-05-01', '2026-05-03'];

      beforeEach(async () => {
        await edit(eventId, 4, {
          name: 'Ana',
          sail_number: '44',
          club_name: 'JK Piran',
          country: 'SLO',
        });
        await call('updateEvent', eventId, 'Kup Splita', 'Preko', ...dates);
        await edit(eventId, 5, { category_name: 'MASTER', model: 'Britpop' });
        await call('updateEvent', eventId, 'Kup Jadrana', 'Zadar', ...dates);
      });

      it('each correction is a step, and goes back like here', async () => {
        const { file } = await saveBackup(eventId, 'corrected.json');
        const steps = await told(eventId);
        const now = details(eventId);
        const before = await detailsAtEveryPoint(eventId);
        expect(before[0].event.event_location).toBe('Preko');

        const imported = await importFile(file);
        expect(imported.withHistory).toBe(true);
        expect(details(imported.eventId)).toEqual(now);
        expect(await told(imported.eventId)).toEqual(steps);
        expect(await detailsAtEveryPoint(imported.eventId)).toEqual(before);
      });

      it('going back leaves a sailor and an event that were here before alone', async () => {
        const { file } = await saveBackup(eventId, 'corrected.json');
        freshDb();
        const other = Number(
          (await call('insertEvent', 'Kup Splita', 'Pula', ...dates))
            .lastInsertRowid,
        );
        await call('insertEvent', 'Kup Jadrana', 'Pula', ...dates);
        await enter(other, 5);

        pickFile(file);
        const imported = await call('importEventSnapshotFromFile');
        expect(imported).toMatchObject({
          eventName: 'Kup Jadrana (imported)',
          nameTaken: 'Kup Jadrana',
          withHistory: true,
        });
        const here = details(other);
        await detailsAtEveryPoint(imported.eventId);
        expect(details(other)).toEqual(here);
        expect(
          all('SELECT event_name FROM Events ORDER BY event_id').map(
            (row) => row.event_name,
          ),
        ).toEqual(['Kup Splita', 'Kup Jadrana', 'Kup Jadrana (imported)']);
      });

      it('one taken back in another event is a change of details here', async () => {
        // CRO 6 is corrected and taken back in another event she is in.
        const other = Number(
          (await call('insertEvent', 'Other', 'Pula', ...dates))
            .lastInsertRowid,
        );
        await call('associateBoatWithEvent', boatOf(6), other);
        const [entry] = await history(other);
        await edit(other, 6, { model: 'V11' });
        await call('restoreEventToHistoryPoint', other, entry.action_id);

        const { file } = await saveBackup(eventId, 'elsewhere.json');
        const steps = await told(eventId);
        const imported = await importFile(file);
        expect(imported.withHistory).toBe(true);
        expect(await told(imported.eventId)).toEqual(steps);
        expect((await history(imported.eventId))[0]).toMatchObject({
          channel: 'updateSailor',
          restores_to_action_id: null,
        });
      });
    });

    it('of an event from before the log starts at its conversion', async () => {
      db.exec('DELETE FROM Decisions; DELETE FROM EventLogs;');
      convertEventsAtStartup();
      await score(eventId, 'Final Silver');
      const { file } = await saveBackup(eventId, 'converted.json');
      const imported = await importFile(file);
      const actionsHere = await history(imported.eventId);
      expect(actionsHere.map((action) => action.channel)).toEqual([
        'submitHeatRaceScoresAtomic',
        'convertEventLog',
      ]);
      await call(
        'restoreEventToHistoryPoint',
        imported.eventId,
        actionsHere[1].action_id,
      );
      expect(await standings(imported.eventId)).toEqual(atBackup);
    });

    it.each<[string, (h: SnapshotHistory) => unknown]>([
      ['missing (an older file)', () => undefined],
      ['not a history', () => ({ actions: [{}], decisions: 'x' })],
      [
        'with a correction of nothing it knows',
        (h) => ({
          ...h,
          details: [{ by: 1, of: 'Scores', id: 1, was: {}, now: {} }],
        }),
      ],
      [
        'of another event',
        (h) => ({ ...h, decisions: h.decisions.slice(0, -1) }),
      ],
      [
        // Her entry comes last: the heats before it cannot name her.
        'one the rules refuse half-way',
        (h) => ({
          ...h,
          decisions: h.decisions.map((row) =>
            row.decision.type === 'boatEntered'
              ? { ...row, madeBy: h.actions.length - 1 }
              : row,
          ),
        }),
      ],
    ])('%s: the event comes in without it', async (_what, change) => {
      const file = writeFile(`history-${Date.now()}.json`, {
        ...backup.contents,
        history: change(backup.contents.history!),
      });
      const imported = await importFile(file);
      expect(imported.withHistory).toBe(false);
      expect(await standings(imported.eventId)).toEqual(atBackup);
      expect(
        (await history(imported.eventId)).map((action) => action.channel),
      ).toEqual(['importEventSnapshotFromFile']);
      expect(db.prepare('PRAGMA foreign_key_check').all()).toEqual([]);
    });
  });

  describe('a log the library refuses', () => {
    /** The file with its first entry taken out: later decisions name her. */
    const refusedFile = () => {
      const log = backup.contents.log as Decision[];
      const first = log.findIndex((d) => d.type === 'boatEntered');
      return writeFile(`refused-${Date.now()}.json`, {
        ...backup.contents,
        log: log.filter((_, i) => i !== first),
      });
    };

    it('is not restored, and nothing changes', async () => {
      await score(eventId, 'Final Silver');
      const logBefore = loadLog(eventId);
      const before = await standings(eventId);
      const rows = decisionRows(eventId);
      const actionCount = actions().length;

      pickFile(refusedFile());
      await expect(
        call('restoreEventSnapshotFromFile', eventId),
      ).rejects.toThrow(
        /^The results in this backup file cannot be worked out, so nothing was restored: ./,
      );
      expect(loadLog(eventId)).toEqual(logBefore);
      expect(await standings(eventId)).toEqual(before);
      expect(decisionRows(eventId)).toBe(rows);
      expect(actions()).toHaveLength(actionCount);
    });

    it('is not imported, and nothing is added', async () => {
      const counts = () =>
        ['Events', 'Boats', 'Sailors', 'Decisions', 'EventLogs'].map(
          (table) => one(`SELECT COUNT(*) AS n FROM ${table}`).n,
        );
      const before = counts();
      pickFile(refusedFile());
      await expect(call('importEventSnapshotFromFile')).rejects.toThrow(
        /cannot be worked out, so nothing was imported/,
      );
      expect(counts()).toEqual(before);
    });

    // docs/review/fable-part-1.md, F6: a decision of the wrong shape (a
    // damaged or hand-edited file) is refused in words, like any other.
    describe.each([
      [
        'a race without its result sheet',
        (d: Decision) =>
          d.type === 'raceScored' ? { type: d.type, race: d.race } : d,
        /a race result without its result sheet/,
      ],
      [
        'a race that does not say which race',
        (d: Decision) =>
          d.type === 'raceScored' ? { type: d.type, lines: d.lines } : d,
        /a race result that does not say which race/,
      ],
      [
        'an entry without a boat',
        (d: Decision) => (d.type === 'boatEntered' ? { type: d.type } : d),
        /an entry without a boat/,
      ],
      [
        'fleets that are not lists of boats',
        (d: Decision) =>
          d.type === 'finalSeriesStarted' ? { ...d, fleets: 'Gold' } : d,
        /fleets that are not lists of boats/,
      ],
    ])('a file with %s', (_name, damage, words) => {
      const damagedFile = () =>
        writeFile(`damaged-${Date.now()}.json`, {
          ...backup.contents,
          log: (backup.contents.log as Decision[]).map(
            damage as (d: Decision) => unknown,
          ),
        });

      it('is not restored: the reason is given in words, nothing changes', async () => {
        const logBefore = loadLog(eventId);
        const before = await standings(eventId);
        const rows = decisionRows(eventId);
        pickFile(damagedFile());
        const refusal = await call(
          'restoreEventSnapshotFromFile',
          eventId,
        ).then(
          () => null,
          (error: Error) => error.message,
        );
        expect(refusal).toMatch(
          /^The results in this backup file cannot be worked out, so nothing was restored: One of the recorded decisions cannot be read: /,
        );
        expect(refusal).toMatch(words);
        expect(refusal).not.toMatch(/undefined|TypeError|Cannot read/);
        expect(loadLog(eventId)).toEqual(logBefore);
        expect(await standings(eventId)).toEqual(before);
        expect(decisionRows(eventId)).toBe(rows);
      });

      it('is not imported, and nothing is added', async () => {
        const counts = () =>
          ['Events', 'Boats', 'Sailors', 'Decisions', 'EventLogs'].map(
            (table) => one(`SELECT COUNT(*) AS n FROM ${table}`).n,
          );
        const before = counts();
        pickFile(damagedFile());
        const refusal = await call('importEventSnapshotFromFile').then(
          () => null,
          (error: Error) => error.message,
        );
        expect(refusal).toMatch(/so nothing was imported/);
        expect(refusal).not.toMatch(/undefined|TypeError|Cannot read/);
        expect(counts()).toEqual(before);
      });
    });

    it('a log that is not a list of decisions is damaged', () => {
      expect(() =>
        restoreEventSnapshot(eventId, { ...backup.contents, log: { a: 1 } }),
      ).toThrow(
        'This backup file is damaged (its results cannot be read), so nothing was restored.',
      );
    });
  });

  it('refuses a file whose boats are other boats here (same ids, another computer), changing nothing', () => {
    const boatId = Number(
      (backup.contents.people.Boats[0] as { boat_id: number }).boat_id,
    );
    mockDbHolder.current
      .prepare(
        "UPDATE Boats SET country = 'ZZZ', sail_number = '999' WHERE boat_id = ?",
      )
      .run(boatId);
    const logBefore = loadLog(eventId);
    expect(() => restoreEventSnapshot(eventId, backup.contents)).toThrow(
      /are not the boats on this computer .* use “Import from backup…”/,
    );
    expect(loadLog(eventId)).toEqual(logBefore);
  });

  it('remembers the backup files saved, with their full path, until the event is deleted', async () => {
    const second = await saveBackup(eventId, `kup-second-${Date.now()}.json`);
    const listed = await call('readBackupFiles', eventId);
    expect(listed.map((f: any) => f.filePath)).toEqual([
      second.file,
      backup.file,
    ]);
    expect(listed[0]).toMatchObject({
      fileName: path.basename(second.file),
      exists: true,
    });
    fs.unlinkSync(second.file);
    expect((await call('readBackupFiles', eventId))[0].exists).toBe(false);

    await call('deleteEvent', eventId);
    await call('deleteEventForGood', eventId);
    expect(await call('readBackupFiles', eventId)).toEqual([]);
  });

  it.each([3, 2])(
    'does not take a name another event has now (schemaVersion %i)',
    async (version) => {
      const file = JSON.parse(JSON.stringify(backup.contents));
      if (version === 2) {
        delete file.log;
        file.schemaVersion = 2;
      }
      const details = ['Split', '2026-05-01', '2026-05-03'];
      await call('updateEvent', eventId, 'Kup Jadrana 2025', ...details);
      await call('insertEvent', 'kup jadrana', ...details);
      restoreEventSnapshot(eventId, file);
      expect(
        all('SELECT event_name FROM Events ORDER BY event_id').map(
          (row) => row.event_name,
        ),
      ).toEqual(['Kup Jadrana (restored)', 'kup jadrana']);
      // Its own name, or one nobody has, comes back as it was.
      await call('updateEvent', 2, 'Another', ...details);
      restoreEventSnapshot(eventId, file);
      expect(
        one('SELECT event_name FROM Events WHERE event_id = ?', eventId)
          .event_name,
      ).toBe('Kup Jadrana');
    },
  );

  describe('beside another copy of the event', () => {
    const copies = (saved: Record<string, string>, name = 'Kup Jadrana') => {
      const folder = ownDir();
      return Object.entries(saved).map(([fileName, exportedAt]) => {
        const file = path.join(folder, fileName);
        const { tables } = backup.contents;
        const event = { ...tables.Events[0], event_name: name };
        fs.writeFileSync(
          file,
          JSON.stringify({
            ...backup.contents,
            exportedAt,
            tables: { ...tables, Events: [event] },
          }),
        );
        return file;
      });
    };
    const SATURDAY = '2026-05-02T18:00:00.000Z';
    const SUNDAY = '2026-05-03T14:00:00.000Z';
    const eventNames = () =>
      all('SELECT event_name FROM Events').map((row) => row.event_name);

    it('asks which to open when that one is newer, and opens the answer', async () => {
      const [first, second] = copies({
        'Kup.json': SATURDAY,
        'Kup (2).json': SUNDAY,
      });
      fs.writeFileSync(path.join(path.dirname(first), 'other.json'), '{"a":');
      freshDb();
      pickFile(first);
      expect(await call('importEventSnapshotFromFile')).toEqual({
        status: 'askWhich',
        chosen: { file: first, fileName: 'Kup.json', savedAt: SATURDAY },
        newest: { file: second, fileName: 'Kup (2).json', savedAt: SUNDAY },
      });
      expect(eventNames()).toEqual([]);

      expect(await call('importEventSnapshotFromFile', second)).toMatchObject({
        status: 'imported',
        eventName: 'Kup Jadrana',
      });
      // Asked and answered: the same path once more is a new choice.
      (dialog.showOpenDialog as jest.Mock).mockResolvedValueOnce({
        canceled: true,
        filePaths: [],
      });
      expect(await call('importEventSnapshotFromFile', second)).toEqual({
        status: 'canceled',
      });
      expect(eventNames()).toEqual(['Kup Jadrana']);
    });

    it('reads whole only the newer copies: the folder may be Downloads', async () => {
      const [first, second, older] = copies({
        'Kup.json': SATURDAY,
        'Kup (2).json': SUNDAY,
        'Kup (3).json': '2026-05-01T18:00:00.000Z',
      });
      const other = path.join(path.dirname(first), 'map.json');
      fs.writeFileSync(other, `{"points": [${'1, '.repeat(5000)}1]}`);
      const whole = jest.spyOn(fs, 'readFileSync');
      pickFile(first);
      expect(await call('importEventSnapshotFromFile')).toMatchObject({
        status: 'askWhich',
      });
      const read = whole.mock.calls.map(([file]) => file);
      whole.mockRestore();
      expect(read).toEqual(expect.arrayContaining([first, second]));
      expect(read).not.toContain(other);
      expect(read).not.toContain(older);
    });

    it('does not ask about an older copy, or another event', async () => {
      const [older, newer] = copies({
        'Kup.json': SATURDAY,
        'Kup (2).json': SUNDAY,
      });
      freshDb();
      pickFile(newer);
      expect(await call('importEventSnapshotFromFile')).toMatchObject({
        status: 'imported',
      });
      const [another] = copies({ 'Zimski.json': SUNDAY }, 'Zimski kup');
      fs.copyFileSync(another, path.join(path.dirname(older), 'Zimski.json'));
      fs.rmSync(newer);
      pickFile(older);
      expect(await call('importEventSnapshotFromFile')).toMatchObject({
        status: 'imported',
      });
    });
  });

  it('refuses a file from a newer version of the app', async () => {
    pickFile(
      writeFile(`newer-${Date.now()}.json`, {
        ...backup.contents,
        schemaVersion: 4,
      }),
    );
    await expect(call('importEventSnapshotFromFile')).rejects.toThrow(
      /made by a newer version of the app, so nothing was imported/,
    );
  });

  describe('a version 2 file (no log) still opens from its tables', () => {
    const v2 = () => {
      const { log: _log, ...file } = backup.contents;
      return writeFile(`v2-${Date.now()}.json`, { ...file, schemaVersion: 2 });
    };

    it('restores, converting the tables to a log', async () => {
      await score(eventId, 'Final Silver');
      pickFile(v2());
      await call('restoreEventSnapshotFromFile', eventId);
      expect(await standings(eventId)).toEqual(atBackup);
      // Converted again: the log gives the same event as the file's.
      expect(types(loadLog(eventId))).toContain('finalSeriesStarted');
      expect(db.prepare('PRAGMA foreign_key_check').all()).toEqual([]);
    });

    it('a file whose results cannot be read restores nothing: the tables stay the event\u2019s log', async () => {
      await score(eventId, 'Final Silver');
      const before = await standings(eventId);
      const scoresBefore = all(
        'SELECT race_id, boat_id, position, points, status FROM Scores ORDER BY race_id, boat_id',
      );
      const { log: _log, ...file } = backup.contents;
      const scores = file.tables.Scores.map((row: any, i: number) =>
        i === 0 ? { ...row, status: 'XYZ' } : row,
      );
      pickFile(
        writeFile(`v2-unreadable-${Date.now()}.json`, {
          ...file,
          schemaVersion: 2,
          tables: { ...file.tables, Scores: scores },
        }),
      );
      await expect(
        call('restoreEventSnapshotFromFile', eventId),
      ).rejects.toThrow();
      // Refused as a whole: the results on screen are still the event's.
      expect(
        all(
          'SELECT race_id, boat_id, position, points, status FROM Scores ORDER BY race_id, boat_id',
        ),
      ).toEqual(scoresBefore);
      expect(await standings(eventId)).toEqual(before);
    });

    it('a restore from it can be gone back from: the event is as it was before the restore', async () => {
      await score(eventId, 'Final Silver');
      const before = await standings(eventId);
      const point = one(
        'SELECT MAX(action_id) AS id FROM ChangeLog WHERE event_id = ?',
        eventId,
      ).id;
      pickFile(v2());
      await call('restoreEventSnapshotFromFile', eventId);
      expect(await standings(eventId)).toEqual(atBackup);

      await call('restoreEventToHistoryPoint', eventId, point);
      expect(await standings(eventId)).toEqual(before);
      expect(db.prepare('PRAGMA foreign_key_check').all()).toEqual([]);
    });

    it('an old app\u2019s file: the tables are written from the rules, like at start-up', async () => {
      // The old app stored 3 points for a boat that finished 2nd.
      const { log: _log, ...file } = backup.contents;
      const second = file.tables.Scores.find(
        (row: any) => row.position === 2 && row.status === 'FINISHED',
      ) as any;
      pickFile(
        writeFile(`v2-old-app-${Date.now()}.json`, {
          ...file,
          schemaVersion: 2,
          tables: {
            ...file.tables,
            Scores: file.tables.Scores.map((row: any) =>
              row === second ? { ...row, points: 3 } : row,
            ),
          },
        }),
      );
      await call('restoreEventSnapshotFromFile', eventId);
      // What the screens and exports read is what the log replays to.
      expect(
        one('SELECT points FROM Scores WHERE score_id = ?', second.score_id)
          .points,
      ).toBe(2);
    });

    it('imports as a new event', async () => {
      const file = v2();
      freshDb();
      pickFile(file);
      const imported = await call('importEventSnapshotFromFile');
      expect(await standings(imported.eventId)).toEqual(atBackup);
    });

    it('is what an event whose stored log no longer replays is saved as', async () => {
      // A decision the library refuses, stored by hand: the backup of a
      // broken event is when one matters, so it is written from the tables.
      db.prepare(
        `INSERT INTO Decisions (event_id, seq, body)
         SELECT event_id, MAX(seq) + 1, '{"type":"nonsense"}' FROM Decisions
         WHERE event_id = ?`,
      ).run(eventId);
      const { contents } = await saveBackup(
        eventId,
        `broken-${Date.now()}.json`,
      );
      expect(contents.schemaVersion).toBe(2);
      expect(contents).not.toHaveProperty('log');
      expect(contents.tables.Scores).toEqual(backup.contents.tables.Scores);
    });
  });
});
