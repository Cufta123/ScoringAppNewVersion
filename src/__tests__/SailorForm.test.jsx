/** @jest-environment jsdom */

import '@testing-library/jest-dom';
import React from 'react';
import { fireEvent, render, screen, waitFor } from './helpers/renderWithQuery';
import SailorForm from '../renderer/components/SailorForm';
import queryKeys from '../renderer/api/queryKeys';
import {
  confirmAction,
  reportError,
  reportInfo,
  reportWarning,
  reportSuccess,
} from '../renderer/utils/userFeedback';

// The entry list on the page and the clubs on file (the suggestions), as the
// cache holds them: entering a sailor must have them read again.
function watchLists(queryClient) {
  // Event 7 too: a sailor on file has one club and subgroup for every event.
  const lists = [99, 7].map((eventId) => queryKeys.entries(eventId));
  lists.forEach((entries) => queryClient.setQueryData(entries, []));
  return () =>
    lists.every((entries) => queryClient.getQueryState(entries).isInvalidated);
}

// The form hands everything to ONE main-process call (enterSailorInEvent),
// which writes club, sailor, boat and entry together; what it stores is
// tested on real SQLite in sailorEntry.integration.test.ts.

jest.mock(
  'react-autosuggest',
  () =>
    function ({ inputProps }) {
      return (
        <input
          {...inputProps}
          onChange={(event) =>
            inputProps.onChange(event, { newValue: event.target.value })
          }
        />
      );
    },
);

jest.mock('react-toastify', () => ({
  toast: {
    error: jest.fn(),
    info: jest.fn(),
  },
}));

jest.mock('../renderer/utils/userFeedback', () => ({
  ...jest.requireActual('../renderer/utils/userFeedback'),
  confirmAction: jest.fn(),
  reportError: jest.fn(),
  reportInfo: jest.fn(),
  reportSuccess: jest.fn(),
  reportWarning: jest.fn(),
}));

const entered = {
  status: 'entered',
  boatId: 12,
  sailorId: 11,
  createdBoat: true,
  createdSailor: true,
};

let enterSailorInEvent;

beforeEach(() => {
  jest.clearAllMocks();
  enterSailorInEvent = jest.fn().mockResolvedValue(entered);
  window.electron = {
    sqlite: {
      sailorDB: {
        readAllClubs: jest
          .fn()
          .mockResolvedValue([
            { club_id: 1, club_name: 'YC Split', country: 'CRO' },
          ]),
        enterSailorInEvent,
      },
    },
  };
});

const fillForm = ({
  first = 'Ivan',
  last = 'Horvat',
  club = 'YC Split',
  sail = '1234',
} = {}) => {
  fireEvent.change(screen.getByLabelText('First Name'), {
    target: { value: first },
  });
  fireEvent.change(screen.getByLabelText('Surname'), {
    target: { value: last },
  });
  fireEvent.change(screen.getByLabelText('Subgroup'), {
    target: { value: 'M' },
  });
  fireEvent.change(screen.getByLabelText('Sail Number'), {
    target: { value: sail },
  });
  fireEvent.change(screen.getByLabelText('Country'), {
    target: { value: 'CRO' },
  });
  fireEvent.change(screen.getByLabelText('Boat Model'), {
    target: { value: 'IOM' },
  });
  fireEvent.change(screen.getByLabelText('Club'), {
    target: { value: club },
  });
  fireEvent.click(screen.getByRole('button', { name: /add sailor/i }));
};

