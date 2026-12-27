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
