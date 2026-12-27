/**
 * The parts every exported HTML document shares: the header with logo, event
 * and status badge, the signature block, the print CSS and the document
 * wrapper. The document builders (results, starting list, heats) only write
 * their own tables.
 *
 * Everything here is a pure function from plain data to a string. User text
 * (event name, venue, labels, sailor names) always goes through escapeHtml,
 * and the page is self-contained: no external fonts, scripts or images, so it
 * looks the same offline, on any laptop, and in the PDF.
 */
import type { PdfFooterText } from '../../shared/exportTypes';
import escapeHtml from '../utils/escapeHtml';
import { formatDateTimeShort } from '../utils/formatDate';
import { eventDetails, signatureLabels } from './documentCopy';
import { stringsFor } from './i18n';
import type {
  BuiltDocument,
  CommonDocumentOptions,
  DocumentContext,
  DocumentStatus,
  Orientation,
  OrientationChoice,
} from './types';

/** A4 in millimetres, and the margins every document is printed with. */
const PAGE_MM = { width: 210, height: 297 };
const MARGIN_MM = { top: 12, right: 10, bottom: 17, left: 10 };

/** Width of the printable area of an A4 page, in millimetres. */
export const contentWidthMm = (orientation: Orientation): number =>
  (orientation === 'landscape' ? PAGE_MM.height : PAGE_MM.width) -
  MARGIN_MM.left -
  MARGIN_MM.right;

/** The text colour and fill of each status badge. */
const STATUS_BADGE: Record<
  DocumentStatus,
  { background: string; color: string; border: string }
> = {
  provisional: { background: '#fff1d6', color: '#7a4300', border: '#d98a14' },
  official: { background: '#0b6b57', color: '#ffffff', border: '#0b6b57' },
  final: { background: '#111a2b', color: '#ffffff', border: '#111a2b' },
};

/**
 * A string safe inside a CSS "..." literal (page footer text) that sits in a
 * <style> element: quotes and backslashes are escaped, and "<" / ">" become CSS
 * escapes, so an event called "</style><script>" can never close the element.
 */
const cssString = (value: string): string =>
  `"${value
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .replace(/</g, '\\3c ')
    .replace(/>/g, '\\3e ')
    .replace(/[\r\n]+/g, ' ')}"`;

