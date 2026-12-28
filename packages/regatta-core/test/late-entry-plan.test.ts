/**
 * Entering a boat after racing has started: the plan the screen asks with,
 * the decisions it makes, and the round that takes her. The last part tries
 * it at every point of seeded random events.
 */
// What holds depends on the event; every branch asserts.
/* eslint-disable jest/no-conditional-expect */
import {
  eventStatus,
  hasSailed,
  largestHeat,
  lateEntryDecisions,
  lateEntryPlan,
  newRoundDecisions,
  noPlacePoints,
  qualifyingStandings,
  replay,
  undoLatestRound,
  type Boat,
  type Decision,
  type EventState,
  type MissedRaces,
} from '../src';
import { randomEvent } from './helpers/randomEvent';

const boat = (i: number): Decision => ({
  type: 'boatEntered',
  boat: { id: `b${i}`, nat: 'CRO', sail: String(i) },
});
const boats = (n: number) => Array.from({ length: n }, (_v, i) => boat(i + 1));
const stateOf = (log: Decision[]): EventState => {
  const result = replay(log);
  if (!result.ok) throw new Error(result.reason);
  return result.state;
};
/** Every heat still to sail, in the order of its boats. */
const sail = (log: Decision[], ...heats: string[]): Decision[] =>
  heats.reduce<Decision[]>((sofar, id) => {
    const heat = stateOf(sofar)
      .rounds.flat()
      .find((h) => h.id === id)!;
    return [
      ...sofar,
      {
        type: 'raceScored',
        race: { heat: id, race: heat.races.length + 1 },
        lines: heat.boats.map((b) => ({ boat: b })),
      },
    ];
  }, log);
const LATE: Boat = { id: 'late', nat: 'ITA', sail: '99' };
const enter = (
  log: Decision[],
  heat: string | null,
  missed: MissedRaces = { kind: 'DNC' },
) => [...log, ...lateEntryDecisions(stateOf(log), LATE, { heat, missed })];
const scoresOf = (log: Decision[], id = 'late') =>
  qualifyingStandings(stateOf(log)).standings.find((s) => s.boat === id)!
    .scores;
const heatsOf = (log: Decision[]) =>
  stateOf(log)
    .rounds.at(-1)!
    .map((heat) => [heat.id, heat.boats.length]);

const heats = (n: number, count: number): Decision[] => [
  ...boats(n),
  { type: 'heatsCreated', heatCount: count },
];

describe('one fleet', () => {
  const log = sail(heats(5, 1), 'A1', 'A1', 'A1');

  it('she joins the heat and has missed every race so far', () => {
    expect(lateEntryPlan(stateOf(log))).toEqual({
      heats: [{ heat: 'A1', boats: 5, nextRace: 4, noPlacePoints: 7 }],
      suggested: 'A1',
      missed: [1, 2, 3].map((race) => ({ heat: 'A1', race })),
      noPlacePoints: 6,
      noRoom: false,
    });
  });

  it('DNC in them, and she is on the sheet of the next', () => {
    const entered = enter(log, 'A1');
    expect(scoresOf(entered).map((s) => [s.code, s.points])).toEqual([
      ['DNC', 7],
      ['DNC', 7],
      ['DNC', 7],
    ]);
    expect(scoresOf(sail(entered, 'A1'))[3]).toMatchObject({ place: 6 });
  });

  it('average points: of the races she sails, not of the ones she missed', () => {
    const entered = enter(log, 'A1', { kind: 'RDG1' });
    // Nothing to average yet: as a boat with no place.
    expect(scoresOf(entered).map((s) => s.points)).toEqual([7, 7, 7]);
    expect(scoresOf(sail(entered, 'A1')).map((s) => s.points)).toEqual([
      6, 6, 6, 6,
    ]);
  });

  it('the points the committee set', () => {
    expect(
      scoresOf(enter(log, 'A1', { kind: 'RDG3', points: 3.5 })).map((s) => [
        s.code,
        s.points,
      ]),
    ).toEqual([
      ['RDG3', 3.5],
      ['RDG3', 3.5],
      ['RDG3', 3.5],
    ]);
  });

  it('no room in a heat of 20', () => {
    expect(lateEntryPlan(stateOf(sail(heats(20, 1), 'A1')))).toMatchObject({
      heats: [],
      refused: expect.stringMatching(/no room for another boat/),
    });
  });
});

