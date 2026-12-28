import { test, expect } from '@playwright/test';
import {
  launchApp,
  closeApp,
  createEvent,
  openEvent,
  addSailor,
  createHeats,
  uniqueName,
} from './helpers';

test('in one column (Largest text on a small screen) the box to type in stays in sight', async () => {
  const { app, window } = await launchApp();
  const name = uniqueName('One column');
  await createEvent(window, name);
  await openEvent(window, name);
  for (let i = 0; i < 6; i += 1) {
    await addSailor(window, { name: 'Ana', surname: `A${i}`, sail: `10${i}` });
  }
  await window.getByRole('button', { name: /Go to Scoring/i }).click();
  await createHeats(window, 1);
  await window
    .locator('.heat-column[aria-label="Heat A1"]')
    .getByRole('button', { name: /^Score/ })
    .click();
  // A 1024 x 700 window at 130 % is laid out as this one.
  // (Where the window is shown it is maximised, and Windows keeps it so.)
  await app.evaluate(({ BrowserWindow }) => {
    const [shown] = BrowserWindow.getAllWindows();
    shown.unmaximize();
    shown.setContentSize(788, 540);
  });
  const box = window.getByLabel('Add sail numbers manually');
  const top = async (selector: string) =>
    (await window.locator(selector).first().boundingBox())!.y;
  await expect
    .poll(
      async () =>
        (await top('.scoring-table')) > (await top('.finish-add-row')),
    )
    .toBe(true);
  await box.fill('105 104 103 102 101');
  await box.press('Enter');
  expect(await top('.finish-item')).toBeGreaterThan(
    await top('.scoring-table'),
  );

  await window.evaluate(() =>
    document.scrollingElement?.scrollTo(0, document.body.scrollHeight),
  );
  await expect(window.locator('.finish-item').last()).toBeInViewport();
  await expect(box).toBeInViewport({ ratio: 1 });
  // The boat left out is shown, not hidden under the pinned box.
  await window.getByRole('button', { name: /Submit Scores/i }).click();
  const missing = window.locator('.scoring-table tr.is-missing');
  await expect(missing).toBeInViewport({ ratio: 1 });
  await missing.getByText('100').click();
  await expect(window.getByText(/All 6 scored/)).toBeVisible();
  await window.getByRole('button', { name: /Submit Scores/i }).click();
  await expect(window.getByText('Race saved')).toBeVisible();
  await closeApp(app);
});
