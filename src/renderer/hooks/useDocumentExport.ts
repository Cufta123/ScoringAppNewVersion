import { useCallback, useMemo } from 'react';
import useDocumentPreview from './useDocumentPreview';
import useEventLogo from './useEventLogo';
import useExportRunner from './useExportRunner';
import { eventInfoOf } from '../exports/commonSettings';
import flagImages from '../exports/flags';
import type { ExportJob } from '../exports/exportActions';
import type {
  BuiltDocument,
  CommonDocumentOptions,
  DocumentContext,
  HtmlTarget,
  OrientationChoice,
} from '../exports/types';
import type { EventRow } from '../types';

/** The event row's columns an exported document needs. */
export type ExportedEvent = Pick<
  EventRow,
  'event_id' | 'event_name' | 'event_location' | 'start_date' | 'end_date'
>;

/** How one kind of document is made from its model. */
export interface DocumentBuilders<Model> {
  document: (
    model: Model,
    common: CommonDocumentOptions,
    context: DocumentContext,
    orientation: OrientationChoice,
  ) => BuiltDocument;
  workbook: (
    model: Model,
    common: CommonDocumentOptions,
    context: DocumentContext,
    orientation: OrientationChoice,
  ) => Promise<Uint8Array>;
  text?: (
    format: 'csv' | 'txt' | 'md',
    model: Model,
    common: CommonDocumentOptions,
    context: DocumentContext,
  ) => string;
}

interface DocumentExport<Model> {
  event: ExportedEvent;
  /** What the messages call the document ("results"). */
  what: string;
  common: CommonDocumentOptions;
  orientation: OrientationChoice;
  /** Country codes on the document, for their flags; keep it stable. */
  countries: string[];
  /** The model from the options and data as they are now (a useCallback). */
  buildModel: () => Model;
  builders: DocumentBuilders<Model>;
}

/**
 * What every export dialog does with its options: the event's logo, the live
 * preview, and the export and print buttons. `output` goes to ExportDialog as
 * it is. A document is built anew for each click, with that moment on it.
 */
export default function useDocumentExport<Model>({
  event,
  what,
  common,
  orientation,
  countries,
  buildModel,
  builders,
}: DocumentExport<Model>) {
  const logo = useEventLogo(event.event_id);
  const flags = useMemo(() => flagImages(countries), [countries]);

  const createJob = useCallback((): ExportJob => {
    const generatedAt = new Date();
    const contextFor = (target: HtmlTarget): DocumentContext => ({
      event: eventInfoOf(event, logo.logo),
      generatedAt,
      flags,
      target,
    });
    const { text } = builders;
    return {
      buildDocument: (target) =>
        builders.document(
          buildModel(),
          common,
          contextFor(target),
          orientation,
        ),
      buildWorkbook: () =>
        builders.workbook(
          buildModel(),
          common,
          contextFor('screen'),
          orientation,
        ),
      buildText:
        text &&
        ((format) => text(format, buildModel(), common, contextFor('screen'))),
    };
  }, [event, logo.logo, flags, builders, buildModel, common, orientation]);

  const preview = useDocumentPreview(
    useCallback(() => createJob().buildDocument('screen'), [createJob]),
  );
  const { busy, saved, exportAs, print } = useExportRunner(what, createJob);

  return {
    logo,
    output: {
      previewHtml: preview.html,
      orientation: preview.orientation,
      busy,
      saved,
      onExport: exportAs,
      onPrint: print,
    },
  };
}
