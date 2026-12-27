/** @jest-environment jsdom */

import '@testing-library/jest-dom';
import React from 'react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { fireEvent, render, screen, waitFor } from './helpers/renderWithQuery';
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
    function ({ onRemoveBoat, canRemove }) {
      return (
        <div>
          Sailor List Mock
          {/* The real list says this in its title row once a race is scored. */}
          {canRemove === false && <span>Entries are closed (mock)</span>}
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
          associateBoatWithEvent: jest.fn().mockResolvedValue(true),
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
      return true;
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

  it('blocks removing a boat after a race has happened', async () => {
    // eslint-disable-next-line global-require
    const { reportInfo } = require('../renderer/utils/userFeedback');
    window.electron.sqlite.heatRaceDB.readAllHeats.mockResolvedValue([
      { heat_id: 20 },
    ]);
    window.electron.sqlite.heatRaceDB.readAllRaces.mockResolvedValue([
      { race_id: 7 },
    ]);

    renderEventPage({
      pathname: '/event/Test Event',
      state: { event },
    });

    await waitFor(() => {
      expect(screen.getByText(/entries are closed/i)).toBeInTheDocument();
    });

    screen.getByRole('button', { name: 'Remove Boat 55' }).click();

    await waitFor(() => {
      expect(reportInfo).toHaveBeenCalledWith(
        expect.stringMatching(/cannot be removed after a race/i),
        'Action blocked',
      );
    });
    expect(
      window.electron.sqlite.eventDB.removeBoatFromEvent,
    ).not.toHaveBeenCalled();
  });

  it('shows warning banner after races have started', async () => {
    window.electron.sqlite.heatRaceDB.readAllHeats.mockResolvedValue([
      { heat_id: 20 },
    ]);
    window.electron.sqlite.heatRaceDB.readAllRaces.mockResolvedValue([
      { race_id: 7 },
    ]);

    renderEventPage({
      pathname: '/event/Test Event',
      state: { event },
    });

    await waitFor(() => {
      expect(screen.getByText(/entries are closed/i)).toBeInTheDocument();
    });
  });
});
