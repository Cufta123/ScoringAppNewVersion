/** @jest-environment jsdom */
import '@testing-library/jest-dom';
import { ToastContainer } from 'react-toastify';
import { fireEvent, render, screen, waitFor } from './helpers/renderWithQuery';
import RecoveredNotice from '../renderer/components/RecoveredNotice';
import type { RecoveredData } from '../shared/recoveredData';

const takeRecoveredData = jest.fn();
const onDone = jest.fn();
beforeEach(() => onDone.mockClear());
const show = (data: RecoveredData | null) => {
  takeRecoveredData.mockResolvedValue(data);
  (window as any).electron = { sqlite: { recoveredDB: { takeRecoveredData } } };
  render(
    <>
      <RecoveredNotice onDone={onDone} />
      <ToastContainer />
    </>,
  );
};
const TITLE = 'Your data is back from a safety copy';
const today = new Date();
today.setHours(0, 5, 0, 0);
const copyFrom = today.toISOString();

it('shows nothing after an ordinary start', async () => {
  show(null);
  await waitFor(() => expect(takeRecoveredData).toHaveBeenCalled());
  expect(screen.queryByRole('dialog')).toBeNull();
  await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1));
});

it('says from when the copy is and what to check, until OK', async () => {
  show({ why: 'damaged', copyFrom, newerOnUsb: null });
  const dialog = await screen.findByRole('dialog', { name: TITLE });
  expect(dialog).toHaveTextContent('was damaged');
  expect(dialog).toHaveTextContent('made today at 00:05');
  expect(dialog).toHaveTextContent('check the last races');
  expect(dialog).not.toHaveTextContent('USB');
  // The tutorial is offered after it, never over it.
  expect(onDone).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'OK, I will check' }));
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(onDone).toHaveBeenCalledTimes(1);
});

it('points to the newer copy on the USB stick', async () => {
  show({ why: 'missing', copyFrom, newerOnUsb: copyFrom });
  const dialog = await screen.findByRole('dialog', { name: TITLE });
  expect(dialog).toHaveTextContent('was not on this computer');
  expect(dialog).toHaveTextContent('Your USB stick has a newer copy');
  expect(dialog).toHaveTextContent('Import from backup…');
});

it('does not take the window down when it cannot ask', async () => {
  jest.spyOn(console, 'error').mockImplementation(() => {});
  (window as any).electron = undefined;
  render(
    <>
      <RecoveredNotice onDone={onDone} />
      <ToastContainer />
    </>,
  );
  expect(await screen.findByText(/Something went wrong/)).toBeInTheDocument();
  expect(onDone).toHaveBeenCalledTimes(1);
});
