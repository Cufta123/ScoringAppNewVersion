/**
 * Texts with places to fill in, in either language:
 *   "{name} is entered"
 *   "{n} {n|boat|boats}"             English: one, more
 *   "{n} {n|brod|broda|brodova}"     Croatian: 1, 21 | 2-4, 22-24 | the rest
 */
import type { AppLanguage } from './language';

export type TextValues = Record<string, string | number>;

/** A place: its name and, for a word that follows a number, its forms. */
export const PLACE = /\{(\w+)((?:\|[^{}|]*)*)\}/g;

const HEAT_TWICE = /(\bheat(?:a|u|om|ovi|ova|ovima)?:? \**)Heat (?=\w)/gi;

const formOf = (
  count: number,
  forms: string[],
  language: AppLanguage,
): string => {
  if (language === 'en') return count === 1 ? forms[0] : forms[1];
  const n = Math.abs(count);
  if (!Number.isInteger(n)) return forms[1];
  const [last, lastTwo] = [n % 10, n % 100];
  if (last === 1 && lastTwo !== 11) return forms[0];
  if (last >= 2 && last <= 4 && (lastTwo < 12 || lastTwo > 14)) return forms[1];
  return forms[2] ?? forms[1];
};

export default function fill(
  text: string,
  values: TextValues,
  language: AppLanguage,
): string {
  const filled = text.replace(PLACE, (place, name: string, forms: string) => {
    const value = values[name];
    if (value === undefined) return place;
    return forms
      ? formOf(Number(value), forms.slice(1).split('|'), language)
      : String(value);
  });
  // A heat is stored as "Heat B2": said after "heat", it needs its word once.
  return language === 'hr' ? filled.replace(HEAT_TWICE, '$1') : filled;
}
