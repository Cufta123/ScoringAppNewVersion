import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  confirmChoice,
  reportError,
  reportInfo,
  reportSuccess,
} from '../utils/userFeedback';
import { eventDB, heatRaceDB } from '../api/db';
import { queries, useReportQueryError } from '../api/queries';
import queryKeys from '../api/queryKeys';
import { useWrite } from '../api/writes';
import { formatDateTime, formatEventDateRange } from '../utils/formatDate';
import type { DeletedEventRow } from '../../shared/rows';
import { t } from '../../shared/i18n';

/**
 * The events that were deleted, each whole until it is deleted for good:
 * "Bring back" returns it exactly as it was, with its history. Nothing is
 * shown when there are none.
 */
export default function DeletedEvents() {
  const [busy, setBusy] = useState(false);
  const queryClient = useQueryClient();
  const deleted = useQuery(queries.deletedEvents());
  useReportQueryError(deleted, 'Could not load the deleted events.');
  const bringBack = useWrite(
    (eventId: number) => eventDB.restoreDeletedEvent(eventId),
    'events',
  );
  const deleteForGood = useWrite(async (eventId: number) => {
    const result = await eventDB.deleteEventForGood(eventId);
    queryClient.removeQueries({ queryKey: queryKeys.event(eventId) });
    return result;
  }, 'events');

  const events = deleted.data ?? [];
  if (events.length === 0) return null;

  const run = async (work: () => Promise<void>, failure: string) => {
    if (busy) return;
    setBusy(true);
    try {
      await work();
    } catch (error) {
      reportError(failure, error);
    } finally {
      setBusy(false);
    }
  };

  const handleBringBack = (event: DeletedEventRow) =>
    run(async () => {
      const { eventName } = await bringBack(event.event_id);
      if (eventName === event.event_name) {
        reportSuccess(`"${eventName}" is back`);
      } else {
        reportInfo(
          `Another event is now called "${event.event_name}", so this one came back as "${eventName}". You can rename it.`,
          'Event brought back',
        );
      }
    }, 'Could not bring the event back.');

  const handleDeleteForGood = async (event: DeletedEventRow) => {
    const choice = await confirmChoice(
      `This deletes "${event.event_name}" for good, with all its heats, races, scores and history. This cannot be undone.\n\n` +
        'You can save a backup file first. It can be opened again later with "Import from backup…" on this page, on this or another computer.',
      'Delete for good',
      {
        confirmLabel: 'Delete for good',
        extraLabel: 'Back up, then delete',
        cancelLabel: 'Keep it',
        confirmClassName: 'btn-danger',
        extraClassName: 'btn-success',
      },
    );
    if (choice === 'cancel') return;
    if (choice === 'extra') {
      try {
        const result = await heatRaceDB.exportEventSnapshotToFile(
          event.event_id,
        );
        // Cancelling the save dialog cancels the delete too: deleting without
        // the backup just asked for would be the worst outcome.
        if (result?.canceled) return;
      } catch (error) {
        reportError(
          'Could not save the backup, so the event was NOT deleted. Please try again.',
          error,
        );
        return;
      }
    }
    await run(async () => {
      await deleteForGood(event.event_id);
      reportSuccess('Event deleted for good');
    }, 'Could not delete the event.');
  };

  return (
    <details className="deleted-events">
      <summary>
        {t('Deleted events ({length})', { length: events.length })}
      </summary>
      <ul className="deleted-events-list">
        {events.map((event) => (
          <li key={event.event_id} className="event-row">
            <span className="event-item-text">
              <strong>{event.event_name}</strong>
              <span className="deleted-events-meta">
                {event.event_location}
                {' · '}
                {formatEventDateRange(event.start_date, event.end_date)}
                {` · ${t('deleted')} `}
                {formatDateTime(event.deleted_at)}
              </span>
            </span>
            <button
              type="button"
              className="btn-outline btn-sm"
              onClick={() => handleBringBack(event)}
              disabled={busy}
              aria-label={t('Bring back {eventName}', {
                eventName: event.event_name,
              })}
            >
              <i className="fa fa-rotate-left" aria-hidden="true" />{' '}
              {t('Bring back')}
            </button>
            <button
              type="button"
              className="btn-ghost btn-sm"
              onClick={() => handleDeleteForGood(event)}
              disabled={busy}
              aria-label={t('Delete {eventName} for good', {
                eventName: event.event_name,
              })}
            >
              {t('Delete for good')}
            </button>
          </li>
        ))}
      </ul>
    </details>
  );
}
