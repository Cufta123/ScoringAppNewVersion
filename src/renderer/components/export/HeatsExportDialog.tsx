import React, { useCallback, useMemo, useState } from 'react';
import ExportDialog from './ExportDialog';
import CommonOptionsFields from './CommonOptionsFields';
import { CheckField, OptionSection, SelectField } from './OptionFields';
import useExportOptions from '../../hooks/useExportOptions';
import useDocumentExport, {
  type DocumentBuilders,
  type ExportedEvent,
} from '../../hooks/useDocumentExport';
import {
  DEFAULT_COMMON_SETTINGS,
  toCommonOptions,
  type CommonSettings,
} from '../../exports/commonSettings';
import {
  DEFAULT_HEATS_OPTIONS,
  buildHeatsDocument,
  buildHeatsModel,
  buildHeatsWorkbook,
  heatsTitle,
  latestRoundKey,
  listHeatRounds,
  roundLabel,
  type HeatForExport,
  type HeatsOptions,
} from '../../exports/heats';
import type { ExportFormat } from '../../exports/exportActions';

const FORMATS: ExportFormat[] = ['pdf', 'xlsx', 'html'];

interface Settings {
  common: CommonSettings;
  doc: HeatsOptions;
  /** The round shown when the title was typed. */
  titleRound: string;
}

/** Whether a title has the name of a round in it, in either language. */
const namesRound = (title: string, key: string): boolean => {
  const round = key === 'final' ? null : Number(key);
  return (['en', 'hr'] as const).some((language) => {
    const at = title.indexOf(roundLabel({ round }, language));
    // "Round 1" is not in "Round 12".
    return (
      at >= 0 &&
      !/\d/.test(title.charAt(at + roundLabel({ round }, language).length))
    );
  });
};

const BUILDERS: DocumentBuilders<ReturnType<typeof buildHeatsModel>> = {
  document: buildHeatsDocument,
  workbook: buildHeatsWorkbook,
};

const DEFAULT_SETTINGS: Settings = {
  common: DEFAULT_COMMON_SETTINGS,
  doc: DEFAULT_HEATS_OPTIONS,
  titleRound: '',
};

interface HeatsExportDialogProps {
  onClose: () => void;
  event: ExportedEvent;
  /** Every heat of the event, with its boats. */
  heats: HeatForExport[];
}

/** The export dialog of the heats: heat lists and scoring sheets. */
export default function HeatsExportDialog({
  onClose,
  event,
  heats,
}: HeatsExportDialogProps) {
  const eventId = event.event_id;
  const [settings, setSettings] = useExportOptions<Settings>(
    eventId,
    'heats',
    DEFAULT_SETTINGS,
  );

  const rounds = useMemo(() => listHeatRounds(heats), [heats]);
  // The latest round, or another one chosen by hand. The choice is not
  // remembered and ends when a new round is made: an older round printed again
  // once would otherwise be the one printed for every round after it.
  const latest = latestRoundKey(heats);
  const [chosen, setChosen] = useState({ round: '', latest: '' });
  const roundKey =
    chosen.latest === latest &&
    rounds.some((round) => round.key === chosen.round)
      ? chosen.round
      : latest;
  // A typed title that names the round it was typed for ("Heat Lists – Round 3,
  // corrected") is not the title of another round.
  const { titleRound } = settings;
  const staleTitle =
    titleRound !== '' &&
    titleRound !== roundKey &&
    namesRound(settings.common.title, titleRound);
  const common = useMemo<CommonSettings>(
    () => (staleTitle ? { ...settings.common, title: '' } : settings.common),
    [settings.common, staleTitle],
  );
  // Scoring sheets are always one heat per page.
  const doc = useMemo<HeatsOptions>(
    () => ({
      ...settings.doc,
      round: roundKey,
      onePerPage: settings.doc.onePerPage || settings.doc.scoringSheets,
    }),
    [settings.doc, roundKey],
  );

  const countries = useMemo(
    () => heats.flatMap((heat) => heat.boats.map((b) => b.country ?? '')),
    [heats],
  );
  const commonOptions = useMemo(() => toCommonOptions(common, false), [common]);
  const model = useMemo(() => buildHeatsModel(heats, doc), [heats, doc]);
  const { logo, output } = useDocumentExport({
    event,
    what: doc.scoringSheets ? 'scoring sheets' : 'heat lists',
    common: commonOptions,
    orientation: common.orientation,
    countries,
    buildModel: useCallback(() => model, [model]),
    builders: BUILDERS,
  });

  const heatColumns = doc.columns ?? { subgroup: false, boatModel: false };
  const setDoc = (update: (current: HeatsOptions) => HeatsOptions) =>
    setSettings((current) => ({ ...current, doc: update(current.doc) }));

  return (
    <ExportDialog
      title="Export heats"
      onClose={onClose}
      output={output}
      formats={FORMATS}
    >
      <CommonOptionsFields
        settings={common}
        onChange={(update) =>
          setSettings((current) => {
            const next = update(current.common);
            return {
              ...current,
              common: next,
              titleRound:
                next.title === current.common.title
                  ? current.titleRound
                  : roundKey,
            };
          })
        }
        defaultTitle={heatsTitle(model, { ...commonOptions, title: '' })}
        statuses={null}
        logo={logo}
      />

      <OptionSection title="Heats">
        {rounds.length > 0 ? (
          <SelectField<string>
            label="Round"
            value={roundKey}
            options={rounds.map((round) => ({
              value: round.key,
              label: `${roundLabel(round, 'en')} (${round.heatCount} ${
                round.heatCount === 1 ? 'heat' : 'heats'
              })`,
            }))}
            onChange={(round) => setChosen({ round, latest })}
          />
        ) : (
          <p className="export-hint">There are no heats to export yet.</p>
        )}
        <CheckField
          label="One heat per page"
          checked={doc.onePerPage}
          disabled={doc.scoringSheets}
          hint={
            doc.scoringSheets
              ? 'Scoring sheets always have one heat per page.'
              : undefined
          }
          onChange={(on) => setDoc((c) => ({ ...c, onePerPage: on }))}
        />
        <CheckField
          label="Scoring sheets (blank Place/Notes columns)"
          checked={doc.scoringSheets}
          onChange={(on) => setDoc((c) => ({ ...c, scoringSheets: on }))}
        />
      </OptionSection>

      {/* Off unless ticked, as on the starting list: in a one-design event
          they repeat the same words on every row. */}
      <OptionSection title="Columns">
        <CheckField
          label="Subgroup"
          checked={heatColumns.subgroup && !doc.scoringSheets}
          disabled={doc.scoringSheets}
          hint={
            doc.scoringSheets
              ? 'Scoring sheets have Place and Notes columns instead.'
              : undefined
          }
          onChange={(on) =>
            setDoc((c) => ({ ...c, columns: { ...heatColumns, subgroup: on } }))
          }
        />
        <CheckField
          label="Boat model"
          checked={heatColumns.boatModel && !doc.scoringSheets}
          disabled={doc.scoringSheets}
          hint={
            doc.scoringSheets
              ? 'Scoring sheets have Place and Notes columns instead.'
              : undefined
          }
          onChange={(on) =>
            setDoc((c) => ({
              ...c,
              columns: { ...heatColumns, boatModel: on },
            }))
          }
        />
      </OptionSection>
    </ExportDialog>
  );
}
