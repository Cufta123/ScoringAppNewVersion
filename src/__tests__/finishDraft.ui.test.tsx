/** @jest-environment jsdom */
/** A finish order brought back on the scoring screen. */
import '@testing-library/jest-dom';
import { fireEvent, render, screen, waitFor } from './helpers/renderWithQuery';
import ScoringInputComponent from '../renderer/components/ScoringInputComponent';
import { toDraft } from '../renderer/utils/finishDraft';
import { addFinishers, emptyFinishEntry } from '../renderer/utils/finishEntry';
import { confirmAction } from '../renderer/utils/userFeedback';

jest.mock('../renderer/utils/userFeedback', () => ({
  ...jest.requireActual('../renderer/utils/userFeedback'),
  confirmAction: jest.fn(),
}));

const boat = (id: number, sail: number) => ({
  boat_id: id,
  name: `Boat${id}`,
  surname: 'Test',
  country: 'CRO',
  sail_number: sail,
});
const heat = {
  heat_id: 7,
  heat_name: 'Heat A1',
  raceNumber: 1,
  boats: [boat(1, 101), boat(2, 102), boat(3, 103)],
};
const draftOf = (...sails: string[]) =>
  toDraft(
    { heatName: 'Heat A1', raceNumber: 1 },
    addFinishers(emptyFinishEntry(), sails, sails),
    heat.boats,
  );

const RACE = { heatName: 'Heat A1', raceNumber: 1 };
const readFinishDraft = jest.fn();
const keepFinishDraft = jest.fn();
const BACK = 'Your finish order is back.';
const inOrder = () =>
  screen.queryAllByText(/^Sail #\d/).map((node) => node.textContent);
const type = (text: string) => {
  const box = screen.getByLabelText('Add sail numbers manually');
  fireEvent.change(box, { target: { value: text } });
  fireEvent.keyDown(box, { key: 'Enter' });
};
const show = () =>
  render(
    <ScoringInputComponent eventId={3} heat={heat} onSubmit={jest.fn()} />,
  );

beforeEach(() => {
  readFinishDraft.mockReset().mockResolvedValue(null);
  keepFinishDraft.mockReset().mockResolvedValue(undefined);
  (window as any).electron = {
    sqlite: {
      heatRaceDB: { readBoatsByHeat: jest.fn(async () => heat.boats) },
      finishDraftDB: { readFinishDraft, keepFinishDraft },
    },
  };
});

it('keeps every change, and nothing for a heat only looked at', async () => {
  show();
  await waitFor(() => expect(readFinishDraft).toHaveBeenCalledWith(3, RACE));
  await screen.findByText(/3 to go/);
  expect(keepFinishDraft).not.toHaveBeenCalled();
  type('102');
  await waitFor(() => expect(keepFinishDraft).toHaveBeenCalledTimes(1));
  expect(keepFinishDraft.mock.calls[0].slice(0, 2)).toEqual([3, RACE]);
  expect(keepFinishDraft.mock.calls[0][2]).toMatchObject({
    heatName: 'Heat A1',
    raceNumber: 1,
    entry: { boatNumbers: ['102'] },
  });
  // Emptied by hand: nothing to bring back.
  fireEvent.click(screen.getByRole('button', { name: /^Remove/ }));
  await waitFor(() =>
    expect(keepFinishDraft).toHaveBeenLastCalledWith(3, RACE, null),
  );
});

it('brings it back, says so, and goes on from there', async () => {
  readFinishDraft.mockResolvedValue(draftOf('103', '101'));
  show();
  expect(await screen.findByText(BACK)).toBeInTheDocument();
  expect(inOrder()).toEqual(['Sail #103', 'Sail #101']);
  expect(keepFinishDraft).not.toHaveBeenCalled();
  await screen.findByText(/1 to go/);
  type('102');
  // Still how many came back.
  expect(screen.getByText(/2 boats, last change/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'OK, go on' }));
  expect(screen.queryByText(BACK)).toBeNull();
  expect(inOrder()).toHaveLength(3);
});

