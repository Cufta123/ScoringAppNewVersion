/** @jest-environment jsdom */
/**
 * The name, place, dates and SHRS options of an event, typed when it is
 * created and when it is edited: what is refused, and what is saved.
 */
import '@testing-library/jest-dom';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { fireEvent, render, screen, waitFor } from './helpers/renderWithQuery';
import EventForm from '../renderer/components/EventForm';
import EventList from '../renderer/components/EventList';
import {
  confirmAction,
  reportError,
  reportInfo,
} from '../renderer/utils/userFeedback';

jest.mock('../renderer/utils/userFeedback', () => ({
  ...jest.requireActual('../renderer/utils/userFeedback'),
  confirmAction: jest.fn(),
  reportError: jest.fn(),
  reportInfo: jest.fn(),
  reportSuccess: jest.fn(),
}));

const spring = {
  event_id: 1,
  event_name: 'Spring Cup',
  event_location: 'Rijeka',
  start_date: '2026-06-01',
  end_date: '2026-06-03',
  shrs_qualifying_assignment_mode: 'progressive',
  shrs_discard_profile_qualifying: 'standard',
  shrs_discard_profile_final: 'standard',
  shrs_heat_overflow_policy: 'auto-increase',
};
const autumn = {
  ...spring,
  event_id: 2,
  event_name: 'Autumn Cup',
  shrs_qualifying_assignment_mode: 'pre-assigned',
};

let eventDB;
beforeEach(() => {
  jest.clearAllMocks();
  eventDB = {
    readAllEvents: jest.fn().mockResolvedValue([spring, autumn]),
    insertEvent: jest.fn().mockResolvedValue({ lastInsertRowid: 3 }),
    updateEvent: jest.fn().mockResolvedValue({ changes: 1 }),
  };
  window.electron = { sqlite: { eventDB } };
});

const type = (label, value) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const submit = () =>
  fireEvent.submit(screen.getByLabelText('Event Name').closest('form'));
const fill = () => {
  type('Event Name', ' Winter Cup ');
  type('Location', ' Pula ');
  type('Start Date', '2026-12-01');
  type('End Date', '2026-12-03');
};

const FORMS = [
  [
    'creating',
    () => render(<EventForm />),
    () => eventDB.insertEvent,
    (saved) => saved,
    'An event with this name already exists.',
  ],
  [
    'editing',
    () => {
      render(
        <MemoryRouter>
          <EventList events={[spring, autumn]} />
        </MemoryRouter>,
      );
      fireEvent.click(screen.getAllByLabelText('Edit event')[0]);
    },
    () => eventDB.updateEvent,
    (saved) => [1, ...saved],
    'Another event already uses this name.',
  ],
];

describe.each(FORMS)('%s an event', (_name, open, save, args, taken) => {
  beforeEach(() => {
    open();
    fill();
  });

  it('saves the texts trimmed, with the standard SHRS options', async () => {
    submit();
    await waitFor(() =>
      expect(save()).toHaveBeenCalledWith(
        ...args([
          'Winter Cup',
          'Pula',
          '2026-12-01',
          '2026-12-03',
          'progressive',
          'standard',
          'standard',
          'auto-increase',
        ]),
      ),
    );
    expect(reportInfo).not.toHaveBeenCalled();
  });

  it('refuses an end before the start', async () => {
    type('End Date', '2026-11-30');
    submit();
    await waitFor(() =>
      expect(reportInfo).toHaveBeenCalledWith(
        expect.stringContaining('end date is before the start date'),
        'Check the event dates',
      ),
    );
    expect(save()).not.toHaveBeenCalled();
  });

  it('refuses the name of another event, however it is written', async () => {
    type('Event Name', ' autumn CUP');
    submit();
    await waitFor(() =>
      expect(reportInfo).toHaveBeenCalledWith(
        `${taken} Please choose a different name.`,
        'Event name already in use',
      ),
    );
    expect(save()).not.toHaveBeenCalled();
  });

  it('refuses a list of discards that is none', async () => {
    fireEvent.click(screen.getByLabelText('Advanced SHRS options'));
    type(/^Qualifying Discards/, 'custom');
    fireEvent.change(screen.getByDisplayValue(/^4, ?8/), {
      target: { value: '4, 2' },
    });
    submit();
    await waitFor(() =>
      expect(reportInfo).toHaveBeenCalledWith(
        expect.any(String),
        'Invalid qualifying thresholds',
      ),
    );
    expect(save()).not.toHaveBeenCalled();
  });

  it('says when it could not be saved, and keeps what was typed', async () => {
    save().mockRejectedValue(new Error('disk'));
    submit();
    await waitFor(() => expect(reportError).toHaveBeenCalledTimes(1));
    expect(screen.getByLabelText('Location')).toHaveValue(' Pula ');
  });
});

describe('editing', () => {
  const openList = () =>
    render(
      <MemoryRouter>
        <EventList events={[spring, autumn]} />
      </MemoryRouter>,
    );

  it('keeps the name the event has', async () => {
    openList();
    fireEvent.click(screen.getAllByLabelText('Edit event')[0]);
    type('Location', 'Opatija');
    submit();
    await waitFor(() => expect(eventDB.updateEvent).toHaveBeenCalled());
    await waitFor(() =>
      expect(screen.queryByLabelText('Event Name')).not.toBeInTheDocument(),
    );
  });

  it('asks before an unsaved change is left for another event', async () => {
    confirmAction.mockResolvedValue(false);
    openList();
    fireEvent.click(screen.getAllByLabelText('Edit event')[0]);
    type('Location', 'Opatija');
    fireEvent.click(screen.getByLabelText('Edit event'));
    await waitFor(() => expect(confirmAction).toHaveBeenCalledTimes(1));
    expect(screen.getByLabelText('Event Name')).toHaveValue('Spring Cup');

    confirmAction.mockResolvedValue(true);
    fireEvent.click(screen.getByLabelText('Edit event'));
    await waitFor(() =>
      expect(screen.getByLabelText('Event Name')).toHaveValue('Autumn Cup'),
    );
    // Its own options are shown, and count as nothing changed.
    expect(screen.getByLabelText('Advanced SHRS options')).toBeChecked();
    confirmAction.mockClear();
    fireEvent.click(screen.getByLabelText('Edit event'));
    await waitFor(() =>
      expect(screen.getByLabelText('Event Name')).toHaveValue('Spring Cup'),
    );
    expect(confirmAction).not.toHaveBeenCalled();
  });

  it('an option changed and changed back is no change', async () => {
    confirmAction.mockResolvedValue(false);
    openList();
    fireEvent.click(screen.getAllByLabelText('Edit event')[1]);
    type(/^Qualifying Discards/, 'never');
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(confirmAction).toHaveBeenCalledTimes(1));
    type(/^Qualifying Discards/, 'standard');
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    await waitFor(() =>
      expect(screen.queryByLabelText('Event Name')).not.toBeInTheDocument(),
    );
    expect(confirmAction).toHaveBeenCalledTimes(1);
  });
});
