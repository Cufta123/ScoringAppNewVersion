import { useState } from 'react';
import type { EventRow } from '../types';
import { EVENT_NAME_NEEDED, isEventName } from '../utils/eventPath';
import { reportInfo } from '../utils/userFeedback';
import useEventSettings, {
  reportInvalidSettings,
  type EventSettings,
} from './useEventSettings';

const EMPTY = { name: '', location: '', start: '', end: '' };

type EventTexts = typeof EMPTY;

export interface EventFieldsState {
  texts: EventTexts;
  setText: (field: keyof EventTexts, value: string) => void;
  settings: EventSettings;
}

const sameName = (a: string, b: string) =>
  a.trim().toLowerCase() === b.trim().toLowerCase();

/**
 * An event as typed, when it is created and when it is edited: its name,
 * place, dates and SHRS options (drawn by components/EventFields).
 */
export default function useEventFields() {
  const [texts, setTexts] = useState(EMPTY);
  const settings = useEventSettings();
  /** What was loaded, to tell whether anything was changed since. */
  const [loaded, setLoaded] = useState('');

  const setText = (field: keyof EventTexts, value: string) =>
    setTexts((current) => ({ ...current, [field]: value }));

  const load = (event: EventRow) => {
    const next = {
      name: event.event_name,
      location: event.event_location,
      start: event.start_date,
      end: event.end_date,
    };
    setTexts(next);
    setLoaded(JSON.stringify([next, settings.loadFrom(event)]));
  };

  const reset = () => {
    setTexts(EMPTY);
    settings.reset();
  };

  const changed = () => JSON.stringify([texts, settings.current]) !== loaded;

  /** Say what is wrong with the texts; true when nothing is. */
  const checkTexts = (): boolean => {
    if (!isEventName(texts.name)) {
      reportInfo(EVENT_NAME_NEEDED, 'Check the event name');
      return false;
    }
    if (texts.start && texts.end && texts.end < texts.start) {
      reportInfo(
        'The end date is before the start date. Please pick an end date that is the same day or later.',
        'Check the event dates',
      );
      return false;
    }
    return true;
  };

  /**
   * The same for the name against the `others` (event pages are opened by
   * name, so two events cannot share one) and for the SHRS options. `taken`
   * says that the name is in use.
   */
  const checkAgainst = (others: EventRow[], taken: string): boolean => {
    if (others.some((other) => sameName(other.event_name || '', texts.name))) {
      reportInfo(
        `${taken} Please choose a different name.`,
        'Event name already in use',
      );
      return false;
    }
    const invalid = settings.validate();
    if (invalid) reportInvalidSettings(invalid);
    return !invalid;
  };

  /**
   * What insertEvent and updateEvent take. The texts are trimmed, so the name
   * saved is the one that was checked and no route ends with a space.
   */
  const toSave = () =>
    [
      texts.name.trim(),
      texts.location.trim(),
      texts.start,
      texts.end,
      ...settings.toEventFields(),
    ] as const;

  return {
    texts,
    setText,
    settings,
    load,
    reset,
    changed,
    checkTexts,
    checkAgainst,
    toSave,
  };
}
