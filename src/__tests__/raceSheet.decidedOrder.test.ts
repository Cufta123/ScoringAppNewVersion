/**
 * A race office correction in a race with a disqualified boat: the corrected
 * sheet keeps her between the boats she finished between (SHRS 3.1(5) seeds
 * the next round from it, and it is what counts if the DSQ is taken back).
 */
import type { RaceLine } from 'regatta-core';
import { keepOrderOfDecided } from '../main/functions/raceSheet';

/** "a b=c d:DNF": b and c level, d with a code. */
const sheet = (text: string): RaceLine[] =>
  text.split(' ').flatMap((group) =>
    group.split('=').map((boat, i) => {
      const [name, code] = boat.split(':');
      return {
        boat: name,
        ...(code ? { code: code as 'DNF' } : {}),
        ...(i > 0 ? { tied: true } : {}),
      };
    }),
  );
const words = (lines: RaceLine[]) =>
  lines
    .map((line, i) => {
      const join = line.tied ? '=' : ' ';
      return `${i > 0 ? join : ''}${line.boat}${line.code ? `:${line.code}` : ''}`;
    })
    .join('');

// D is the disqualified boat; `rebuilt` has her at the number of her place.
it.each([
  ['a boat ahead drops out', 'a D b c', 'b D c a:DNF', 'a', 'D b c a:DNF'],
  ['a boat ahead moves behind', 'a D b', 'b D a', 'a', 'D b a'],
  ['a boat behind moves ahead', 'a D b', 'b D a', 'b', 'b a D'],
  ['a boat is put in ahead', 'a D b c:DNF', 'c D a b', 'c', 'c a D b'],
  ['level with a boat', 'a b=D c', 'b D c a:DNF', 'a', 'b=D c a:DNF'],
  ['nothing ahead', 'D a b', 'D b a', 'b', 'D b a'],
])('%s', (_case, before, rebuilt, moved, after) => {
  expect(
    words(
      keepOrderOfDecided(
        sheet(rebuilt),
        sheet(before),
        new Set(['D']),
        new Set([moved]),
      ),
    ),
  ).toBe(after);
});

it('two disqualified boats stay in their order, and level when they were', () => {
  const fix = (before: string, rebuilt: string) =>
    words(
      keepOrderOfDecided(
        sheet(rebuilt),
        sheet(before),
        new Set(['D', 'E']),
        new Set(['a']),
      ),
    );
  expect(fix('a D E b', 'b D E a:DNF')).toBe('D E b a:DNF');
  expect(fix('a D=E b', 'b D E a:DNF')).toBe('D=E b a:DNF');
});
