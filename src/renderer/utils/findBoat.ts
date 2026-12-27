import { storedSail } from '../../shared/boatKeys';

interface ListedBoat {
  country?: string | null;
  sail_number?: number | string | null;
  name?: string | null;
  surname?: string | null;
  club?: string;
}

/** "Šarić" and "SARIC" are one word: many keyboards have no Š. */
const plain = (text: unknown): string =>
  String(text ?? '')
    .toLowerCase()
    .replace(/đ/g, 'd')
    .normalize('NFD')
    .replace(/\p{M}/gu, '');

/**
 * Whether a boat of a list is one looked for: every word typed is in
 * her country, sailor or club, and a number begins her sail number ("12" is
 * 12 and 120, not 512; "07" is 7). "CRO 12", "cro12" and "ana spl" all work.
 */
export default function isLookedFor(boat: ListedBoat, typed: string): boolean {
  const words = plain(typed)
    .replace(/([a-z])(\d)/g, '$1 $2')
    .split(/[\s,-]+/)
    .filter(Boolean);
  const text = [boat.country, boat.name, boat.surname, boat.club]
    .map(plain)
    .join(' ');
  const sail = plain(storedSail(boat.sail_number));
  return words.every((word) =>
    /^\d/.test(word)
      ? sail.startsWith(storedSail(word))
      : text.includes(word) || sail.startsWith(word),
  );
}

/**
 * Whether a line of text names what was typed, for the history. "cro12" and
 * "CRO-07" are looked for as the history writes them ("CRO 12", "CRO 7"), and
 * a number is a whole one: "ITA 3" is not in "ITA 30", nor "3" in "13".
 */
export function mentions(text: string, typed: string): boolean {
  const needle = plain(typed.trim()).replace(
    /\b([a-z]{2,3})[\s-]*0*(\d)/g,
    '$1 $2',
  );
  const hay = plain(text);
  const digitAt = (at: number) => /\d/.test(hay.charAt(at));
  let at = hay.indexOf(needle);
  while (at >= 0) {
    const end = at + needle.length;
    const cutsNumber =
      (digitAt(at) && digitAt(at - 1)) || (digitAt(end - 1) && digitAt(end));
    if (!cutsNumber) return true;
    at = hay.indexOf(needle, at + 1);
  }
  return false;
}
