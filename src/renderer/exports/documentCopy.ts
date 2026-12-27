/**
 * The words every exported document has around its table, whatever the format:
 * the event's details under its name, and the labels of the signature lines.
 */
import { formatEventDate } from '../utils/formatDate';
import { defaultSignatureLabels, stringsFor } from './i18n';
import type { CommonDocumentOptions, DocumentContext } from './types';

/**
 * Venue, dates and boat class, each only when it is known. A one-day event has
 * one date.
 */
export const eventDetails = (
  common: Pick<CommonDocumentOptions, 'language'>,
  { event }: Pick<DocumentContext, 'event'>,
): string[] => {
  const dates = new Set(
    [event.startDate, event.endDate].map(formatEventDate).filter(Boolean),
  );
  return [
    event.venue,
    [...dates].join(' – '),
    event.boatClass
      ? `${stringsFor(common.language).boatClass} ${event.boatClass}`
      : '',
  ]
    .map((part) => part.trim())
    .filter(Boolean);
};

/** What stands under each signature line; none when they are switched off. */
export const signatureLabels = (common: CommonDocumentOptions): string[] => {
  if (!common.signatures.enabled) return [];
  const defaults = defaultSignatureLabels(common.language);
  return common.signatures.labels.map(
    (label, index) => label.trim() || defaults[index],
  );
};
