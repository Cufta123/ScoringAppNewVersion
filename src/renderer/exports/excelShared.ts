/**
 * What the three Excel workbooks have in common: the title block, the logo,
 * the header-row style, the page setup and the signature lines.
 */
import type ExcelJS from 'exceljs';
import { formatDateTimeShort } from '../utils/formatDate';
import { eventDetails, signatureLabels } from './documentCopy';
import { stringsFor } from './i18n';
import { imageDimensions } from './logo';
import type {
  CommonDocumentOptions,
  DocumentContext,
  DocumentStatus,
  Orientation,
} from './types';

export const NAVY = 'FF14233F';
export const NAVY_LIGHT = 'FF24385C';
const ZEBRA = 'FFF5F7FB';
export const RULE = 'FFCDD5E0';
const WHITE = 'FFFFFFFF';
export const INK = 'FF1B2433';
export const MUTED = 'FF566274';
export const DANGER = 'FFB3261E';
export const GREEN = 'FF0B6B57';
export const GREY = 'FF6B7686';

const STATUS_FILL: Record<DocumentStatus, { fill: string; font: string }> = {
  provisional: { fill: 'FFFFF1D6', font: 'FF7A4300' },
  official: { fill: 'FF0B6B57', font: WHITE },
  final: { fill: 'FF111A2B', font: WHITE },
};

/** "FF8A6800" for a "#8a6800" colour. */
/** The one typeface of the sheets, in a size and colour. */
export const calibri = (
  size: number,
  color: string,
  style: Partial<ExcelJS.Font> = {},
): Partial<ExcelJS.Font> => ({
  name: 'Calibri',
  size,
  ...style,
  color: { argb: color },
});

export const solidFill = (color: string): ExcelJS.FillPattern => ({
  type: 'pattern',
  pattern: 'solid',
  fgColor: { argb: color },
});

export const argb = (hex: string): string =>
  `FF${hex.replace('#', '').toUpperCase()}`;

/**
 * A sheet name Excel accepts: at most 31 characters, none of : \ / ? * [ ],
 * and not "History", which Excel keeps to itself. An apostrophe may not be at
 * either end, and ExcelJS writes one inside unescaped into the print setup (a
 * damaged workbook), so it becomes a typographic one.
 */
