/**
 * Findings of the critical-code review (docs/review/fable-part-1.md). Each
 * test states what the rules give; each failed before its fix.
 */
import {
  compareBoats,
  explainScore,
  qualifyingStandings,
  replay,
  type Decision,
} from '../src';

const boat = (i: number, nat = 'CRO'): Decision => ({
  type: 'boatEntered',
  boat: { id: `b${i}`, nat, sail: String(i) },
});
const scored = (heat: string, race: number, ...boats: string[]): Decision => ({
  type: 'raceScored',
  race: { heat, race },
  lines: boats.map((id) => ({ boat: id })),
});
const reason = (log: Decision[]) => {
  const result = replay(log);
  return result.ok ? null : result.reason;
};
const scoresOf = (log: Decision[], id: string) =>
  qualifyingStandings(replay(log).state).standings.find((s) => s.boat === id)!
    .scores;

describe('F3: a late entry put into a heat that has already raced', () => {
  const log: Decision[] = [
    boat(1),
    boat(2),
    boat(3),
    boat(4),
    { type: 'heatsCreated', heatCount: 2 },
    scored('A1', 1, 'b1', 'b4'),
    boat(5),
    { type: 'boatAssigned', boat: 'b5', heat: 'A1' },
  ];
  it('can be removed again: she has not raced (R2)', () => {
    expect(reason([...log, { type: 'boatRemoved', boat: 'b5' }])).toBeNull();
  });
});

describe('F2: RDG2 naming a race by a heat the boat did not sail it in', () => {
  // Two heats. b5 enters after the heats are made: no heat in round 1
  // (DNC, largest heat 3, so 4 points). She wins A2, then gets RDG2 in A3.
  const log: Decision[] = [
    boat(1),
    boat(2),
    boat(3),
    boat(4),
    { type: 'heatsCreated', heatCount: 2 },
    boat(5),
    scored('A1', 1, 'b1', 'b4'),
    scored('B1', 1, 'b2', 'b3'),
    { type: 'roundCreated' },
    { type: 'boatAssigned', boat: 'b5', heat: 'A2' },
    scored('A2', 1, 'b5', 'b1', 'b3'),
    scored('B2', 1, 'b2', 'b4'),
    { type: 'roundCreated' },
  ];
  const rdg2 = (races: { heat: string; race: number }[]): Decision[] => {
    const round = replay(log).state.rounds[2];
    const heat = round.find((h) => h.boats.includes('b5'))!;
    const other = round.find((h) => h !== heat)!;
    return [
      ...log,
      scored(heat.id, 1, ...heat.boats),
      scored(other.id, 1, ...other.boats),
      {
        type: 'protestDecided',
        race: { heat: heat.id, race: 1 },
        boat: 'b5',
        outcome: { kind: 'RDG2', races },
      },
    ];
  };

  // Fixed in review part 3, on the rule text. RRS A9 averages "her points
  // in" races; in radio sailing "a race consists of one or more heats" (RRS
  // E1.2(c)), so every heat of a qualifying round sails the same race, and
  // a boat that entered is scored in every race (A2.2), DNC when she had
  // no heat (A5). The committee's choice is carried out as made (90.3(d)).

  // The leaderboard column of round 1 is, for b5, a DNC filed under one of
  // the round's races. The committee averages "the races before" (RRS
  // A9(b)): that DNC and her win in A2, (4 + 1) / 2 = 2.5. The library
  // used to leave the DNC out without a word and give 1.
  it('a round she had no heat in counts as her DNC', () => {
    const scores = scoresOf(
      rdg2([
        { heat: 'A1', race: 1 },
        { heat: 'A2', race: 1 },
      ]),
      'b5',
    );
    expect(scores[2].code).toBe('RDG2');
    expect(scores[2].points).toBe(2.5);
  });

  it('the same race named by the other heat of the round is the same DNC', () => {
    const scores = scoresOf(
      rdg2([
        { heat: 'B1', race: 1 },
        { heat: 'A2', race: 1 },
      ]),
      'b5',
    );
    expect(scores[2].points).toBe(2.5);
  });

  // B2 was sailed by other boats while she sailed A2. It is the same race
  // (round 2): her score in it is her win in A2. The library used to
  // accept the decision and leave the race out of the average.
  it('a race named by the heat she did not sail it in is her score in that race', () => {
    const scores = scoresOf(
      rdg2([
        { heat: 'A1', race: 1 },
        { heat: 'B2', race: 1 },
      ]),
      'b5',
    );
    expect(scores[2].points).toBe(2.5);
  });

  it('a race named by both of its heats is averaged once', () => {
    const scores = scoresOf(
      rdg2([
        { heat: 'A1', race: 1 },
        { heat: 'A2', race: 1 },
        { heat: 'B2', race: 1 },
      ]),
      'b5',
    );
    expect(scores[2].points).toBe(2.5);
  });

  it('the explanation lists the races averaged, her DNC among them', () => {
    const { state } = replay(
      rdg2([
        { heat: 'A1', race: 1 },
        { heat: 'A2', race: 1 },
      ]),
    );
    const explained = explainScore(state, 'b5');
    const race = explained.qualifying!.races[2];
    expect(race.points).toBe(2.5);
    expect(race.reason.text).toContain('Q1 4');
    expect(race.reason.text).toContain('Q2 1');
  });
});

