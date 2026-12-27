/** @jest-environment node */
import { dialog } from 'electron';
import guardUnsavedWork from '../main/unsavedWorkGuard';

jest.mock('electron', () => ({ dialog: { showMessageBoxSync: jest.fn() } }));

const closeWith = (choice: number) => {
  (dialog.showMessageBoxSync as jest.Mock).mockReturnValue(choice);
  let listener: (event: { preventDefault: () => void }) => void = () => {};
  const window = {
    webContents: {
      on: (name: string, callback: typeof listener) => {
        expect(name).toBe('will-prevent-unload');
        listener = callback;
      },
    },
  };
  guardUnsavedWork(window as never);
  const preventDefault = jest.fn();
  listener({ preventDefault });
  return preventDefault;
};

it('asks, and closes only when told to', () => {
  expect(closeWith(0)).not.toHaveBeenCalled();
  expect(closeWith(1)).toHaveBeenCalledTimes(1);
  expect(dialog.showMessageBoxSync).toHaveBeenCalledTimes(2);
});
