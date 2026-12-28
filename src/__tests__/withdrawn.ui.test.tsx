/** @jest-environment jsdom */
/** A boat that withdrew is offered as WTH in the races after. */
import '@testing-library/jest-dom';
import { fireEvent, render, screen } from './helpers/renderWithQuery';
import { eventStatusView } from './helpers/eventStatus';
import ScoringInputComponent from '../renderer/components/ScoringInputComponent';

const boat = (id: number, sail: number) => ({
  boat_id: id,
  name: `Boat${id}`,
  surname: 'Test',
  country: 'CRO',
  sail_number: sail,
});
const heat = {
  heat_id: 7,
  heat_name: 'Heat A2',
  raceNumber: 0,
  boats: [boat(1, 101), boat(2, 102), boat(3, 103)],
};
const show = async (withdrawn: number[]) => {
  (window as any).electron = {
    sqlite: {
      heatRaceDB: {
        readBoatsByHeat: jest.fn(async () => heat.boats),
        readEventStatus: jest.fn(async () => eventStatusView({ withdrawn })),
      },
      finishDraftDB: {
        readFinishDraft: jest.fn(async () => null),
        keepFinishDraft: jest.fn(async () => undefined),
      },
    },
  };
  render(
    <ScoringInputComponent eventId={3} heat={heat} onSubmit={jest.fn()} />,
  );
  await screen.findByText(/3 to go/);
};

it('one press, and only for those not entered yet', async () => {
  // 9 is in another heat.
  await show([1, 3, 9]);
  expect(await screen.findByText('Withdrawn: 101, 103.')).toBeVisible();
  // 103 is back on the water.
  fireEvent.click(screen.getByText('Boat3 Test'));
  expect(screen.getByText('Withdrawn: 101.')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Score her WTH again' }));
  expect(screen.queryByText(/^Withdrawn:/)).toBeNull();
  expect(screen.getByLabelText('Penalty for sail 101')).toHaveValue('WTH');
  expect(screen.getByLabelText('Penalty for sail 103')).toHaveValue('');
  expect(screen.getByText(/1 to go/)).toBeVisible();
});

it('nothing is said when nobody has withdrawn', async () => {
  await show([]);
  expect(screen.queryByText(/^Withdrawn:/)).toBeNull();
});