describe('SailorForm', () => {
  describe('after a race has been scored', () => {
    const lateEntry = {
      heats: [
        {
          heat_id: 7,
          heat_name: 'Heat A1',
          boats: 9,
          nextRace: 4,
          noPlacePoints: 11,
        },
      ],
      suggested: 7,
      missedRaces: 3,
      noPlacePoints: 10,
      round: null,
      noRoom: false,
    };
    const asked = { status: 'racingStarted', lateEntry };

    it('asks, and enters her with the answer', async () => {
      enterSailorInEvent.mockResolvedValueOnce(asked);
      render(<SailorForm eventId={99} />);
      fillForm();

      expect(
        await screen.findByText(/Ivan Horvat missed 3 races \(Q1 to Q3\)/),
      ).toBeInTheDocument();
      expect(enterSailorInEvent).toHaveBeenCalledTimes(1);
      fireEvent.click(screen.getByRole('button', { name: 'Add CRO 1234' }));
      await waitFor(() =>
        expect(reportSuccess).toHaveBeenCalledWith(
          'Sailor and boat added',
          'She sails from race 4 on.',
        ),
      );
      expect(enterSailorInEvent).toHaveBeenLastCalledWith(
        expect.objectContaining({ sailNumber: '1234' }),
        99,
        { lateEntry: { heatId: 7, missed: { kind: 'DNC' } } },
      );
      expect(screen.queryByRole('dialog')).toBeNull();
    });

    it('Cancel writes nothing and leaves the form as typed', async () => {
      enterSailorInEvent.mockResolvedValueOnce(asked);
      render(<SailorForm eventId={99} />);
      fillForm();
      fireEvent.click(await screen.findByRole('button', { name: 'Cancel' }));
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
      expect(enterSailorInEvent).toHaveBeenCalledTimes(1);
      expect(reportSuccess).not.toHaveBeenCalled();
      expect(screen.getByLabelText('Sail Number')).toHaveValue('1234');
      expect(
        await screen.findByRole('button', { name: /add sailor/i }),
      ).toBeEnabled();
    });

    it("another sailor's boat: both questions, both answers kept", async () => {
      enterSailorInEvent
        .mockResolvedValueOnce({
          status: 'ownerConflict',
          boatId: 5,
          ownerName: 'Ana Kovač',
        })
        .mockResolvedValueOnce(asked);
      confirmAction.mockResolvedValue(true);
      render(<SailorForm eventId={99} />);
      fillForm();
      // The one she is entered under, not the one typed.
      expect(
        await screen.findByText(/Ana Kovač missed 3 races/),
      ).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'Add CRO 1234' }));
      await waitFor(() => expect(reportSuccess).toHaveBeenCalled());
      expect(enterSailorInEvent).toHaveBeenLastCalledWith(
        expect.anything(),
        99,
        {
          useRegisteredSailor: true,
          lateEntry: { heatId: 7, missed: { kind: 'DNC' } },
        },
      );
    });
  });

  it('enters the sailor with one call and reports success', async () => {
    const { queryClient } = render(<SailorForm eventId={99} />);
    const entriesReread = watchLists(queryClient);
    fillForm();

    await waitFor(() =>
      expect(reportSuccess).toHaveBeenCalledWith(
        'Sailor and boat added',
        undefined,
      ),
    );
    expect(entriesReread()).toBe(true);
    expect(enterSailorInEvent).toHaveBeenCalledTimes(1);
    expect(enterSailorInEvent).toHaveBeenCalledWith(
      {
        name: 'Ivan',
        surname: 'Horvat',
        clubName: 'YC Split',
        country: 'CRO',
        sailNumber: '1234',
        model: 'IOM',
        categoryId: 4,
      },
      99,
    );
    expect(reportSuccess).toHaveBeenCalledWith(
      'Sailor and boat added',
      undefined,
    );
  });

  it('asks before entering a boat registered to someone else, then enters her', async () => {
    enterSailorInEvent
      .mockResolvedValueOnce({
        status: 'ownerConflict',
        boatId: 5,
        ownerName: 'Ana Kovač',
      })
      .mockResolvedValueOnce({ ...entered, createdBoat: false });
    confirmAction.mockResolvedValue(true);
    const { queryClient } = render(<SailorForm eventId={99} />);
    const entriesReread = watchLists(queryClient);
    fillForm();

    await waitFor(() =>
      expect(reportSuccess).toHaveBeenCalledWith(
        'Sailor and boat added',
        undefined,
      ),
    );
    expect(entriesReread()).toBe(true);
    expect(confirmAction.mock.calls[0][0]).toMatch(
      /already registered to Ana Kovač/,
    );
    expect(enterSailorInEvent).toHaveBeenLastCalledWith(
      expect.objectContaining({ sailNumber: '1234' }),
      99,
      { useRegisteredSailor: true },
    );
  });

  it('a Cancel on that question writes nothing (the first call wrote nothing either)', async () => {
    enterSailorInEvent.mockResolvedValueOnce({
      status: 'ownerConflict',
      boatId: 5,
      ownerName: 'Ana Kovač',
    });
    confirmAction.mockResolvedValue(false);
    render(<SailorForm eventId={99} />);
    fillForm();

    await waitFor(() => expect(confirmAction).toHaveBeenCalled());
    expect(enterSailorInEvent).toHaveBeenCalledTimes(1);
    expect(reportSuccess).not.toHaveBeenCalled();
    expect(reportInfo).not.toHaveBeenCalled();
  });

  it('says so when the boat is already in this event', async () => {
    enterSailorInEvent.mockResolvedValue({
      status: 'alreadyEntered',
      boatId: 12,
    });
    render(<SailorForm eventId={99} />);
    fillForm();

    await waitFor(() =>
      expect(reportInfo).toHaveBeenCalledWith(
        'Sail 1234 (CRO) is already registered in this event.',
        'Already registered',
      ),
    );
    expect(reportSuccess).not.toHaveBeenCalled();
  });

  it('shows the refusal of a sail number the event already has', async () => {
    enterSailorInEvent.mockRejectedValue(
      new Error(
        'Sail CRO 1234 is already entered in this event. Check the sail number and country.',
      ),
    );
    render(<SailorForm eventId={99} />);
    fillForm();

    await waitFor(() =>
      expect(reportWarning).toHaveBeenCalledWith(
        'Sail CRO 1234 is already entered in this event.',
        'Already entered',
      ),
    );
    expect(reportError).not.toHaveBeenCalled();
  });

  it('trims stray spaces before sending', async () => {
    render(<SailorForm eventId={99} />);
    fillForm({ first: '  Ivan ', last: 'Horvat  ', club: ' YC Split ' });

    await waitFor(() => expect(enterSailorInEvent).toHaveBeenCalled());
    expect(enterSailorInEvent.mock.calls[0][0]).toMatchObject({
      name: 'Ivan',
      surname: 'Horvat',
      clubName: 'YC Split',
    });
  });

  it('takes "CRO 12" as sail 12 of Croatia', async () => {
    render(<SailorForm eventId={99} />);
    fillForm({ sail: 'cro12' });
    await waitFor(() => expect(enterSailorInEvent).toHaveBeenCalled());
    expect(enterSailorInEvent.mock.calls[0][0]).toMatchObject({
      country: 'CRO',
      sailNumber: '12',
    });
  });

  it('asks which is right when the letters are not of the picked country', async () => {
    render(<SailorForm eventId={99} />);
    fillForm({ sail: 'ITA 12' });
    await waitFor(() =>
      expect(reportWarning).toHaveBeenCalledWith(
        expect.stringContaining('has the letters ITA, but the country is CRO'),
        'Check the sail number',
      ),
    );
    expect(enterSailorInEvent).not.toHaveBeenCalled();
  });

  it('refuses a name made only of spaces and sends nothing', async () => {
    render(<SailorForm eventId={99} />);
    fillForm({ first: '   ' });

    await waitFor(() =>
      expect(reportWarning).toHaveBeenCalledWith(
        'First name, surname and club cannot be empty or only spaces.',
        'Missing information',
      ),
    );
    expect(enterSailorInEvent).not.toHaveBeenCalled();
  });
});
