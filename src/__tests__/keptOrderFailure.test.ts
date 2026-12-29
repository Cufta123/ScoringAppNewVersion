/** @jest-environment jsdom */
// A finish order that cannot be kept used to be nobody's news until the power
// went. It is told once, and again only after it has worked in between.
import { keepDraft } from '../renderer/api/finishDrafts';
import { reportBackground } from '../renderer/utils/userFeedback';

const mockKeep = jest.fn();
jest.mock('../renderer/api/db', () => ({
  finishDraftDB: { keepFinishDraft: (...args: unknown[]) => mockKeep(...args) },
}));
jest.mock('../renderer/utils/userFeedback', () => ({
  ...jest.requireActual('../renderer/utils/userFeedback'),
  reportBackground: jest.fn(),
}));

const race = { heatName: 'Heat A1', raceNumber: 1 };

it('is told once until it works again', async () => {
  const full = new Error(
    'The disk is full. Free some space or choose another drive, then try again.',
  );
  mockKeep.mockRejectedValue(full);
  await keepDraft(1, race, null);
  await keepDraft(1, race, null);
  expect(reportBackground).toHaveBeenCalledTimes(1);
  expect(reportBackground).toHaveBeenCalledWith(
    expect.objectContaining({
      title: 'The finish order you are typing is not kept',
      message: expect.stringContaining('The disk is full.'),
    }),
  );

  mockKeep.mockResolvedValueOnce(undefined);
  await keepDraft(1, race, null);
  await keepDraft(1, race, null);
  expect(reportBackground).toHaveBeenCalledTimes(2);
});