/** A file name part without anything a file system dislikes. */
export const safeFileName = (value: string, fallback = 'event'): string => {
  const cleaned = value
    .normalize('NFC')
    // eslint-disable-next-line no-control-regex
    .replace(/[<>:"/\\|?*\u0000-\u001f]+/g, '_')
    .replace(/\s+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^[_.]+|[_.]+$/g, '')
    .slice(0, 80);
  return cleaned || fallback;
};

/**
 * One CSS class per flag shown, each carrying its image once: a flag used by
 * 12 boats is in the document once, not 12 times.
 */
const flagStyles = (
  flags: Record<string, string>,
  usedCodes: Iterable<string>,
): string => {
  const rules: string[] = [];
  new Set(usedCodes).forEach((code) => {
    const image = flags[code];
    if (!image || !/^[A-Z0-9]{2,3}$/.test(code)) return;
    rules.push(
      `.flag-${code}{background-image:url("${image.replace(/"/g, '%22')}")}`,
    );
  });
  return rules.join('\n');
};

/**
 * A coloured band that opens a block of a table (a fleet, a country) and
 * repeats, marked "(continued)", when the block runs onto the next page.
 *
 * CSS cannot tell the first page of a table from the following ones, so the
 * repeating part is the table's own <thead> (it repeats natively): its first
 * row is the "(continued)" band. On the first page that row is pulled under
 * the real band (negative margin on the table) and hidden by it; on every
 * later page nothing covers it. Both bands have the same fixed height.
 */
export const renderBand = (opts: {
  /** HTML of the label, already escaped. */
  labelHtml: string;
  metaHtml?: string;
  background: string;
  border: string;
}): string =>
  `<div class="band" style="background:${opts.background};border-left-color:${opts.border}"><span class="band-name">${opts.labelHtml}</span>${opts.metaHtml ? `<span class="band-meta">${opts.metaHtml}</span>` : ''}</div>`;

/**
 * The hidden-then-repeated "(continued)" row for a table's <thead>. Its edge
 * stripe is painted, not a border: in a collapsed table half of a cell's
 * border lies outside, which moved the whole table 1.1 mm off its band.
 */
export const continuedBandRow = (opts: {
  colspan: number;
  labelHtml: string;
  continuedText: string;
  background: string;
  border: string;
}): string =>
  `<tr class="cont-row"><th class="cont-band" colspan="${opts.colspan}" style="background:linear-gradient(to right, ${opts.border} 2.2mm, ${opts.background} 2.2mm)">${opts.labelHtml} <span class="cont-text">${escapeHtml(opts.continuedText)}</span></th></tr>`;

/** A flag followed by the country code, or the code alone without a flag. */
export const countryCell = (
  code: string,
  flags: Record<string, string>,
): string => {
  const text = escapeHtml(code);
  if (!code) return '<span class="missing">–</span>';
  if (!flags[code] || !/^[A-Z0-9]{2,3}$/.test(code)) return text;
  return `<span class="flag flag-${code}" aria-hidden="true"></span>${text}`;
};

const BASE_CSS = `
:root {
  --ink: #1b2433;
  --muted: #566274;
  --rule: #cdd5e0;
  --soft: #e6ebf2;
  --zebra: #f5f7fb;
  --navy: #14233f;
  --accent: #0b6b57;
  --danger: #b3261e;
  --discard: #6b7686;
  --band-h: 8.5mm;
}
* { box-sizing: border-box; }
html { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
body {
  margin: 0;
  color: var(--ink);
  background: #fff;
  font-family: "Segoe UI", "Helvetica Neue", Helvetica, Arial, "Liberation Sans", "DejaVu Sans", sans-serif;
  font-size: 9pt;
  line-height: 1.35;
  font-variant-numeric: tabular-nums;
}
h1, h2, h3, p { margin: 0; }
.doc-head {
  display: flex;
  align-items: center;
  gap: 5mm;
  padding-bottom: 3.5mm;
  border-bottom: 0.9mm solid var(--navy);
}
.doc-logo {
  flex: 0 0 auto;
  height: 17mm;
  max-width: 40mm;
  object-fit: contain;
}
.doc-event { flex: 1 1 auto; min-width: 0; }
.doc-event h1 {
  font-size: 18pt;
  line-height: 1.15;
  font-weight: 700;
  letter-spacing: 0.1pt;
  color: var(--navy);
  overflow-wrap: anywhere;
}
.doc-meta { margin-top: 1mm; font-size: 9.5pt; color: var(--muted); }
.doc-meta .sep { margin: 0 1.6mm; color: var(--rule); }
.badge {
  flex: 0 0 auto;
  align-self: flex-start;
  padding: 1.6mm 4.5mm;
  border: 0.35mm solid;
  border-radius: 1mm;
  font-size: 10pt;
  font-weight: 700;
  letter-spacing: 1pt;
  text-transform: uppercase;
  white-space: nowrap;
}
.doc-titlebar {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 6mm;
  margin: 4.5mm 0 1mm;
}
.doc-titlebar h2 {
  font-size: 14pt;
  font-weight: 700;
  color: var(--navy);
  overflow-wrap: anywhere;
}
.asof { font-size: 8.5pt; color: var(--muted); white-space: nowrap; }
.doc-summary { margin: 0 0 3.5mm; font-size: 9pt; color: var(--muted); }
.missing { color: var(--discard); }
.empty-note {
  margin: 10mm 0;
  padding: 8mm;
  border: 0.3mm dashed var(--rule);
  text-align: center;
  color: var(--muted);
}
.flag {
  display: inline-block;
  width: 5.2mm;
  height: 3.5mm;
  margin-right: 1.6mm;
  vertical-align: -0.55mm;
  background: center / cover no-repeat #e9edf3;
  box-shadow: 0 0 0 0.15mm rgba(20, 35, 63, 0.35);
}
.band {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: var(--band-h);
  box-sizing: border-box;
  padding: 0 3mm;
  border-left: 2.2mm solid;
  color: #fff;
  font-size: 10.5pt;
  font-weight: 700;
  break-after: avoid;
  page-break-after: avoid;
}
.band-meta { font-size: 8pt; font-weight: 400; }
.band .flag, th.cont-band .flag { box-shadow: 0 0 0 0.2mm rgba(255, 255, 255, 0.7); }
table.has-band { margin-top: calc(-1 * var(--band-h)); }
table.has-band th.cont-band {
  height: var(--band-h);
  box-sizing: border-box;
  padding: 0 3mm 0 5.2mm;
  color: #fff;
  font-size: 10.5pt;
  font-weight: 700;
  text-align: left;
}
table.has-band th.cont-band .cont-text { font-size: 8pt; font-weight: 400; }
.legend {
  margin-top: 5mm;
  padding-top: 2.5mm;
  border-top: 0.25mm solid var(--rule);
  font-size: 8pt;
  color: var(--muted);
  break-inside: avoid;
}
.legend h3 {
  margin-bottom: 1.4mm;
  font-size: 8pt;
  font-weight: 700;
  letter-spacing: 0.6pt;
  text-transform: uppercase;
  color: var(--ink);
}
.legend ul {
  margin: 0;
  padding: 0;
  list-style: none;
  columns: 2;
  column-gap: 8mm;
}
/* The term's column holds the longest term ("Ukupno"); the meaning starts
   beside it and wraps there, not under the term. */
.legend li { display: flex; break-inside: avoid; padding: 0.35mm 0; }
.legend .code { flex: none; box-sizing: border-box; min-width: 13mm; padding-right: 1.5mm; font-weight: 700; color: var(--ink); }
.legend .code.penalty { color: var(--danger); }
.legend .code.redress { color: var(--accent); }
.signatures {
  display: flex;
  gap: 24mm;
  margin-top: 16mm;
  break-inside: avoid;
}
.signatures .line {
  flex: 1 1 0;
  padding-top: 1.6mm;
  border-top: 0.3mm solid var(--ink);
  font-size: 8.5pt;
  color: var(--muted);
}
.doc-foot {
  margin-top: 8mm;
  padding-top: 2mm;
  border-top: 0.25mm solid var(--rule);
  font-size: 7.5pt;
  color: var(--muted);
}
@media screen {
  body { padding: ${MARGIN_MM.top}mm ${MARGIN_MM.right}mm 10mm; }
}
@media print {
  .doc-foot { display: none; }
}
`;

/** Table styles of the starting list and the heat lists. */
export const LIST_CSS = `
table.list {
  width: 100%;
  table-layout: fixed;
  border-collapse: collapse;
  font-size: 9.5pt;
}
table.list thead { display: table-header-group; }
table.list th {
  background: var(--navy);
  color: #fff;
  font-weight: 600;
  padding: 1.8mm 2mm;
  text-align: left;
  white-space: nowrap;
  overflow: hidden;
}
/* A name, a club or a note is never cut: it wraps onto a second line. */
table.list td {
  padding: 1.5mm 2mm;
  border-bottom: 0.2mm solid var(--soft);
  overflow-wrap: anywhere;
}
table.list td.c-no,
table.list td.c-sail,
table.list td.c-country,
table.list td.c-place { white-space: nowrap; }
table.list tbody tr { break-inside: avoid; page-break-inside: avoid; }
table.list tbody tr:nth-child(even) td { background: var(--zebra); }
table.list td.c-no { color: var(--muted); }
table.list td.c-sail { font-weight: 700; }
table.list td.c-sailor { font-weight: 600; }
table.list td.c-club,
table.list td.c-subgroup,
table.list td.c-model { color: var(--muted); }
`;

interface WrapOptions {
  common: Pick<CommonDocumentOptions, 'language'>;
  context: Pick<DocumentContext, 'target'>;
  title: string;
  orientation: Orientation;
  footer: PdfFooterText;
  body: string;
  extraCss: string;
}

/**
 * The whole HTML file. The page size and margins are in CSS (so the browser
 * print dialog and Electron's printToPDF agree); page numbers are printed by
 * CSS margin boxes unless the PDF path adds its own footer.
 */
export const wrapDocument = ({
  common,
  context,
  title,
  orientation,
  footer,
  body,
  extraCss,
}: WrapOptions): string => {
  const pageRule = `@page { size: A4 ${orientation}; margin: ${MARGIN_MM.top}mm ${MARGIN_MM.right}mm ${MARGIN_MM.bottom}mm ${MARGIN_MM.left}mm; }`;
  // Margin boxes (Chromium 131+, so Electron 42): a separate block, so an
  // engine that does not know them still keeps the size and margins above.
  const marginBoxes =
    context.target === 'pdf'
      ? ''
      : `@page {
  @bottom-left { content: ${cssString(footer.left)}; font: 7.5pt "Segoe UI", Arial, sans-serif; color: #566274; }
  @bottom-center { content: ${cssString(footer.center)}; font: 7.5pt "Segoe UI", Arial, sans-serif; color: #566274; }
  @bottom-right { content: ${cssString(`${footer.page} `)} counter(page) ${cssString(` ${footer.of} `)} counter(pages); font: 7.5pt "Segoe UI", Arial, sans-serif; color: #566274; }
}`;
  return `<!DOCTYPE html>
<html lang="${common.language}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)}</title>
<style>
${BASE_CSS}
${pageRule}
${marginBoxes}
${extraCss}
</style>
</head>
<body class="orientation-${orientation}">
${body}
</body>
</html>
`;
};

/** The badge for a status; nothing when the document has none. */
const statusBadge = (
  status: DocumentStatus | null,
  label: string | undefined,
): string => {
  if (!status || !label) return '';
  const style = STATUS_BADGE[status];
  return `<div class="badge badge-${status}" style="background:${style.background};color:${style.color};border-color:${style.border}">${escapeHtml(label)}</div>`;
};

interface HeaderOptions {
  common: CommonDocumentOptions;
  context: DocumentContext;
  title: string;
  /** Wording of the "as of" line; "Results as of" unless given. */
  asOfLabel?: string;
  /** Label of the status badge, already in the document's language. */
  statusLabel?: string;
  /** Extra line under the title bar (race counts and so on), plain text. */
  summary?: string;
}

/** Logo, event name and details, status badge, title and the as-of line. */
const renderHeader = ({
  common,
  context,
  title,
  asOfLabel = undefined,
  statusLabel = undefined,
  summary = undefined,
}: HeaderOptions): string => {
  const strings = stringsFor(common.language);
  const { event } = context;
  const meta = eventDetails(common, context)
    .map((part) => escapeHtml(part))
    .join('<span class="sep">|</span>');
  const logo =
    event.logo &&
    /^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(event.logo)
      ? `<img class="doc-logo" src="${event.logo}" alt="">`
      : '';
  return `<header class="doc-head">
${logo}
<div class="doc-event">
<h1>${escapeHtml(event.name)}</h1>
<p class="doc-meta">${meta}</p>
</div>
${statusBadge(common.status, statusLabel)}
</header>
<div class="doc-titlebar">
<h2>${escapeHtml(title)}</h2>
<p class="asof">${escapeHtml(asOfLabel ?? strings.resultsAsOf)} ${escapeHtml(formatDateTimeShort(context.generatedAt))}</p>
</div>
${summary ? `<p class="doc-summary">${escapeHtml(summary)}</p>` : ''}`;
};

/** The signature lines, or nothing when they are switched off. */
const renderSignatures = (common: CommonDocumentOptions): string => {
  const lines = signatureLabels(common).map(
    (label) => `<div class="line">${escapeHtml(label)}</div>`,
  );
  return lines.length > 0
    ? `<div class="signatures">\n${lines.join('\n')}\n</div>`
    : '';
};

/** The small end-of-document line shown on screen (print has page footers). */
const renderScreenFooter = (
  common: CommonDocumentOptions,
  context: DocumentContext,
): string => {
  const strings = stringsFor(common.language);
  return `<p class="doc-foot">${escapeHtml(context.event.name)} · ${escapeHtml(strings.generatedBy)} · ${escapeHtml(formatDateTimeShort(context.generatedAt))}</p>`;
};

/** The chosen orientation; "auto" is what suits the document. */
export const orientationFor = (
  choice: OrientationChoice,
  auto: Orientation = 'portrait',
): Orientation => (choice === 'auto' ? auto : choice);

interface DocumentParts extends HeaderOptions {
  orientation: Orientation;
  /** The document's own HTML, between the header and the signatures. */
  content: string[];
  /** Its own CSS. */
  css: string;
  /** Countries on the page, for their flags. */
  countries: string[];
  fileBase: string;
}

/** The document around its tables: header, signatures, footer, styles. */
export const buildDocument = ({
  orientation,
  content,
  css,
  countries,
  fileBase,
  ...header
}: DocumentParts): BuiltDocument => {
  const { common, context } = header;
  const strings = stringsFor(common.language);
  const footer = {
    left: context.event.name,
    center: strings.generatedBy,
    page: strings.page,
    of: strings.of,
  };
  return {
    html: wrapDocument({
      common,
      context,
      title: `${context.event.name} – ${header.title}`,
      orientation,
      footer,
      body: [
        renderHeader(header),
        ...content,
        renderSignatures(common),
        context.target === 'screen' ? renderScreenFooter(common, context) : '',
      ].join('\n'),
      extraCss: `${css}\n${flagStyles(context.flags, countries)}`,
    }),
    orientation,
    fileBase,
    footer,
  };
};
