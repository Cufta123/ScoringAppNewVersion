/** @jest-environment node */
export {};

/**
 * Whatever is done in an event can be taken back to any earlier point, and
 * doing the same things again gives the same event.
 *
 * Random race-office sessions through the real handlers on real SQLite. Every
 * action is a plain description (heat and boats by name), so it can be done
 * again. After each one the whole event is written down as the screens show
 * it. Then:
 *  - going back to any point must give exactly what was written down there;
 *  - repeating the same actions from there must give, step by step, the same;
 *  - the history dialog's "The event is here now" must be on the entry the
 *    event is really at, and its "Undo last change" must go one back;
 *  - the same session in an empty database must give the same again.
 */

// eslint-disable-next-line @typescript-eslint/no-var-requires, import/order
const { DatabaseSync } = require('node:sqlite');

const handlerRegistry: Record<string, (...args: any[]) => any> = {};

jest.mock('electron', () => ({
  ipcMain: {
    handle: jest.fn((channel: string, callback: (...args: any[]) => any) => {
      handlerRegistry[channel] = callback;
    }),
    on: jest.fn(),
  },
  dialog: { showSaveDialog: jest.fn(), showOpenDialog: jest.fn() },
  app: { getPath: jest.fn(() => '/tmp') },
}));

const mockDbHolder: { current: any } = { current: null };
jest.mock('../main/database/DBManager', () => {
  // eslint-disable-next-line global-require, @typescript-eslint/no-var-requires
  const { createSqliteDbMock } = require('./fixtures/eventLifecycleSchema');
  // eslint-disable-next-line no-use-before-define
  return { db: createSqliteDbMock(mockDbHolderRef) };
});
const mockDbHolderRef = mockDbHolder;

/* eslint-disable import/first, import/order */
import { applyRaceColumnEdit } from 'regatta-core';
import { setCallObserver } from '../main/ipcHandlers/handle';
import { journalObserver } from '../main/functions/changeJournal';
import { timeline } from '../shared/history/restore';
import { payloadFor, prng, randomOutcome } from './fixtures/scoringOracle';
/* eslint-enable import/first, import/order */

// eslint-disable-next-line @typescript-eslint/no-var-requires
const { migrate } = require('../main/database/schema');

const call = async (channel: string, ...args: any[]) =>
  handlerRegistry[channel]({}, ...args);

/** One thing the race office did, in words that mean the same next time. */
type Step = { do: string; [detail: string]: any };

const NATIONS = ['CRO', 'ITA', 'GBR', 'SLO'];

let db: any;
let eventId = 0;

const all = (sql: string, ...args: unknown[]) =>
  db.prepare(sql).all(...args) as any[];
const one = (sql: string, ...args: unknown[]) => db.prepare(sql).get(...args);

const heatId = (name: string) =>
  one(
    'SELECT heat_id AS id FROM Heats WHERE event_id = ? AND heat_name = ?',
    eventId,
    name,
  )?.id;
/** Boats are named by hull (the model is unique here): it is never edited. */
const boatId = (hull: string) =>
  one('SELECT boat_id AS id FROM Boats WHERE model = ?', hull)?.id;

