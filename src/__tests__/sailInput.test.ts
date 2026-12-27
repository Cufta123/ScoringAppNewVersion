import {
  resolveTypedSails,
  tokenizeSailInput,
  typedAfterSkipped,
  typedAgain,
  whereUnknown,
} from '../renderer/utils/sailInput';
import { entryKeysFor } from '../shared/boatKeys';

describe('tokenizeSailInput', () => {
  it('splits on spaces, commas and semicolons', () => {
    expect(tokenizeSailInput('101 205,88;7')).toEqual([
      '101',
      '205',
      '88',
      '7',
    ]);
  });

  it('splits on the signs a number pad has beside its digits', () => {
    expect(tokenizeSailInput('101+205-88*7/12.5+')).toEqual([
      '101',
      '205',
      '88',
      '7',
      '12',
      '5',
    ]);
    expect(tokenizeSailInput('ITA-12+cro 7')).toEqual(['ITA-12', 'cro 7']);
  });

  it('leaves a sail number whole that has such a sign itself', () => {
    expect(tokenizeSailInput('12/a 7/8 5-6', ['12/A', '5-6', 7, 8])).toEqual([
      '12/a',
      '7',
      '8',
      '5-6',
    ]);
  });

  it('joins national letters to the number after them', () => {
    expect(tokenizeSailInput('ITA 12 cro 7 5')).toEqual([
      'ITA 12',
      'cro 7',
      '5',
    ]);
  });

  it('gives nothing for blank input', () => {
    expect(tokenizeSailInput('  , ; ')).toEqual([]);
  });
});

describe('resolveTypedSails', () => {
  const heat = [
    { boat_id: 1, sail_number: 12, country: 'ITA' },
    { boat_id: 2, sail_number: 12, country: 'CRO' },
    { boat_id: 3, sail_number: 7, country: 'CRO' },
  ];
  const keys = entryKeysFor(heat);
  const boats = heat.map((boat) => ({
    ...boat,
    key: keys.get(String(boat.boat_id))!,
  }));

  it('resolves a unique number and a boat named with her letters', () => {
    const result = resolveTypedSails(tokenizeSailInput('7 ita 12'), boats);
    expect(result).toEqual({
      validKeys: ['7', 'ITA 12'],
      ambiguous: [],
      unknown: [],
    });
  });

  // A single-digit number is worn with a 0 in front, and stored without it.
  it('finds a boat typed as her sail shows her, "07"', () => {
    const typed = tokenizeSailInput('07 ITA012 cro 07');
    expect(resolveTypedSails(typed, boats)).toEqual({
      validKeys: ['7', 'ITA 12'],
      ambiguous: [],
      unknown: [],
    });
    expect(resolveTypedSails(['012'], boats).ambiguous).toEqual([
      { number: '12', options: ['ITA 12', 'CRO 12'] },
    ]);
  });

  it('asks for the letters when two boats share the number', () => {
    const result = resolveTypedSails(['12'], boats);
    expect(result.validKeys).toEqual([]);
    expect(result.ambiguous).toEqual([
      { number: '12', options: ['ITA 12', 'CRO 12'] },
    ]);
    expect(result.unknown).toEqual([]);
  });

  it('reports numbers that are not in the heat, once each', () => {
    const result = resolveTypedSails(['99', '99', '7'], boats);
    expect(result.unknown).toEqual(['99']);
    expect(result.validKeys).toEqual(['7']);
  });

  it('lists a boat once when named twice', () => {
    const result = resolveTypedSails(['7', 'CRO 7'], boats);
    expect(result.validKeys).toEqual(['7']);
  });
});

describe('typedAfterSkipped', () => {
  const boats = ['101', '205', '88'].map((sail, i) => ({
    boat_id: i,
    sail_number: sail,
    country: 'CRO',
    key: sail,
  }));
  it.each([
    ['101 45 205 88', ['205', '88']],
    ['45 101', ['101']],
    ['101 205 45', []],
    ['101 cro205', []],
  ])('%s', (typed, after) => {
    expect(typedAfterSkipped(tokenizeSailInput(typed), boats)).toEqual(after);
  });
});

describe('typedAgain', () => {
  const boats = [101, 205, 7].map((sail) => ({
    boat_id: sail,
    sail_number: sail,
    country: 'CRO',
    key: String(sail),
  }));
  it.each([
    ['101 205', [], []],
    ['101 205 CRO101', [], ['101']],
    ['07 205 7 7', [], ['7']],
    ['205 101', ['101'], ['101']],
    ['45 45 205', [], []],
  ])('%s with %j scored', (typed, scored, again) => {
    expect(
      typedAgain(tokenizeSailInput(typed), boats, new Set(scored)),
    ).toEqual(again);
  });
});

describe('whereUnknown', () => {
  const heatOf = (
    heat_id: number,
    heat_name: string,
    sails: number[],
    heat_type = 'Qualifying',
  ) => ({
    heat_id,
    heat_name,
    heat_type,
    boats: sails.map((sail) => ({
      boat_id: sail,
      sail_number: sail,
      country: 'CRO',
    })),
  });
  const heats = [
    heatOf(1, 'Heat A1', [45, 101]),
    heatOf(2, 'Heat B1', [7, 88]),
    heatOf(3, 'Heat A2', [88, 101]),
    heatOf(4, 'Heat B2', [7, 45]),
  ];

  const HERE = heats[2];

  it('names the heat of the same round she is in', () => {
    expect(whereUnknown(['45', 'CRO 7'], HERE, heats)).toBe(
      'Sail 45 is in Heat B2, not in Heat A2. Sail CRO 7 is in Heat B2, not in Heat A2.',
    );
  });

  it('says when no boat of the event has the number, and what to do', () => {
    expect(whereUnknown(['45', '999', 'ITA 7'], HERE, heats)).toMatch(
      /^Sail 45 is in Heat B2, not in Heat A2\. No boat of this event has 999, ITA 7\. .*Entries page/,
    );
  });

  it('before the heats are read: the list of the heat', () => {
    expect(whereUnknown(['45'], HERE, [])).toBe(
      'Not in Heat A2: 45. Check the list on the left.',
    );
  });
});
