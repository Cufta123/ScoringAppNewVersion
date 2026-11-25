/**
 * sheetPlaces: the finishing place each finisher holds on a result sheet
 * (RRS A7: boats level share the first place of their group).
 */
import { scoreRace, sheetPlaces, type RaceLine } from '../src';

const places = (lines: RaceLine[]) => Object.fromEntries(sheetPlaces(lines));

describe('sheetPlaces', () => {
  it('numbers finishers 1, 2, 3 with no tie', () => {
    expect(places([{ boat: 'a' }, { boat: 'b' }, { boat: 'c' }])).toEqual({
      a: 1,
      b: 2,
      c: 3,
    });
  });

  it('gives two boats level the first place of their group', () => {
    expect(
      places([{ boat: 'a' }, { boat: 'b' }, { boat: 'c', tied: true }]),
    ).toEqual({ a: 1, b: 2, c: 2 });
  });

  it('gives a three-boat tie 1, 1, 1 and the next finisher 4', () => {
    expect(
      places([
        { boat: 'a' },
        { boat: 'b', tied: true },
        { boat: 'c', tied: true },
        { boat: 'd' },
      ]),
    ).toEqual({ a: 1, b: 1, c: 1, d: 4 });
  });

  it('skips coded boats, also between finishers', () => {
    expect(
      places([
        { boat: 'a' },
        { boat: 'x', code: 'DNF' },
        { boat: 'b' },
        { boat: 'y', code: 'DNS' },
      ]),
    ).toEqual({ a: 1, b: 2 });
  });

  it('counts a penalty line as a finisher', () => {
    expect(
      places([{ boat: 'a', penalty: 'ZFP' }, { boat: 'b' }, { boat: 'c' }]),
    ).toEqual({ a: 1, b: 2, c: 3 });
  });

  it('starts a tied first finisher at place 1 (a sheet replay refuses)', () => {
    expect(places([{ boat: 'a', tied: true }, { boat: 'b' }])).toEqual({
      a: 1,
      b: 2,
    });
  });

  it('gives every finisher the place scoreRace gives her', () => {
    const sheets: RaceLine[][] = [
      [{ boat: 'a' }, { boat: 'b' }, { boat: 'c' }],
      [{ boat: 'a' }, { boat: 'b', tied: true }, { boat: 'c' }],
      [
        { boat: 'x', code: 'OCS' },
        { boat: 'a', penalty: 'SCP' },
        { boat: 'b' },
        { boat: 'c', tied: true },
        { boat: 'd', tied: true },
        { boat: 'y', code: 'DNF' },
        { boat: 'e', penalty: 'T1' },
      ],
      [{ boat: 'a', tied: true }, { boat: 'b', tied: true }, { boat: 'c' }],
    ];
    sheets.forEach((lines) => {
      const scored = scoreRace(
        { ref: { heat: 'A1', race: 1 }, lines, protests: {} },
        10,
      );
      const expected = Object.fromEntries(
        scored
          .filter((result) => result.place !== undefined)
          .map((result) => [result.boat, result.place]),
      );
      expect(places(lines)).toEqual(expected);
    });
  });
});