/** The whole event as the screens show it, without the database's own ids. */
async function eventNow() {
  const heatRows = all(
    'SELECT heat_id, heat_name, heat_type FROM Heats WHERE event_id = ? ORDER BY heat_type, heat_name',
    eventId,
  );
  const hullOf = new Map(
    all('SELECT boat_id, model FROM Boats').map((b) => [b.boat_id, b.model]),
  );
  const standings = (rows: any[]) =>
    rows.map((row) => [
      hullOf.get(row.boat_id),
      row.country,
      row.boat_number ?? row.sail_number,
      row.name,
      row.surname,
      row.place ?? null,
      row.overall_rank ?? null,
      row.placement_group ?? null,
      row.race_positions ?? null,
      row.race_points ?? null,
      row.race_statuses ?? null,
      row.total_points_event ?? row.total_points_final ?? null,
      row.overall_points ?? null,
    ]);
  const status = await call('readEventStatus', eventId);
  return JSON.parse(
    JSON.stringify({
      event: one(
        `SELECT event_name, event_location, start_date, end_date,
                shrs_qualifying_assignment_mode, shrs_discard_profile_qualifying,
                shrs_discard_profile_final, shrs_heat_overflow_policy
         FROM Events WHERE event_id = ?`,
        eventId,
      ),
      entries: (await call('readBoatsByEvent', eventId))
        .map(({ boat_id: _id, ...boat }: any) => boat)
        .sort((a: any, b: any) => (a.model < b.model ? -1 : 1)),
      heats: heatRows.map((heat) => ({
        name: heat.heat_name,
        boats: all(
          'SELECT boat_id FROM Heat_Boat WHERE heat_id = ?',
          heat.heat_id,
        )
          .map((b) => hullOf.get(b.boat_id))
          .sort(),
        races: all(
          'SELECT race_id, race_number FROM Races WHERE heat_id = ? ORDER BY race_number',
          heat.heat_id,
        ).map((race) => ({
          number: race.race_number,
          scores: all(
            'SELECT boat_id, position, points, status, held_place FROM Scores WHERE race_id = ?',
            race.race_id,
          )
            .map((s) => [
              hullOf.get(s.boat_id),
              s.position,
              s.points,
              s.status,
              s.held_place,
            ])
            .sort((a, b) => (String(a[0]) < String(b[0]) ? -1 : 1)),
        })),
      })),
      qualifying: standings(await call('readLeaderboard', eventId)),
      final: standings(await call('readFinalLeaderboard', eventId)),
      overall: standings(await call('readOverallLeaderboard', eventId)),
      status: JSON.parse(
        JSON.stringify(status, (key, value) =>
          /(^|_)(id|ids)$|Id$|Ids$/.test(key) ? undefined : value,
        ),
      ),
    }),
  );
}

async function perform(step: Step): Promise<void> {
  switch (step.do) {
    case 'enter':
      await call('enterSailorInEvent', step.entry, eventId);
      return;
    case 'remove':
      // Her entry was refused, so there is no such boat to click on.
      if (boatId(step.hull) === undefined) return;
      await call('removeBoatFromEvent', boatId(step.hull), eventId);
      return;
    case 'enter again':
      if (boatId(step.hull) === undefined) return;
      await call('associateBoatWithEvent', boatId(step.hull), eventId);
      return;
    case 'edit sailor': {
      const now = (await call('readBoatsByEvent', eventId)).find(
        (b: any) => b.model === step.hull,
      );
      if (!now) return;
      await call('updateSailor', {
        name: now.name,
        surname: now.surname,
        category_name: now.category_name,
        club_name: now.club_name,
        originalClubName: now.club_name,
        sail_number: String(now.sail_number),
        country: now.boat_country,
        model: now.model,
        ...step.change,
        boat_id: now.boat_id,
        event_id: eventId,
      });
      return;
    }
    case 'settings':
      await call('updateEvent', eventId, ...step.fields);
      return;
    case 'heats':
      await call('createInitialHeatsAtomic', eventId, step.count);
      return;
    case 'recreate heats':
      await call('recreateInitialHeatsAtomic', eventId, step.count);
      return;
    case 'score':
      await call('submitHeatRaceScoresAtomic', {
        heat_id: heatId(step.heat),
        placeNumbers: step.order.map((line: any) => {
          const { hull, ...rest } = line;
          const boat = one(
            'SELECT sail_number, country FROM Boats WHERE model = ?',
            hull,
          );
          return {
            ...rest,
            boatNumber: `${boat.country} ${boat.sail_number}`,
          };
        }),
      });
      return;
    case 'undo race':
      await call('undoLastScoredRaceForHeat', heatId(step.heat));
      return;
    case 'round':
      await call('createNewHeatsBasedOnLeaderboard', eventId);
      return;
    case 'undo round':
      await call('undoLatestHeatRedistribution', eventId);
      return;
    case 'move':
      await call(
        'transferBoatBetweenHeats',
        heatId(step.from),
        heatId(step.to),
        boatId(step.hull),
      );
      return;
    case 'final':
      await call('startFinalSeriesAtomic', eventId, true, false);
      return;
    case 'correct': {
      const race = one(
        'SELECT race_id FROM Races WHERE heat_id = ? AND race_number = ?',
        heatId(step.heat),
        step.race,
      );
      const rows = all(
        `SELECT sc.boat_id, sc.position, sc.points, COALESCE(sc.status, 'FINISHED') AS status
         FROM Scores sc JOIN Boats b ON b.boat_id = sc.boat_id
         WHERE race_id = ? ORDER BY b.model`,
        race.race_id,
      );
      const index = rows.findIndex((r) => r.boat_id === boatId(step.hull));
      const final = /^Final/i.test(step.heat);
      const cells = applyRaceColumnEdit(
        rows.map(({ position, points, status }) => ({
          position,
          points,
          status,
        })),
        {
          index,
          previousPosition: rows[index].position,
          previousStatus: rows[index].status,
          newPosition: step.place,
          newPoints: step.place,
          newStatus: step.status,
          maxBoats: await call(
            'getMaxHeatSize',
            eventId,
            final ? 'Final' : 'Qualifying',
          ),
        },
      );
      await call(
        'saveLeaderboardRaceResultsAtomic',
        eventId,
        [
          {
            raceId: String(race.race_id),
            cells: cells.map((cell, i) => ({
              boatId: rows[i].boat_id,
              position: cell.position,
              status: cell.status,
              edited: i === index,
            })),
          },
        ],
        final,
      );
      return;
    }
    default:
      throw new Error(`unknown step ${step.do}`);
  }
}

