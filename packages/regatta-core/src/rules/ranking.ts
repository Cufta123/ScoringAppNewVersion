/**
 * Ranking a series: totals, then RRS A8 as changed by SHRS 5.7, and places
 * shared by boats no rule can separate (1, 2, 2, 4).
 */

/** One race score of one boat, as the tie-breaks see it. */
export interface TieScore {
  /** The physical race (same value = sailed in the same heat). */
  race: string;
  /** Sorts races in time; larger is later. */
  order: number;
  points: number;
}

/** Where two lists first differ, -1 when nowhere; a missing entry differs. */
export function firstDifference(a: readonly number[], b: readonly number[]) {
  for (let i = 0; i < Math.max(a.length, b.length); i += 1) {
    if ((a[i] ?? Infinity) !== (b[i] ?? Infinity)) return i;
  }
  return -1;
}

/** A8.1 / A8.2 list compare; a missing entry is the worst score. */
export function compareLists(a: readonly number[], b: readonly number[]) {
  const at = firstDifference(a, b);
  if (at < 0) return 0;
  return (a[at] ?? Infinity) < (b[at] ?? Infinity) ? -1 : 1;
}

export const bestFirst = (scores: readonly number[]) =>
  [...scores].sort((a, b) => a - b);

export const lastRaceFirst = (scores: readonly TieScore[]) =>
  [...scores].sort((a, b) => b.order - a.order).map((score) => score.points);

export interface Ranked<T> {
  item: T;
  place: number;
  /**
   * The tie-break went round in a circle (A ahead of B, B ahead of C, C
   * ahead of A: possible under 5.7(ii), which compares each pair on the
   * races they sailed together), so `fallback` placed this boat or a boat
   * of her tie above her.
   */
  circular?: boolean;
}

/**
 * Lowest total first. Equal totals are broken by `compare`, the higher
 * place first (SHRS 5.7(ii)(3)): the place goes to every tied boat no other
 * tied boat beats (no rule separates those from each other, so they share
 * it), then the rest are compared again for the next place. When every boat
 * is beaten by another (a circle, which the rules do not settle),
 * `fallback` decides the place. Within a shared place boats keep their
 * input order.
 */
export function rankByTotal<T>(
  items: readonly T[],
  total: (item: T) => number,
  compare: (a: T, b: T) => number,
  fallback: (a: T, b: T) => number = () => 0,
): Ranked<T>[] {
  const groups = new Map<number, T[]>();
  items.forEach((item) => {
    const key = total(item);
    groups.set(key, [...(groups.get(key) ?? []), item]);
  });
  const ranked: Ranked<T>[] = [];
  [...groups.keys()]
    .sort((a, b) => a - b)
    .forEach((key) => {
      const remaining = [...groups.get(key)!];
      let circle = false;
      while (remaining.length > 0) {
        // Every boat no remaining boat beats. If one beat another, the
        // other would not be here: they are all level with each other.
        const unbeaten = remaining.filter((candidate) =>
          remaining.every((other) => compare(other, candidate) >= 0),
        );
        if (unbeaten.length > 0) {
          const place = ranked.length + 1;
          const flag = circle ? { circular: true } : {};
          unbeaten.forEach((item) => {
            remaining.splice(remaining.indexOf(item), 1);
            ranked.push({ item, place, ...flag });
          });
        } else {
          circle = true;
          const item = [...remaining].sort(fallback)[0];
          remaining.splice(remaining.indexOf(item), 1);
          // A circle: she shares the place above only if no rule separates
          // her from ANY boat on it (the pairwise 5.7(ii) comparison is not
          // transitive).
          const above = ranked[ranked.length - 1];
          const onPlace =
            above !== undefined && total(above.item) === key
              ? ranked.filter((r) => r.place === above.place)
              : [];
          const shares =
            onPlace.length > 0 &&
            onPlace.every((r) => compare(r.item, item) === 0);
          ranked.push({
            item,
            place: shares ? above.place : ranked.length + 1,
            circular: true,
          });
        }
      }
    });
  return ranked;
}
