/** @jest-environment jsdom */
/** The copy on a USB stick as the user sees it: top bar, dialog, messages. */
import '@testing-library/jest-dom';
import { MemoryRouter } from 'react-router-dom';
import { ToastContainer } from 'react-toastify';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from './helpers/renderWithQuery';
import Navbar from '../renderer/components/Navbar';
import UsbCopyRow from '../renderer/components/UsbCopyRow';
import UsbCopyWatch from '../renderer/components/UsbCopyWatch';
import { usbCopyLabel } from '../renderer/utils/usbCopyText';
import { USB_COPY_OFF, type UsbCopyStatus } from '../shared/usbCopy';

let now: UsbCopyStatus;
let tellWindow: () => void;
const usbCopyDB = {
  readUsbCopyStatus: jest.fn(async () => now),
  chooseUsbCopyFolder: jest.fn(async () => now),
  copyToUsbNow: jest.fn(async () => now),
  stopUsbCopy: jest.fn(async () => now),
};

const at = (hours: number, minutes: number) => {
  const date = new Date();
  date.setHours(hours, minutes, 0, 0);
  return date.toISOString();
};
const working = (): UsbCopyStatus => ({
  folder: 'E:\\',
  lastCopyAt: at(0, 5),
  problem: null,
  sameDisk: false,
});

beforeEach(() => {
  now = USB_COPY_OFF;
  (window as any).electron = {
    sqlite: { usbCopyDB },
    appEvents: {
      onUsbCopyStatus: (listener: () => void) => {
        tellWindow = listener;
        return () => {};
      },
    },
  };
});

const show = () =>
  render(
    <MemoryRouter>
      <Navbar />
      <UsbCopyRow />
      <UsbCopyWatch />
      <ToastContainer />
    </MemoryRouter>,
  );
const tell = async (status: UsbCopyStatus) => {
  now = status;
  await act(async () => tellWindow());
};

it('is set up from the events page: choose the stick, see the time', async () => {
  show();
  const banner = screen.getByRole('banner');
  expect(within(banner).queryByText(/USB copy/)).not.toBeInTheDocument();
  expect(
    await screen.findByText('Your events are only on this computer.'),
  ).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Copy to a USB stick…' }));
  now = working();
  fireEvent.click(
    screen.getByRole('button', { name: 'Choose the USB stick…' }),
  );
  expect(
    await screen.findByText('All your events are on the stick.'),
  ).toBeInTheDocument();
  expect(screen.getByText('Today 00:05')).toBeInTheDocument();
  expect(
    within(banner).getByRole('button', { name: 'USB copy 00:05' }),
  ).toBeInTheDocument();
});

it('opens from the Help menu too', () => {
  show();
  fireEvent.click(screen.getByRole('button', { name: 'Help' }));
  fireEvent.click(screen.getByRole('menuitem', { name: /USB stick/ }));
  expect(
    screen.getByRole('dialog', { name: 'Copy on a USB stick' }),
  ).toBeInTheDocument();
});

it('says when the stick is gone until it is back', async () => {
  now = working();
  show();
  await screen.findByRole('button', { name: 'USB copy 00:05' });
  await tell({ ...working(), problem: 'missing' });
  const toast = await screen.findByRole('alert');
  expect(toast).toHaveTextContent('The USB stick is not in the computer');
  expect(toast).toHaveTextContent('Your results are saved on this computer.');
  expect(screen.getByRole('button', { name: 'No USB copy' })).toBeVisible();

  await tell(working());
  expect(
    await screen.findByText('The USB stick has everything again.'),
  ).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'USB copy 00:05' })).toBeVisible();
});

it('warns about a folder on the computer itself', async () => {
  now = { ...working(), sameDisk: true };
  show();
  fireEvent.click(
    await screen.findByRole('button', { name: 'USB copy 00:05' }),
  );
  expect(
    screen.getByText('This folder is on the computer itself,'),
  ).toBeInTheDocument();
});

it('copies now and stops from the dialog', async () => {
  now = working();
  show();
  fireEvent.click(
    await screen.findByRole('button', { name: 'USB copy 00:05' }),
  );
  fireEvent.click(screen.getByRole('button', { name: 'Copy now' }));
  await waitFor(() => expect(usbCopyDB.copyToUsbNow).toHaveBeenCalled());
  now = USB_COPY_OFF;
  fireEvent.click(await screen.findByRole('button', { name: 'Stop copying' }));
  expect(
    await screen.findByRole('button', { name: 'Choose the USB stick…' }),
  ).toBeInTheDocument();
});

it('shows the day of a copy from another day', () => {
  expect(
    usbCopyLabel({
      ...working(),
      lastCopyAt: new Date(2026, 1, 3).toISOString(),
    }),
  ).toBe('USB copy 03.02.');
});
