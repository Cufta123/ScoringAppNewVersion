import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import {
  confirmAction,
  reportError,
  reportSuccess,
} from '../utils/userFeedback';
import { eventDB } from '../api/db';
import queryKeys from '../api/queryKeys';
import { useWrite } from '../api/writes';
import type { EventRow } from '../types';
import useEventFields from '../hooks/useEventFields';
import { formatEventDateRange } from '../utils/formatDate';
import eventPath from '../utils/eventPath';
import isOnToday from '../utils/isOnToday';
import EventFields from './EventFields';
import SubmitButton from './shared/SubmitButton';
import confirmDiscard from '../utils/confirmDiscard';
import { t } from '../../shared/i18n';

interface EventListProps {
  events: EventRow[];
}

export default function EventList({ events }: EventListProps) {
  const [editingId, setEditingId] = useState<number | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const edited = useEventFields();

  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const updateEvent = useWrite(
    (...args: Parameters<typeof eventDB.updateEvent>) =>
      eventDB.updateEvent(...args),
    (_result, [eventId]) => ({ eventId }),
  );
  const deleteEvent = useWrite(async (eventId: number) => {
    const result = await eventDB.deleteEvent(eventId);
    // Nothing of it is left to show.
    queryClient.removeQueries({ queryKey: queryKeys.event(eventId) });
    return result;
  }, 'events');

  const handleEventClick = (event: EventRow) => {
    navigate(eventPath(event.event_name), { state: { event } });
  };

  const startEdit = async (e: React.MouseEvent, event: EventRow) => {
    e.stopPropagation();

    // Jumping straight from one row's unsaved edit into another would discard
    // the first with no warning — confirm before throwing that work away.
    if (editingId != null && editingId !== event.event_id && edited.changed()) {
      const proceed = await confirmDiscard(
        'You have unsaved changes to another event. Discard them and edit this one instead?',
      );
      if (!proceed) return;
    }

    setEditingId(event.event_id);
    edited.load(event);
  };

  const cancelEdit = async () => {
    // Cancel throws away what was typed: ask, but only if something changed.
    if (edited.changed()) {
      const discard = await confirmDiscard(
        'You changed this event and have not saved. Discard the changes?',
      );
      if (!discard) return;
    }
    setEditingId(null);
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (editingId == null) return;

    // Prevent a second save while the update round-trip is still in flight.
    if (savingEdit) return;

    const others = events.filter(({ event_id }) => event_id !== editingId);
    const taken = 'Another event already uses this name.';
    if (!edited.checkTexts() || !edited.checkAgainst(others, taken)) return;

    setSavingEdit(true);
    try {
      await updateEvent(editingId, ...edited.toSave());
      setEditingId(null);
    } catch (error) {
      reportError('Could not update the event.', error);
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDeleteEvent = async (e: React.MouseEvent, event: EventRow) => {
    e.stopPropagation();
    const eventId = event.event_id;

    // Echo the event name, so a misclick on the wrong row is obvious.
    const proceed = await confirmAction(
      `Delete "${event.event_name}"? It goes to "Deleted events" on this page with all its sailors, heats, races, scores and history, and can be brought back from there.`,
      'Delete event',
      {
        confirmLabel: 'Delete',
        cancelLabel: 'Keep event',
        confirmClassName: 'btn-danger',
      },
    );
    if (!proceed) return;

    try {
      await deleteEvent(eventId);
      reportSuccess(
        'Event deleted. You can bring it back from "Deleted events".',
      );
    } catch (error) {
      reportError('Could not delete the event.', error);
    }
  };

  // On a race day the event being sailed is the one opened: first, and green.
  const onToday = events.filter((event) => isOnToday(event));
  const ordered = [
    ...onToday,
    ...events.filter((event) => !onToday.includes(event)),
  ];

  return (
    <div className="event-list-stack">
      {ordered.map((event) => (
        <div key={event.event_id}>
          {editingId === event.event_id ? (
            /* ── Inline edit form ─── */
            <form onSubmit={handleEditSubmit} className="inline-edit-form">
              <h2>{t('Edit event')}</h2>
              <EventFields idPrefix={`edit-${event.event_id}`} event={edited} />

              <div className="flex gap-2">
                <SubmitButton busy={savingEdit} icon="fa-check">
                  {t('Save')}
                </SubmitButton>
                <button
                  type="button"
                  onClick={cancelEdit}
                  className="btn-outline"
                  disabled={savingEdit}
                >
                  {t('Cancel')}
                </button>
              </div>
            </form>
          ) : (
            /* ── Event row: the whole row opens the event and says so
                 ("Open" at its right end); edit and delete are two equal
                 quiet icons beside it. ─── */
            <div className="event-row">
              <button
                type="button"
                className="event-list-item"
                onClick={() => handleEventClick(event)}
              >
                <span className="event-item-text">
                  <span className="event-item-title">
                    {event.event_name}
                    {onToday.includes(event) && (
                      <span className="pill pill--ok">{t('Today')}</span>
                    )}
                  </span>
                  <span className="event-item-meta">
                    {event.event_location},{' '}
                    {formatEventDateRange(event.start_date, event.end_date)}
                  </span>
                </span>
                <span
                  className={`event-item-open${onToday.includes(event) ? ' is-next' : ''}`}
                >
                  {t('Open')}
                </span>
              </button>

              <button
                type="button"
                aria-label={t('Edit event')}
                title={t('Edit event')}
                onClick={(e) => startEdit(e, event)}
                className="icon-action-btn"
              >
                <i className="fa fa-pencil" aria-hidden="true" />
              </button>

              <button
                type="button"
                aria-label={t('Delete event')}
                title={t('Delete event')}
                onClick={(e) => handleDeleteEvent(e, event)}
                className="icon-action-btn btn-icon-danger"
              >
                <i className="fa fa-trash" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
