/**
 * Reading the sailors CSV: the text of the file, and what is wrong with its
 * rows before anything is imported.
 */
import Papa from 'papaparse';
import nations from './nations';
import IOC_NATIONS, { FORMER_LETTERS } from '../constants/iocNations';
import readBirthday from '../../shared/birthday';
import { normalizeEntryKey } from '../../shared/boatKeys';
import { importColumns, isHeadingRow, REQUIRED_COLUMNS } from './sailorColumns';
import {
  categoryNameToSubgroup,
  subgroupToCategoryName,
} from '../../shared/subgroups';

/**
 * The text of a CSV file. Excel's plain "CSV" is not UTF-8 but the computer's
 * own code page, on a Croatian (or Slovenian, Czech, Polish) Windows 1250:
 * read as UTF-8, "Lukšić" lost its letters for good. Text that is not valid
 * UTF-8 is therefore read as Windows-1250.
 */
export function decodeCsv(bytes: ArrayBuffer | Uint8Array): string {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder('windows-1250').decode(bytes);
  }
}

const text = (value: unknown) => String(value ?? '').trim();

/** A row of the file with the line it is on, as Excel numbers it. */
interface CsvRow {
  line: number;
  row: Record<string, string>;
}

/**
 * Whether a quoted cell is still open at the end of a line. Quotes open a
 * cell only at its start (JK 5" is just text), and "" inside one is a quote.
 */
const leavesCellOpen = (line: string, open: boolean): boolean => {
  let rest = line;
  if (open) {
    const end = /^(?:[^"]|"")*"(?!")/.exec(line);
    if (!end) return true;
    rest = line.slice(end[0].length);
  }
  const unclosed = rest.replace(/(^|[,;\t|])"(?:[^"]|"")*"(?!")/g, '$1');
  return /[,;\t|]"/.test(unclosed) || (!open && unclosed.startsWith('"'));
};

/**
 * The file line of each data row the parser gives. It leaves empty lines out,
 * so the n-th row is not on line n + 1 once the file has one; and a cell with
 * a line break in it (Alt+Enter in Excel, written in quotes) makes one row of
 * two lines.
 */
function dataLines(csv: string): number[] {
  const starts: number[] = [];
  let open = false;
  csv.split(/\r\n|\n|\r/).forEach((content, index) => {
    if (!open && content !== '') starts.push(index + 1);
    open = leavesCellOpen(content, open);
  });
  return starts.slice(1); // the header
}

/**
 * The rows with anything in them. Excel saves the empty rows under a table
 * (and formatted ones between) as ",,,,": those are no sailors.
 */
function filledRows(rows: Record<string, string>[], lines: number[]): CsvRow[] {
  return rows.flatMap((row, index) =>
    Object.values(row).some((value) => text(value) !== '')
      ? [{ line: lines[index] ?? index + 2, row }]
      : [],
  );
}

/** The code of a country given by name, two-letter or former code, if clear. */
const suggestedCode = (given: string): string | null => {
  const former = FORMER_LETTERS[given.toUpperCase()];
  if (former) return former;
  const wanted = given.toLowerCase();
  const match = Object.entries(IOC_NATIONS).find(
    ([, nation]) =>
      nation.name.toLowerCase() === wanted ||
      nation.flag.toLowerCase() === wanted,
  );
  if (match) return match[0];
  return (
    nations('hr').find(({ name }) => name.toLowerCase() === wanted)?.code ??
    null
  );
};

const COLUMN_NAMES: Record<(typeof REQUIRED_COLUMNS)[number], string> = {
  name: 'first name',
  surname: 'surname',
  sail_number: 'sail number',
  country: 'country',
};

/** What a row lacks to be entered, in words; empty when she can be. */
const missingInRow = (row: Record<string, unknown>): string[] =>
  REQUIRED_COLUMNS.filter((column) => !text(row[column])).map(
    (column) => COLUMN_NAMES[column],
  );

/**
 * One sentence per value the add form would not accept either: a country that
 * is not an IOC code (she would be another boat than the same one entered by
 * the form, seeded in the wrong order and without a flag), national letters
 * in the sail number, a subgroup the app does not know (it became Open
 * without a word), a birthday that is no date. Rows with a required field missing are not wrong values:
 * the preview lists them (`missingInRow`) and the import leaves them out.
 */
export function csvRowProblems(rows: CsvRow[]): string[] {
  return rows.flatMap(({ row, line }) => {
    const where = `Line ${line} of the file`;
    const problems: string[] = [];
    const country = text(row.country);
    if (
      country &&
      !Object.prototype.hasOwnProperty.call(IOC_NATIONS, country.toUpperCase())
    ) {
      const code = suggestedCode(country);
      problems.push(
        `${where}: "${country}" is not an IOC country code${code ? ` (use ${code})` : ', such as CRO or SLO'}.`,
      );
    }
    const sail = text(row.sail_number);
    if (/^[A-Za-z]{2,3}[\s-]*\d/.test(sail)) {
      problems.push(
        `${where}: write the sail number without the national letters ("${sail.replace(/^[A-Za-z]+[\s-]*/, '')}", not "${sail}").`,
      );
    }
    const subgroup = text(row.category_name);
    if (
      subgroup &&
      !subgroupToCategoryName(subgroup) &&
      !categoryNameToSubgroup(subgroup)
    ) {
      problems.push(
        `${where}: "${subgroup}" is not a subgroup. Use M, GM, L, U25 or U16, or leave it empty.`,
      );
    }
    const birthday = text(row.birthday);
    if (readBirthday(birthday) === null) {
      problems.push(
        `${where}: "${birthday}" is not a birthday the app can read. Write it as 1980-05-31 (year-month-day), or leave it empty.`,
      );
    }
    return problems;
  });
}

