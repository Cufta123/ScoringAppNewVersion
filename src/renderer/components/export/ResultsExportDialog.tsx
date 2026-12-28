import { useCallback, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import ExportDialog from './ExportDialog';
import CommonOptionsFields from './CommonOptionsFields';
import { CheckField, OptionSection, SelectField } from './OptionFields';
import useExportOptions from '../../hooks/useExportOptions';
import useDocumentExport, {
  type DocumentBuilders,
  type ExportedEvent,
} from '../../hooks/useDocumentExport';
import useMarkedStatus, {
  type MarkedSettings,
} from '../../hooks/useMarkedStatus';
import { queries, useReportQueryError } from '../../api/queries';
import {
  defaultCommonSettings,
  contentMark,
  toCommonOptions,
} from '../../exports/commonSettings';
import {
  DEFAULT_RESULTS_OPTIONS,
  buildResultsModel,
  finalFleetNames,
  type ResultsInput,
  type ResultsOptions,
  type ResultsSeries,
} from '../../exports/resultsModel';
import { buildResultsDocument } from '../../exports/resultsDocument';
import {
  buildResultsCsv,
  buildResultsMarkdown,
  buildResultsText,
} from '../../exports/resultsText';
import buildResultsWorkbook from '../../exports/resultsExcel';
import { defaultResultsTitle } from '../../exports/resultsCopy';
import type { ExportFormat } from '../../exports/exportActions';
import type { LeaderboardEntry } from '../../types';
import { t, type ScreenText } from '../../../shared/i18n';

const FORMATS: ExportFormat[] = ['pdf', 'xlsx', 'html', 'csv', 'txt', 'md'];

interface ResultsSettings extends MarkedSettings {
  doc: ResultsOptions;
}

const BUILDERS: DocumentBuilders<ReturnType<typeof buildResultsModel>> = {
  document: buildResultsDocument,
  workbook: buildResultsWorkbook,
  text: (format, model, common, context) => {
    if (format === 'csv') return buildResultsCsv(model, common.language);
    if (format === 'md') return buildResultsMarkdown(model, common, context);
    return buildResultsText(model, common, context);
  },
};

/** A short text that changes with any result of any boat. */
const resultsMark = (rows: ReadonlyArray<LeaderboardEntry>): string =>
  contentMark(
    rows
      .map((row) => [
        row.boat_id,
        row.races,
        row.race_points,
        row.race_statuses,
      ])
      .sort((a, b) => Number(a[0]) - Number(b[0])),
  );

const defaultSettings = (): ResultsSettings => ({
  common: defaultCommonSettings(),
  doc: DEFAULT_RESULTS_OPTIONS,
  statusFor: '',
});

const SERIES_CHOICES: ReadonlyArray<{
  value: ResultsSeries;
  label: ScreenText;
}> = [
  { value: 'both', label: 'Overall (qualifying and final)' },
  { value: 'qualifying', label: 'Qualifying series only' },
  { value: 'final', label: 'Final series only' },
];

interface ResultsExportDialogProps {
  onClose: () => void;
  event: ExportedEvent;
  finalSeriesStarted: boolean;
  /**
   * The SAVED standings, never the edit draft: an export made while results
   * are being edited must not carry unsaved values.
   */
  leaderboard: LeaderboardEntry[];
  eventLeaderboard: LeaderboardEntry[];
  /** Unsaved edits exist; the exports do not include them. */
  hasUnsavedEdits?: boolean;
}

/** The export dialog of the leaderboard / results page. */
export default function ResultsExportDialog({
  onClose,
  event,
  finalSeriesStarted,
  leaderboard,
  eventLeaderboard,
  hasUnsavedEdits = false,
}: ResultsExportDialogProps) {
  const eventId = event.event_id;
  const [settings, setSettings] = useExportOptions<ResultsSettings>(
    eventId,
    'results',
    defaultSettings,
  );
  const { doc } = settings;
  const mark = useMemo(
    () => `${resultsMark(eventLeaderboard)}/${resultsMark(leaderboard)}`,
    [eventLeaderboard, leaderboard],
  );
  const { common, statusEnded, changeCommon } = useMarkedStatus(
    settings,
    setSettings,
    mark,
  );

  // The Club column needs the club of each boat, which the standings rows do
  // not carry: read from the entry list (as saved now) when the dialog opens.
  const entries = useQuery(queries.entries(eventId));
  useReportQueryError(entries, 'Could not read the clubs of the boats.');
  const clubs = useMemo(() => {
    const byBoat: Record<number, string> = {};
    (entries.data ?? []).forEach((boat) => {
      const club = (boat.club_name ?? '').trim();
      if (club) byBoat[boat.boat_id] = club;
    });
    return byBoat;
  }, [entries.data]);
  const hasClubs = Object.keys(clubs).length > 0;

  const input = useMemo<ResultsInput>(
    () => ({
      finalSeriesStarted,
      leaderboard,
      eventLeaderboard,
      clubs,
    }),
    [finalSeriesStarted, leaderboard, eventLeaderboard, clubs],
  );
  const fleets = useMemo(() => finalFleetNames(input), [input]);
  const countries = useMemo(
    () => [...eventLeaderboard, ...leaderboard].map((row) => row.country ?? ''),
    [eventLeaderboard, leaderboard],
  );

  // Chosen fleets that no longer exist are dropped; none chosen = all.
  const chosenFleets = doc.fleets
    ? fleets.filter((fleet) => doc.fleets?.includes(fleet))
    : fleets;
  const effective = useMemo<ResultsOptions>(
    () => ({
      ...doc,
      fleets: doc.fleets ? chosenFleets : null,
      columns: { ...doc.columns, club: doc.columns.club && hasClubs },
    }),
    [doc, chosenFleets, hasClubs],
  );
  const series: ResultsSeries = finalSeriesStarted ? doc.series : 'qualifying';
  const defaultTitle = defaultResultsTitle(series, common.language);

  const commonOptions = useMemo(() => toCommonOptions(common, true), [common]);

  const { logo, output } = useDocumentExport({
    event,
    what: 'results',
    common: commonOptions,
    orientation: common.orientation,
    countries,
    buildModel: useCallback(
      () => buildResultsModel(input, effective),
      [input, effective],
    ),
    builders: BUILDERS,
  });

  const setDoc = (update: (current: ResultsOptions) => ResultsOptions) =>
    setSettings((current) => ({ ...current, doc: update(current.doc) }));
  const setColumn = (key: keyof ResultsOptions['columns'], on: boolean) =>
    setDoc((current) => ({
      ...current,
      columns: { ...current.columns, [key]: on },
    }));
  const toggleFleet = (fleet: string, on: boolean) =>
    setDoc((current) => {
      const now = new Set(current.fleets ?? fleets);
      if (on) now.add(fleet);
      else now.delete(fleet);
      const next = fleets.filter((name) => now.has(name));
      return {
        ...current,
        fleets: next.length === fleets.length ? null : next,
      };
    });

  const showFleets =
    finalSeriesStarted && series !== 'qualifying' && fleets.length > 1;

  let notice: string | null = null;
  if (hasUnsavedEdits) {
    notice = t(
      'Unsaved edits are not included: the documents show the saved results.',
    );
  } else if (statusEnded) {
    notice =
      settings.common.status === 'final'
        ? t(
            'The results have changed since they were marked Final, so the status is Provisional again.',
          )
        : t(
            'The results have changed since they were marked Official, so the status is Provisional again.',
          );
  }

  return (
    <ExportDialog
      title={t('Export results')}
      onClose={onClose}
      output={output}
      formats={FORMATS}
      notice={notice}
    >
      <CommonOptionsFields
        settings={common}
        onChange={changeCommon}
        defaultTitle={defaultTitle}
        statuses={['provisional', 'official', 'final']}
        logo={logo}
      />

      <OptionSection title={t('Results')}>
        {finalSeriesStarted && (
          <SelectField<ResultsSeries>
            label={t('Series')}
            value={doc.series}
            options={SERIES_CHOICES.map(({ value, label }) => ({
              value,
              label: t(label),
            }))}
            onChange={(value) => setDoc((c) => ({ ...c, series: value }))}
          />
        )}
        {showFleets && (
          <div className="export-group" role="group" aria-label={t('Fleets')}>
            {fleets.map((fleet) => (
              <CheckField
                key={fleet}
                label={t('{fleet} fleet', { fleet })}
                checked={chosenFleets.includes(fleet)}
                onChange={(on) => toggleFleet(fleet, on)}
              />
            ))}
          </div>
        )}
      </OptionSection>

      <OptionSection title={t('Columns')}>
        <CheckField
          label={t('Country')}
          checked={doc.columns.country}
          onChange={(on) => setColumn('country', on)}
        />
        {hasClubs && (
          <CheckField
            label={t('Club')}
            checked={doc.columns.club}
            onChange={(on) => setColumn('club', on)}
          />
        )}
        <CheckField
          label={t('Total')}
          checked={doc.columns.total}
          onChange={(on) => setColumn('total', on)}
        />
        <CheckField
          label={t('Net')}
          checked={doc.columns.net}
          onChange={(on) => setColumn('net', on)}
        />
        <CheckField
          label={t('Race columns')}
          checked={doc.columns.races}
          onChange={(on) => setColumn('races', on)}
        />
      </OptionSection>

      <OptionSection title={t('Details')}>
        <CheckField
          label={t('Show discards in brackets')}
          checked={doc.showDiscards}
          onChange={(on) => setDoc((c) => ({ ...c, showDiscards: on }))}
        />
        <CheckField
          label={t('Legend of the codes used')}
          checked={doc.legend}
          onChange={(on) => setDoc((c) => ({ ...c, legend: on }))}
        />
        <CheckField
          label={t('Races sailed and discards line')}
          checked={doc.raceSummary}
          onChange={(on) => setDoc((c) => ({ ...c, raceSummary: on }))}
        />
        {showFleets && (
          <CheckField
            label={t('Start each fleet on a new page')}
            checked={doc.fleetPerPage}
            onChange={(on) => setDoc((c) => ({ ...c, fleetPerPage: on }))}
          />
        )}
      </OptionSection>
    </ExportDialog>
  );
}