/** Do it; a refusal is an answer too, and must be the same next time. */
async function attempt(step: Step): Promise<string> {
  try {
    await perform(step);
    return 'done';
  } catch (error) {
    return `refused: ${(error as Error).message}`;
  }
}

const lastAction = (): number =>
  Number(
    one(
      'SELECT COALESCE(MAX(action_id), 0) AS id FROM ChangeLog WHERE event_id = ?',
      eventId,
    ).id,
  );

async function freshEvent() {
  db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys = ON');
  migrate(db);
  mockDbHolder.current = db;
  eventId = Number(
    (await call('insertEvent', 'Kup', 'Split', '2026-05-01', '2026-05-03'))
      .lastInsertRowid,
  );
}

/** The next thing a race office might do, from the event as it is. */
function nextStep(rand: () => number, hulls: string[]): Step {
  const pick = <T>(list: T[]): T => list[Math.floor(rand() * list.length)];
  const heats = all(
    'SELECT heat_id, heat_name, heat_type FROM Heats WHERE event_id = ? ORDER BY heat_name',
    eventId,
  );
  const finals = heats.filter((h) => h.heat_type === 'Final');
  const round = Math.max(
    0,
    ...heats.map((h) => Number(h.heat_name.match(/(\d+)$/)?.[1] ?? 0)),
  );
  const latest = finals.length
    ? finals
    : heats.filter((h) => h.heat_name.endsWith(String(round)));
  const racesIn = (id: number): number =>
    one('SELECT COUNT(*) AS n FROM Races WHERE heat_id = ?', id).n;
  const entry = (): Step => {
    const n = hulls.length + 1;
    hulls.push(`hull ${n}`);
    return {
      do: 'enter',
      entry: {
        name: `Name${n}`,
        surname: `Surname${n}`,
        clubName: pick(['JK Split', 'JK Zadar']),
        country: pick(NATIONS),
        sailNumber: String(n),
        model: `hull ${n}`,
        categoryId: 1 + Math.floor(rand() * 5),
      },
    };
  };
  const edit = (): Step => ({
    do: 'edit sailor',
    hull: pick(hulls),
    change: pick([
      { name: `New${Math.floor(rand() * 99)}` },
      { country: pick(NATIONS) },
      { sail_number: String(1 + Math.floor(rand() * 60)) },
      { club_name: pick(['JK Rijeka', 'JK Zadar']) },
      { category_name: pick(['JUNIOR', 'MASTER']) },
    ]),
  });
  const settings = (): Step => ({
    do: 'settings',
    fields: [
      `Kup ${Math.floor(rand() * 9)}`,
      pick(['Split', 'Zadar']),
      '2026-05-01',
      pick(['2026-05-03', '2026-05-04']),
      'progressive',
      pick(['standard', '{"thresholds":[3,6]}']),
      'standard',
      'auto-increase',
    ],
  });

  if (heats.length === 0) {
    const r = rand();
    if (hulls.length < 6 || r < 0.3) return entry();
    if (r < 0.45) return edit();
    if (r < 0.55) return settings();
    if (r < 0.65) return { do: 'remove', hull: pick(hulls) };
    if (r < 0.75) return { do: 'enter again', hull: pick(hulls) };
    return { do: 'heats', count: pick([1, 2, 2, 3]) };
  }
  const r = rand();
  if (r < 0.45) {
    const open = finals.length
      ? latest
      : latest.filter((h) => racesIn(h.heat_id) === 0 || latest.length === 1);
    if (open.length === 0) {
      return rand() < 0.75 ? { do: 'round' } : { do: 'final' };
    }
    const heat = pick(open);
    const boats = all(
      `SELECT b.model FROM Heat_Boat hb JOIN Boats b ON b.boat_id = hb.boat_id
       WHERE hb.heat_id = ? ORDER BY b.model`,
      heat.heat_id,
    ).map((b) => b.model);
    const ids = boats.map((_, i) => i + 1);
    return {
      do: 'score',
      heat: heat.heat_name,
      order: payloadFor(randomOutcome(rand, heat.heat_name, ids), ids).map(
        ({ boatNumber, ...rest }: any) => ({
          ...rest,
          hull: boats[Number(boatNumber) - 1],
        }),
      ),
    };
  }
  if (r < 0.62) {
    const races = all(
      `SELECT h.heat_name, r.race_number, r.race_id FROM Races r
       JOIN Heats h ON h.heat_id = r.heat_id WHERE h.event_id = ?
       ORDER BY h.heat_name, r.race_number`,
      eventId,
    );
    if (races.length > 0) {
      const race = pick(races);
      const boats = all(
        `SELECT b.model FROM Scores sc JOIN Boats b ON b.boat_id = sc.boat_id
         WHERE sc.race_id = ? ORDER BY b.model`,
        race.race_id,
      ).map((b) => b.model);
      return {
        do: 'correct',
        heat: race.heat_name,
        race: race.race_number,
        hull: pick(boats),
        place: 1 + Math.floor(rand() * boats.length),
        status: pick(['FINISHED', 'FINISHED', 'DSQ', 'DNF', 'ZFP', 'RDG3']),
      };
    }
  }
  if (r < 0.7) return edit();
  if (r < 0.74) return settings();
  if (r < 0.78) return entry();
  if (r < 0.81) return { do: 'remove', hull: pick(hulls) };
  if (r < 0.84) return { do: 'undo race', heat: pick(heats).heat_name };
  if (r < 0.88) return { do: 'round' };
  if (r < 0.91) return { do: 'undo round' };
  if (r < 0.94) {
    const from = pick(latest);
    return {
      do: 'move',
      from: from.heat_name,
      to: pick(latest).heat_name,
      hull:
        all(
          `SELECT b.model FROM Heat_Boat hb JOIN Boats b ON b.boat_id = hb.boat_id
           WHERE hb.heat_id = ? ORDER BY b.model`,
          from.heat_id,
        )[0]?.model ?? hulls[0],
    };
  }
  if (r < 0.96) return { do: 'recreate heats', count: pick([2, 3]) };
  return { do: 'final' };
}

