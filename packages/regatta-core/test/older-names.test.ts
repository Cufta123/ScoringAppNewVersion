/**
 * Events stored by earlier versions, read with today's names.
 *
 *  - The fifth final fleet was "Fleet 5". For the IOM class it is Iron (IOM
 *    Class Championship Regulations 14.1: Gold – Silver – Bronze – Copper –
 *    Iron). A stored decision that names "Fleet 5" is about Iron.
 *  - DGM left RRS Appendix A in 2017: a stored DGM is DNE, "Disqualification
 *    that is not excludable" (A10).
 *
 * The stored decisions are never rewritten: they are read as today's
 * (`currentDecision`), so the event, its standings and its explanations only
 * hold today's names.
 */
import {
  currentDecision,
  explainScore,
  finalStandings,
  overallStandings,
  qualifyingStandings,
  replay,
  undoLastRace,
  type Decision,
} from '../src';
import { boats, protest, sheet, stateOf } from './ported/helpers';

describe('an event stored when the fifth fleet was "Fleet 5"', () => {
  // 10 boats, 5 heats of 2; the first boat of each heat wins. Five fleets.
  const start: Decision[] = [
    ...boats(10),
    { type: 'heatsCreated', heatCount: 5 },
  ];
  const split: Decision[] = [
    ...start,
    ...stateOf(start).rounds[0].map((heat) => sheet(heat.id, 1, ...heat.boats)),
    { type: 'finalSeriesStarted' },
  ];
  const iron = stateOf(split).fleets![4];
  const [first, second] = iron.boats;
  // As an earlier version stored it: the races of "Fleet 5", a protest
  // decision in one of them and an RDG2 that averages another.
  const stored: Decision[] = [
    ...split,
    sheet('Fleet 5', 1, first, second),
    sheet('Fleet 5', 2, first, second),
    sheet('Fleet 5', 3, second, first),
    protest('Fleet 5', 3, first, {
      kind: 'RDG2',
      races: [{ heat: 'Fleet 5', race: 1 }],
    }),
  ];

  it('names the fleet Iron', () => {
    expect(iron.id).toBe('Iron');
    expect(stateOf(split).fleets!.map((fleet) => fleet.id)).toEqual([
      'Gold',
      'Silver',
      'Bronze',
      'Copper',
      'Iron',
    ]);
  });

  it('replays: the stored races are the races of Iron', () => {
    const result = replay(stored);
    expect(result.ok).toBe(true);
    const fleet = result.state.fleets![4];
    expect(fleet.id).toBe('Iron');
    expect(fleet.races.map((race) => race.ref)).toEqual([
      { heat: 'Iron', race: 1 },
      { heat: 'Iron', race: 2 },
      { heat: 'Iron', race: 3 },
    ]);
  });

  it('scores them: the RDG2 averages the race it named as "Fleet 5"', () => {
    const state = stateOf(stored);
    const standings = finalStandings(state).find((f) => f.fleet === 'Iron')!;
    const hers = standings.standings.find((s) => s.boat === first)!;
    // 1, 1, then redress: the average of race 1 = 1.
    expect(hers.scores.map((s) => [s.code, s.points])).toEqual([
      [undefined, 1],
      [undefined, 1],
      ['RDG2', 1],
    ]);
    expect(
      overallStandings(state).filter((s) => s.fleet === 'Iron'),
    ).toHaveLength(2);
  });

  it('gives the same event as the same decisions written with "Iron"', () => {
    const written = stored.map((decision) =>
      JSON.parse(JSON.stringify(decision).replace(/Fleet 5/g, 'Iron')),
    ) as Decision[];
    expect(stateOf(stored)).toEqual(stateOf(written));
  });

  it('a new race recorded as Iron continues the stored ones', () => {
    const result = replay([...stored, sheet('Iron', 4, first, second)]);
    expect(result.ok).toBe(true);
    expect(result.state.fleets![4].races).toHaveLength(4);
  });

  it.each(['Iron', 'Fleet 5'])(
    'undoing the last race of %s takes the stored decisions of that race out',
    (id) => {
      const undone = undoLastRace(stored, id);
      expect(undone.ok).toBe(true);
      if (!undone.ok) return;
      expect(undone.state.fleets![4].races).toHaveLength(2);
      // The race and the decision about it are gone; the rest is as stored.
      expect(undone.log).toEqual(stored.slice(0, -2));
    },
  );

  it("does not rewrite a decision that already uses today's names", () => {
    const decision = sheet('Iron', 1, first, second);
    expect(currentDecision(decision)).toBe(decision);
    const old = sheet('Fleet 5', 1, first, second);
    expect(currentDecision(old)).not.toBe(old);
    expect(old).toEqual(sheet('Fleet 5', 1, first, second));
  });

  it('"Fleet 6" stays "Fleet 6"', () => {
    const six: Decision[] = [
      ...boats(12),
      { type: 'heatsCreated', heatCount: 6 },
    ];
    const state = stateOf([
      ...six,
      ...stateOf(six).rounds[0].map((heat) => sheet(heat.id, 1, ...heat.boats)),
      { type: 'finalSeriesStarted' },
    ]);
    expect(state.fleets!.map((fleet) => fleet.id).slice(4)).toEqual([
      'Iron',
      'Fleet 6',
    ]);
  });
});

describe('an event stored with the code DGM', () => {
  // One heat of 4, four races. b1: DGM on the sheet in race 1 (an umpire's),
  // DGM by the protest committee in race 2, then 4th and 1st.
  const stored = [
    ...boats(4),
    { type: 'heatsCreated', heatCount: 1 },
    sheet('A1', 1, 'b1:DGM', 'b2', 'b3', 'b4'),
    sheet('A1', 2, 'b1', 'b2', 'b3', 'b4'),
    protest('A1', 2, 'b1', { kind: 'DGM' } as never),
    sheet('A1', 3, 'b2', 'b3', 'b4', 'b1'),
    sheet('A1', 4, 'b1', 'b2', 'b3', 'b4'),
  ] as Decision[];

  it('replays, and the event holds DNE', () => {
    const result = replay(stored);
    expect(result.ok).toBe(true);
    const [race1, race2] = result.state.rounds[0][0].races;
    expect(race1.lines.find((line) => line.boat === 'b1')!.code).toBe('DNE');
    expect(race2.protests.b1).toEqual({ kind: 'DNE' });
    expect(JSON.stringify(result.state)).not.toContain('DGM');
  });

  it('scores DNE: one more than the heat, never excluded (RRS 90.3(b))', () => {
    const { standings } = qualifyingStandings(stateOf(stored));
    const b1 = standings.find((s) => s.boat === 'b1')!;
    // Four races, one discard: both DNE stay, her 4th goes.
    expect(b1.scores.map((s) => [s.code, s.points, s.excluded])).toEqual([
      ['DNE', 5, false],
      ['DNE', 5, false],
      [undefined, 4, true],
      [undefined, 1, false],
    ]);
    expect(b1.total).toBe(11);
  });

  it('explains it as DNE', () => {
    const explained = explainScore(stateOf(stored), 'b1');
    const text = JSON.stringify(explained);
    expect(text).toContain('DNE');
    expect(text).not.toContain('DGM');
  });

  it('a new decision with DGM is read the same way, not refused', () => {
    const result = replay([
      ...stored,
      protest('A1', 4, 'b1', { kind: 'DGM' } as never),
    ]);
    expect(result.ok).toBe(true);
  });
});
