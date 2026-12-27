/**
 * The results sheet as a self-contained HTML document: the one source of the
 * PDF, the printout, the HTML file and the preview in the export dialog.
 */
import escapeHtml from '../utils/escapeHtml';
import {
  contentWidthMm,
  continuedBandRow,
  renderBand,
  countryCell,
  flagStyles,
  pageFooterTexts,
  renderHeader,
  renderScreenFooter,
  renderSignatures,
  safeFileName,
  wrapDocument,
} from './documentShell';
import { fleetLabel, penaltyDescription, stringsFor } from './i18n';
import {
  fleetSummary,
  legendItems,
  raceSummaryLine,
  resultsTitle,
  statusLabel,
} from './resultsCopy';
import type {
  ResultCell,
  ResultRow,
  ResultSection,
  ResultsModel,
} from './resultsModel';
import type {
  BuiltDocument,
  CommonDocumentOptions,
  DocumentContext,
  Orientation,
  OrientationChoice,
} from './types';

const FILE_SUFFIX = {
  qualifying: 'qualifying_results',
  final: 'final_series_results',
  both: 'overall_results',
} as const;

/** "Event_overall_results_Q10_F4": what the sheet covers is in its name. */
const resultsFileBase = (
  model: ResultsModel,
  context: DocumentContext,
): string => {
  const races = [
    model.qualifyingRaces > 0 ? `Q${model.qualifyingRaces}` : '',
    model.finalRaces > 0 ? `F${model.finalRaces}` : '',
  ].filter(Boolean);
  return [
    safeFileName(context.event.name),
    FILE_SUFFIX[model.series],
    ...races,
  ].join('_');
};

/** Seven race columns still fit a portrait page; more want landscape. */
const PORTRAIT_RACE_LIMIT = 7;

/** The page orientation for a choice; "auto" looks at how wide the table is. */
export const resolveResultsOrientation = (
  choice: OrientationChoice,
  model: ResultsModel,
): Orientation => {
  if (choice !== 'auto') return choice;
  const races = model.raceHeaders.length;
  const wide = races > PORTRAIT_RACE_LIMIT || (model.showClub && races > 4);
  return wide ? 'landscape' : 'portrait';
};

/**
 * The type size of the rows. A sheet of up to eight race columns is printed
 * larger when the page has the room, up to 10.5pt (Rank and Net a step
 * larger still), so it reads from a step away on a notice board; a sheet of
 * many races keeps the compact 8.8pt.
 */
const BASE_ROW_PT = 8.8;
const LARGE_ROW_PT = 10.5;
const LARGE_RACE_LIMIT = 8;
/** What a race column needs at the base size for most codes on one line. */
const ROOMY_RACE_MM = 13.5;
/** Below this even a score on two lines ("RDG" over "(12.5)") is too wide. */
const NARROW_RACE_MM = 9;
const NAME_MIN_MM = 38;

interface ColumnWidths {
  /** How much larger than the base size the rows are printed (1 to 1.19). */
  scale: number;
  rank: number;
  name: number;
  country: number;
  club: number;
  sail: number;
  type: number;
  total: number;
  net: number;
  race: number;
  /** Race columns so narrow that a score with points is printed smaller. */
  compact: boolean;
}

/**
 * Millimetre widths of every column, so the table can use a fixed layout:
 * races share what the identity columns leave, and a long name wraps instead
 * of pushing the table off the page.
 */
