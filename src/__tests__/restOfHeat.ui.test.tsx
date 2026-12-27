/** @jest-environment jsdom */
/** "Same penalty for all…" for the boats not scored yet. */
import '@testing-library/jest-dom';
import ScoringInputComponent from '../renderer/components/ScoringInputComponent';
import {
  addFinishers,
  emptyFinishEntry,
  setBoatPenalty,
  setPenaltyForRest,
} from '../renderer/utils/finishEntry';
import { confirmAction } from '../renderer/utils/userFeedback';
import { fireEvent, render, screen, waitFor } from './helpers/renderWithQuery';

jest.mock('../renderer/utils/userFeedback', () => ({
  ...jest.requireActual('../renderer/utils/userFeedback'),
  confirmAction: jest.fn(),
}));
const answer = confirmAction as jest.Mock;

const boats = [101, 102, 103, 104].map((sail, i) => ({
  boat_id: i + 1,
  sail_number: sail,
  name: 'Ana',
  surname: 'Test',
  country: 'CRO',
}));

const show = async () => {
  const onSubmit = jest.fn();
  const readBoatsByHeat = jest.fn(async () => boats);
  (window as any).electron = {
    sqlite: {
      heatRaceDB: { readBoatsByHeat, readAllHeats: jest.fn(async () => []) },
    },
  };
  render(
    <ScoringInputComponent
      eventId={1}
      heat={{ heat_id: 11, heat_name: 'Heat A1', boats }}
      onSubmit={onSubmit}
    />,
  );
  await screen.findByText('The 4 boats not scored yet:');
  return onSubmit;
};
const rest = () => screen.getByRole('combobox', { name: /scored/ });

it('leaves every boat that has a place or a penalty as she is', () => {
  let entry = addFinishers(emptyFinishEntry(), [1, 2, 3, 4], [3]);
  entry = setBoatPenalty(entry, 1, 'OCS');
  entry = setPenaltyForRest(entry, [1, 2, 3, 4], 'DNC');
  expect(entry.penalties).toEqual({ 1: 'OCS', 2: 'DNC', 4: 'DNC' });
  expect(entry.boatNumbers[0]).toBe(3);
  expect(entry.boatNumbers).toHaveLength(4);
});

it('asks, names the boats and gives them all the penalty', async () => {
  const onSubmit = await show();
  fireEvent.click(screen.getAllByText('Ana Test')[1]);
  expect(rest()).toHaveAccessibleName('The 3 boats not scored yet:');

  answer.mockResolvedValueOnce(false);
  fireEvent.change(rest(), { target: { value: 'DNF' } });
  await waitFor(() =>
    expect(answer).toHaveBeenCalledWith(
      expect.stringContaining('Sail 101, 103, 104.'),
      'DNF — Did not finish: 3 boats?',
      expect.anything(),
    ),
  );
  expect(rest()).toHaveAccessibleName('The 3 boats not scored yet:');

  answer.mockResolvedValueOnce(true);
  fireEvent.change(rest(), { target: { value: 'DNF' } });
  expect(await screen.findByText('Every boat is scored.')).toBeInTheDocument();
  expect(rest()).toBeDisabled();
  fireEvent.click(screen.getByRole('button', { name: 'Submit Scores' }));
  await waitFor(() => expect(onSubmit).toHaveBeenCalled());
  const sent = onSubmit.mock.calls[0][0];
  expect(
    sent.map((row: any) => [row.boatNumber, row.status].join(' ')).sort(),
  ).toEqual(['101 DNF', '102 FINISHED', '103 DNF', '104 DNF']);
});
