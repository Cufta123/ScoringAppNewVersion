/**
 * What must hold for every event, checked on seeded random events
 * (`INVARIANT_SEEDS`, default 200). Each check is written from the rule
 * text, not from the code it checks:
 *
 *  - the same log gives the same event, and replay changes neither the log
 *    nor the state it is asked about;
 *  - RRS A5.1 (every boat scored in every race), SHRS 5.4 / RRS A2.1 /
 *    90.3(b) (which scores are excluded), totals;
 *  - places: 1, 2, 2, 4; a boat shares a place only with boats no rule
 *    separates her from; no boat is placed below a boat she beats;
 *  - RRS A6.1 / A6.2 in one race;
 *  - SHRS 4.1 / 4.2 / 4.3 (the fleet split) and 5.5 (the overall);
 *  - a race taken out and entered again, the order of the decisions about
 *    one race, and a corrected sheet against the same sheet entered at once.
 */
// Which rule applies depends on the event; every branch asserts.
/* eslint-disable jest/no-conditional-expect */
import {
  compareBoats,
  discardCount,
  eventStatus,
  finalStandings,
  overallStandings,
  overallTieBreak,
  qualifyingStandings,
  qualifyingTieBreak,
  replay,
  resultsOf,
  scoreRace,
  undoLastRace,
  type Boat,
  type Decision,
  type EventState,
  type RaceLine,
  type Score,
} from '../src';
import { fleetVerdict } from '../src/standings/ties';
import { randomEvent } from './helpers/randomEvent';

const SEEDS = Array.from(
  { length: Number(process.env.INVARIANT_SEEDS ?? 200) },
  (_v, i) => i + 1,
);

const events = new Map<number, { log: Decision[]; state: EventState }>();
const eventOf = (seed: number) => {
  if (!events.has(seed)) {
    const log = randomEvent(seed);
    const result = replay(log);
    if (!result.ok) throw new Error(`seed ${seed}: ${result.reason}`);
    events.set(seed, { log, state: result.state });
  }
  return events.get(seed)!;
};

/** Runs `check` on every random event; a failure names the seed. */
function everyEvent(
  check: (event: { log: Decision[]; state: EventState; seed: number }) => void,
) {
  SEEDS.forEach((seed) => {
    try {
      check({ ...eventOf(seed), seed });
    } catch (error) {
      (error as Error).message = `seed ${seed}: ${(error as Error).message}`;
      throw error;
    }
  });
}

function deepFreeze<T>(value: T): T {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    Object.values(value).forEach(deepFreeze);
  }
  return value;
}
const copy = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;
const resultsFor = (log: readonly Decision[]) => {
  const result = replay(log);
  if (!result.ok) throw new Error(`refused at ${result.at}: ${result.reason}`);
  return resultsOf(result.state);
};
const round6 = (value: number) => Math.round(value * 1e6) / 1e6;
const NOT_EXCLUDABLE = new Set(['DNE', 'DGM']);

/** SHRS 5.4, RRS A2.1, 90.3(b) for one boat's scores in one series. */
function checkSeries(scores: Score[], total: number, discards: number) {
  const excludable = scores.filter((s) => !NOT_EXCLUDABLE.has(s.code ?? ''));
  const excluded = scores.filter((s) => s.excluded);
  const kept = scores.filter((s) => !s.excluded);
  // Her worst scores, as many as the series excludes; she keeps one score
  // (the library's guard), and a DNE / DGM is never excluded.
  expect(excluded).toHaveLength(
    Math.min(discards, Math.max(0, scores.length - 1), excludable.length),
  );
  excluded.forEach((e) => {
    expect(NOT_EXCLUDABLE.has(e.code ?? '')).toBe(false);
    kept
      .filter((k) => !NOT_EXCLUDABLE.has(k.code ?? ''))
      .forEach((k) => {
        expect(e.points).toBeGreaterThanOrEqual(k.points);
        // A2.1: of equal worst scores the earliest race is excluded.
        if (e.points === k.points) expect(e.order).toBeLessThan(k.order);
      });
  });
  expect(total).toBe(round6(kept.reduce((sum, s) => sum + s.points, 0)));
}