export const layoutColumns = (
  model: ResultsModel,
  widthMm: number,
  hasFlags: boolean,
): ColumnWidths => {
  const countryWidth = hasFlags ? 20 : 15;
  const base = {
    rank: 10,
    country: model.showCountry ? countryWidth : 0,
    club: model.showClub ? 32 : 0,
    sail: 17,
    type: model.showType ? 17 : 0,
    total: model.showTotal ? 15 : 0,
    net: model.showNet ? 13 : 0,
  };
  const baseFixed = Object.values(base).reduce((sum, value) => sum + value, 0);
  const races = model.raceHeaders.length;
  // Larger type only as far as every column still fits at that size.
  const roomyWidth = baseFixed + NAME_MIN_MM + ROOMY_RACE_MM * races;
  const scale =
    races <= LARGE_RACE_LIMIT
      ? Math.max(1, Math.min(LARGE_ROW_PT / BASE_ROW_PT, widthMm / roomyWidth))
      : 1;
  const scaled = (value: number) => Math.round(value * scale * 100) / 100;
  const widths = {
    rank: scaled(base.rank),
    country: scaled(base.country),
    club: scaled(base.club),
    sail: scaled(base.sail),
    type: scaled(base.type),
    total: scaled(base.total),
    net: scaled(base.net),
  };
  const fixed = Object.values(widths).reduce((sum, value) => sum + value, 0);
  const nameMin = NAME_MIN_MM * scale;
  const room = widthMm - fixed - nameMin;
  const race = races > 0 ? Math.max(7, Math.min(16 * scale, room / races)) : 0;
  return {
    scale,
    ...widths,
    race,
    name: Math.max(nameMin, widthMm - fixed - race * races),
    compact: races > 0 && race < NARROW_RACE_MM,
  };
};

const mm = (value: number): string => `${Math.round(value * 100) / 100}mm`;

const PENALTY_WITH_POINTS = /^(\(?)([A-Z0-9]+) ([0-9][0-9.]*)(\)?)$/;

const renderCell = (
  cell: ResultCell,
  language: CommonDocumentOptions['language'],
  firstOfGroup: boolean,
): string => {
  const classes = ['r', `r-${cell.kind}`];
  if (cell.discarded) classes.push('discarded');
  if (firstOfGroup) classes.push('group-start');
  if (cell.text.includes(' ')) classes.push('two-part');
  const description = cell.code
    ? penaltyDescription(cell.code, language)
    : null;
  const title = description
    ? ` title="${escapeHtml(`${cell.code} — ${description}`)}"`
    : '';
  const points = PENALTY_WITH_POINTS.exec(cell.text);
  const text = points
    ? `${escapeHtml(points[1])}<b>${escapeHtml(points[2])}</b> <span class="pp">${escapeHtml(points[3])}</span>${escapeHtml(points[4])}`
    : escapeHtml(cell.text);
  return `<td class="${classes.join(' ')}"${title}>${text}</td>`;
};

const renderRow = (
  row: ResultRow,
  model: ResultsModel,
  common: CommonDocumentOptions,
  context: DocumentContext,
  striped: boolean,
): string => {
  const missing = '<span class="missing">–</span>';
  const number = (value: number | null) =>
    value === null ? missing : String(value);
  const bothSeries = model.qualifyingRaces > 0 && model.finalRaces > 0;
  const cells = row.cells
    .map((cell, index) =>
      renderCell(
        cell,
        common.language,
        bothSeries && index === model.qualifyingRaces,
      ),
    )
    .join('');
  return `<tr${striped ? ' class="z"' : ''}>
<td class="rank">${row.rank === null ? missing : row.rank}</td>
<td class="name">${row.name ? escapeHtml(row.name) : missing}</td>
${model.showCountry ? `<td class="country">${countryCell(row.country, context.flags)}</td>` : ''}
${model.showClub ? `<td class="club">${row.club ? escapeHtml(row.club) : missing}</td>` : ''}
<td class="sail">${row.sail ? escapeHtml(row.sail) : missing}</td>
${model.showType ? `<td class="type">${row.boatType ? escapeHtml(row.boatType) : missing}</td>` : ''}
${model.showTotal ? `<td class="total">${number(row.total)}</td>` : ''}
${model.showNet ? `<td class="net">${number(row.net)}</td>` : ''}
${cells}
</tr>`;
};

/** A page break never leaves fewer than this many rows of a fleet alone. */
const KEEP_ROWS = 5;

