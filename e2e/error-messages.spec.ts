/**
 * In the real app, a refused action shows the app's own reason — not
 * Electron's "Error invoking remote method …" wrapping — and every failure is
 * written to logs/errors.log next to the data file (Help > Open Error Log).
 */
import fs from 'fs';
import os from 'os';
import path from 'path';
import { test, expect, type Page } from '@playwright/test';
import {
  addSailor,
  launchApp,
  closeApp,
  killApp,
  errorLogOf,
  createEvent,
  openEvent,
  uniqueName,
} from './helpers';

test('a refusal says why, in plain words, and is in the error log', async () => {
  const { app, window } = await launchApp();
  try {
    const name = uniqueName('Errors');
    await createEvent(window, name);
    await openEvent(window, name);

    // The only boat is taken out behind the screen's back, so Create heats
    // is still offered and the main process refuses it.
    await addSailor(window, { name: 'Ana', surname: 'Anić', sail: '101' });
    await window.getByRole('button', { name: /Go to Scoring/i }).click();
    await window.getByRole('button', { name: 'Create heats' }).waitFor();
    await window.evaluate(async (eventName) => {
      const { eventDB } = (window as any).electron.sqlite;
      const events = await eventDB.readAllEvents();
      const { event_id: id } = events.find(
        (e: any) => e.event_name === eventName,
      );
      const [boat] = await eventDB.readBoatsByEvent(id);
      await eventDB.removeBoatFromEvent(boat.boat_id, id);
    }, name);
    await window.getByRole('button', { name: 'Create heats' }).click();
    const toast = window.locator('.Toastify__toast').filter({
      hasText: /No boats are registered for this event yet/,
    });
    await expect(toast).toBeVisible();
    await expect(toast).not.toContainText('Error invoking');
    await expect(toast).not.toContainText('remote method');

    const dbPath = await app.evaluate(
      () => process.env.SCORING_APP_DB_PATH as string,
    );
    const logFile = path.join(path.dirname(dbPath), 'logs', 'errors.log');
    await expect
      .poll(() =>
        fs.existsSync(logFile) ? fs.readFileSync(logFile, 'utf8') : '',
      )
      .toContain('No boats are registered for this event yet');
    expect(fs.readFileSync(logFile, 'utf8')).toContain(
      'IPC "createInitialHeatsAtomic"',
    );
  } finally {
    await closeApp(app);
  }
});

test('the error log names our own files and lines, not the bundle', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'iom-log-'));
  const { app, window } = await launchApp({
    SCORING_APP_DB_PATH: path.join(dir, 'scoring_app.db'),
  });
  await window
    .evaluate(() =>
      (
        window as unknown as {
          electron: {
            sqlite: {
              heatRaceDB: { insertHeatBoat: (...args: unknown[]) => unknown };
            };
          };
        }
      ).electron.sqlite.heatRaceDB
        // Not an id at all: a mistake in the code, which the log is for.
        .insertHeatBoat({ not: 'an id' }, 1),
    )
    .catch(() => {});
  const log = path.join(dir, 'logs', 'errors.log');
  await expect.poll(() => fs.existsSync(log)).toBe(true);
  const text = fs.readFileSync(log, 'utf8');
  expect(text).toMatch(/HeatHandler\.ts:\d+/);
  expect(text).not.toContain('dist/main/main.js');
  await closeApp(app);
});

const toastSaying = (window: Page, text: RegExp) =>
  window.locator('.Toastify__toast').filter({ hasText: text });

test('an error in the background is told, in the language of the app', async () => {
  const { app, window } = await launchApp({}, { language: 'hr' });
  try {
    await app.evaluate(() => {
      setTimeout(() => {
        throw new Error('nobody waits for this');
      }, 0);
    });
    const toast = toastSaying(window, /Nešto u aplikaciji nije uspjelo/);
    await expect(toast).toBeVisible();
    await expect(toast).toContainText(/Prijavi problem \(oznaka [A-Z0-9]+\)/);
    await expect(toast).not.toContainText('nobody waits');
    const code = (await toast.textContent())!.match(/oznaka ([A-Z0-9]+)/)![1];
    expect(await errorLogOf(app)).toContain(`ref ${code}`);
  } finally {
    await closeApp(app);
  }
});

test('a window that stops is opened again and says why', async () => {
  const { app } = await launchApp();
  try {
    await app.evaluate(({ BrowserWindow }) =>
      BrowserWindow.getAllWindows()[0].webContents.forcefullyCrashRenderer(),
    );
    // Playwright does not follow the new page: the app itself is asked.
    await expect
      .poll(
        () =>
          app.evaluate(({ BrowserWindow }) =>
            BrowserWindow.getAllWindows()[0]
              .webContents.executeJavaScript('document.body.innerText')
              .catch(() => ''),
          ),
        { timeout: 15_000 },
      )
      .toMatch(
        /The window closed by itself and was opened again[\s\S]*All saved results are here/,
      );
  } finally {
    await closeApp(app);
  }
});

test('after a power cut the next start says it, after closing it does not', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'iom-cut-'));
  const env = { SCORING_APP_DB_PATH: path.join(dir, 'scoring_app.db') };
  const notice = /The app was not closed properly last time/;
  const first = await launchApp(env);
  await expect(toastSaying(first.window, notice)).toHaveCount(0);
  await killApp(first.app);

  const second = await launchApp(env);
  await expect(toastSaying(second.window, notice)).toContainText(
    'Every result you saved is here',
  );
  await second.app.close();

  const third = await launchApp(env);
  try {
    await expect(third.window.getByLabel('Event name')).toBeVisible();
    await third.window.waitForTimeout(500);
    await expect(toastSaying(third.window, notice)).toHaveCount(0);
  } finally {
    await closeApp(third.app);
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
