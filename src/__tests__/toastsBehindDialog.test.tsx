/**
 * @jest-environment jsdom
 */
import React from 'react';
import { act, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import { ToastContainer } from 'react-toastify';
import AppModal from '../renderer/components/shared/AppModal';
import {
  reportError,
  reportSuccess,
  reportWarning,
} from '../renderer/utils/userFeedback';

/**
 * A message from before a dialog opened must not lie over the dialog: on a
 * 1024 px window "Race saved" covered both answers of the Undo dialog.
 */
function Page({
  dialog,
  second = false,
}: {
  dialog: boolean;
  second?: boolean;
}) {
  const nothing = () => {};
  return (
    <>
      <ToastContainer autoClose={false} />
      <AppModal
        open={dialog}
        title="Go back?"
        onConfirm={nothing}
        onCancel={nothing}
      >
        Question
      </AppModal>
      <AppModal
        open={second}
        title="Sure?"
        onConfirm={nothing}
        onCancel={nothing}
      >
        Question
      </AppModal>
    </>
  );
}

const isBehind = async (title: string) =>
  (await screen.findByText(title))
    .closest('.Toastify__toast')!
    .hasAttribute('data-behind-dialog');

const say = async (report: () => void) => {
  await act(async () => report());
};

let consoleError: jest.SpyInstance;
beforeEach(() => {
  consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => consoleError.mockRestore());

it('hides what was on screen while a dialog is open, and brings it back', async () => {
  const { rerender } = render(<Page dialog={false} />);
  await say(() => reportSuccess('Race saved'));
  expect(await isBehind('Race saved')).toBe(false);

  rerender(<Page dialog />);
  expect(await isBehind('Race saved')).toBe(true);
  // What the dialog reports is seen.
  await say(() => reportSuccess('Backup saved'));
  expect(await isBehind('Backup saved')).toBe(false);

  // A question over the dialog: closing it does not uncover the page's.
  rerender(<Page dialog second />);
  rerender(<Page dialog />);
  expect(await isBehind('Race saved')).toBe(true);

  rerender(<Page dialog={false} />);
  expect(await isBehind('Race saved')).toBe(false);
  expect(await isBehind('Backup saved')).toBe(false);
});

it('shows a hidden message again when the dialog reports the same', async () => {
  const { rerender } = render(<Page dialog={false} />);
  await say(() => reportError('Could not save the file.'));
  rerender(<Page dialog />);
  expect(await isBehind('Could not save the file.')).toBe(true);
  await say(() => reportError('Could not save the file.'));
  expect(await isBehind('Could not save the file.')).toBe(false);
});

it("the page's own warning waits until the dialog over it closes", async () => {
  const warn = () => reportWarning('Look.', 'Heat changed', { ofPage: true });
  const { rerender } = render(<Page dialog />);
  await say(warn);
  expect(await isBehind('Heat changed')).toBe(true);
  rerender(<Page dialog={false} />);
  expect(await isBehind('Heat changed')).toBe(false);
});

it("the page's own warning is seen at once when no dialog is open", async () => {
  render(<Page dialog={false} />);
  await say(() => reportWarning('Look.', 'Results changed', { ofPage: true }));
  expect(await isBehind('Results changed')).toBe(false);
});
