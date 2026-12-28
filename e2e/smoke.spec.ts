import {
  test,
  expect,
  type ElectronApplication,
  type Page,
} from '@playwright/test';
import { launchApp, closeApp } from './helpers';

let app: ElectronApplication;
let window: Page;

test.beforeAll(async () => {
  ({ app, window } = await launchApp());
});

test.afterAll(async () => {
  await closeApp(app);
});

test('main window opens', async () => {
  expect(await app.windows()).toHaveLength(1);
  const title = await window.title();
  expect(title.length).toBeGreaterThan(0);
});

test('landing page renders its header and the create-event card', async () => {
  await expect(
    window.getByRole('heading', { name: 'Events', level: 1 }),
  ).toBeVisible();
  await expect(window.getByText(/New event/i)).toBeVisible();
});

test('the app brings its own letters, Croatian ones too', async () => {
  const loaded = await window.evaluate(async () => {
    const font = "700 17px 'IBM Plex Sans'";
    const faces = await Promise.all(
      ['Sail 100', 'čćžšđ'].map((text) => document.fonts.load(font, text)),
    );
    return faces.map((used) => used.map((face) => face.status));
  });
  expect(loaded).toEqual([['loaded'], ['loaded']]);
});

test('create-event form exposes its core inputs', async () => {
  // The form is keyed by label text; just assert the essential fields render so
  // a broken bundle / missing renderer is caught.
  await expect(window.getByLabel(/Event name/i)).toBeVisible();
  await expect(window.getByLabel(/Location/i)).toBeVisible();
});
