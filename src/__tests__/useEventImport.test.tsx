/** @jest-environment jsdom */
/** "Import from backup…": what the user is asked and told. */
import useEventImport from '../renderer/hooks/useEventImport';
import { heatRaceDB } from '../renderer/api/db';
import {
  confirmChoice,
  reportError,
  reportSuccess,
} from '../renderer/utils/userFeedback';
import { act, renderHook } from './helpers/renderWithQuery';

jest.mock('../renderer/api/db', () => ({
  heatRaceDB: { importEventSnapshotFromFile: jest.fn() },
}));
jest.mock('../renderer/utils/userFeedback', () => ({
  confirmChoice: jest.fn(),
  reportError: jest.fn(),
  reportSuccess: jest.fn(),
}));

const fromFile = jest.mocked(heatRaceDB.importEventSnapshotFromFile);
const IMPORTED = {
  status: 'imported',
  eventId: 1,
  eventName: 'Kup',
  withHistory: true,
} as const;
const ASK = {
  status: 'askWhich',
  chosen: { file: '/u/Kup.json', fileName: 'Kup.json', savedAt: '2026-05-02' },
  newest: {
    file: '/u/Kup (2).json',
    fileName: 'Kup (2).json',
    savedAt: '2026-05-03',
  },
} as const;

const run = async () => {
  const { result } = renderHook(() => useEventImport());
  await act(() => result.current.importEvent());
};
beforeEach(() => jest.resetAllMocks());

it.each([
  [true, 'Its history came too'],
  [false, 'The file has no history'],
])('says whether the history came (%s)', async (withHistory, words) => {
  fromFile.mockResolvedValueOnce({ ...IMPORTED, withHistory });
  await run();
  expect(jest.mocked(reportSuccess).mock.calls[0][1]).toContain(words);
});

it('says that the event of that name here is another one', async () => {
  fromFile.mockResolvedValueOnce({
    ...IMPORTED,
    eventName: 'Kup (imported)',
    nameTaken: 'Kup',
  });
  await run();
  expect(jest.mocked(reportSuccess).mock.calls[0][1]).toMatch(
    /^"Kup \(imported\)" was added.* already had "Kup"\. That one was not changed.*open the right one/,
  );
});

it.each([
  ['confirm', ASK.newest.file],
  ['extra', ASK.chosen.file],
] as const)('opens the copy that was picked (%s)', async (choice, file) => {
  fromFile.mockResolvedValueOnce(ASK).mockResolvedValueOnce(IMPORTED);
  jest.mocked(confirmChoice).mockResolvedValueOnce(choice);
  await run();
  const [message] = jest.mocked(confirmChoice).mock.calls[0];
  expect(message).toMatch(
    /You chose “Kup.json”, saved Saturday 02.05.2026.*newer copy of this event: “Kup \(2\).json”, saved Sunday 03.05.2026/s,
  );
  expect(fromFile).toHaveBeenLastCalledWith(file);
  expect(reportSuccess).toHaveBeenCalledTimes(1);
});

it('opens neither on Cancel, and says nothing when no file is picked', async () => {
  fromFile.mockResolvedValueOnce(ASK);
  jest.mocked(confirmChoice).mockResolvedValueOnce('cancel');
  await run();
  fromFile.mockResolvedValueOnce({ status: 'canceled' });
  await run();
  expect(fromFile).toHaveBeenCalledTimes(2);
  expect(reportSuccess).not.toHaveBeenCalled();
  expect(reportError).not.toHaveBeenCalled();
});
