import { useState, useCallback } from 'react';
import { useQuery } from '@tanstack/react-query';
import EventForm from '../../components/EventForm';
import EventList from '../../components/EventList';
import DeletedEvents from '../../components/DeletedEvents';
import Navbar from '../../components/Navbar';
import UsbCopyRow from '../../components/UsbCopyRow';
import useEventImport from '../../hooks/useEventImport';
import isOnToday from '../../utils/isOnToday';
import './LandingPage.css';
import { queries, useReportQueryError } from '../../api/queries';
import { t } from '../../../shared/i18n';
import T from '../../components/shared/T';

function LandingPage() {
  const eventsQuery = useQuery(queries.events());
  useReportQueryError(eventsQuery, 'Could not load your events.');
  // undefined = not loaded yet; [] = loaded and empty
  const events = eventsQuery.data;
  // Distinguish "load failed" from "no events yet" — otherwise a failed read
  // would show the first-run onboarding and make the user think their events
  // are gone.
  const loadFailed = eventsQuery.isError;
  const { refetch } = eventsQuery;
  const retryLoad = useCallback(() => {
    refetch();
  }, [refetch]);

  const { importEvent, importing } = useEventImport();

  const isFirstRun =
    !loadFailed && Array.isArray(events) && events.length === 0;
  const hasEvents = Array.isArray(events) && events.length > 0;
  // The create form opens from "New event"; before the first event it is
  // simply there.
  const [creating, setCreating] = useState(false);
  const formOpen = isFirstRun || creating;
  const onEventCreated = useCallback(() => setCreating(false), []);

  return (
    <div>
      <Navbar />

      <main id="main-content" className="landing-page" tabIndex={-1}>
        {/* ── Page header: the events, and the two ways to add one ─── */}
        <header className="landing-header">
          <h1>{t('Events')}</h1>
          {Array.isArray(events) && (
            <div className="landing-header-actions">
              <button
                type="button"
                className="btn-outline"
                onClick={importEvent}
                disabled={importing}
                title={t(
                  'A backup file from this or another computer is added as a new event.',
                )}
              >
                <i className="fa fa-file-import" aria-hidden="true" />{' '}
                {t('Import from backup…')}
              </button>
              {hasEvents && !creating && (
                <button
                  type="button"
                  // While an event is being sailed, opening it is the next step.
                  className={
                    events.some((event) => isOnToday(event))
                      ? 'btn-outline'
                      : 'btn-success'
                  }
                  onClick={() => setCreating(true)}
                >
                  <i className="fa fa-plus" aria-hidden="true" />{' '}
                  {t('New event')}
                </button>
              )}
            </div>
          )}
        </header>

        {/* ── Load failure — offer a retry instead of pretending there are no
            events (which would show the first-run onboarding) ─── */}
        {loadFailed && (
          <div className="landing-card landing-load-error" role="alert">
            <h2>
              <i className="fa fa-triangle-exclamation" aria-hidden="true" />
              {t('Could not load your events')}
            </h2>
            <p>
              {t(
                'Your events may still be saved — the app just couldn’t read them right now. Please try again.',
              )}
            </p>
            <button type="button" className="btn-success" onClick={retryLoad}>
              <i className="fa fa-rotate-right" aria-hidden="true" />{' '}
              {t('Retry')}
            </button>
          </div>
        )}

        {/* ── Create event (opened from "New event") ─── */}
        {formOpen && (
          <section
            className="landing-card"
            aria-labelledby="create-event-title"
          >
            <div className="landing-card-head">
              <h2 id="create-event-title">{t('New event')}</h2>
              {creating && (
                <button
                  type="button"
                  className="btn-outline btn-sm"
                  onClick={() => setCreating(false)}
                >
                  {t('Cancel')}
                </button>
              )}
            </div>
            <EventForm onEventCreated={onEventCreated} />
          </section>
        )}

        {/* ── Existing events ─── */}
        {hasEvents && (
          <section
            className="landing-card landing-card--list"
            aria-label={t('Your events')}
          >
            <EventList events={events} />
          </section>
        )}

        {hasEvents && <UsbCopyRow />}

        {/* ── Deleted events, each of which can be brought back ─── */}
        <DeletedEvents />

        {/* ── How it works — onboarding, shown only before the first event ─── */}
        {isFirstRun && (
          <div className="landing-card" aria-label={t('How it works')}>
            <h2>{t('How it works')}</h2>
            <ol className="landing-steps">
              <li>
                <T text="**Create an event** above with its name, place and dates." />
              </li>
              <li>
                <T text="**Open the event** and add sailors & boats (one by one, or import an Excel or CSV file)." />
              </li>
              <li>
                <T text="**Create heats** on the Scoring page, then score each race there." />
              </li>
              <li>
                <T text="**Check the leaderboard** at any time — and print the starting list, heats and results in PDF, Excel or HTML." />
              </li>
            </ol>
          </div>
        )}
      </main>
    </div>
  );
}

export default LandingPage;