describe('F5: RDG2 without a list of races', () => {
  it('is refused in words, not a crash', () => {
    const log = [
      boat(1),
      boat(2),
      { type: 'heatsCreated', heatCount: 1 },
      scored('A1', 1, 'b1', 'b2'),
      {
        type: 'protestDecided',
        race: { heat: 'A1', race: 1 },
        boat: 'b1',
        outcome: { kind: 'RDG2' },
      },
    ] as Decision[];
    expect(() => replay(log)).not.toThrow();
    expect(reason(log)).not.toBeNull();
  });
});

describe('F4: redress for a no-heat race, decided twice under different heats', () => {
  const log: Decision[] = [
    boat(1),
    boat(2),
    boat(3),
    boat(4),
    { type: 'heatsCreated', heatCount: 2 },
    boat(5),
    scored('A1', 1, 'b1', 'b4'),
    scored('B1', 1, 'b2', 'b3'),
  ];
  const rdg3 = (heat: string, points: number): Decision => ({
    type: 'protestDecided',
    race: { heat, race: 1 },
    boat: 'b5',
    outcome: { kind: 'RDG3', points },
  });
  it('the later decision is the one in force', () => {
    const scores = scoresOf([...log, rdg3('A1', 5), rdg3('B1', 7)], 'b5');
    expect(scores[0].points).toBe(7);
  });
  it('the later decision is the one in force (other order of heats)', () => {
    const scores = scoresOf([...log, rdg3('B1', 5), rdg3('A1', 7)], 'b5');
    expect(scores[0].points).toBe(7);
  });
  it('cleared under the other heat takes it back', () => {
    const scores = scoresOf(
      [
        ...log,
        rdg3('A1', 5),
        {
          type: 'protestDecided',
          race: { heat: 'B1', race: 1 },
          boat: 'b5',
          outcome: { kind: 'cleared' },
        },
      ],
      'b5',
    );
    expect(scores[0].code).toBe('DNC');
  });
});

describe('F1: boat order on a computer set to another language', () => {
  const original = String.prototype.localeCompare;
  afterEach(() => {
    // eslint-disable-next-line no-extend-native
    String.prototype.localeCompare = original;
  });
  it.each(['cs', 'sk', 'et', 'lt', 'cy'])(
    'is the same with the computer set to %s',
    (locale) => {
      // What a computer set to `locale` does when no language is named.
      // eslint-disable-next-line no-extend-native
      String.prototype.localeCompare = function localeCompare(
        this: string,
        that: string,
        locales?: Intl.LocalesArgument,
        options?: Intl.CollatorOptions,
      ) {
        return original.call(this, that, locales ?? locale, options);
      };
      const of = (nat: string) => ({ id: nat, nat, sail: '1' });
      // SHRS 3: alphabetical order of national letters.
      expect(compareBoats(of('CHI'), of('CRO'))).toBeLessThan(0);
      expect(compareBoats(of('CHN'), of('HUN'))).toBeLessThan(0);
      expect(compareBoats(of('CUB'), of('CZE'))).toBeLessThan(0);
      expect(compareBoats(of('CIV'), of('CYP'))).toBeLessThan(0);
      expect(compareBoats(of('PHI'), of('POL'))).toBeLessThan(0);
      expect(compareBoats(of('THA'), of('TUR'))).toBeLessThan(0);
    },
  );
});