/**
 * The rows as table bodies. A fleet that fits on a page stays on one (the
 * whole section avoids a break). One that does not fit may break, but never
 * within its first or its last five rows: those are bodies of their own that
 * a page break cannot split, so a reader of page 1 does not take a fleet to
 * end three boats early. (The stripes are classes on the rows, as a body's
 * own counting would restart in each.)
 */
const rowGroups = (rows: string[]): string => {
  const body = (part: string[], keep: boolean) =>
    part.length > 0
      ? `<tbody${keep ? ' class="keep"' : ''}>\n${part.join('\n')}\n</tbody>`
      : '';
  if (rows.length <= KEEP_ROWS * 2) return body(rows, true);
  return [
    body(rows.slice(0, KEEP_ROWS), true),
    body(rows.slice(KEEP_ROWS, rows.length - KEEP_ROWS), false),
    body(rows.slice(rows.length - KEEP_ROWS), true),
  ].join('\n');
};

const renderTable = (
  section: ResultSection,
  model: ResultsModel,
  common: CommonDocumentOptions,
  context: DocumentContext,
  widths: ColumnWidths,
  band: { labelHtml: string; background: string; border: string } | null,
): string => {
  const strings = stringsFor(common.language);
  const columnCount =
    2 +
    (model.showCountry ? 1 : 0) +
    (model.showClub ? 1 : 0) +
    1 +
    (model.showType ? 1 : 0) +
    (model.showTotal ? 1 : 0) +
    (model.showNet ? 1 : 0) +
    model.raceHeaders.length;
  const cols = [
    `<col style="width:${mm(widths.rank)}">`,
    `<col>`,
    model.showCountry ? `<col style="width:${mm(widths.country)}">` : '',
    model.showClub ? `<col style="width:${mm(widths.club)}">` : '',
    `<col style="width:${mm(widths.sail)}">`,
    model.showType ? `<col style="width:${mm(widths.type)}">` : '',
    model.showTotal ? `<col style="width:${mm(widths.total)}">` : '',
    model.showNet ? `<col style="width:${mm(widths.net)}">` : '',
    ...model.raceHeaders.map(() => `<col style="width:${mm(widths.race)}">`),
  ].join('');

  const grouped = model.qualifyingRaces > 0 && model.finalRaces > 0;
  const rowSpan = grouped ? ' rowspan="2"' : '';
  const identity = [
    `<th class="left"${rowSpan}>${escapeHtml(strings.rank)}</th>`,
    `<th class="left"${rowSpan}>${escapeHtml(strings.name)}</th>`,
    model.showCountry
      ? `<th class="left"${rowSpan}>${escapeHtml(strings.country)}</th>`
      : '',
    model.showClub
      ? `<th class="left"${rowSpan}>${escapeHtml(strings.club)}</th>`
      : '',
    `<th class="left"${rowSpan}>${escapeHtml(strings.sailNumber)}</th>`,
    model.showType
      ? `<th class="left"${rowSpan}>${escapeHtml(strings.boatType)}</th>`
      : '',
    model.showTotal ? `<th${rowSpan}>${escapeHtml(strings.total)}</th>` : '',
    model.showNet
      ? `<th class="net-head"${rowSpan}>${escapeHtml(strings.net)}</th>`
      : '',
  ].join('');

  const raceHead = (label: string, index: number) =>
    `<th class="race${grouped && index === model.qualifyingRaces ? ' group-start' : ''}">${escapeHtml(label)}</th>`;
  let head: string;
  if (grouped) {
    head = `<tr>${identity}<th class="group" colspan="${model.qualifyingRaces}">${escapeHtml(strings.qualifyingShort)}</th><th class="group group-start" colspan="${model.finalRaces}">${escapeHtml(strings.finalShort)}</th></tr>
<tr>${model.raceHeaders.map(raceHead).join('')}</tr>`;
  } else {
    head = `<tr>${identity}${model.raceHeaders.map(raceHead).join('')}</tr>`;
  }

  // The "(continued)" band row heads the table's repeating header (see
  // renderBand): hidden under the real band on the first page, visible on the
  // pages the fleet runs onto.
  const continued = band
    ? continuedBandRow({
        colspan: columnCount,
        labelHtml: band.labelHtml,
        continuedText: strings.continued,
        background: band.background,
        border: band.border,
      })
    : '';
  const rows = section.rows.map((row, index) =>
    renderRow(row, model, common, context, index % 2 === 1),
  );
  const size =
    widths.scale > 1
      ? ` style="font-size:${Math.round(BASE_ROW_PT * widths.scale * 10) / 10}pt"`
      : '';
  return `<table class="results${widths.compact ? ' compact' : ''}${widths.scale > 1 ? ' large' : ''}${band ? ' has-band' : ''}"${size}>
<colgroup>${cols}</colgroup>
<thead>${continued}${head}</thead>
${rowGroups(rows)}
</table>`;
};

