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
import HeatRacePage from '../renderer/pages/HeatRacePage/HeatRacePage';

jest.mock(
  '../renderer/components/Navbar',
  () =>
    function NavbarMock() {
      return <header>Navbar</header>;
    },
);

// The round actions are buttons of the heats' round bar (inside
// HeatComponent); the mock exposes them, the per-heat undo and the disabled
// flag the page passes down.
const rowActionsDisabledSpy = jest.fn();
jest.mock(
  '../renderer/components/HeatComponent',
  () =>
    function HeatComponentMock({
      onUndoLastRace,
      onCreateRound,
      onUndoRedistribution,
      rowActionsDisabled,
    }) {
      rowActionsDisabledSpy(rowActionsDisabled);
      return (
        <>
          <button
            type="button"
            disabled={rowActionsDisabled}
            onClick={onUndoRedistribution}
          >
            Undo round
          </button>
          <button
            type="button"
            disabled={rowActionsDisabled}
            onClick={onCreateRound}
          >
            Create Round 2
          </button>
          <button
            type="button"
            disabled={rowActionsDisabled}
            onClick={() =>
              onUndoLastRace({
                heat_id: 10,
                heat_name: 'Heat A1',
                raceNumber: 1,
              })
            }
          >
            Undo Race 1
          </button>
        </>
      );
    },
);
jest.mock(
  '../renderer/components/ScoringInputComponent',
  () =>
    function ScoringInputMock() {
      return <div />;
    },
);

jest.mock('../renderer/utils/userFeedback', () => ({
  ...jest.requireActual('../renderer/utils/userFeedback'),
  confirmAction: jest.fn().mockResolvedValue(true),
  reportError: jest.fn(),
  reportInfo: jest.fn(),
  reportSuccess: jest.fn(),
  reportWarning: jest.fn(),
}));

const event = { event_id: 1, event_name: 'Test Event' };
// The heat the mocked HeatComponent's undo button acts on. It is the latest
// round here; the 'later round' test below adds Heat A2 on top of it.
const heat = { heat_id: 10, heat_name: 'Heat A1', heat_type: 'Qualifying' };
const allowed = { ok: true, offered: true };
/** readEventStatus: every action allowed unless a test says otherwise. */
const status = (undoRace = allowed) => ({
  series: 'qualifying',
  round: 1,
  heats: [
    {
      heat_id: 10,
      heat_name: 'Heat A1',
      boat_ids: [],
      races: 1,
      score: { ok: true, offered: false },
      undoRace,
    },
  ],
  next: { kind: 'createRound', round: 2, finalSeries: true },
  createRound: allowed,
  undoRound: allowed,
  startFinal: { ...allowed, eligibility: { ok: true, reason: 'OK' } },
});

