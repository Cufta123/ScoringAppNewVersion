import React, { useMemo, useState } from 'react';
import Select from 'react-select';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import SailorForm from '../../components/SailorForm';
import SailorList from '../../components/SailorList';
import SailorImport from '../../components/SailorImport';
import Navbar from '../../components/Navbar';
import EventHeader from '../../components/shared/EventHeader';
import LoadingState from '../../components/shared/LoadingState';
import './EventPage.css';
import HeatsSummary from '../../components/heats/HeatsSummary';
import {
  reportError,
  reportSuccess,
  reportWarning,
  getErrorMessage,
} from '../../utils/userFeedback';
import { eventDB } from '../../api/db';
import { queries, useReportQueryError } from '../../api/queries';
import { useWrite } from '../../api/writes';
import type { EventBoatRow } from '../../types';
import useRouteEvent from '../../hooks/useRouteEvent';
import { sailorFullName } from '../../utils/sailorName';
import useLateEntryQuestion, {
  lateEntryMessage,
} from '../../hooks/useLateEntryQuestion';
import eventPath from '../../utils/eventPath';
import StartingListExportDialog from '../../components/export/StartingListExportDialog';
import { say, t } from '../../../shared/i18n';

type MappedEventBoat = EventBoatRow & {
  sailor: string | null;
  club: string;
  country: string;
  category: string;
  [key: string]: unknown;
};

interface BoatOption {
  value: number;
  label: string;
}

/** The ways to add sailors, in the order a race officer uses them. */
const ADD_MODES = [
  { id: 'single', label: 'One sailor', icon: 'fa-user-plus' },
  { id: 'existing', label: 'Boats on file', icon: 'fa-ship' },
  { id: 'bulk', label: 'Excel or CSV', icon: 'fa-table' },
] as const;

const NO_EVENT = -1;

/** What racing has changed for the entries, in one line. */
const entriesNote = (racingStarted: boolean, closed: string | null) => {
  if (closed) return `${t('Entries are closed.')} ${say(closed)}`;
  return racingStarted
    ? t(
        'Racing has started. A boat that has raced stays in the results; if it goes home, score it WTH (withdrawn) in its next race.',
      )
    : undefined;
};