interface Placed {
  boat: string;
  place: number;
  total: number;
  circular?: boolean;
}

/**
 * Places in one ranking: lowest total first; 1, 2, 2, 4; boats on one place
 * are level with each other; a boat is never below a boat she beats (unless
 * the tie-break went in a circle, which is flagged).
 */
function checkRanking(
  rows: Placed[],
  compare: (a: string, b: string) => number,
  firstPlace = 1,
) {
  rows.forEach((row, i) => {
    const above = rows[i - 1];
    if (!above) {
      expect(row.place).toBe(firstPlace);
      return;
    }
    expect(row.total).toBeGreaterThanOrEqual(above.total);
    expect([above.place, firstPlace + i]).toContain(row.place);
    if (row.total !== above.total) expect(row.place).toBe(firstPlace + i);
  });
  rows.forEach((high, i) =>
    rows.slice(i + 1).forEach((low) => {
      if (high.total !== low.total) return;
      const verdict = compare(high.boat, low.boat);
      if (high.place === low.place) expect(verdict).toBe(0);
      else if (!high.circular) expect(verdict).toBeLessThanOrEqual(0);
    }),
  );
}

describe(`${SEEDS.length} random events`, () => {
  it('the same log gives the same event; nothing given is changed', () => {
    everyEvent(({ log, state }) => {
      const frozen = deepFreeze(copy(log));
      const again = replay(frozen);
      expect(again.ok).toBe(true);
      expect(again.state).toEqual(state);
      // Reading an event changes nothing in it (a frozen one would throw).
      const fixed = deepFreeze(copy(state));
      expect(resultsOf(fixed)).toEqual(resultsOf(state));
      expect(eventStatus(fixed)).toEqual(eventStatus(state));
    });
  });

  it('qualifying: every boat scored in every counted race; discards; totals', () => {
    everyEvent(({ state }) => {
      const { completedRaces, standings } = qualifyingStandings(state);
      if (completedRaces === 0) return;
      const discards = discardCount(
        completedRaces,
        state.settings.discards.qualifying,
      );
      expect(standings.map((s) => s.boat).sort()).toEqual(
        state.boats.map((b) => b.id).sort(),
      );
      standings.forEach((standing) => {
        expect(standing.scores).toHaveLength(completedRaces); // RRS A5.1
        checkSeries(standing.scores, standing.total, discards);
      });
      checkRanking(standings, qualifyingTieBreak(state));
    });
  });

  it('one race: redress and DPI change no other boat (A6.2); a disqualification moves only the boats behind, up (A6.1)', () => {
    everyEvent(({ state }) => {
      [...state.rounds.flat(), ...(state.fleets ?? [])].forEach((heat) => {
        heat.races.forEach((race) => {
          const largest = heat.boats.length;
          const all = scoreRace(race, largest);
          Object.entries(race.protests).forEach(([boat, outcome]) => {
            const { [boat]: _taken, ...others } = race.protests;
            const without = scoreRace({ ...race, protests: others }, largest);
            const mine = without.find((r) => r.boat === boat)!;
            all.forEach((result, i) => {
              if (result.boat === boat) return;
              const before = without[i];
              expect(result.code).toBe(before.code);
              const out = ['DSQ', 'DNE', 'DGM'].includes(outcome.kind);
              const behind =
                mine.place !== undefined &&
                before.place !== undefined &&
                before.place > mine.place;
              if (out && behind) {
                expect(result.place).toBe(before.place! - 1);
              } else if (out && before.place === mine.place) {
                // Level with her at the finish: the place stays, and is
                // shared by one boat fewer.
                expect(result.place).toBe(before.place);
                expect(result.points).toBeLessThanOrEqual(before.points);
              } else {
                expect(result).toEqual(before);
              }
            });
          });
        });
      });
    });
  });

  it('the fleet split: SHRS 4.1 sizes, 4.2 by ranking, 4.3 with 6 or 7 races, R6 at a boundary', () => {
    everyEvent(({ log, state }) => {
      if (!state.fleets) return;
      const started = log.find((d) => d.type === 'finalSeriesStarted') as
        | (Decision & { type: 'finalSeriesStarted' })
        | undefined;
      const { completedRaces, standings } = qualifyingStandings(state);
      const fleets = state.fleets.map((fleet) => fleet.boats);
      // 4.1: as many fleets as heats, as equal as possible, none larger
      // than the one before; every boat in one fleet.
      expect(fleets).toHaveLength(state.rounds[state.rounds.length - 1].length);
      const sizes = fleets.map((fleet) => fleet.length);
      sizes.forEach((size, i) => {
        if (i > 0) expect(size).toBeLessThanOrEqual(sizes[i - 1]);
      });
      expect(Math.max(...sizes) - Math.min(...sizes)).toBeLessThanOrEqual(1);
      expect(fleets.flat().sort()).toEqual(state.boats.map((b) => b.id).sort());

      const byBoat = new Map(standings.map((s) => [s.boat, s]));
      const boats = new Map<string, Boat>(state.boats.map((b) => [b.id, b]));
      const rule43 =
        (started?.rule43 ?? true) && completedRaces > 5 && completedRaces < 8;
      // 4.3 from its text: the series score (one discard with 6 or 7
      // races), with the second-worst score left out as well.
      const key = (id: string) => {
        const standing = byBoat.get(id)!;
        if (!rule43) return standing.total;
        const fixed = standing.scores.filter((s) =>
          NOT_EXCLUDABLE.has(s.code ?? ''),
        );
        const rest = standing.scores
          .filter((s) => !NOT_EXCLUDABLE.has(s.code ?? ''))
          .map((s) => s.points)
          .sort((a, b) => b - a)
          .slice(2);
        return round6(
          [...fixed.map((s) => s.points), ...rest].reduce((a, b) => a + b, 0),
        );
      };
      fleets.slice(1).forEach((lower, i) => {
        fleets[i].forEach((up) =>
          lower.forEach((down) => {
            expect(key(up)).toBeLessThanOrEqual(key(down));
            if (key(up) === key(down)) {
              const [a, b] = [byBoat.get(up)!, byBoat.get(down)!];
              expect(a.place).toBeLessThanOrEqual(b.place);
              // R6: a shared place is split by national letters, then sail.
              if (a.place === b.place) {
                expect(
                  compareBoats(boats.get(up)!, boats.get(down)!),
                ).toBeLessThan(0);
              }
            }
          }),
        );
      });
    });
  });

  it('final fleets: every boat scored in every race of her fleet; discards per fleet; places', () => {
    everyEvent(({ state }) => {
      const qualifying = new Map(
        qualifyingStandings(state).standings.map((s) => [s.boat, s.place]),
      );
      finalStandings(state).forEach((fleet) => {
        const discards = discardCount(
          fleet.races,
          state.settings.discards.final,
        );
        fleet.standings.forEach((standing) => {
          expect(standing.scores).toHaveLength(fleet.races);
          checkSeries(standing.scores, standing.total, discards);
        });
        if (fleet.races === 0) {
          // R10 / SHRS 1.5: qualifying order.
          fleet.standings.forEach((standing, i) => {
            const above = fleet.standings[i - 1];
            if (!above) return;
            expect(qualifying.get(standing.boat)!).toBeGreaterThanOrEqual(
              qualifying.get(above.boat)!,
            );
          });
          return;
        }
        const of = new Map(fleet.standings.map((s) => [s.boat, s]));
        checkRanking(
          fleet.standings,
          (a, b) => fleetVerdict(of.get(a)!, of.get(b)!).result,
        );
      });
    });
  });

  it('overall: qualifying + final; Gold before Silver; qualifying order until a final race is sailed', () => {
    everyEvent(({ state }) => {
      const qualifying = qualifyingStandings(state).standings;
      const overall = overallStandings(state);
      if (!state.fleets?.some((fleet) => fleet.races.length > 0)) {
        // SHRS 1.5.
        expect(overall.map((o) => [o.boat, o.place, o.total])).toEqual(
          qualifying.map((q) => [q.boat, q.place, q.total]),
        );
        return;
      }
      const q = new Map(qualifying.map((s) => [s.boat, s.total]));
      const fleets = finalStandings(state);
      const compare = overallTieBreak(state);
      let offset = 0;
      fleets.forEach((fleet) => {
        const rows = overall.slice(offset, offset + fleet.standings.length);
        // 5.5: the fleets in order, each fleet's boats together.
        expect(rows.map((row) => row.boat).sort()).toEqual(
          fleet.standings.map((s) => s.boat).sort(),
        );
        rows.forEach((row) => {
          const final = fleet.standings.find((s) => s.boat === row.boat)!;
          expect(row.fleet).toBe(fleet.fleet);
          expect(row.qualifying).toBe(q.get(row.boat));
          expect(row.final).toBe(final.total);
          expect(row.total).toBe(round6(q.get(row.boat)! + final.total));
        });
        checkRanking(rows, compare, offset + 1);
        offset += rows.length;
      });
      expect(offset).toBe(overall.length);
    });
  });

  // The last race scored in the log, when nothing was built from it since.
  const lastRace = (log: Decision[]) => {
    const at = log.map((d) => d.type).lastIndexOf('raceScored');
    if (at === -1) return null;
    const decision = log[at] as Decision & { type: 'raceScored' };
    const builtOn = log
      .slice(at)
      .some(
        (d) => d.type === 'roundCreated' || d.type === 'finalSeriesStarted',
      );
    return { at, decision, builtOn };
  };
  /** Another legal sheet for the same boats: the order turned round. */
  const turned = (lines: RaceLine[]): RaceLine[] =>
    [...lines].reverse().map(({ tied: _tied, ...line }) => line);

  it('a race taken out and entered again (after everything else) gives the same results', () => {
    everyEvent(({ log }) => {
      const last = lastRace(log);
      if (!last) return;
      const { race } = last.decision;
      const undone = undoLastRace(log, race.heat);
      if (!undone.ok) {
        // Refused only because the heat is closed.
        expect(last.builtOn).toBe(true);
        return;
      }
      const taken = log.filter(
        (d) =>
          (d.type === 'raceScored' ||
            d.type === 'raceCorrected' ||
            d.type === 'protestDecided') &&
          d.race.heat === race.heat &&
          d.race.race === race.race,
      );
      expect(undone.log).toHaveLength(log.length - taken.length);
      expect(resultsFor([...undone.log, ...taken])).toEqual(resultsFor(log));
    });
  });

  it('the order of the decisions about one race does not change the results', () => {
    everyEvent(({ log }) => {
      const last = lastRace(log);
      if (!last) return;
      const { race, lines } = last.decision;
      const finishers = lines.filter((line) => !line.code);
      if (finishers.length < 2) return;
      const about: Decision[] = [
        {
          type: 'protestDecided',
          race,
          boat: finishers[0].boat,
          outcome: { kind: 'DSQ' },
        },
        {
          type: 'protestDecided',
          race,
          boat: finishers[1].boat,
          outcome: { kind: 'RDG3', points: 2.5 },
        },
        { type: 'raceCorrected', race, lines: turned(lines) },
      ];
      const orders = [
        [0, 1, 2],
        [0, 2, 1],
        [1, 0, 2],
        [1, 2, 0],
        [2, 0, 1],
        [2, 1, 0],
      ];
      const first = resultsFor([...log, ...about]);
      orders.slice(1).forEach((order) => {
        expect(resultsFor([...log, ...order.map((i) => about[i])])).toEqual(
          first,
        );
      });
    });
  });

  it('a corrected sheet gives the results of that sheet entered in the first place', () => {
    everyEvent(({ log }) => {
      const last = lastRace(log);
      // A round or the fleets built from the sheet stay as they were built
      // (SHRS 3.1(2), 4.2), so only a race nothing was built from.
      if (!last || last.builtOn) return;
      const { race, lines } = last.decision;
      const corrected = turned(lines);
      const atOnce = log.map((d, i) =>
        i === last.at ? { ...last.decision, lines: corrected } : d,
      );
      expect(
        resultsFor([...log, { type: 'raceCorrected', race, lines: corrected }]),
      ).toEqual(resultsFor(atOnce));
    });
  });
});