// These actions each chain a confirm dialog and one or more DB round-trips with
// no visible progress, and every one of them is destructive or builds a round.
// A user who clicks again because nothing seems to be happening must not start
// a second one.
describe('HeatRacePage round-level actions', () => {
  let api;
  let gate;

  // A promise the test resolves by hand, so the assertions run while the IPC
  // call is still in flight.
  const deferred = () => {
    let settle;
    const promise = new Promise((resolve) => {
      settle = resolve;
    });
    return { promise, resolve: settle };
  };

  const renderPage = () =>
    render(
      <MemoryRouter
        initialEntries={[
          { pathname: '/event/Test Event/heat-race', state: { event } },
        ]}
      >
        <Routes>
          <Route
            path="/event/:eventName/heat-race"
            element={<HeatRacePage />}
          />
        </Routes>
      </MemoryRouter>,
    );

  beforeEach(() => {
    jest.clearAllMocks();
    gate = deferred();
    api = {
      readAllHeats: jest.fn().mockResolvedValue([heat]),
      readBoatsByHeat: jest.fn().mockResolvedValue([]),
      readAllRaces: jest.fn().mockResolvedValue([]),
      readEventStatus: jest.fn().mockResolvedValue(status()),
      createNewHeatsBasedOnLeaderboard: jest.fn(() => gate.promise),
      undoLatestHeatRedistribution: jest.fn(() => gate.promise),
      undoLastScoredRaceForHeat: jest.fn(() => gate.promise),
    };
    window.electron = {
      sqlite: {
        eventDB: { readEventById: jest.fn().mockResolvedValue(event) },
        heatRaceDB: api,
      },
    };
  });

  afterEach(() => {
    delete window.electron;
  });

  const findButton = (name) =>
    waitFor(() => screen.getByRole('button', { name }));

  it.each([
    ['Undo round', 'undoLatestHeatRedistribution'],
    ['Create Round 2', 'createNewHeatsBasedOnLeaderboard'],
  ])(
    'runs %s once however many times it is clicked',
    async (label, channel) => {
      renderPage();
      const button = await findButton(label);

      fireEvent.click(button);
      await waitFor(() => expect(api[channel]).toHaveBeenCalledTimes(1));

      await act(async () => {
        fireEvent.click(button);
        fireEvent.click(button);
      });
      expect(api[channel]).toHaveBeenCalledTimes(1);

      gate.resolve({ removedHeats: 1, removedAssignments: 4 });
      await waitFor(() => expect(button).toBeEnabled());
    },
  );

  it('disables both round actions while one is running', async () => {
    renderPage();
    const undo = await findButton('Undo round');
    const create = await findButton('Create Round 2');

    fireEvent.click(undo);

    await waitFor(() => expect(undo).toBeDisabled());
    // The other one too: they mutate the same rounds.
    expect(create).toBeDisabled();

    gate.resolve({ removedHeats: 1, removedAssignments: 4 });
    await waitFor(() => expect(undo).toBeEnabled());
    expect(create).toBeEnabled();
  });

  it('disables the per-heat actions while a round action is running', async () => {
    renderPage();
    const undo = await findButton('Undo round');

    expect(rowActionsDisabledSpy).toHaveBeenLastCalledWith(false);
    fireEvent.click(undo);

    await waitFor(() =>
      expect(rowActionsDisabledSpy).toHaveBeenLastCalledWith(true),
    );

    gate.resolve({ removedHeats: 1, removedAssignments: 4 });
    await waitFor(() =>
      expect(rowActionsDisabledSpy).toHaveBeenLastCalledWith(false),
    );
  });

  it('runs the per-heat undo once however many times it is clicked', async () => {
    renderPage();
    const undoRace = await findButton('Undo Race 1');

    fireEvent.click(undoRace);
    await waitFor(() =>
      expect(api.undoLastScoredRaceForHeat).toHaveBeenCalledTimes(1),
    );

    await act(async () => {
      fireEvent.click(undoRace);
    });
    expect(api.undoLastScoredRaceForHeat).toHaveBeenCalledTimes(1);

    gate.resolve({ raceNumber: 1, heatName: 'Heat A1', removedScores: 4 });
    await waitFor(() => expect(undoRace).toBeEnabled());
  });

  it.each([['Undo round'], ['Undo Race 1']])(
    '%s: says it can be brought back, never that it is for good',
    async (label) => {
      renderPage();
      fireEvent.click(await findButton(label));
      // eslint-disable-next-line global-require
      const { confirmAction } = require('../renderer/utils/userFeedback');
      await waitFor(() => expect(confirmAction).toHaveBeenCalled());
      const [question] = confirmAction.mock.calls[0];
      expect(question).toContain('bring them back in Undo / History');
      expect(question).not.toMatch(/cannot be undone|permanent/i);
      await act(async () => {
        gate.resolve({ raceNumber: 1, heatName: 'Heat A1' });
      });
      // Done: said in plain words, with the way back.
      const { reportSuccess } = require('../renderer/utils/userFeedback'); // eslint-disable-line global-require
      const [, message] = reportSuccess.mock.calls[0];
      expect(message).toMatch(/To get (it|them) again, open Undo \/ History/);
      expect(message).not.toMatch(/\(s\)|assignment|undefined/);
    },
  );

  it('explains instead of undoing when the status refuses it', async () => {
    const reason =
      "The next round (Heat A2) was already built from this round's results, so this race cannot be undone on its own. Undo that round first, then the race.";
    api.readEventStatus.mockResolvedValue(
      status({ ok: false, offered: true, reason }),
    );
    renderPage();
    const undoRace = await findButton('Undo Race 1');

    await act(async () => {
      fireEvent.click(undoRace);
    });

    // eslint-disable-next-line global-require
    const {
      reportInfo,
      confirmAction,
    } = require('../renderer/utils/userFeedback');
    await waitFor(() =>
      expect(reportInfo).toHaveBeenCalledWith(reason, 'Undo not possible yet'),
    );
    expect(confirmAction).not.toHaveBeenCalled();
    expect(api.undoLastScoredRaceForHeat).not.toHaveBeenCalled();
  });

  it.each([
    ['Undo round', 'undoRound', 'undoLatestHeatRedistribution'],
    ['Create Round 2', 'createRound', 'createNewHeatsBasedOnLeaderboard'],
  ])(
    '%s: says the status’s reason instead of asking',
    async (label, action, channel) => {
      const reason = 'Cannot do that now, for a reason the library gives.';
      api.readEventStatus.mockResolvedValue({
        ...status(),
        [action]: { ok: false, offered: true, reason },
      });
      renderPage();
      fireEvent.click(await findButton(label));

      // eslint-disable-next-line global-require
      const {
        reportInfo,
        confirmAction,
      } = require('../renderer/utils/userFeedback');
      await waitFor(() =>
        expect(reportInfo).toHaveBeenCalledWith(reason, expect.any(String)),
      );
      expect(confirmAction).not.toHaveBeenCalled();
      expect(api[channel]).not.toHaveBeenCalled();
    },
  );
});
