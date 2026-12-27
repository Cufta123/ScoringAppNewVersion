/**
 * A birthday from an import file, as it is stored: "1980-05-01".
 *
 * The template asks for that form, but a spreadsheet set to Croatian (or
 * German, Slovene, ...) saves the same day as "1.5.1980." when the file goes
 * through it, and the sailor on file then looked like someone else. Day and
 * month are not guessed: "5/1/1980" is 5 January or 1 May.
 *
 * Returns '' for no birthday and null for one that cannot be read.
 */
export default function readBirthday(value: unknown): string | null {
  const written = String(value ?? '')
    .trim()
    .replace(/\s+/g, '');
  if (!written) return '';
  const iso = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})\.?$/.exec(written);
  const dotted = /^(\d{1,2})\.(\d{1,2})\.(\d{4})\.?$/.exec(written);
  let parts: string[];
  if (iso) parts = [iso[1], iso[2], iso[3]];
  else if (dotted) parts = [dotted[3], dotted[2], dotted[1]];
  else return null;
  const [year, month, day] = parts.map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  const isADay =
    year >= 1900 &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day;
  return isADay ? date.toISOString().slice(0, 10) : null;
}
