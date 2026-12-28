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
  DEFAULT_STARTING_LIST_OPTIONS,
  buildStartingListDocument,
  buildStartingListModel,
  buildStartingListWorkbook,
  startingListTitle,
  type StartingListBoat,
  type StartingListOptions,
  type StartingListSort,
} from '../../exports/startingList';
import type { ExportFormat } from '../../exports/exportActions';
import { t, type ScreenText } from '../../../shared/i18n';

const FORMATS: ExportFormat[] = ['pdf', 'xlsx', 'html'];

const SORTS: ReadonlyArray<{ value: StartingListSort; label: ScreenText }> = [
  { value: 'sail', label: 'Sail number' },
  { value: 'country', label: 'Country' },
  { value: 'surname', label: 'Surname' },
];

interface Settings extends MarkedSettings {
  doc: StartingListOptions;
}

const BUILDERS: DocumentBuilders<ReturnType<typeof buildStartingListModel>> = {
  document: buildStartingListDocument,
  workbook: buildStartingListWorkbook,
};

const defaultSettings = (): Settings => ({
  common: defaultCommonSettings(),
  doc: DEFAULT_STARTING_LIST_OPTIONS,
  statusFor: '',
});

interface StartingListExportDialogProps {
  onClose: () => void;
  event: ExportedEvent;
}

/** The export dialog of the event page's entry list. */
const NO_BOATS: StartingListBoat[] = [];

export default function StartingListExportDialog({
  onClose,
  event,
}: StartingListExportDialogProps) {
  const eventId = event.event_id;
  const [settings, setSettings] = useExportOptions<Settings>(
    eventId,
    'startingList',
    defaultSettings,
  );
  const { doc } = settings;

  // Always the entries as saved now (read again after any change to them).
  const entries = useQuery(queries.entries(eventId));
  useReportQueryError(entries, 'Could not read the entries.');
  const boats: StartingListBoat[] = entries.data ?? NO_BOATS;

  const mark = useMemo(
    () =>
      contentMark(
        boats
          .map((boat) =>
            [
              boat.boat_country ?? boat.country,
              boat.sail_number,
              boat.name,
              boat.surname,
              boat.club_name,
              boat.model,
              boat.category_name,
            ].join('|'),
          )
          .sort(),
      ),
    [boats],
  );
  // Before the entries are read there is nothing to mark.
  const { common, statusEnded, changeCommon } = useMarkedStatus(
    settings,
    setSettings,
    entries.data ? mark : null,
  );

  const countries = useMemo(
    () => boats.map((boat) => boat.country ?? boat.boat_country ?? ''),
    [boats],
  );
  // The starting list has no "Final" status: it is Provisional or Official.
  const commonOptions = useMemo(
    () =>
      toCommonOptions(
        {
          ...common,
          status: common.status === 'final' ? 'official' : common.status,
        },
        true,
      ),
    [common],
  );
  const defaultTitle = startingListTitle({ ...commonOptions, title: '' });

  const { logo, output } = useDocumentExport({
    event,
    what: 'starting list',
    common: commonOptions,
    orientation: common.orientation,
    countries,
    buildModel: useCallback(
      () => buildStartingListModel(boats, doc),
      [boats, doc],
    ),
    builders: BUILDERS,
  });

  const setDoc = (
    update: (current: StartingListOptions) => StartingListOptions,
  ) => setSettings((current) => ({ ...current, doc: update(current.doc) }));
  const setColumn = (key: keyof StartingListOptions['columns'], on: boolean) =>
    setDoc((current) => ({
      ...current,
      columns: { ...current.columns, [key]: on },
    }));

  return (
    <ExportDialog
      title={t('Export starting list')}
      onClose={onClose}
      output={output}
      formats={FORMATS}
      notice={
        statusEnded
          ? t(
              'The entries have changed since the list was marked Official, so the status is Provisional again.',
            )
          : null
      }
    >
      <CommonOptionsFields
        settings={common}
        onChange={changeCommon}
        defaultTitle={defaultTitle}
        statuses={['provisional', 'official']}
        logo={logo}
      />

      <OptionSection title={t('Starting list')}>
        <SelectField<StartingListSort>
          label={t('Sort by')}
          value={doc.sort}
          options={SORTS.map(({ value, label }) => ({
            value,
            label: t(label),
          }))}
          onChange={(sort) => setDoc((c) => ({ ...c, sort }))}
        />
        <CheckField
          label={t('Group by country, with entry counts')}
          checked={doc.groupByCountry}
          onChange={(on) => setDoc((c) => ({ ...c, groupByCountry: on }))}
        />
        <CheckField
          label={t('Total entries line')}
          checked={doc.totalEntries}
          onChange={(on) => setDoc((c) => ({ ...c, totalEntries: on }))}
        />
      </OptionSection>

      <OptionSection title={t('Columns')}>
        <CheckField
          label={t('Club')}
          checked={doc.columns.club}
          onChange={(on) => setColumn('club', on)}
        />
        <CheckField
          label={t('Subgroup')}
          checked={doc.columns.subgroup}
          onChange={(on) => setColumn('subgroup', on)}
        />
        <CheckField
          label={t('Boat model')}
          checked={doc.columns.boatModel}
          onChange={(on) => setColumn('boatModel', on)}
        />
      </OptionSection>
    </ExportDialog>
  );
}
