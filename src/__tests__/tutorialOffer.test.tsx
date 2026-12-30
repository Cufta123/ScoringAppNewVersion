/** @jest-environment jsdom */
import '@testing-library/jest-dom';
import { MemoryRouter } from 'react-router-dom';
import { ToastContainer, toast } from 'react-toastify';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from './helpers/renderWithQuery';
import Tutorial from '../renderer/tutorial/Tutorial';
import {
  dismissReports,
  reportBackground,
  reportWarning,
} from '../renderer/utils/userFeedback';

const readAllEvents = jest.fn();
const EVENT = { event_id: 1, event_name: 'Spring Cup' };

const open = (mayOffer = true, at = '/') => {
  const page = (may: boolean) => (
    <MemoryRouter initialEntries={[at]}>
      <Tutorial mayOffer={may}>
        <h1>Events</h1>
      </Tutorial>
    </MemoryRouter>
  );
  const { rerender } = render(page(mayOffer));
  return { allow: () => rerender(page(true)) };
};
/** The list of events was read, and the page drawn with it. */
const settle = () =>
  act(
    () =>
      new Promise<void>((done) => {
        setTimeout(done, 20);
      }),
  );

beforeEach(() => {
  window.localStorage.clear();
  readAllEvents.mockReset().mockResolvedValue([]);
  (window as any).electron = { sqlite: { eventDB: { readAllEvents } } };
});

it('welcomes who has no event yet', async () => {
  open();
  expect(
    await screen.findByRole('dialog', {
      name: 'Welcome to IOM Regatta Manager',
    }),
  ).not.toHaveTextContent('still here');
});

it('welcomes who comes from an older version: the events are still here', async () => {
  readAllEvents.mockResolvedValue([EVENT]);
  open();
  const dialog = await screen.findByRole('dialog', {
    name: 'Welcome to the new IOM Regatta Manager',
  });
  expect(dialog).toHaveTextContent('Your events are still here.');
  expect(dialog).toHaveTextContent('your own events are not touched');
  expect(dialog).toHaveTextContent('Help > Tutorial');
});

it.each([[[]], [[EVENT]]])('offers it once (events: %j)', async (events) => {
  readAllEvents.mockResolvedValue(events);
  open();
  fireEvent.click(await screen.findByRole('button', { name: 'Not now' }));
  expect(screen.queryByRole('dialog')).toBeNull();
  open();
  await settle();
  expect(screen.queryByRole('dialog')).toBeNull();
});

it('waits for what must be read first', async () => {
  readAllEvents.mockResolvedValue([EVENT]);
  const { allow } = open(false);
  await settle();
  expect(screen.queryByRole('dialog')).toBeNull();
  allow();
  expect(await screen.findByRole('dialog')).toBeInTheDocument();
});

it('does not come up over an open event', async () => {
  readAllEvents.mockResolvedValue([EVENT]);
  open(true, '/event/Spring%20Cup');
  await settle();
  expect(screen.queryByRole('dialog')).toBeNull();
});

it('beginning it does not take away a problem told at the start', async () => {
  render(<ToastContainer />);
  act(() => {
    reportBackground({
      kind: 'error',
      title: 'An old event could not be prepared',
      message: 'Its results are safe.',
    });
    reportWarning('Two boats are missing.', 'Check the race');
  });
  await screen.findByText('Check the race');
  act(() => dismissReports());
  // jsdom plays no animation: a toast that goes is one on its way out.
  const isGoing = (title: string) =>
    screen
      .getByText(title)
      .closest('.Toastify__toast')!
      .className.includes('exit');
  await waitFor(() => expect(isGoing('Check the race')).toBe(true));
  expect(isGoing('An old event could not be prepared')).toBe(false);
  act(() => toast.dismiss());
});
