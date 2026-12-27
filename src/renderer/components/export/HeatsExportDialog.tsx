import React, { useCallback, useMemo, useState } from 'react';
import ExportDialog from './ExportDialog';
import CommonOptionsFields from './CommonOptionsFields';
import { CheckField, OptionSection, SelectField } from './OptionFields';
import useExportOptions from '../../hooks/useExportOptions';
import useDocumentPreview from '../../hooks/useDocumentPreview';
import useEventLogo from '../../hooks/useEventLogo';
import useExportRunner from '../../hooks/useExportRunner';
import {
  DEFAULT_COMMON_SETTINGS,
  eventInfoOf,
  toCommonOptions,
  type CommonSettings,
} from '../../exports/commonSettings';
import flagImages from '../../exports/flags';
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
import type { ExportFormat, ExportJob } from '../../exports/exportActions';
import type { DocumentContext, HtmlTarget } from '../../exports/types';
import type { EventRow } from '../../types';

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

const DEFAULT_SETTINGS: Settings = {
  common: DEFAULT_COMMON_SETTINGS,
  doc: DEFAULT_HEATS_OPTIONS,
  titleRound: '',
};

interface HeatsExportDialogProps {
  open: boolean;
  onClose: () => void;
  event: Pick<
    EventRow,
    'event_id' | 'event_name' | 'event_location' | 'start_date' | 'end_date'
  >;
  /** Every heat of the event, with its boats. */
  heats: HeatForExport[];
}

/** The export dialog of the heats: heat lists and scoring sheets. */
export default function HeatsExportDialog({
  open,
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
  const logo = useEventLogo(eventId, open);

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

  const flags = useMemo(
    () =>
      flagImages(
        heats.flatMap((heat) => heat.boats.map((b) => b.country ?? '')),
      ),
    [heats],
  );
  const commonOptions = useMemo(() => toCommonOptions(common, false), [common]);
  const defaultTitle = heatsTitle(buildHeatsModel(heats, doc), {
    ...commonOptions,
    title: '',
  });

  const buildFor = useCallback(
    (target: HtmlTarget, generatedAt: Date) => {
      const model = buildHeatsModel(heats, doc);
      const context: DocumentContext = {
        event: eventInfoOf(event, logo.logo),
        generatedAt,
        flags,
        target,
      };
      return { model, context };
    },
    [heats, doc, event, logo.logo, flags],
  );

  const preview = useDocumentPreview(
    open,
    useCallback(() => {
      const { model, context } = buildFor('screen', new Date());
      return buildHeatsDocument(
        model,
        commonOptions,
        context,
        common.orientation,
      );
    }, [buildFor, commonOptions, common.orientation]),
  );

  const createJob = useCallback((): ExportJob => {
    const generatedAt = new Date();
    const { orientation } = common;
    return {
      buildDocument: (target) => {
        const { model, context } = buildFor(target, generatedAt);
        return buildHeatsDocument(model, commonOptions, context, orientation);
      },
      buildWorkbook: () => {
        const { model, context } = buildFor('screen', generatedAt);
        return buildHeatsWorkbook(model, commonOptions, context, orientation);
      },
    };
  }, [buildFor, commonOptions, common]);

  const { busy, saved, exportAs, print } = useExportRunner(
    doc.scoringSheets ? 'scoring sheets' : 'heat lists',
    createJob,
  );

  const heatColumns = doc.columns ?? { subgroup: false, boatModel: false };
  const setDoc = (update: (current: HeatsOptions) => HeatsOptions) =>
    setSettings((current) => ({ ...current, doc: update(current.doc) }));

  return (
    <ExportDialog
      open={open}
      title="Export heats"
      onClose={onClose}
      previewHtml={preview?.html ?? ''}
      orientation={preview?.orientation ?? 'portrait'}
      formats={FORMATS}
      busy={busy}
      onExport={exportAs}
      onPrint={print}
      saved={saved}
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
        defaultTitle={defaultTitle}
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
