/** @jest-environment jsdom */

import '@testing-library/jest-dom';
import React from 'react';
import { fireEvent, render, screen, waitFor } from './helpers/renderWithQuery';
import EventForm from '../renderer/components/EventForm';
import { reportInfo } from '../renderer/utils/userFeedback';

jest.mock('../renderer/utils/userFeedback', () => ({
  ...jest.requireActual('../renderer/utils/userFeedback'),
  reportError: jest.fn(),
  reportInfo: jest.fn(),
  reportSuccess: jest.fn(),
}));

describe('EventForm: pressing Create twice creates one event', () => {
  it('ignores a second submit while the name check and the insert are running', async () => {
    let finishRead;
    const readAllEvents = jest.fn(
      () =>
        new Promise((resolve) => {
          finishRead = () => resolve([]);
        }),
    );
    const insertEvent = jest.fn().mockResolvedValue({ lastInsertRowid: 1 });
    window.electron = { sqlite: { eventDB: { readAllEvents, insertEvent } } };
    const onEventCreated = jest.fn();

    render(<EventForm onEventCreated={onEventCreated} />);
    fireEvent.change(screen.getByLabelText('Event Name'), {
      target: { value: 'Euro 2026' },
    });
    fireEvent.change(screen.getByLabelText('Location'), {
      target: { value: 'Split' },
    });
    fireEvent.change(screen.getByLabelText('Start Date'), {
      target: { value: '2026-05-10' },
    });
    fireEvent.change(screen.getByLabelText('End Date'), {
      target: { value: '2026-05-12' },
    });

    const form = screen
      .getByRole('button', { name: /create event/i })
      .closest('form');
    fireEvent.submit(form);
    fireEvent.submit(form);
    finishRead([]);

    await waitFor(() => expect(onEventCreated).toHaveBeenCalledTimes(1));
    expect(readAllEvents).toHaveBeenCalledTimes(1);
    expect(insertEvent).toHaveBeenCalledTimes(1);
  });
});

describe('EventForm: a name nobody could open the event by', () => {
  it.each(['   ', '..', '-'])('refuses "%s"', async (name) => {
    const insertEvent = jest.fn().mockResolvedValue({ lastInsertRowid: 1 });
    const readAllEvents = jest.fn().mockResolvedValue([]);
    window.electron = { sqlite: { eventDB: { readAllEvents, insertEvent } } };
    render(<EventForm />);
    fireEvent.change(screen.getByLabelText('Event Name'), {
      target: { value: name },
    });
    fireEvent.submit(
      screen.getByRole('button', { name: /create event/i }).closest('form'),
    );
    await waitFor(() =>
      expect(reportInfo).toHaveBeenCalledWith(
        expect.stringContaining('at least one letter or number'),
        'Check the event name',
      ),
    );
    expect(insertEvent).not.toHaveBeenCalled();
  });
});
