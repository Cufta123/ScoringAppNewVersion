import fs from 'fs';
import os from 'os';
import path from 'path';
import {
  test,
  expect,
  type ElectronApplication,
  type Page,
} from '@playwright/test';
import {
  launchApp,
  closeApp,
  createEvent,
  openEvent,
  uniqueName,
} from './helpers';

/** Screen pixels per pixel of the page: the text size, on this screen. */
const scale = (page: Page) => page.evaluate(() => window.devicePixelRatio);
const pageWidth = (page: Page) =>
  page.evaluate(() => document.documentElement.clientWidth);
/** Another width: the browser then draws the page in the size it holds. */
const widen = (app: ElectronApplication, by: number) =>
  app.evaluate(({ BrowserWindow }, more) => {
    const [win] = BrowserWindow.getAllWindows();
    const { width, height } = win.getContentBounds();
    win.setContentSize(width + more, height);
  }, by);
const option = (window: Page, name: string) =>
  window.getByRole('menuitemradio', { name, exact: true });

test('the text size is chosen in Help, fits the window, and is kept', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'iom-text-'));
  const env = { SCORING_APP_DB_PATH: path.join(dir, 'scoring_app.db') };
  const name = uniqueName('Text');
  let { app, window } = await launchApp(env);
  await createEvent(window, name);
  await openEvent(window, name);
  const normal = await scale(window);

  await window.getByRole('button', { name: 'Help' }).click();
  await option(window, 'Largest').click();
  await expect.poll(() => scale(window)).toBeCloseTo(normal * 1.3, 2);
  // Nothing is pushed off the side, and the menu can still be used.
  expect(
    await window.evaluate(
      () =>
        document.documentElement.scrollWidth <=
        document.documentElement.clientWidth,
    ),
  ).toBe(true);
  await expect(option(window, 'Normal')).toBeInViewport({ ratio: 1 });

  // On the other pages too, also when the window is made wider there.
  await window.keyboard.press('Escape');
  await window.getByRole('button', { name: 'Go to home page' }).click();
  const width = await pageWidth(window);
  await widen(app, 60);
  await expect.poll(() => pageWidth(window)).not.toBe(width);
  expect(await scale(window)).toBeCloseTo(normal * 1.3, 2);
  await openEvent(window, name);
  await closeApp(app);

  ({ app, window } = await launchApp(env));
  await expect.poll(() => scale(window)).toBeCloseTo(normal * 1.3, 2);
  await openEvent(window, name);
  await window.getByRole('button', { name: 'Help' }).click();
  await expect(option(window, 'Largest')).toBeChecked();

  // View > Smaller Text (Ctrl -), one size.
  await app.evaluate(({ Menu }) => {
    const items = Menu.getApplicationMenu()?.items ?? [];
    items
      .flatMap((item) => item.submenu?.items ?? [])
      .find((item) => item.label === 'Smaller Text')
      ?.click();
  });
  await expect.poll(() => scale(window)).toBeCloseTo(normal * 1.15, 2);
  await option(window, 'Normal').click();
  await expect.poll(() => scale(window)).toBeCloseTo(normal, 2);
  await closeApp(app);
});

test('in the smallest page a boat takes one line while racing, and the buttons one row', async () => {
  // As wide as the Largest text leaves of a small laptop's screen.
  const name = uniqueName('Small');
  const { app, window } = await launchApp();
  // Without the scroll bar: 15 to 17 px on Windows and Linux, and on a Mac
  // with a mouse; none on a Mac without one.
  const bar = await window.evaluate(() => {
    const box = document.createElement('div');
    box.style.cssText = 'position: absolute; width: 99px; overflow-y: scroll';
    document.body.append(box);
    const width = box.offsetWidth - box.clientWidth;
    box.remove();
    return width;
  });
  await app.evaluate(({ BrowserWindow }, width) => {
    const [shown] = BrowserWindow.getAllWindows();
    shown.unmaximize();
    shown.setContentSize(width, 540);
  }, 771 + bar);
  await createEvent(window, name);
  await window.evaluate(async () => {
    const { eventDB, sailorDB, heatRaceDB } = (window as any).electron.sqlite;
    const [event] = await eventDB.readAllEvents();
    const id = event.event_id;
    for (let i = 0; i < 14; i += 1) {
      await sailorDB.enterSailorInEvent(
        {
          name: 'Tomislav',
          surname: 'Kovačević',
          birthday: '',
          clubName: 'JK Galeb',
          country: 'CRO',
          sailNumber: String(100 + i),
          model: 'IOM',
          categoryId: 4,
        },
        id,
      );
    }
    await heatRaceDB.createInitialHeatsAtomic(id, 1);
    const [heat] = await heatRaceDB.readAllHeats(id);
    const boats = await heatRaceDB.readBoatsByHeat(heat.heat_id);
    await heatRaceDB.submitHeatRaceScoresAtomic({
      event_id: id,
      heat_id: heat.heat_id,
      isFinalSeries: false,
      placeNumbers: boats.map((boat: any, i: number) => ({
        boatNumber: boat.sail_number,
        boat_id: boat.boat_id,
        place: i + 1,
        status: 'FINISHED',
      })),
    });
  });
  await openEvent(window, name);
  const row = window.locator('.entries-list tbody tr').first();
  await expect(row).toBeVisible();
  expect((await row.boundingBox())!.height).toBeLessThan(50);

  const top = async (button: string) =>
    (await window
      .getByRole('button', { name: button, exact: true })
      .boundingBox())!.y;
  expect(await top('Export starting list…')).toBe(
    await top('Add a late boat…'),
  );
  const box = (await window.getByLabel('Find a boat').boundingBox())!;
  expect(box.y + box.height).toBeGreaterThan(await top('Add a late boat…'));
  await window
    .getByRole('button', { name: 'Leaderboard', exact: true })
    .click();
  await window.getByRole('button', { name: 'Compare', exact: true }).click();
  expect(await top('Export…')).toBe(await top('Exit compare'));
  await window
    .getByRole('button', { name: 'Exit compare', exact: true })
    .click();

  // The notice while editing: its words beside its icon, not under it.
  await window.getByRole('button', { name: 'Edit results' }).click();
  const icon = await window.locator('.edit-mode-banner > .fa').boundingBox();
  const words = await window.locator('.edit-mode-text').boundingBox();
  expect(Math.abs(icon!.y - words!.y)).toBeLessThan(10);
  await closeApp(app);
});
