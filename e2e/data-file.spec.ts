import fs from 'fs';
import os from 'os';
import path from 'path';
import { test, expect } from '@playwright/test';
import { launchApp, closeApp, createEvent, uniqueName } from './helpers';

/** The app started on a data file it cannot use. */
const withData = async (
  break_: (dbPath: string) => void,
  check: (window: any, name: string, dir: string) => Promise<void>,
) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'iom-data-'));
  const dbPath = path.join(dir, 'scoring_app.db');
  const name = uniqueName('Data');
  let { app, window } = await launchApp({ SCORING_APP_DB_PATH: dbPath });
  await createEvent(window, name);
  await closeApp(app);
  break_(dbPath);
  ({ app, window } = await launchApp({ SCORING_APP_DB_PATH: dbPath }));
  try {
    await check(window, name, dir);
  } finally {
    await closeApp(app);
    fs.rmSync(dir, { recursive: true, force: true });
  }
};

for (const [how, break_, words] of [
  [
    'damaged',
    (file: string) => {
      const bytes = fs.readFileSync(file);
      fs.writeFileSync(file, bytes.fill(7, 100));
    },
    /was damaged/,
  ],
  ['gone', (file: string) => fs.rmSync(file), /was not on this computer/],
] as const) {
  test(`a data file that is ${how}: the last safety copy opens and says so`, async () => {
    await withData(break_, async (window, name, dir) => {
      const notice = window.getByRole('dialog', {
        name: 'Your data is back from a safety copy',
      });
      await expect(notice).toContainText(words);
      await expect(notice).toContainText(/made today at \d\d:\d\d/);
      await window.getByRole('button', { name: 'OK, I will check' }).click();
      await expect(notice).toBeHidden();
      await expect(window.getByText(name).first()).toBeVisible();
      if (how === 'damaged') {
        expect(
          fs.readdirSync(dir).some((f) => f.startsWith('scoring_app.damaged-')),
        ).toBe(true);
      }
      // Said once.
      await window.reload();
      await expect(window.getByText(name).first()).toBeVisible();
      await expect(notice).toBeHidden();
    });
  });
}

test('safety copies that cannot be made are said right at the start', async () => {
  await withData(
    (file) => {
      const backups = path.join(path.dirname(file), 'backups');
      fs.rmSync(backups, { recursive: true });
      fs.writeFileSync(backups, 'a file where the folder should be');
    },
    async (window) => {
      await expect(window.getByText('Automatic backup failed')).toBeVisible();
    },
  );
});
