import { test, expect } from '@playwright/test';
import {
  launchApp,
  closeApp,
  createEvent,
  openEvent,
  uniqueName,
} from './helpers';

/**
 * The final races stand to the right of all the qualifying races. On a small
 * laptop "Edit Final" has to bring the fields that can be typed in into sight.
 */
test('Edit Final shows the first final race on a small screen', async () => {
  const { app, window } = await launchApp();
  try {
    await app.evaluate(({ BrowserWindow }) =>
      BrowserWindow.getAllWindows()[0].setContentSize(1024, 640),
    );
    const name = uniqueName('Edit Final E2E');
    await createEvent(window, name);
    await window.evaluate(async (eventName) => {
      const api = (window as any).electron.sqlite;
      const events = await api.eventDB.readAllEvents();
      const { event_id: id } = events.find(
        (event: any) => event.event_name === eventName,
      );
      /* eslint-disable no-await-in-loop, no-restricted-syntax */
      for (let i = 1; i <= 6; i += 1) {
        await api.sailorDB.enterSailorInEvent(
          {
            name: 'Ana',
            surname: `Horvat ${i}`,
            birthday: '',
            clubName: 'JK Test',
            country: 'CRO',
            sailNumber: String(i),
            model: 'IOM',
            categoryId: 4,
          },
          id,
        );
      }
      const heatsDB = api.heatRaceDB;
      const score = async (only: (heatName: string) => boolean) => {
        const heats = await heatsDB.readAllHeats(id);
        for (const heat of heats.filter((h: any) => only(h.heat_name))) {
          const boats = await heatsDB.readBoatsByHeat(heat.heat_id);
          await heatsDB.submitHeatRaceScoresAtomic({
            heat_id: heat.heat_id,
            placeNumbers: boats.map((boat: any, i: number) => ({
              boatNumber: boat.sail_number,
              place: i + 1,
              status: 'FINISHED',
            })),
          });
        }
      };
      await heatsDB.createInitialHeatsAtomic(id, 2);
      for (let round = 1; round <= 8; round += 1) {
        await score((heatName) => heatName.endsWith(String(round)));
        if (round < 8) await heatsDB.createNewHeatsBasedOnLeaderboard(id);
      }
      await heatsDB.startFinalSeriesAtomic(id);
      await score((heatName) => heatName.startsWith('Final'));
      /* eslint-enable no-await-in-loop, no-restricted-syntax */
    }, name);
    await window.reload();
    await openEvent(window, name);
    await window.getByRole('button', { name: 'Leaderboard' }).click();
    await window.getByRole('button', { name: 'Edit Final' }).click();

    const tables = window.locator('.leaderboard-scroll');
    await expect(tables.locator('tbody input').first()).toBeAttached();
    // In every fleet's table the first field is inside the visible part, and
    // not under the columns that stay in place.
    const inSight = await tables.evaluateAll((boxes) =>
      boxes
        .filter((box) => box.querySelector('tbody input'))
        .map((box) => {
          const field = box
            .querySelector('tbody input')!
            .getBoundingClientRect();
          const sail = box
            .querySelector('tbody .lb-col-sail')!
            .getBoundingClientRect();
          return (
            field.left >= sail.right &&
            field.right <= box.getBoundingClientRect().right
          );
        }),
    );
    expect(inSight).toEqual([true, true]);
  } finally {
    await closeApp(app);
  }
});
