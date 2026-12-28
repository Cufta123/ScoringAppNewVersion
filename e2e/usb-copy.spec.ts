import fs from 'fs';
import os from 'os';
import path from 'path';
import {
  test,
  expect,
  type ElectronApplication,
  type Page,
} from '@playwright/test';
import { launchApp, closeApp, createEvent, uniqueName } from './helpers';

/** The copy on a USB stick in the built app; a folder stands for the stick. */
test.describe.configure({ mode: 'serial' });

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'iom-usb-e2e-'));
const stick = path.join(dir, 'STICK');
const copies = path.join(stick, 'IOM Regatta Manager');
const name = uniqueName('USB E2E');
const file = path.join(copies, `${name}.json`);
let app: ElectronApplication;
let window: Page;

/** The next file or folder dialog answers with this. */
const choose = (picked: string) =>
  app.evaluate(({ dialog }, answer) => {
    (dialog as any).showOpenDialog = async () => ({
      canceled: false,
      filePaths: [answer],
    });
  }, picked);
const venueInCopy = () =>
  JSON.parse(fs.readFileSync(file, 'utf8')).tables.Events[0].event_location;

test.beforeAll(async () => {
  fs.mkdirSync(stick);
  ({ app, window } = await launchApp({
    SCORING_APP_DB_PATH: path.join(dir, 'first', 'scoring_app.db'),
  }));
});
test.afterAll(async () => {
  await closeApp(app);
  fs.rmSync(dir, { recursive: true, force: true });
});

test('copies every event once the stick is chosen, and each change', async () => {
  await createEvent(window, name);
  await choose(stick);
  await window.getByRole('button', { name: 'Copy to a USB stick…' }).click();
  await window.getByRole('button', { name: 'Choose the USB stick…' }).click();
  // The stand-in is on the computer's own disk, and the app says so.
  await expect(
    window.getByText('This folder is on the computer itself,'),
  ).toBeVisible();
  expect(fs.existsSync(file)).toBe(true);
  await window.getByRole('button', { name: 'Close' }).click();

  await window.evaluate(async () => {
    const { eventDB } = (window as any).electron.sqlite;
    const [event] = await eventDB.readAllEvents();
    await eventDB.updateEvent(
      event.event_id,
      event.event_name,
      'Preko',
      event.start_date,
      event.end_date,
    );
  });
  await expect.poll(venueInCopy, { timeout: 10_000 }).toBe('Preko');
});

test('says when the stick is taken out and catches up when it is back', async () => {
  test.setTimeout(60_000);
  fs.renameSync(stick, `${stick}-out`);
  await expect(window.getByRole('button', { name: 'No USB copy' })).toBeVisible(
    { timeout: 20_000 },
  );
  await expect(
    window.getByText('The USB stick is not in the computer', { exact: true }),
  ).toBeVisible();
  fs.renameSync(`${stick}-out`, stick);
  await expect(
    window.getByRole('button', { name: /^USB copy \d\d:\d\d$/ }),
  ).toBeVisible({ timeout: 20_000 });
});

test('a change just before closing is on the stick, and another computer opens it', async () => {
  await window.evaluate(async () => {
    const { eventDB } = (window as any).electron.sqlite;
    const [event] = await eventDB.readAllEvents();
    await eventDB.updateEvent(
      event.event_id,
      event.event_name,
      'Rogoznica',
      event.start_date,
      event.end_date,
    );
  });
  await closeApp(app);
  expect(venueInCopy()).toBe('Rogoznica');

  ({ app, window } = await launchApp());
  await choose(file);
  await window.getByRole('button', { name: /Import\s+from backup/ }).click();
  await expect(window.getByText('Its history came too')).toBeVisible();
  await window
    .getByRole('button', { name: new RegExp(`${name}.*Rogoznica`) })
    .click();
  await window.getByRole('button', { name: 'Undo / History' }).click();
  await expect(
    window.getByRole('dialog').getByRole('list').getByText('Event created'),
  ).toBeVisible();
});

test('the second computer writes beside the first one’s copy, and the newer is offered', async () => {
  // The message behind the open dialog is hidden whole, its cross too.
  await expect(window.locator('.Toastify__close-button')).toBeHidden();
  await window.getByRole('button', { name: 'Close' }).last().click();
  await window.evaluate(async () => {
    const { eventDB } = (window as any).electron.sqlite;
    const [event] = await eventDB.readAllEvents();
    await eventDB.updateEvent(
      event.event_id,
      event.event_name,
      'Zadar',
      event.start_date,
      event.end_date,
    );
  });
  await window.getByRole('button', { name: 'Go to home page' }).click();
  await choose(stick);
  await window.getByRole('button', { name: 'Copy to a USB stick…' }).click();
  await window.getByRole('button', { name: 'Choose the USB stick…' }).click();
  await expect
    .poll(() => fs.existsSync(path.join(copies, `${name} (2).json`)))
    .toBe(true);
  await window.getByRole('button', { name: 'Close' }).click();

  await choose(file);
  await window.getByRole('button', { name: /Import\s+from backup/ }).click();
  const question = window.getByRole('dialog', {
    name: 'There is a newer copy of this event',
  });
  await expect(question).toContainText(`“${name} (2).json”, saved today at`);
  await question.getByRole('button', { name: 'Open the newer copy' }).click();
  await expect(
    window.getByRole('button', {
      name: new RegExp(`${name} \\(imported\\).*Zadar`),
    }),
  ).toBeVisible();
});