const renderLegend = (
  model: ResultsModel,
  common: CommonDocumentOptions,
): string => {
  const items = legendItems(model, common.language);
  if (items.length === 0) return '';
  const strings = stringsFor(common.language);
  const list = items
    .map(
      (item) =>
        `<li><span class="code ${item.kind}">${escapeHtml(item.term)}</span> ${escapeHtml(item.meaning)}</li>`,
    )
    .join('\n');
  return `<section class="legend">
<h3>${escapeHtml(strings.legend)}</h3>
<ul>
${list}
</ul>
</section>`;
};

const renderSection = (
  section: ResultSection,
  index: number,
  model: ResultsModel,
  common: CommonDocumentOptions,
  context: DocumentContext,
  widths: ColumnWidths,
): string => {
  const pageBreak = model.options.fleetPerPage && index > 0 ? ' new-page' : '';
  if (!section.fleet) {
    return `<section class="fleet${pageBreak}">\n${renderTable(section, model, common, context, widths, null)}\n</section>`;
  }
  const color = section.color ?? { border: '#6b7c93', thead: '#566575' };
  const meta = model.finalCount
    ? ''
    : fleetSummary(section.finalCount, common.language);
  const labelHtml = escapeHtml(fleetLabel(section.fleet, common.language));
  const colors = { background: color.thead, border: color.border };
  return `<section class="fleet${pageBreak}">
${renderBand({ labelHtml, metaHtml: meta ? escapeHtml(meta) : undefined, ...colors })}
${renderTable(section, model, common, context, widths, { labelHtml, ...colors })}
</section>`;
};

