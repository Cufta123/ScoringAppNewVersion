/**
 * The sailors list as an Excel workbook: reading one, and the template. It is
 * read into the same text as a CSV file, one line per row, so both go through
 * the same checks (sailorCsv.ts) and "line 5" is row 5 of the sheet.
 */
import type ExcelJS from 'exceljs';
import Papa from 'papaparse';
import { t } from '../../shared/i18n';
import { isHeadingRow } from './sailorColumns';

/** ExcelJS is big: loaded when first needed, as for the exports. */
const excel = async () => (await import('exceljs')).default;

/** A cell as the officer sees it: a formula's result, a date as a day. */
function cellText(value: ExcelJS.CellValue): string {
  if (value == null) return '';
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  if (typeof value !== 'object') return String(value);
  if ('richText' in value)
    return value.richText.map((run) => run.text).join('');
  if ('result' in value) return cellText(value.result as ExcelJS.CellValue);
  if ('text' in value) return cellText(value.text as ExcelJS.CellValue);
  return '';
}

interface SheetRows {
  /** Every row from the first, the empty ones too. */
  rows: string[][];
  /** Rows with something in them that Excel does not show (a filter). */
  hidden: number;
}

/** What Excel shows of a sheet: a hidden row is as good as empty. */
function rowsOf(sheet: ExcelJS.Worksheet): SheetRows {
  const rows: string[][] = [];
  let hidden = 0;
  sheet.eachRow((row, number) => {
    while (rows.length < number - 1) rows.push([]);
    const cells: string[] = [];
    row.eachCell({ includeEmpty: true }, (cell, column) => {
      // One line per row, whatever is in the cells.
      cells[column - 1] = cellText(cell.value).replace(/\s+/g, ' ').trim();
    });
    const found = Array.from(cells, (cell) => cell ?? '');
    const leftOut = row.hidden && !isHeadingRow(found);
    if (leftOut && found.some(Boolean)) hidden += 1;
    rows.push(leftOut ? [] : found);
  });
  return { rows, hidden };
}

const PROTECTED =
  'This Excel file could not be read. If it has a password, or is an old .xls file, open it in Excel, choose File > Save As, pick “Excel Workbook (.xlsx)” with no password, and choose the new file here. If that file cannot be read either, save it as CSV.';

/** What ExcelJS has read before it puts the workbook together. */
interface WorkbookParts {
  worksheets: { drawing?: unknown; tables?: unknown[] }[];
  /** Per sheet, the other parts of the file it points to. */
  worksheetRels: Record<string, { Type: string }[]>;
  drawings: object;
  tables: object;
}

interface Reader {
  reconcile: (model: WorkbookParts, options: unknown) => void;
}

/**
 * Only the cells matter. ExcelJS finds the comments, tables and charts of a
 * file made by Excel, but fails on one from a website or a program that names
 * their place in the file in the other permitted way ("/xl/tables/…"). They
 * are left out before it looks for them; it has no option for that.
 */
function readOnlyCells(xlsx: ExcelJS.Xlsx): void {
  const reader = xlsx as unknown as Reader;
  const putTogether = reader.reconcile.bind(reader);
  reader.reconcile = (model, options) => {
    model.worksheets.forEach((sheet) => {
      sheet.drawing = undefined;
      sheet.tables = [];
    });
    Object.entries(model.worksheetRels).forEach(([sheet, parts]) => {
      model.worksheetRels[sheet] = parts.filter(({ Type }) =>
        Type.endsWith('/hyperlink'),
      );
    });
    model.drawings = {};
    model.tables = {};
    putTogether(model, options);
  };
}

/** Whether the bytes are an old .xls (or a workbook with a password). */
const isOldWorkbook = (bytes: Uint8Array): boolean =>
  [0xd0, 0xcf, 0x11, 0xe0].every((byte, i) => bytes[i] === byte);

/** Whether the bytes are an .xlsx, whatever the file is called. */
export const isWorkbook = (bytes: Uint8Array): boolean =>
  (bytes[0] === 0x50 && bytes[1] === 0x4b) || isOldWorkbook(bytes);

/**
 * The sheet with the sailors as CSV text; without one, the first in use. A
 * sheet that is hidden in Excel (last year's) comes after those that are not.
 */
export async function readWorkbook(
  bytes: Uint8Array,
): Promise<{ csv: string; hiddenRows: number }> {
  if (isOldWorkbook(bytes)) throw new Error(PROTECTED);
  const workbook = new (await excel()).Workbook();
  readOnlyCells(workbook.xlsx);
  try {
    await workbook.xlsx.load(bytes.slice().buffer as ExcelJS.Buffer);
  } catch {
    throw new Error(PROTECTED);
  }
  const isShown = (sheet: ExcelJS.Worksheet) => sheet.state === 'visible';
  const sheets = [
    ...workbook.worksheets.filter(isShown),
    ...workbook.worksheets.filter((sheet) => !isShown(sheet)),
  ].map(rowsOf);
  const { rows, hidden } = sheets.find((sheet) =>
    sheet.rows.some(isHeadingRow),
  ) ??
    sheets.find((sheet) => sheet.rows.length > 0) ?? { rows: [], hidden: 0 };
  // As wide as the widest: a short row is not a damaged one here.
  const width = Math.max(0, ...rows.map((row) => row.length));
  const csv = Papa.unparse(
    rows.map((row) =>
      row.some(Boolean)
        ? Array.from({ length: width }, (_, i) => row[i] ?? '')
        : [],
    ),
  );
  return { csv, hiddenRows: hidden };
}

/** Its headings in the language of the app: the import knows both. */
const templateRows = () => [
  [
    t('First name'),
    t('Surname'),
    t('Country'),
    t('Sail number'),
    t('Club'),
    t('Subgroup'),
    t('Boat model'),
    t('Birthday'),
  ],
  ['John', 'Doe', 'CRO', 45, 'JK Zagreb', 'M', 'IOM', ''],
  ['Jane', 'Smith', 'SLO', 67, 'JK Piran', 'U16', 'IOM', ''],
];

/** An empty list to fill in, with two examples to write over. */
export async function sailorsTemplate(): Promise<ArrayBuffer> {
  const workbook = new (await excel()).Workbook();
  const sheet = workbook.addWorksheet(t('Sailors'), {
    views: [{ state: 'frozen', ySplit: 1 }],
  });
  sheet.addRows(templateRows());
  sheet.getRow(1).font = { bold: true };
  sheet.columns.forEach((column) => {
    column.width = 16;
  });
  return new Uint8Array(await workbook.xlsx.writeBuffer()).buffer;
}
