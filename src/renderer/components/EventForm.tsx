import React from 'react';
import { reportError } from '../utils/userFeedback';
import { eventDB } from '../api/db';
import { queries } from '../api/queries';
import { useReadNow, useWrite } from '../api/writes';
import useEventFields from '../hooks/useEventFields';
import useExclusiveAction from '../hooks/useExclusiveAction';
import type { EventRow } from '../types';
import EventFields from './EventFields';
import SubmitButton from './shared/SubmitButton';
import { t } from '../../shared/i18n';

interface EventFormProps {
  onEventCreated?: (() => void) | null;
}

function EventForm({ onEventCreated = null }: EventFormProps) {
  const event = useEventFields();
  // One create at a time: the name check awaits before anything is locked, so
  // a plain `submitting` state let two quick Enter presses both create it.
  const { busy: submitting, runExclusive } = useExclusiveAction();
  const readNow = useReadNow();
  const insertEvent = useWrite(
    (...args: Parameters<typeof eventDB.insertEvent>) =>
      eventDB.insertEvent(...args),
    'events',
  );

  const createEvent = async () => {
    if (!event.checkTexts()) return;

    let others: EventRow[];
    try {
      others = await readNow(queries.events());
    } catch (error) {
      reportError('Could not verify the event name.', error);
      return;
    }
    const taken = 'An event with this name already exists.';
    if (!event.checkAgainst(others, taken)) return;

    try {
      await insertEvent(...event.toSave());
      event.reset();
      if (onEventCreated) onEventCreated();
    } catch (error) {
      reportError('Could not create the event.', error);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    return runExclusive(createEvent);
  };

  return (
    <form onSubmit={handleSubmit}>
      <EventFields idPrefix="create" event={event} />

      <SubmitButton
        busy={submitting}
        icon="fa-plus-circle"
        busyLabel={t('Creating…')}
      >
        {t('Create event')}
      </SubmitButton>
    </form>
  );
}

export default EventForm;