describe('time travel', () => {
  beforeAll(() => {
    jest.spyOn(console, 'log').mockImplementation(() => {});
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    jest.spyOn(console, 'error').mockImplementation(() => {});
    require('../main/ipcHandlers/SailorHandler');
    require('../main/ipcHandlers/EventHandler');
    require('../main/ipcHandlers/HeatRaceHandler');
    setCallObserver(journalObserver);
  });
  afterAll(() => {
    setCallObserver(null);
    jest.restoreAllMocks();
  });

  const SEEDS = Array.from(
    { length: Number(process.env.CHAOS_SEEDS || 25) },
    (_, i) => i + Number(process.env.CHAOS_FROM || 1),
  );
  /** How often each thing was done (not refused), over all sessions. */
  const done = new Map<string, number>();

  it.each(SEEDS)(
    'session %i: back to any point, and the same again',
    async (seed) => {
      const rand = prng(seed * 7919);
      const hulls: string[] = [];
      await freshEvent();

      const steps: Step[] = [];
      const answers: string[] = [];
      const states = [await eventNow()];
      // The history entry each state is reached by going back to.
      const points = [lastAction()];
      // The event as it was right after each entry of the history.
      const stateAfter = new Map([[points[0], states[0]]]);
      for (let i = 0; i < 45; i += 1) {
        const step = nextStep(rand, hulls);
        const before = lastAction();
        // eslint-disable-next-line no-await-in-loop
        const answer = await attempt(step);
        // eslint-disable-next-line no-await-in-loop
        const state = await eventNow();
        const at = `seed ${seed} step ${i} ${JSON.stringify(step)}`;
        if (answer !== 'done') {
          expect({ at, state }).toEqual({ at, state: states[i] });
        } else if (JSON.stringify(state) !== JSON.stringify(states[i])) {
          // Whatever changed the event is in its history.
          expect({ at, recorded: lastAction() > before }).toEqual({
            at,
            recorded: true,
          });
        }
        if (answer === 'done') done.set(step.do, (done.get(step.do) ?? 0) + 1);
        steps.push(step);
        answers.push(answer);
        states.push(state);
        points.push(lastAction());
        stateAfter.set(lastAction(), state);
      }

      const goTo = (point: number) =>
        call('restoreEventToHistoryPoint', eventId, point);
      const place = async () =>
        timeline(await call('readEventHistory', eventId));

      for (let visit = 0; visit < 6; visit += 1) {
        const target = Math.floor(rand() * steps.length);
        if (points[target] !== lastAction()) {
          // eslint-disable-next-line no-await-in-loop
          await goTo(points[target]);
        }
        const back = `seed ${seed} back to after step ${target - 1}`;
        // eslint-disable-next-line no-await-in-loop
        expect({ back, state: await eventNow() }).toEqual({
          back,
          state: states[target],
        });
        // What the history dialog says about it, and its one step back.
        // eslint-disable-next-line no-await-in-loop
        const here = await place();
        expect({ back, here: stateAfter.get(here.at) }).toEqual({
          back,
          here: states[target],
        });
        if (visit < 2 && here.before != null) {
          // eslint-disable-next-line no-await-in-loop
          await goTo(here.before);
          // eslint-disable-next-line no-await-in-loop
          expect({ back, before: await eventNow() }).toEqual({
            back,
            before: stateAfter.get(here.before),
          });
          // eslint-disable-next-line no-await-in-loop
          expect((await place()).at).toBe(here.before);
          // eslint-disable-next-line no-await-in-loop
          await goTo(here.at);
        }
        // The same again, a few steps or to the end.
        const until = Math.min(steps.length, target + 12);
        for (let i = target; i < until; i += 1) {
          const at = `${back}, step ${i} again ${JSON.stringify(steps[i])}`;
          // eslint-disable-next-line no-await-in-loop
          const answer = await attempt(steps[i]);
          expect({ at, answer }).toEqual({ at, answer: answers[i] });
          // eslint-disable-next-line no-await-in-loop
          expect({ at, state: await eventNow() }).toEqual({
            at,
            state: states[i + 1],
          });
          stateAfter.set(lastAction(), states[i + 1]);
        }
      }
      db.close();

      // From nothing, in an empty database.
      await freshEvent();
      for (let i = 0; i < steps.length; i += 1) {
        const at = `seed ${seed} from nothing, step ${i}`;
        // eslint-disable-next-line no-await-in-loop
        expect({ at, answer: await attempt(steps[i]) }).toEqual({
          at,
          answer: answers[i],
        });
        // eslint-disable-next-line no-await-in-loop
        expect({ at, state: await eventNow() }).toEqual({
          at,
          state: states[i + 1],
        });
      }
      db.close();
    },
  );

  it('the sessions did everything a race office does', () => {
    expect([...done.keys()].sort()).toEqual([
      'correct',
      'edit sailor',
      'enter',
      'enter again',
      'final',
      'heats',
      'move',
      'recreate heats',
      'remove',
      'round',
      'score',
      'settings',
      'undo race',
      'undo round',
    ]);
    if (process.env.CHAOS_TRACE) {
      process.stdout.write(`${JSON.stringify(Object.fromEntries(done))}\n`);
    }
  });
});
