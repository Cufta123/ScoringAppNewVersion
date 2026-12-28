/** @jest-environment jsdom */

import '@testing-library/jest-dom';
import React from 'react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from './helpers/renderWithQuery';
import EventPage from '../renderer/pages/EventPage/EventPage';

jest.mock(
  'react-select',
  () =>
    function ({ options = [], onChange }) {
      return (
        <button type="button" onClick={() => onChange(options)}>
          React Select Mock: choose all
        </button>
      );
    },
);
jest.mock(
  '../renderer/components/SailorForm',
  () =>
    function () {
      return <div>Sailor Form Mock</div>;
    },
);
jest.mock(
  '../renderer/components/SailorList',
  () =>
    function ({ onRemoveBoat, sailed, note, headerActions }) {
      return (
        <div>
          Sailor List Mock
          {note && <p>{note}</p>}
          <p>Raced: {[...sailed].join(',')}</p>
          {headerActions}
          <button type="button" onClick={() => onRemoveBoat(55)}>
            Remove Boat 55
          </button>
        </div>
      );
    },
);
jest.mock(
  '../renderer/components/SailorImport',
  () =>
    function () {
      return <div>Sailor Import Mock</div>;
    },
);
jest.mock(
  '../renderer/components/HeatComponent',
  () =>
    function () {
      return <div>Heat Component Mock</div>;
    },
);
jest.mock(
  '../renderer/components/Navbar',
  () =>
    function ({ onHeatRaceClick, onOpenLeaderboard }) {
      return (
        <header>
          {onHeatRaceClick ? (
            <button type="button" onClick={onHeatRaceClick}>
              Heat Race
            </button>
          ) : null}
          {onOpenLeaderboard ? (
            <button type="button" onClick={onOpenLeaderboard}>
              Leaderboard
            </button>
          ) : null}
        </header>
      );
    },
);
jest.mock('../renderer/utils/userFeedback', () => ({
  ...jest.requireActual('../renderer/utils/userFeedback'),
  confirmAction: jest.fn(),
  reportError: jest.fn(),
  reportInfo: jest.fn(),
  reportSuccess: jest.fn(),
  reportWarning: jest.fn(),
}));

const event = {
  event_id: 1,
  event_name: 'Test Event',
  start_date: '2026-04-10',
  end_date: '2026-04-12',
};

const renderEventPage = (initialEntry) =>
  render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <Routes>
        <Route path="/" element={<div>Home Screen</div>} />
        <Route path="/event/:name" element={<EventPage />} />
      </Routes>
    </MemoryRouter>,
  );