describe('F6: a decision of the wrong shape', () => {
  const log: Decision[] = [
    boat(1),
    boat(2),
    boat(3),
    boat(4),
    { type: 'heatsCreated', heatCount: 2 },
    scored('A1', 1, 'b1', 'b4'),
  ];
  // A log can come from a backup file someone edited or a damaged one. The
  // types rule these out, a file does not; replay used to throw a TypeError
  // where every other problem is refused in words.
  it.each([
    [
      'a race with no lines',
      { type: 'raceScored', race: { heat: 'B1', race: 1 } },
    ],
    ['a race with no race named', { type: 'raceScored', lines: [] }],
    [
      'a correction with no lines',
      { type: 'raceCorrected', race: { heat: 'A1', race: 1 } },
    ],
    [
      'a protest decision with no outcome',
      { type: 'protestDecided', race: { heat: 'A1', race: 1 }, boat: 'b1' },
    ],
    ['an entry with no boat', { type: 'boatEntered' }],
    ['a settings change with no settings', { type: 'settingsChanged' }],
    [
      'fleets that are not lists',
      { type: 'finalSeriesStarted', fleets: 'Gold' },
    ],
    ['an empty decision', null],
    ['a decision that is a list', []],
    ['a decision with no kind', { race: { heat: 'A1', race: 1 } }],
    ['a race named by a number', { type: 'raceScored', race: 3, lines: [] }],
    [
      'a result sheet that is not a list',
      { type: 'raceScored', race: { heat: 'B1', race: 1 }, lines: 'b2,b3' },
    ],
    [
      'a result sheet whose lines are boat names',
      {
        type: 'raceScored',
        race: { heat: 'B1', race: 1 },
        lines: ['b2', 'b3'],
      },
    ],
    [
      'a protest decision whose outcome is a word',
      {
        type: 'protestDecided',
        race: { heat: 'A1', race: 1 },
        boat: 'b1',
        outcome: 'DSQ',
      },
    ],
    ['a boat removed without a boat', { type: 'boatRemoved' }],
    [
      'a boat put in a heat without a heat',
      { type: 'boatAssigned', boat: 'b1' },
    ],
    ['a boat moved without heats', { type: 'boatMoved', boat: 'b1' }],
    ['a round whose heats are a word', { type: 'roundCreated', heats: 'A' }],
  ])('%s is refused in words, not a crash', (_name, decision) => {
    expect(() => replay([...log, decision as Decision])).not.toThrow();
    const result = replay([...log, decision as Decision]);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.at).toBe(log.length);
    // Words for the race officer: no code, no "undefined", no stack.
    expect(result.reason).toMatch(
      /^One of the recorded decisions cannot be read: .+\. The record may be damaged, or was edited by hand\.$/,
    );
    expect(result.reason).not.toMatch(/undefined|null|TypeError|\{|\[/);
    // The event before it is untouched.
    expect(result.state).toEqual(replay(log).state);
  });

  it('a decision that names nothing it does not need is still accepted', () => {
    // Left out and written as nothing are the same: no list given.
    const start = [
      ...log.slice(0, 4),
      { type: 'heatsCreated', heatCount: 2, seeding: null, heats: null },
    ] as unknown as Decision[];
    expect(reason(start)).toBeNull();
    expect(
      reason([
        ...log,
        scored('B1', 1, 'b2', 'b3'),
        { type: 'finalSeriesStarted', fleets: null } as unknown as Decision,
      ]),
    ).toBeNull();
  });

  // Heats given as boat ids, not as lists of them: accepted, and the heats
  // then hold the letters of the ids ("b", "1") as boats.
  it('heats that are not lists of boats are refused', () => {
    const given = [
      ...log.slice(0, 4),
      { type: 'heatsCreated', heatCount: 2, heats: ['b1', 'b2'] },
    ] as unknown as Decision[];
    expect(reason(given)).not.toBeNull();
  });
});