function EventPage() {
  const navigate = useNavigate();
  const { name } = useParams();
  const event = useRouteEvent(name);
  const eventId = event?.event_id;
  const hasEvent = eventId != null;

  // What this page shows is read through the query cache: any write to the
  // event (here, on another page, or going back in the history) reads it
  // again (api/writes.ts).
  const entriesQuery = useQuery({
    ...queries.entries(eventId ?? NO_EVENT),
    enabled: hasEvent,
  });
  useReportQueryError(entriesQuery, 'Could not load boats for this event.');
  const boatsOnFileQuery = useQuery({
    ...queries.boatsOnFile(),
    enabled: hasEvent,
  });
  useReportQueryError(boatsOnFileQuery, 'Could not load all boats.');
  const entryStatusQuery = useQuery({
    ...queries.entryStatus(eventId ?? NO_EVENT),
    enabled: hasEvent,
  });
  useReportQueryError(entryStatusQuery, 'Could not check race status.');

  const boats = useMemo<MappedEventBoat[]>(
    () =>
      (entriesQuery.data ?? []).map((boat) => ({
        ...boat,
        sailor: boat.name,
        club: boat.club_name ?? '', // Map club_name to club
        country: boat.boat_country ?? '', // Map country_name to country
        category: boat.category_name ?? '', // Map category_name to category
      })),
    [entriesQuery.data],
  );
  const boatsLoading = entriesQuery.isPending;
  const allBoats = boatsOnFileQuery.data ?? [];
  const entryStatus = entryStatusQuery.data;
  const racingStarted = entryStatus?.racingStarted ?? false;
  const closed = entryStatus?.closed ?? null;
  const sailed = useMemo(() => new Set(entryStatus?.sailed), [entryStatus]);

  const [selectedBoats, setSelectedBoats] = useState<readonly BoatOption[]>([]);
  const [addSailorMode, setAddSailorMode] = useState('single');
  const [exportOpen, setExportOpen] = useState(false);
  // Once racing has started the form is out of the way until it is asked for.
  const [lateOpen, setLateOpen] = useState(false);
  const { ask: askLateEntry, dialog: lateEntryDialog } = useLateEntryQuestion();

  const enterBoats = useWrite(
    // One by one, and every one tried: a boat that is refused must not hide
    // that the others were entered. Resolves with the refused ones, and
    // where each late one sails.
    async (boatIds: number[], toEvent: number) => {
      const refused: { boatId: number; error?: unknown }[] = [];
      const late: string[] = [];
      // eslint-disable-next-line no-restricted-syntax
      for (const boatId of boatIds) {
        try {
          const result = await eventDB.associateBoatWithEvent(boatId, toEvent);
          if (result.status === 'racingStarted') {
            const boat = allBoats.find((row) => row.boat_id === boatId);
            const sail =
              `${boat?.boat_country ?? ''} ${boat?.sail_number ?? ''}`.trim();

            const choice = await askLateEntry(
              sail,
              boat ? sailorFullName(boat) : '',
              result.lateEntry,
            );
            if (choice) {
              await eventDB.associateBoatWithEvent(boatId, toEvent, choice);
              late.push(
                `${sail}: ${lateEntryMessage(result.lateEntry, choice)}`,
              );
            } else refused.push({ boatId });
          }
        } catch (error) {
          refused.push({ boatId, error });
        }
      }
      return { refused, late };
    },
    (_result, [, toEvent]) => ({ eventId: toEvent }),
  );
  const removeBoat = useWrite(
    (boatId: number, fromEvent: number) =>
      eventDB.removeBoatFromEvent(boatId, fromEvent),
    (_result, [, fromEvent]) => ({ eventId: fromEvent }),
  );

  const handleHeatRaceClick = () => {
    if (!event) return;
    navigate(eventPath(event.event_name, 'heat-race'), { state: { event } });
  };

  const handleBoatSelection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!event) return;

    try {
      const boatIds = selectedBoats.map((option) => option.value);
      const { refused, late } = await enterBoats(boatIds, event.event_id);
      // The refused ones stay chosen.
      setSelectedBoats(
        selectedBoats.filter((option) =>
          refused.some(({ boatId }) => boatId === option.value),
        ),
      );
      // Cancelled on the late entry question: she stays chosen, no more.
      const failed = refused.filter(({ error }) => error !== undefined);
      const entered = boatIds.length - refused.length;
      if (failed.length > 0) {
        reportError(
          entered > 0
            ? `${entered} of ${boatIds.length} boats were added. The boats still chosen were not.`
            : 'Could not add selected boats to the event.',
          failed[0].error,
        );
      } else if (late.length > 0) {
        reportSuccess(
          entered === 1 ? 'Boat added' : `${entered} boats added`,
          late.join(' '),
        );
      }
    } catch (error) {
      reportError('Could not add selected boats to the event.', error);
    }
  };

  const handleBoatChange = (selectedOptions: readonly BoatOption[]) => {
    setSelectedBoats(selectedOptions);
  };

  const handleRemoveBoat = async (boatId: number): Promise<boolean> => {
    if (!event) return false;

    try {
      // The entries are read again; the boat is back among the boats on file.
      await removeBoat(boatId, event.event_id);
      return true;
    } catch (error) {
      const message = getErrorMessage(error);
      // She has raced since this list was read. The message says what to do
      // instead, so it is passed on as it is.
      if (message.includes('has raced')) {
        reportWarning(message, 'Boat not removed');
        return false;
      }
      reportError('Could not remove boat from the event.', error);
      return false;
    }
  };

  if (!event) {
    // Show a spinner (not a blank window) while the event resolves after a
    // reload; a blank page reads as a freeze to a non-technical user.
    return <LoadingState label={t('Loading event…')} />;
  }

  // Not before it is known whether racing has started (nor when that could
  // not be read: the main process asks all the same).
  const showAdd =
    !entryStatusQuery.isPending && !closed && (!racingStarted || lateOpen);
  // A whole list is entered before racing, not into it.
  const addModes = racingStarted
    ? ADD_MODES.filter((mode) => mode.id !== 'bulk')
    : ADD_MODES;
  const addMode = addModes.some((mode) => mode.id === addSailorMode)
    ? addSailorMode
    : 'single';

  const availableBoats = allBoats.filter(
    (boat) => !boats.some((eventBoat) => eventBoat.boat_id === boat.boat_id),
  );

  const boatOptions = availableBoats.map((boat) => ({
    value: boat.boat_id,
    label: t('{sail} - {model} (Sailor: {who})', {
      sail: `${boat.boat_country} ${boat.sail_number}`,
      model: boat.model,
      who: sailorFullName(boat),
    }),
  }));

  return (
    <div>
      <Navbar event={event} section="entries" />

      <main id="main-content" className="page-wrapper" tabIndex={-1}>
        {/* Where the racing stands (the heats are on the Scoring page) and the
            next step once the entries are in: the navbar has every section,
            this is the one a race officer looks for here. */}
        <EventHeader
          event={event}
          actions={
            <>
              <HeatsSummary eventId={event.event_id} />
              <button
                type="button"
                className="btn-success"
                onClick={handleHeatRaceClick}
              >
                {t('Go to Scoring')}
              </button>
            </>
          }
        />

        {lateEntryDialog}
        {/* Entering on the left, the list on the right: who types sixty boats in
            sees each one arrive. */}
        <div className={`entries-layout${showAdd ? ' is-adding' : ''}`}>
          {showAdd && (
            <div className="section-block entries-add">
              <h2>{racingStarted ? t('Add a late boat') : t('Add sailors')}</h2>
              {racingStarted && (
                <p className="tab-panel-note">
                  {t(
                    'When you press Add, the app asks what the boat scores in the races it missed.',
                  )}
                </p>
              )}

              {/* Three ways in, one at a time (one used to be a block of its
                own under this one). The pill slides behind the open one. */}
              <div
                className="tab-toggle"
                role="group"
                aria-label={t('How to add')}
              >
                <div
                  className="tab-pill"
                  style={{
                    width: `calc((100% - 6px) / ${addModes.length})`,
                    transform: `translateX(${addModes.findIndex((m) => m.id === addMode) * 100}%)`,
                  }}
                />
                {addModes.map((mode) => (
                  <button
                    key={mode.id}
                    type="button"
                    className={`tab-btn${addMode === mode.id ? ' tab-active' : ''}`}
                    aria-pressed={addMode === mode.id}
                    onClick={() => setAddSailorMode(mode.id)}
                  >
                    <i className={`fa ${mode.icon}`} aria-hidden="true" />{' '}
                    {t(mode.label)}
                  </button>
                ))}
              </div>

              <div className="tab-panel" key={addMode}>
                {addMode === 'single' && (
                  <SailorForm eventId={event.event_id} />
                )}
                {addMode === 'existing' && (
                  <>
                    <p className="tab-panel-note">
                      {t('Boats already on this computer from earlier events.')}
                    </p>
                    <form
                      onSubmit={handleBoatSelection}
                      className="add-boat-form"
                    >
                      <div className="boat-select">
                        <Select
                          isMulti
                          classNamePrefix="boat-select"
                          value={selectedBoats}
                          onChange={handleBoatChange}
                          options={boatOptions}
                          closeMenuOnSelect={false}
                          placeholder={t('Search and select boats…')}
                          styles={{
                            input: (base) => ({
                              ...base,
                              border: 'none',
                              boxShadow: 'none',
                              padding: 0,
                              margin: 0,
                              minHeight: 0,
                              background: 'transparent',
                            }),
                          }}
                        />
                      </div>
                      <button
                        type="submit"
                        className="btn-success"
                        disabled={!selectedBoats || selectedBoats.length === 0}
                        title={
                          !selectedBoats || selectedBoats.length === 0
                            ? t('Select at least one boat first')
                            : undefined
                        }
                      >
                        <i className="fa fa-plus" aria-hidden="true" />{' '}
                        {t('Add boats')}
                      </button>
                    </form>
                  </>
                )}
                {addMode === 'bulk' && (
                  <SailorImport eventId={event.event_id} />
                )}
              </div>
            </div>
          )}

          {/* ── Sailors list ─── */}
          <div className="section-block entries-list">
            <SailorList
              eventId={eventId}
              sailors={Array.isArray(boats) ? boats : []}
              loading={boatsLoading}
              onRemoveBoat={handleRemoveBoat}
              sailed={sailed}
              note={entriesNote(racingStarted, closed)}
              headerActions={
                <div className="list-header-actions">
                  {racingStarted && !closed && (
                    <button
                      type="button"
                      className="btn-outline"
                      aria-expanded={lateOpen}
                      onClick={() => setLateOpen((open) => !open)}
                    >
                      <i className="fa fa-user-plus" aria-hidden="true" />{' '}
                      {lateOpen ? t('Close late entry') : t('Add a late boat…')}
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn-outline"
                    onClick={() => setExportOpen(true)}
                    disabled={!Array.isArray(boats) || boats.length === 0}
                    title={
                      !Array.isArray(boats) || boats.length === 0
                        ? t('Add boats to the event first')
                        : undefined
                    }
                  >
                    {t('Export starting list…')}
                  </button>
                </div>
              }
            />
          </div>
        </div>

        {/* Mounted only while open: each opening reads the entries as they are
            now and starts from the options remembered for this event. */}
        {exportOpen && (
          <StartingListExportDialog
            onClose={() => setExportOpen(false)}
            event={event}
          />
        )}
      </main>
    </div>
  );
}

export default EventPage;