const RESULTS_CSS = `
table.results {
  width: 100%;
  table-layout: fixed;
  border-collapse: collapse;
  font-size: 8.8pt;
}
table.results thead { display: table-header-group; }
table.results th {
  background: var(--navy);
  color: #fff;
  font-weight: 600;
  padding: 1.7mm 1.3mm;
  text-align: center;
  white-space: nowrap;
  overflow: hidden;
}
table.results th.left { text-align: left; }
table.results th.group {
  padding: 0.9mm 1mm;
  font-size: 7.8pt;
  letter-spacing: 0.4pt;
  background: #24385c;
  border-bottom: 0.25mm solid rgba(255, 255, 255, 0.35);
}
table.results th.race {
  padding-left: 0.4mm;
  padding-right: 0.4mm;
  font-weight: 600;
  background: #1c2e4e;
}
table.results th.group-start,
table.results td.group-start { border-left: 0.5mm solid #8fa3c4; }
table.results th.net-head { background: #0b6b57; }
table.results tbody tr { break-inside: avoid; page-break-inside: avoid; }
table.results td {
  padding: 1.1mm 1.3mm;
  border-bottom: 0.2mm solid var(--soft);
  text-align: center;
  white-space: nowrap;
  overflow: hidden;
}
table.results tbody.keep { break-inside: avoid; page-break-inside: avoid; }
table.results tr.z td { background: var(--zebra); }
table.results td.rank { text-align: left; font-weight: 700; color: var(--navy); }
/* Large sheets (up to eight races, room on the page): Rank and Net a step
   larger than the rows, 12pt beside 10.5pt. */
table.results.large td.rank,
table.results.large td.net { font-size: 1.14em; }
table.results.large th.group { font-size: 0.89em; }
/* A name, a club or a boat type is never cut: it wraps onto a second line. */
table.results td.name,
table.results td.club,
table.results td.type {
  white-space: normal;
  overflow-wrap: anywhere;
  overflow: visible;
}
table.results td.name {
  text-align: left;
  font-weight: 600;
}
table.results td.country,
table.results td.club,
table.results td.sail,
table.results td.type { text-align: left; }
table.results td.club,
table.results td.type { color: var(--muted); }
table.results td.sail { font-weight: 600; }
table.results td.total { color: var(--muted); }
table.results td.net {
  font-weight: 700;
  color: var(--navy);
  background: #e9f4f0 !important;
  border-left: 0.3mm solid #b5d9cf;
  border-right: 0.3mm solid #b5d9cf;
}
/* A score is never cut: "RDG (12.5)" or "12 (12.5)" takes a second line in a
   column too narrow for it. */
table.results td.r {
  padding-left: 0.4mm;
  padding-right: 0.4mm;
  font-size: 0.97em;
  white-space: normal;
  overflow: visible;
  line-height: 1.12;
}
table.results.compact td.two-part { font-size: 0.78em; }
table.results td.r-penalty,
table.results td.r-redress { font-weight: 600; }
table.results td.r-penalty { color: var(--danger); }
table.results td.r-redress { color: var(--accent); }
table.results td .pp { font-size: 0.88em; }
/* Discards in the darker grey (--muted, 6.3:1 on white), like Total: the
   lighter --discard was hard to read from a step away. */
table.results td.discarded,
table.results td.discarded .pp { color: var(--muted); font-weight: 400; }
table.results td .pp { font-weight: 400; }
/* A fleet that fits on a page is not split across two. */
.fleet { margin-bottom: 6mm; break-inside: avoid; page-break-inside: avoid; }
.fleet.new-page { break-before: page; page-break-before: always; }
`;

/** The whole results sheet. */
export const buildResultsDocument = (
  model: ResultsModel,
  common: CommonDocumentOptions,
  context: DocumentContext,
  orientationChoice: OrientationChoice,
): BuiltDocument => {
  const orientation = resolveResultsOrientation(orientationChoice, model);
  const strings = stringsFor(common.language);
  const title = resultsTitle(model, common);
  const widths = layoutColumns(
    model,
    contentWidthMm(orientation),
    Object.keys(context.flags).length > 0,
  );
  const usedCountries = model.sections.flatMap((section) =>
    section.rows.map((row) => row.country),
  );
  const footer = pageFooterTexts(common, context);

  const tables =
    model.sections.length > 0 &&
    model.sections.some((section) => section.rows.length > 0)
      ? model.sections
          .map((section, index) =>
            renderSection(section, index, model, common, context, widths),
          )
          .join('\n')
      : `<p class="empty-note">${escapeHtml(strings.noResults)}</p>`;

  const body = [
    renderHeader({
      common,
      context,
      title,
      asOf: true,
      statusLabel: statusLabel(common, 'results'),
      summary: raceSummaryLine(model, common.language),
    }),
    tables,
    renderLegend(model, common),
    renderSignatures(common),
    context.target === 'screen' ? renderScreenFooter(common, context) : '',
  ].join('\n');

  return {
    html: wrapDocument({
      language: common.language,
      title: `${context.event.name} – ${title}`,
      orientation,
      footerLeft: footer.left,
      footerCenter: footer.center,
      pageLabel: footer.page,
      ofLabel: footer.of,
      body,
      extraCss: `${RESULTS_CSS}\n${flagStyles(context.flags, usedCountries)}`,
      context,
    }),
    orientation,
    fileBase: resultsFileBase(model, context),
    footer,
  };
};