describe('EventPage', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    window.electron = {
      sqlite: {
        eventDB: {
          readBoatsByEvent: jest.fn().mockResolvedValue([]),
          readAllEvents: jest.fn().mockResolvedValue([event]),
          associateBoatWithEvent: jest
            .fn()
            .mockResolvedValue({ status: 'entered' }),
          readEntryStatus: jest.fn().mockResolvedValue({
            racingStarted: false,
            closed: null,
            sailed: [],
          }),
          removeBoatFromEvent: jest.fn().mockResolvedValue(true),
        },
        sailorDB: {
          readAllBoats: jest.fn().mockResolvedValue([]),
        },
        heatRaceDB: {
          readAllHeats: jest.fn().mockResolvedValue([]),
          readAllRaces: jest.fn().mockResolvedValue([]),
        },
      },
    };
  });

  it('redirects to home when the event cannot be resolved from the URL', async () => {
    window.electron.sqlite.eventDB.readAllEvents.mockResolvedValue([]);

    renderEventPage('/event/missing');

    await waitFor(() => {
      expect(screen.getByText('Home Screen')).toBeInTheDocument();
    });
  });

  it('resolves the event from the URL when route state is missing', async () => {
    renderEventPage('/event/Test Event');

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: /test event/i }),
      ).toBeInTheDocument();
    });
  });

  it('removes a boat from the event while no race has happened', async () => {
    renderEventPage({
      pathname: '/event/Test Event',
      state: { event },
    });

    await waitFor(() => {
      expect(screen.getByText('Sailor List Mock')).toBeInTheDocument();
    });

    screen.getByRole('button', { name: 'Remove Boat 55' }).click();

    await waitFor(() => {
      expect(
        window.electron.sqlite.eventDB.removeBoatFromEvent,
      ).toHaveBeenCalledWith(55, 1);
    });
  });

  it('one refused boat does not hide that the others were entered', async () => {
    // eslint-disable-next-line global-require
    const { reportError } = require('../renderer/utils/userFeedback');
    const { eventDB, sailorDB } = window.electron.sqlite;
    sailorDB.readAllBoats.mockResolvedValue(
      [1, 2, 3].map((id) => ({
        boat_id: id,
        sail_number: id,
        boat_country: 'CRO',
        name: `Ime${id}`,
        surname: 'Prezime',
      })),
    );
    eventDB.associateBoatWithEvent.mockImplementation(async (boatId) => {
      if (boatId === 1) throw new Error('Sail CRO 1 is already entered.');
      return { status: 'entered' };
    });
    renderEventPage({ pathname: '/event/Test Event', state: { event } });
    fireEvent.click(await screen.findByRole('button', { name: /on file/i }));
    const chooseAll = await screen.findByRole('button', { name: /choose all/ });
    await waitFor(() => expect(sailorDB.readAllBoats).toHaveBeenCalled());
    fireEvent.click(chooseAll);
    const reads = eventDB.readBoatsByEvent.mock.calls.length;
    fireEvent.submit(chooseAll.closest('form'));
    await waitFor(() =>
      expect(reportError).toHaveBeenCalledWith(
        '2 of 3 boats were added. The boats still chosen were not.',
        expect.any(Error),
      ),
    );
    expect(eventDB.associateBoatWithEvent).toHaveBeenCalledTimes(3);
    expect(eventDB.readBoatsByEvent.mock.calls.length).toBeGreaterThan(reads);
  });

  it('a boat that has raced meanwhile: says so, and why', async () => {
    // eslint-disable-next-line global-require
    const { reportWarning } = require('../renderer/utils/userFeedback');
    const reason = 'CRO 5 has raced; she stays in the results.';
    window.electron.sqlite.eventDB.removeBoatFromEvent.mockRejectedValue(
      new Error(reason),
    );
    renderEventPage({ pathname: '/event/Test Event', state: { event } });
    fireEvent.click(
      await screen.findByRole('button', { name: 'Remove Boat 55' }),
    );
    await waitFor(() =>
      expect(reportWarning).toHaveBeenCalledWith(reason, 'Boat not removed'),
    );
  });

  describe('after a race', () => {
    const lateEntry = {
      heats: [],
      suggested: null,
      missedRaces: 1,
      noPlacePoints: 7,
      round: 1,
      noRoom: false,
    };
    beforeEach(() => {
      const { eventDB, sailorDB } = window.electron.sqlite;
      eventDB.readEntryStatus.mockResolvedValue({
        racingStarted: true,
        closed: null,
        sailed: [1, 2],
      });
      sailorDB.readAllBoats.mockResolvedValue(
        [1, 2].map((id) => ({
          boat_id: id,
          sail_number: id,
          boat_country: 'CRO',
          name: `Ime${id}`,
          surname: 'Prezime',
        })),
      );
    });

    it('the form waits behind a button, without the import of a list', async () => {
      renderEventPage({ pathname: '/event/Test Event', state: { event } });
      const open = await screen.findByRole('button', {
        name: 'Add a late boat…',
      });
      expect(screen.queryByText('Sailor Form Mock')).toBeNull();
      expect(screen.getByText(/Racing has started\./)).toBeInTheDocument();
      expect(screen.getByText('Raced: 1,2')).toBeInTheDocument();
      fireEvent.click(open);
      expect(screen.getByText('Sailor Form Mock')).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /Excel/ })).toBeNull();
    });

    it('boats on file: asked for each, and a cancelled one stays chosen', async () => {
      // eslint-disable-next-line global-require
      const {
        reportError,
        reportSuccess,
      } = require('../renderer/utils/userFeedback');
      const { eventDB } = window.electron.sqlite;
      eventDB.associateBoatWithEvent.mockImplementation(
        async (_boat, _event, late) =>
          late ? { status: 'entered' } : { status: 'racingStarted', lateEntry },
      );
      renderEventPage({ pathname: '/event/Test Event', state: { event } });
      fireEvent.click(
        await screen.findByRole('button', { name: 'Add a late boat…' }),
      );
      fireEvent.click(screen.getByRole('button', { name: /on file/i }));
      const chooseAll = await screen.findByRole('button', {
        name: /choose all/,
      });
      await waitFor(() =>
        expect(window.electron.sqlite.sailorDB.readAllBoats).toHaveBeenCalled(),
      );
      fireEvent.click(chooseAll);
      fireEvent.submit(chooseAll.closest('form'));

      fireEvent.click(await screen.findByLabelText(/Average points/));
      fireEvent.click(screen.getByRole('button', { name: 'Add CRO 1' }));
      expect(
        await screen.findByText(/Ime2 Prezime missed 1 race \(Q1\)/),
      ).toBeInTheDocument();
      // A new boat: the usual answer again, not the last one.
      expect(screen.getByLabelText(/^DNC/)).toBeChecked();
      fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

      await waitFor(() =>
        expect(reportSuccess).toHaveBeenCalledWith(
          'Boat added',
          'CRO 1: She gets a heat when you create round 2, or start the Final Series.',
        ),
      );
      // (The heats' own read is not mocked here.)
      expect(reportError).not.toHaveBeenCalledWith(
        expect.stringMatching(/boats/),
        expect.anything(),
      );
      expect(
        eventDB.associateBoatWithEvent.mock.calls.filter(([, , late]) => late),
      ).toEqual([[1, 1, { heatId: null, missed: { kind: 'RDG1' } }]]);
      expect(
        screen.getByRole('button', { name: /Add Boats/ }),
      ).not.toBeDisabled();
    });

    it('the form is open and the event goes on to the Final Series: it is gone', async () => {
      const { eventDB } = window.electron.sqlite;
      const { queryClient } = renderEventPage({
        pathname: '/event/Test Event',
        state: { event },
      });
      fireEvent.click(
        await screen.findByRole('button', { name: 'Add a late boat…' }),
      );
      expect(screen.getByText('Sailor Form Mock')).toBeInTheDocument();
      // As "Bring everything back" in Undo / History does.
      eventDB.readEntryStatus.mockResolvedValue({
        racingStarted: true,
        closed:
          'The Final Series has started, so no more boats can be entered.',
        sailed: [1, 2],
      });
      await act(() => queryClient.invalidateQueries());
      expect(await screen.findByText(/Entries are closed/)).toBeInTheDocument();
      expect(screen.queryByText('Sailor Form Mock')).toBeNull();
    });

    it('the Final Series has started: closed, and why', async () => {
      window.electron.sqlite.eventDB.readEntryStatus.mockResolvedValue({
        racingStarted: true,
        closed:
          'The Final Series has started, so no more boats can be entered.',
        sailed: [1, 2],
      });
      renderEventPage({ pathname: '/event/Test Event', state: { event } });
      expect(
        await screen.findByText(/Entries are closed\. The Final Series/),
      ).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /late boat/ })).toBeNull();
      expect(screen.queryByText('Sailor Form Mock')).toBeNull();
    });
  });
});
