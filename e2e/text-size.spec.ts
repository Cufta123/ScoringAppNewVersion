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
