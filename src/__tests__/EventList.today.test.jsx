/** @jest-environment jsdom */

import '@testing-library/jest-dom';
import { MemoryRouter } from 'react-router-dom';
import { render, screen, within } from './helpers/renderWithQuery';
import EventList from '../renderer/components/EventList';
import isOnToday from '../renderer/utils/isOnToday';

jest.mock('../renderer/api/db', () => ({ eventDB: {}, heatRaceDB: {} }));

const event = (event_id, event_name, start_date, end_date) => ({
  event_id,
  event_name,
  event_location: 'Rijeka',
  start_date,
  end_date,
});

describe('isOnToday', () => {
  const dates = { start_date: '2026-06-01', end_date: '2026-06-03' };
  it.each([
    [new Date(2026, 4, 31, 23, 59), false],
    // Just after midnight here it is still yesterday in UTC.
    [new Date(2026, 5, 1, 0, 1), true],
    [new Date(2026, 5, 3, 23, 59), true],
    [new Date(2026, 5, 4, 0, 1), false],
  ])('%s: %s', (now, expected) => {
    expect(isOnToday(dates, now)).toBe(expected);
  });

  it('is false for an event without dates', () => {
    expect(isOnToday({ start_date: null, end_date: null })).toBe(false);
  });
});

it('puts the event being sailed today first and names it', () => {
  jest.useFakeTimers({ now: new Date(2026, 5, 2, 9, 0) });
  render(
    <MemoryRouter>
      <EventList
        events={[
          event(1, 'Autumn Cup', '2026-09-01', '2026-09-02'),
          event(2, 'June Cup', '2026-06-01', '2026-06-03'),
          event(3, 'Spring Cup', '2026-04-01', '2026-04-02'),
        ]}
      />
    </MemoryRouter>,
  );
  jest.useRealTimers();

  const rows = screen.getAllByRole('button', { name: /Open$/ });
  expect(rows.map((row) => row.textContent)).toEqual([
    expect.stringContaining('June Cup'),
    expect.stringContaining('Autumn Cup'),
    expect.stringContaining('Spring Cup'),
  ]);
  expect(within(rows[0]).getByText('Today')).toBeInTheDocument();
  expect(screen.getAllByText('Today')).toHaveLength(1);
});