describe('several heats', () => {
  it('no race scored: not a late entry', () => {
    expect(lateEntryPlan(stateOf(boats(4)))).toBeNull();
    expect(lateEntryPlan(stateOf(heats(9, 2)))).toBeNull();
  });

  it('while a round is sailed: a heat that has not raced, the smallest first', () => {
    const log = sail(heats(9, 3), 'A1');
    expect(lateEntryPlan(stateOf(log))).toMatchObject({
      heats: [
        { heat: 'B1', nextRace: 1 },
        { heat: 'C1', nextRace: 1 },
      ],
      suggested: 'B1',
      missed: [],
    });
    const later = sail(log, 'B1', 'C1');
    const second = sail([...later, { type: 'roundCreated' }], 'A2');
    expect(lateEntryPlan(stateOf(second))!.missed).toEqual([
      { heat: 'A1', race: 1 },
    ]);
  });

  it('a round fully sailed: none now, and the next round takes her', () => {
    const log = sail(heats(9, 2), 'A1', 'B1');
    expect(lateEntryPlan(stateOf(log))).toMatchObject({
      heats: [],
      suggested: null,
      missed: [{ heat: 'A1', race: 1 }],
    });
    const entered = enter(log, null);
    const next = [...entered, ...newRoundDecisions(stateOf(entered))];
    expect(heatsOf(next)).toEqual([
      ['A2', 5],
      ['B2', 5],
    ]);
    // Taking the round back leaves her entered, and it can be made again.
    const undone = undoLatestRound(next);
    expect(undone.ok && undone.log).toEqual(entered);
  });

  it('several late entries keep the heats even', () => {
    const log = sail(heats(8, 2), 'A1', 'B1');
    const entered = [...log, boat(20), boat(21), boat(22)];
    const next = [...entered, ...newRoundDecisions(stateOf(entered))];
    expect(heatsOf(next).map(([, n]) => n)).toEqual([6, 5]);
  });

  it('pre-assigned heats: the same', () => {
    const log = sail(
      [
        {
          type: 'settingsChanged',
          settings: { qualifyingMode: 'pre-assigned' },
        },
        ...heats(5, 2),
      ],
      'A1',
      'B1',
    );
    const entered = enter(log, null);
    const next = [...entered, ...newRoundDecisions(stateOf(entered))];
    expect(heatsOf(next).map(([, n]) => n)).toEqual([3, 3]);
  });

  it('every heat full: no heat, no more than 20 in one, and a final fleet', () => {
    const full = sail(heats(40, 2), 'A1', 'B1');
    const plan = lateEntryPlan(stateOf(full))!;
    expect(plan).toMatchObject({ heats: [], noRoom: true });
    expect(plan.refused).toBeUndefined();
    // Two places left: there is room.
    const less = sail(heats(38, 2), 'A1', 'B1');
    expect(lateEntryPlan(stateOf(less))!.noRoom).toBe(false);
    const entered = [...full, boat(41)];
    expect(newRoundDecisions(stateOf(entered))).toEqual([
      { type: 'roundCreated' },
    ]);
    const final = stateOf([...entered, { type: 'finalSeriesStarted' }]);
    expect(final.fleets!.flatMap((fleet) => fleet.boats)).toContain('b41');
  });

  it('the Final Series has started: refused', () => {
    const log: Decision[] = [
      ...sail(heats(8, 2), 'A1', 'B1'),
      { type: 'finalSeriesStarted' },
    ];
    expect(lateEntryPlan(stateOf(log))!.refused).toMatch(/Final Series/);
  });

  it('a round that cannot be made yet is left for replay to refuse', () => {
    const log = sail(heats(8, 2), 'A1');
    expect(newRoundDecisions(stateOf(log))).toEqual([{ type: 'roundCreated' }]);
  });
});

describe('a wrong late entry', () => {
  it('is removed until she has raced, with her redress', () => {
    const log = sail(heats(5, 1), 'A1');
    const entered = enter(log, 'A1', { kind: 'RDG3', points: 1 });
    expect(hasSailed(stateOf(entered), 'late')).toBe(false);
    const removed: Decision[] = [
      ...entered,
      { type: 'boatRemoved', boat: 'late' },
    ];
    expect(stateOf(removed)).toEqual(stateOf(log));
    // Entered again as DNC, she does not get the old redress back.
    expect(scoresOf(enter(removed, 'A1'))[0]).toMatchObject({ code: 'DNC' });
    expect(hasSailed(stateOf(sail(entered, 'A1')), 'late')).toBe(true);
  });
});

describe('at every point of random events', () => {
  const SEEDS = Number(process.env.LATE_SEEDS ?? 40);
  const CHOICES: MissedRaces[] = [
    { kind: 'DNC' },
    { kind: 'RDG1' },
    { kind: 'RDG3', points: 2.5 },
  ];
  const seen = { heat: 0, nextRound: 0, refused: 0, none: 0 };

  it('the plan is what replay then does', () => {
    for (let seed = 1; seed <= SEEDS; seed += 1) {
      const whole = randomEvent(seed);
      for (let n = 1; n <= whole.length; n += 1) {
        const log = whole.slice(0, n);
        const state = stateOf(log);
        const plan = lateEntryPlan(state);
        const at = `seed ${seed}, decision ${n}`;
        const raced = state.rounds.flat().some((h) => h.races.length > 0);
        expect([at, plan === null]).toEqual([at, !raced]);
        if (!plan) {
          seen.none += 1;
        } else if (plan.refused) {
          seen.refused += 1;
          expect(plan.heats).toEqual([]);
        } else {
          const targets = plan.heats.length ? plan.heats : [null];
          targets.forEach((target) => {
            seen[target ? 'heat' : 'nextRound'] += 1;
            const missed = CHOICES[(seed + n) % CHOICES.length];
            const entered = enter(log, target?.heat ?? null, missed);
            const after = stateOf(entered);
            // What the screen says a boat with no place will score.
            const largest = largestHeat(after.rounds.flat());
            expect([at, noPlacePoints(largest)]).toEqual([
              at,
              target ? target.noPlacePoints : plan.noPlacePoints,
            ]);
            // Every counted race of hers is one she was told she missed.
            const { standings } = qualifyingStandings(after);
            const hers = standings.find((s) => s.boat === 'late');
            (hers?.scores ?? []).forEach((score) => {
              expect([at, score.code]).toEqual([at, missed.kind]);
            });
            expect((hers?.scores ?? []).length).toBeLessThanOrEqual(
              plan.missed.length,
            );
            // Nobody else's places or codes change.
            const others = (s: EventState) =>
              s.rounds.flat().map((h) => h.races.map((r) => r.lines));
            expect(others(after)).toEqual(others(state));
            expect(eventStatus(after).next.kind).toBe(
              eventStatus(state).next.kind,
            );
            // And it can be taken back.
            expect(
              stateOf([...entered, { type: 'boatRemoved', boat: 'late' }]),
            ).toEqual(state);
          });
        }
      }
    }
    Object.entries(seen).forEach(([, count]) =>
      expect(count).toBeGreaterThan(10),
    );
  });
});
