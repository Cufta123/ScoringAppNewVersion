/** @jest-environment node */
/** What the window is told after a safety copy was opened at the start. */
export {};

const mockKeep = jest.fn();
let mockLastCopyAt: string | null = null;
let mockRecovered: unknown = null;

jest.mock('electron', () =>
  jest.requireActual('./helpers/mainProcess').electronMock(),
);
jest.mock('../main/database/DBManager', () => ({
  get recovered() {
    return mockRecovered;
  },
}));
jest.mock('../main/errorLog', () => ({ logError: jest.fn() }));
jest.mock('../main/ipcHandlers/UsbCopyHandler', () => ({
  __esModule: true,
  default: () => ({
    status: () => ({ lastCopyAt: mockLastCopyAt }),
    keepWhatIsThere: mockKeep,
  }),
}));

const COPY = { why: 'damaged', copyFrom: '2026-10-02T14:05:09.123Z' };

const start = (recovered: unknown, lastCopyAt: string | null) => {
  mockRecovered = recovered;
  mockLastCopyAt = lastCopyAt;
  mockKeep.mockClear();
  jest.resetModules();
  // A fresh copy of the modules each time, as at a start of the app.
  const { handlerRegistry } = require('./helpers/mainProcess');
  require('../main/ipcHandlers/RecoveredDataHandler');
  return handlerRegistry.takeRecoveredData;
};

it('says nothing after an ordinary start', async () => {
  const take = start(null, '2026-10-02T15:00:00.000Z');
  expect(await take({})).toBeNull();
  expect(mockKeep).not.toHaveBeenCalled();
});

it.each([
  ['newer', '2026-10-02T14:09:00.000Z', '2026-10-02T14:09:00.000Z'],
  ['older', '2026-10-02T13:00:00.000Z', null],
  ['not used', null, null],
])(
  'says it once, with the USB copy only when that is newer (%s)',
  async (_what, lastCopyAt, newerOnUsb) => {
    const take = start(COPY, lastCopyAt);
    expect(mockKeep).toHaveBeenCalledTimes(1);
    expect(await take({})).toEqual({ ...COPY, newerOnUsb });
    expect(await take({})).toBeNull();
  },
);