/**
 * One sentence per boat the file has twice under different sailors (a sail
 * number mistyped): only the first would be entered, and the other sailor
 * would be missing. The same sailor twice is only entered once.
 */
function repeatedBoats(rows: CsvRow[]): string[] {
  const seen = new Map<string, { line: number; who: string }>();
  return rows.flatMap(({ row, line }) => {
    if (missingInRow(row).length > 0) return [];
    const boat = `${text(row.country).toUpperCase()} ${normalizeEntryKey(row.sail_number)}`;
    const who = `${text(row.name)} ${text(row.surname)}`;
    const first = seen.get(boat);
    if (!first) {
      seen.set(boat, { line, who });
      return [];
    }
    return first.who.toLocaleLowerCase() === who.toLocaleLowerCase()
      ? []
      : [
          `Line ${line} of the file: ${boat} is ${who}, but on line ${first.line} she is ${first.who}. Correct one of the two.`,
        ];
  });
}

type SailorsFile =
  | {
      ok: true;
      /** The rows that can be entered. */
      sailors: CsvRow[];
      /** The rows that cannot, one line each with what they lack. */
      incomplete: string[];
    }
  | { ok: false; problems: string[] };

/** A list has its headings on top, under a title at the most. */
const LINES_WITH_HEADINGS = 30;

/**
 * Where the list begins: the line with its headings. Above it can be a title,
 * empty rows, or the "sep=;" Excel reads. Without such a line, the first with
 * anything in it, to say what is missing.
 */
function findHeadings(lines: string[]): { index: number; cells: string[] } {
  const top = lines.slice(0, LINES_WITH_HEADINGS).map((line, index) => ({
    index,
    cells: (Papa.parse<string[]>(line).data[0] ?? []).map(text),
  }));
  return (
    top.find(({ cells }) => isHeadingRow(cells)) ??
    top.find(
      ({ cells }) => cells.some(Boolean) && !/^sep=/i.test(cells[0]),
    ) ?? { index: 0, cells: [] }
  );
}

/** What to do about a file without the columns a sailor needs. */
function missingColumns(cells: string[], missing: string[]): string[] {
  const names = missing.map(
    (column) => COLUMN_NAMES[column as keyof typeof COLUMN_NAMES],
  );
  const found = cells.filter(Boolean).slice(0, 12);
  return [
    `The file has no column for: ${names.join(', ')}.`,
    ...(found.length > 0
      ? [`The headings found are: ${found.join(', ')}.`]
      : []),
    ...(missing.includes('surname') && !missing.includes('name')
      ? ['The first name and the surname must be in two columns.']
      : []),
    'Write the headings in the first row as in the template, then choose the file again.',
  ];
}

/** The sailors in a CSV file, or everything to correct in it first. */
export function readSailors(file: string): SailorsFile {
  const refuse = (...problems: string[]) => ({ ok: false as const, problems });
  const fileLines = file.split(/\r\n|\n|\r/);
  if (!fileLines.some((line) => line.trim())) {
    return refuse('There are no sailors in this file.');
  }
  const headings = findHeadings(fileLines);
  const columns = importColumns(headings.cells);
  const missing = REQUIRED_COLUMNS.filter((c) => !columns.includes(c));
  if (missing.length > 0) {
    return refuse(...missingColumns(headings.cells, missing));
  }
  const csv = fileLines.slice(headings.index).join('\n');
  const lines = dataLines(csv).map((line) => line + headings.index);
  const { data, errors } = Papa.parse<Record<string, string>>(csv, {
    header: true,
    skipEmptyLines: true,
    transformHeader: (heading, index) => columns[index] ?? heading,
  });
  if (errors.length > 0) {
    return refuse(
      ...errors.map((err) =>
        typeof err.row === 'number'
          ? `Line ${lines[err.row] ?? err.row + 2} of the file: ${err.message}`
          : `The file could not be read: ${err.message}`,
      ),
    );
  }
  const filled = filledRows(data, lines);
  if (filled.length === 0) {
    return refuse('There are no sailors in this file.');
  }
  const problems = [...csvRowProblems(filled), ...repeatedBoats(filled)];
  if (problems.length > 0) return refuse(...problems);

  const sailors = filled.filter(({ row }) => missingInRow(row).length === 0);
  const incomplete = filled.flatMap(({ row, line }) => {
    const lacks = missingInRow(row);
    if (lacks.length === 0) return [];
    const who = [row.name, row.surname, row.country, row.sail_number]
      .map(text)
      .filter(Boolean)
      .join(' ');
    return [`Line ${line}: ${who || 'no name'} — no ${lacks.join(', ')}`];
  });
  if (sailors.length === 0) {
    return refuse('No row of this file can be entered.', ...incomplete);
  }
  return { ok: true, sailors, incomplete };
}
