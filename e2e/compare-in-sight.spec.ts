import { test, expect } from '@playwright/test';
import {
  launchApp,
  closeApp,
  createEvent,
  openEvent,
  uniqueName,
} from './helpers';

/** Under the table the answer was below the screen: nobody saw it. */
test('the comparison of two boats is in sight, and so are the boats', async () => {
  const name = uniqueName('Layout');
  const { app, window } = await launchApp();
  const size = (width: number, height: number) =>
    app.evaluate(
      ({ BrowserWindow }, [w, h]) => {
        const [shown] = BrowserWindow.getAllWindows();
        shown.unmaximize();
        shown.setContentSize(w, h);
      },
      [width, height],
    );
  const topOf = async (selector: string) =>
    (await window.locator(selector).first().boundingBox())!.y;

  await createEvent(window, name);
  await window.evaluate(async (eventName) => {
    const { eventDB, sailorDB } = (window as any).electron.sqlite;
    const events = await eventDB.readAllEvents();
    const { event_id: id } = events.find(
      (event: any) => event.event_name === eventName,
    );
    const enter = async (i: number): Promise<void> => {
      if (i === 24) return;
      await sailorDB.enterSailorInEvent(
        {
          name: 'Ana',
          surname: `Horvat${i}`,
          birthday: '',
          clubName: 'JK Split',
          country: 'CRO',
          sailNumber: String(31 + i),
          model: 'IOM',
          categoryId: 4,
        },
        id,
      );
      await enter(i + 1);
    };
    await enter(0);
  }, name);
  await window.evaluate(async (eventName) => {
    const { eventDB, heatRaceDB } = (window as any).electron.sqlite;
    const events = await eventDB.readAllEvents();
    const { event_id: id } = events.find(
      (event: any) => event.event_name === eventName,
    );
    await heatRaceDB.createInitialHeatsAtomic(id, 2);
    const [first, second] = await heatRaceDB.readAllHeats(id);
    const score = async (heat: any) => {
      const inHeat = await heatRaceDB.readBoatsByHeat(heat.heat_id);
      await heatRaceDB.submitHeatRaceScoresAtomic({
        event_id: id,
        heat_id: heat.heat_id,
        isFinalSeries: false,
        placeNumbers: inHeat.map((boat: any, i: number) => ({
          boatNumber: boat.sail_number,
          boat_id: boat.boat_id,
          place: i + 1,
          status: 'FINISHED',
        })),
      });
    };
    await score(first);
    await score(second);
  }, name);
  await window.reload();
  await openEvent(window, name);
  await window.getByRole('button', { name: 'Leaderboard' }).click();
  await window.waitForTimeout(700);
  await window.getByRole('button', { name: 'Compare' }).click();
  const rows = window.locator('.lb-table tbody tr');
  await rows.nth(0).click();
  await rows.nth(1).click();
  await size(1000, 700);
  const verdict = window.locator('.compare-verdict');

  // In a narrow window over its lower part, and both boats stay in sight.
  await expect(verdict).toBeInViewport({ ratio: 1 });
  const panelTop = await topOf('.compare-panel');
  const second = (await rows.nth(1).boundingBox())!;
  expect(second.y + second.height).toBeLessThanOrEqual(panelTop);

  // Nor does the panel hide boats picked lower down.
  const lower = rows.nth(9);
  await lower.click();
  await rows.nth(8).click();
  await expect(lower).toHaveAttribute('aria-selected', 'true');
  await expect
    .poll(async () => {
      const box = (await lower.boundingBox())!;
      return box.y + box.height <= (await topOf('.compare-panel')) + 1;
    })
    .toBe(true);

  await window.evaluate(() => document.scrollingElement?.scrollTo(0, 0));
  await size(1300, 700);
  await expect
    .poll(async () =>
      Math.abs((await topOf('.compare-panel')) - (await topOf('.lb-frame'))),
    )
    .toBeLessThan(2);
  await expect(verdict).toBeInViewport({ ratio: 1 });
  await closeApp(app);
});
