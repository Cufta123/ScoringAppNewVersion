/** The order of the events on the home page. */
import { call, mockDbHolder, openDb } from './helpers/mainProcess';

jest.mock('electron', () =>
  jest.requireActual('./helpers/mainProcess').electronMock(),
);
jest.mock('../main/database/DBManager', () =>
  jest.requireActual('./helpers/mainProcess').dbManagerMock(),
);

afterEach(() => mockDbHolder.current?.close());

it('lists the latest event first, and of one day the newest', async () => {
  openDb();
  // eslint-disable-next-line global-require
  require('../main/ipcHandlers/EventHandler');
  const add = (name: string, day: string) =>
    call(
      'insertEvent',
      name,
      'Rijeka',
      day,
      day,
      'progressive',
      'standard',
      'standard',
      'auto-increase',
    );
  await add('Spring cup', '2026-04-11');
  await add('Autumn cup', '2026-10-03');
  await add('Last year', '2025-10-04');
  await add('Autumn cup (imported)', '2026-10-03');
  const events = await call('readAllEvents');
  expect(events.map((event: any) => event.event_name)).toEqual([
    'Autumn cup (imported)',
    'Autumn cup',
    'Spring cup',
    'Last year',
  ]);
});