it('starts again only after asking', async () => {
  readFinishDraft.mockResolvedValue(draftOf('103'));
  show();
  await screen.findByText(BACK);
  (confirmAction as jest.Mock).mockResolvedValueOnce(false);
  fireEvent.click(screen.getByRole('button', { name: 'Start again' }));
  await waitFor(() => expect(confirmAction).toHaveBeenCalledTimes(1));
  expect(inOrder()).toHaveLength(1);
  (confirmAction as jest.Mock).mockResolvedValueOnce(true);
  fireEvent.click(screen.getByRole('button', { name: 'Start again' }));
  await waitFor(() => expect(inOrder()).toHaveLength(0));
  expect(screen.queryByText(BACK)).toBeNull();
  expect(keepFinishDraft).toHaveBeenLastCalledWith(3, RACE, null);
});

it('does not write over boats entered before it was read', async () => {
  let answer: (draft: unknown) => void = () => {};
  readFinishDraft.mockReturnValue(
    new Promise((resolve) => {
      answer = resolve;
    }),
  );
  show();
  await waitFor(() => expect(screen.getByText(/3 to go/)).toBeVisible());
  type('102');
  answer(draftOf('103'));
  await waitFor(() => expect(keepFinishDraft).toHaveBeenCalled());
  expect(inOrder()).toEqual(['Sail #102']);
  expect(screen.queryByText(BACK)).toBeNull();
});

it('scoring goes on when drafts cannot be read or kept', async () => {
  readFinishDraft.mockRejectedValue(new Error('disk'));
  keepFinishDraft.mockRejectedValue(new Error('disk'));
  show();
  await screen.findByText(/3 to go/);
  type('102');
  await waitFor(() => expect(keepFinishDraft).toHaveBeenCalled());
  expect(inOrder()).toEqual(['Sail #102']);
});

describe('a race that was taken back', () => {
  const TAKEN = 'You took this race back.';
  const takenBack = {
    heatName: 'Heat A1',
    raceNumber: 1,
    savedAt: '2026-10-02T14:05:09.123Z',
    takenBack: [
      { boatId: 3, status: 'FINISHED', place: 1 },
      { boatId: 1, status: 'FINISHED', place: 1 },
      { boatId: 2, status: 'DNF', place: 4 },
    ],
  };

  it('is offered, and on the screen only when asked for', async () => {
    readFinishDraft.mockResolvedValue(takenBack);
    show();
    expect(await screen.findByText(TAKEN)).toBeInTheDocument();
    expect(inOrder()).toEqual([]);
    fireEvent.click(
      screen.getByRole('button', { name: 'Bring the order back' }),
    );
    expect(inOrder()).toEqual(['Sail #103', 'Sail #101', 'Sail #102']);
    expect(screen.getByText(/All 3 scored/)).toBeInTheDocument();
    expect(screen.queryByText(TAKEN)).toBeNull();
    // From now on it is what the officer is entering.
    await waitFor(() => expect(keepFinishDraft).toHaveBeenCalled());
    expect(keepFinishDraft.mock.calls[0][2].entry.ties).toEqual(['101::103']);
  });

  it('is forgotten with "Start empty"', async () => {
    readFinishDraft.mockResolvedValue(takenBack);
    show();
    await screen.findByText(TAKEN);
    fireEvent.click(screen.getByRole('button', { name: 'Start empty' }));
    expect(screen.queryByText(TAKEN)).toBeNull();
    expect(inOrder()).toEqual([]);
    expect(keepFinishDraft).toHaveBeenLastCalledWith(3, RACE, null);
  });

  it('is no longer offered once a boat is entered', async () => {
    readFinishDraft.mockResolvedValue(takenBack);
    show();
    await screen.findByText(TAKEN);
    type('102');
    await waitFor(() => expect(screen.queryByText(TAKEN)).toBeNull());
    expect(inOrder()).toEqual(['Sail #102']);
  });
});
