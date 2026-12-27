/**
 * What the three Excel workbooks have in common: the title block, the logo,
 * the header-row style, the page setup and the signature lines.
 */
import type ExcelJS from 'exceljs';
import { formatDateTimeShort, formatEventDate } from '../utils/formatDate';
import { defaultSignatureLabels, stringsFor } from './i18n';
import { imageDimensions } from './logo';
import type {
  CommonDocumentOptions,
  DocumentContext,
  DocumentStatus,
  Orientation,
} from './types';

export const NAVY = 'FF14233F';
export const ZEBRA = 'FFF5F7FB';
export const RULE = 'FFCDD5E0';
export const WHITE = 'FFFFFFFF';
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
export const argb = (hex: string): string =>
  `FF${hex.replace('#', '').toUpperCase()}`;

/**
 * A sheet name Excel accepts: at most 31 characters, none of : \ / ? * [ ],
 * and not "History", which Excel keeps to itself. An apostrophe may not be at
 * either end, and ExcelJS writes one inside unescaped into the print setup (a
 * damaged workbook), so it becomes a typographic one.
 */
export const sheetName = (value: string): string => {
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
  /** Show the "as of" line. */
  asOf: boolean;
  /** Its wording; "Results as of" unless given. */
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
  const dates = [
    formatEventDate(event.startDate),
    formatEventDate(event.endDate),
  ]
    .filter(Boolean)
    .filter((date, index, all) => index === 0 || date !== all[0])
    .join(' – ');
  const meta = [
    event.venue,
    dates,
    event.boatClass ? `${strings.boatClass} ${event.boatClass}` : '',
  ]
    .map((part) => part.trim())
    .filter(Boolean)
    .join('  |  ');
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
    badge.font = {
      name: 'Calibri',
      size: 10,
      bold: true,
      color: { argb: style.font },
    };
    badge.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: style.fill },
    };
    badge.alignment = { horizontal: 'center', vertical: 'middle' };
    nextColumn = 3;
  }
  if (block.asOf) {
    sheet.mergeCells(4, nextColumn, 4, textLast);
    const asOf = sheet.getCell(4, nextColumn);
    asOf.value = `${block.asOfLabel ?? strings.resultsAsOf} ${formatDateTimeShort(context.generatedAt)}`;
    asOf.font = { name: 'Calibri', size: 10, color: { argb: MUTED } };
    asOf.alignment = {
      vertical: 'middle',
      horizontal: nextColumn === 1 ? 'left' : 'left',
      indent: nextColumn === 1 ? 0 : 1,
    };
  }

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
    cell.font = {
      name: 'Calibri',
      size: 10,
      bold: true,
      color: { argb: WHITE },
    };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: fill } };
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

/** Thin bottom rule and optional zebra tint of a body row. */
export const styleBodyRow = (
  row: ExcelJS.Row,
  columns: number,
  zebra: boolean,
): void => {
  for (let column = 1; column <= columns; column += 1) {
    const cell = row.getCell(column);
    if (zebra) {
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: ZEBRA },
      };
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
export const setupPage = (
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
export const freezePanes = (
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
export const writeSignatures = (
  sheet: ExcelJS.Worksheet,
  common: CommonDocumentOptions,
  startRow: number,
  columns: number,
): number => {
  if (!common.signatures.enabled) return startRow;
  const defaults = defaultSignatureLabels(common.language);
  const labels = common.signatures.labels.map(
    (label, index) => label.trim() || defaults[index],
  );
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
    label.font = { name: 'Calibri', size: 9, color: { argb: MUTED } };
  });
  return lineRow + 2;
};
