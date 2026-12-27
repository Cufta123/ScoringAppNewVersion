import { bestFirst, firstDifference, levelGroups } from '../src';

describe('the RRS A8 lists', () => {
  it('differ at the first score that is not the same', () => {
    expect(firstDifference([1, 2, 5], [1, 3, 4])).toBe(1);
    expect(firstDifference([1, 2], [1, 2])).toBe(-1);
  });

  it('differ where one of them ends', () => {
    expect(firstDifference([1], [1, 2])).toBe(1);
    expect(firstDifference([], [])).toBe(-1);
  });

  it('are sorted best first without touching the scores given', () => {
    const scores = [10, 2, 1.5];
    expect(bestFirst(scores)).toEqual([1.5, 2, 10]);
    expect(scores).toEqual([10, 2, 1.5]);
  });
});

it('puts boats level with each other together (RRS A7)', () => {
  const groups = levelGroups([
    { boat: 'a' },
    { boat: 'b' },
    { boat: 'x', code: 'DNF' },
    { boat: 'c', tied: true },
    { boat: 'd' },
  ]);
  expect(groups.map((group) => group.map((line) => line.boat))).toEqual([
    ['a'],
    ['b', 'c'],
    ['d'],
  ]);
});