const sheetName = (value: string): string => {
  const name = value
    .replace(/[:\\/?*[\]]/g, ' ')
    .replace(/'/g, '’')
    .trim()
    .slice(0, 31)
    .trim();
  return !name || /^history$/i.test(name) ? 'Sheet' : name;
};

/**
 * Text after a "&8" (font size) code of a header or footer: "&" is doubled,
 * and a text that starts with a digit is set apart by a space, or its number
 * is read as part of the size ("&82026 Europeans" prints "Europeans").
 */
const footerText = (value: string): string =>
  value.replace(/&/g, '&&').replace(/^(?=\d)/, ' ');

/** The title block spans, and a page prints, at least this many columns. */
const TITLE_COLUMNS = 6;

/** Width of a column nobody gave a width, in Excel's units. */
const DEFAULT_COLUMN_WIDTH = 9.14;

/** One unit of column width in points (7 pixels). */
const COLUMN_UNIT_PT = 5.25;

const columnWidth = (sheet: ExcelJS.Worksheet, column: number): number =>
  sheet.getColumn(column).width ?? DEFAULT_COLUMN_WIDTH;

/** What Excel keeps free at the sides of a cell. */
const CELL_PADDING_PT = 3.75;

/** One unit of column width in pixels. */
const COLUMN_UNIT_PX = 7;

/** Excel's own unit of length for pictures. */
const EMU_PER_PIXEL = 9525;

/**
 * Where the logo goes: its right edge on the right edge of column `last`,
 * 60 px high at most, as wide as the picture's shape asks, never stretched.
 * `column` is the one its left edge is in, `offset` pixels from its start.
 */
const logoPlace = (
  sheet: ExcelJS.Worksheet,
  last: number,
  logo: { width: number; height: number },
) => {
  const width = Math.min(170, Math.round((logo.width / logo.height) * 60));
  const height = Math.round((width * logo.height) / logo.width);
  let column = last;
  let room = columnWidth(sheet, column) * COLUMN_UNIT_PX;
  while (room < width && column > 1) {
    column -= 1;
    room += columnWidth(sheet, column) * COLUMN_UNIT_PX;
  }
  return { column, offset: Math.max(0, room - width), width, height };
};

/** Width of a letter in bold Calibri, as a part of the font size. */
const letterWidth = (letter: string): number => {
  if (letter === ' ') return 0.23;
  return /[\p{Lu}\d]/u.test(letter) ? 0.57 : 0.46;
};

/**
 * How many lines `value` takes when wrapped into `width` points. Excel does
 * not make a merged row taller by itself, so what does not fit is cut off,
 * on the screen and on paper.
 */
const linesNeeded = (value: string, size: number, width: number): number => {
  const measure = (text: string) =>
    [...text].reduce((sum, letter) => sum + letterWidth(letter) * size, 0);
  let lines = 1;
  let used = 0;
  value.split(' ').forEach((word) => {
    const wide = measure(word);
    if (used > 0 && used + measure(' ') + wide > width) {
      lines += 1;
      used = 0;
    }
    used += (used > 0 ? measure(' ') : 0) + wide;
    // A word longer than the line is broken by Excel.
    while (used > width) {
      lines += 1;
      used -= width;
    }
  });
  return lines;
};

/**
 * The event name for the footer, on one line beside the page number. Excel
 * takes at most 255 characters for the whole footer.
 */
const shortened = (name: string): string =>
  [...name].length > 100
    ? `${[...name].slice(0, 99).join('').trimEnd()}…`
    : name;

interface TitleBlock {
  /** Number of columns the table below uses. */
  columns: number;
  title: string;
  statusLabel?: string;
  status: DocumentStatus | null;
  /** Wording of the "as of" line; "Results as of" unless given. */
  asOfLabel?: string;
  summary?: string;
}

/**
 * Event name, venue / dates / class, document title, status and as-of line as
 * merged cells at the top of the sheet; the logo sits at the top right. Returns
 * the row the table may start at.
 */
export const writeTitleBlock = (
  workbook: ExcelJS.Workbook,
  sheet: ExcelJS.Worksheet,
  common: CommonDocumentOptions,
  context: DocumentContext,
  block: TitleBlock,
): number => {
  const strings = stringsFor(common.language);
  const { event } = context;
  const last = Math.max(block.columns, TITLE_COLUMNS);
  const logo = event.logo ? imageDimensions(event.logo) : null;
  const picture = logo ? logoPlace(sheet, last, logo) : null;
  // The right-hand corner is the logo's; the badge and the as-of line need
  // three columns.
  const textLast = picture ? Math.max(3, picture.column - 1) : last;

  let textWidth = 0;
  for (let column = 1; column <= textLast; column += 1) {
    textWidth += columnWidth(sheet, column) * COLUMN_UNIT_PT;
  }

  const mergedRow = (
    row: number,
    value: string,
    font: Partial<ExcelJS.Font> & { size: number },
    height: number,
  ) => {
    const lines = linesNeeded(value, font.size, textWidth);
    sheet.mergeCells(row, 1, row, textLast);
    const cell = sheet.getCell(row, 1);
    cell.value = value;
    cell.font = { name: 'Calibri', ...font };
    cell.alignment = {
      vertical: 'middle',
      horizontal: 'left',
      wrapText: lines > 1,
    };
    sheet.getRow(row).height = height * lines;
  };

  mergedRow(1, event.name, { size: 18, bold: true, color: { argb: NAVY } }, 27);
  const meta = eventDetails(common, context).join('  |  ');
  mergedRow(2, meta, { size: 10, color: { argb: MUTED } }, 17);
  mergedRow(3, block.title, { size: 14, bold: true, color: { argb: INK } }, 24);

  // Row 4: the status badge, then the as-of line.
  sheet.getRow(4).height = 20;
  let nextColumn = 1;
  if (block.status && block.statusLabel) {
    const style = STATUS_FILL[block.status];
    sheet.mergeCells(4, 1, 4, 2);
    const badge = sheet.getCell(4, 1);
    badge.value = block.statusLabel.toUpperCase();
    badge.font = calibri(10, style.font, { bold: true });
    badge.fill = solidFill(style.fill);
    badge.alignment = { horizontal: 'center', vertical: 'middle' };
    nextColumn = 3;
  }
  sheet.mergeCells(4, nextColumn, 4, textLast);
  const asOf = sheet.getCell(4, nextColumn);
  asOf.value = `${block.asOfLabel ?? strings.resultsAsOf} ${formatDateTimeShort(context.generatedAt)}`;
  asOf.font = calibri(10, MUTED);
  asOf.alignment = {
    vertical: 'middle',
    horizontal: 'left',
    indent: nextColumn === 1 ? 0 : 1,
  };

  let row = 5;
  if (block.summary) {
    mergedRow(row, block.summary, { size: 10, color: { argb: MUTED } }, 17);
    row += 1;
  }

  if (event.logo && picture) {
    const extension = event.logo.startsWith('data:image/png') ? 'png' : 'jpeg';
    const imageId = workbook.addImage({ base64: event.logo, extension });
    // The native offsets are exact; ExcelJS works fractions of a column out
    // with a column width of its own.
    const topLeft = {
      nativeCol: picture.column - 1,
      nativeColOff: Math.round(picture.offset * EMU_PER_PIXEL),
      nativeRow: 0,
      nativeRowOff: 5 * EMU_PER_PIXEL,
    };
    sheet.addImage(imageId, {
      tl: topLeft as unknown as ExcelJS.Anchor,
      ext: { width: picture.width, height: picture.height },
    });
  }

  // One empty row between the title block and the table.
  return row + 1;
};

/** The shared look of a table header row. */
export const styleHeaderRow = (
  row: ExcelJS.Row,
  columns: number,
  fill: string = NAVY,
  leftColumns = 0,
): void => {
  row.height = 22;
  for (let column = 1; column <= columns; column += 1) {
    const cell = row.getCell(column);
    cell.font = calibri(10, WHITE, { bold: true });
    cell.fill = solidFill(fill);
    cell.alignment = {
      horizontal: column <= leftColumns ? 'left' : 'center',
      vertical: 'middle',
    };
    cell.border = { bottom: { style: 'thin', color: { argb: RULE } } };
  }
};

/**
 * Let the texts of a table row that are wider than their column wrap, and make
 * the row tall enough for them: a name or a club is never cut off (as in
 * columnWidths.ts). Call it when the first `columns` cells have their value,
 * font and alignment and the row its height for one line.
 */
export const wrapLongTexts = (
  sheet: ExcelJS.Worksheet,
  row: ExcelJS.Row,
  columns: number,
): void => {
  let most = 1;
  for (let column = 1; column <= columns; column += 1) {
    const cell = row.getCell(column);
    if (typeof cell.value === 'string') {
      const lines = linesNeeded(
        cell.value,
        cell.font?.size ?? 11,
        columnWidth(sheet, column) * COLUMN_UNIT_PT - CELL_PADDING_PT,
      );
      if (lines > 1) cell.alignment = { ...cell.alignment, wrapText: true };
      most = Math.max(most, lines);
    }
  }
  if (most > 1) row.height = Math.max(row.height, most * 13.5 + 3);
};

/** The header row of a list whose columns all hold text. */
export const writeHeaderRow = (
  sheet: ExcelJS.Worksheet,
  rowNumber: number,
  columns: ReadonlyArray<{ header: string }>,
  fill: string,
): void => {
  const row = sheet.getRow(rowNumber);
  columns.forEach((column, index) => {
    row.getCell(index + 1).value = column.header;
  });
  styleHeaderRow(row, columns.length, fill, columns.length);
  wrapLongTexts(sheet, row, columns.length);
};

/** Thin bottom rule and optional zebra tint of a body row. */
export const styleBodyRow = (
  row: ExcelJS.Row,
  columns: number,
  zebra: boolean,
): void => {
  for (let column = 1; column <= columns; column += 1) {
    const cell = row.getCell(column);
    if (zebra) {
      cell.fill = solidFill(ZEBRA);
    }
    cell.border = { bottom: { style: 'hair', color: { argb: RULE } } };
  }
};

interface PageSetup {
  orientation: Orientation;
  /** First and last row repeated at the top of every printed page, if any. */
  repeatRows: [number, number] | null;
  lastRow: number;
  lastColumn: number;
}

/** A4, fit to one page wide, header rows repeated, page numbers in the footer. */
const setupPage = (
  sheet: ExcelJS.Worksheet,
  common: CommonDocumentOptions,
  context: DocumentContext,
  page: PageSetup,
): void => {
  const strings = stringsFor(common.language);
  const letter = (column: number): string => {
    let name = '';
    let rest = column;
    while (rest > 0) {
      const part = (rest - 1) % 26;
      name = String.fromCharCode(65 + part) + name;
      rest = Math.floor((rest - 1) / 26);
    }
    return name;
  };
  sheet.pageSetup = {
    paperSize: 9,
    orientation: page.orientation,
    fitToPage: true,
    fitToWidth: 1,
    fitToHeight: 0,
    horizontalCentered: true,
    margins: {
      left: 0.4,
      right: 0.4,
      top: 0.5,
      bottom: 0.7,
      header: 0.3,
      footer: 0.3,
    },
    ...(page.repeatRows
      ? { printTitlesRow: `${page.repeatRows[0]}:${page.repeatRows[1]}` }
      : {}),
    // The title block can be wider than a table of few columns.
    printArea: `A1:${letter(Math.max(page.lastColumn, TITLE_COLUMNS))}${page.lastRow}`,
  };
  // Left, middle and right are not kept apart: a long event name ran into the
  // text in the middle, so that goes on a line of its own under the name.
  sheet.headerFooter = {
    oddFooter: `&L&8${footerText(shortened(context.event.name))}\n${footerText(strings.generatedBy)}&R&8${footerText(strings.page)} &P ${footerText(strings.of)} &N`,
  };
};

/** Freeze the title and header rows (and identity columns); hide gridlines. */
const freezePanes = (
  sheet: ExcelJS.Worksheet,
  columns: number,
  rows: number,
): void => {
  sheet.views = [
    {
      state: 'frozen',
      xSplit: columns,
      ySplit: rows,
      showGridLines: false,
    },
  ];
};

/** Signature lines under the table, as ruled cells with the label below. */
const writeSignatures = (
  sheet: ExcelJS.Worksheet,
  common: CommonDocumentOptions,
  startRow: number,
  columns: number,
): number => {
  const labels = signatureLabels(common);
  if (labels.length === 0) return startRow;
  const half = Math.max(2, Math.floor(columns / 2));
  const spans: Array<[number, number]> = [
    [1, Math.max(1, half - 1)],
    [half + 1, columns],
  ];
  const lineRow = startRow + 2;
  sheet.getRow(lineRow).height = 6;
  spans.forEach(([from, to], index) => {
    sheet.mergeCells(lineRow, from, lineRow, to);
    sheet.getCell(lineRow, from).border = {
      top: { style: 'thin', color: { argb: INK } },
    };
    for (let column = from; column <= to; column += 1) {
      sheet.getCell(lineRow, column).border = {
        top: { style: 'thin', color: { argb: INK } },
      };
    }
    sheet.mergeCells(lineRow + 1, from, lineRow + 1, to);
    const label = sheet.getCell(lineRow + 1, from);
    label.value = labels[index];
    label.font = calibri(9, MUTED);
  });
  return lineRow + 2;
};

/**
 * A workbook with one empty sheet, named after the document. ExcelJS (a sixth
 * of the app's code) is loaded here, by the first Excel export, not when the
 * app starts.
 */
export const newWorkbook = async (
  title: string,
  context: DocumentContext,
): Promise<{ workbook: ExcelJS.Workbook; sheet: ExcelJS.Worksheet }> => {
  const { default: Excel } = await import('exceljs');
  const workbook = new Excel.Workbook();
  workbook.creator = 'IOM Regatta Manager';
  workbook.created = context.generatedAt;
  return { workbook, sheet: workbook.addWorksheet(sheetName(title)) };
};

/** A coloured row over the whole table: a fleet, a country or a heat. */
export const writeBand = (
  sheet: ExcelJS.Worksheet,
  row: number,
  columns: number,
  text: string,
  look: { fill: string; size: number; height: number },
): ExcelJS.Cell => {
  sheet.mergeCells(row, 1, row, columns);
  const band = sheet.getCell(row, 1);
  band.value = text;
  band.font = calibri(look.size, WHITE, { bold: true });
  band.fill = solidFill(look.fill);
  band.alignment = { vertical: 'middle', indent: 1 };
  sheet.getRow(row).height = look.height;
  return band;
};

/**
 * What comes after the table (the signatures, the frozen panes, the page
 * setup), and the file. `lastRow` is the row after the table.
 */
export const finishWorkbook = async (
  workbook: ExcelJS.Workbook,
  common: CommonDocumentOptions,
  context: DocumentContext,
  page: PageSetup & { freeze: { columns: number; rows: number } },
): Promise<Uint8Array> => {
  const [sheet] = workbook.worksheets;
  const lastRow = writeSignatures(sheet, common, page.lastRow, page.lastColumn);
  freezePanes(sheet, page.freeze.columns, page.freeze.rows);
  setupPage(sheet, common, context, { ...page, lastRow });
  const buffer = await workbook.xlsx.writeBuffer();
  return new Uint8Array(buffer as ArrayBuffer);
};
