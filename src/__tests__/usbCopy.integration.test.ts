/** @jest-environment node */
import { call, openDb } from './helpers/mainProcess';

jest.mock('electron', () =>
  jest.requireActual('./helpers/mainProcess').electronMock(),
);
jest.mock('../main/database/DBManager', () =>
  jest.requireActual('./helpers/mainProcess').dbManagerMock(),
);

/**
 * The USB copy tells a changed event by its backup file: read twice with
 * nothing changed it must be the same but for `exportedAt`, or every event
 * would be written to the stick again after every change.
 */
it("an event's backup file only changes when the event does", async () => {
  openDb();
  require('../main/ipcHandlers/SailorHandler');
  require('../main/ipcHandlers/EventHandler');
  require('../main/ipcHandlers/HeatRaceHandler');
  const { buildEventSnapshot } = require('../main/functions/eventSnapshot');
  await call('insertEvent', 'Kup', 'Preko', '2026-01-01', '2026-01-02');
  const [{ event_id: id }] = (await call('readAllEvents')) as {
    event_id: number;
  }[];
  const content = () => {
    const { exportedAt, ...rest } = buildEventSnapshot(id);
    expect(exportedAt).toEqual(expect.any(String));
    return JSON.stringify(rest);
  };
  const before = content();
  await new Promise((resolve) => {
    setTimeout(resolve, 5);
  });
  expect(content()).toBe(before);
  await call('updateEvent', id, 'Kup', 'Sali', '2026-01-01', '2026-01-02');
  expect(content()).not.toBe(before);
});
