import fs from 'fs';
import os from 'os';
import path from 'path';
import { test, expect, type Page } from '@playwright/test';
import {
  launchApp,
  closeApp,
  createEvent,
  openEvent,
  addSailor,
  createHeats,
  uniqueName,
} from './helpers';

const score = async (window: Page) => {
  await window
    .locator('.heat-column[aria-label="Heat A1"]')
    .getByRole('button', { name: /^Score (race|this heat)/ })
    .click();
  await expect(
    window.getByRole('button', { name: /Submit Scores/i }),
  ).toBeVisible();
};
const type = async (window: Page, sails: string) => {
  const box = window.getByLabel('Add sail numbers manually');
  await box.fill(sails);
  await box.press('Enter');
};
const places = (window: Page) => window.locator('.finish-item');
const BACK = 'Your finish order is back.';

test('a finish order typed in when the app is killed is there again', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'iom-draft-'));
  const env = { SCORING_APP_DB_PATH: path.join(dir, 'scoring_app.db') };
  const name = uniqueName('Draft');
  let { app, window } = await launchApp(env);
  await createEvent(window, name);
  await openEvent(window, name);
  await addSailor(window, { name: 'Alice', surname: 'Skipper', sail: '101' });
  await addSailor(window, { name: 'Bob', surname: 'Helm', sail: '102' });
  await addSailor(window, { name: 'Cara', surname: 'Crew', sail: '103' });
  await window.getByRole('button', { name: /Go to Scoring/i }).click();
  await createHeats(window, 1);
  await score(window);
  await expect(window.getByText(BACK)).toBeHidden();
  await type(window, '103 101');
  await expect(places(window)).toHaveCount(2);
  await window.waitForTimeout(300);

  // As a power cut: no goodbye.
  const gone = app.waitForEvent('close');
  app.process().kill('SIGKILL');
  await gone;

  ({ app, window } = await launchApp(env));
  await openEvent(window, name);
  await window.getByRole('button', { name: /Go to Scoring/i }).click();
  await score(window);
  await expect(window.getByText(BACK)).toBeVisible();
  await expect(window.getByText(/2 boats, last change today at/)).toBeVisible();
  await expect(places(window)).toHaveCount(2);
  await expect(places(window).first()).toContainText('103');
  await window.getByRole('button', { name: 'OK, go on' }).click();
  await expect(window.getByText(BACK)).toBeHidden();

  // Submitted: the next race starts empty.
  await type(window, '102');
  await window.getByRole('button', { name: /Submit Scores/i }).click();
  await expect(window.getByText('Race saved')).toBeVisible();
  // Which one: with one heat every race of the day is "Heat A1".
  await expect(window.getByText('Heat A1, race Q1')).toBeVisible();
  await score(window);
  await expect(places(window)).toHaveCount(0);

  // Taken back to correct it: the order is offered, not filled in.
  await window.getByRole('button', { name: /Back to Heats/i }).click();
  await window
    .locator('.heat-column[aria-label="Heat A1"]')
    .getByRole('button', { name: /^Undo/ })
    .click();
  await window.getByRole('button', { name: 'Undo race', exact: true }).click();
  await expect(window.getByText('Race undone')).toBeVisible();
  await score(window);
  await expect(window.getByText('You took this race back.')).toBeVisible();
  await expect(places(window)).toHaveCount(0);
  await window.getByRole('button', { name: 'Bring the order back' }).click();
  await expect(places(window)).toHaveCount(3);
  await expect(places(window).first()).toContainText('103');
  await window.getByRole('button', { name: /Submit Scores/i }).click();
  await score(window);

  // Thrown away: it does not come back.
  await type(window, '101');
  await window.getByRole('button', { name: /Back to Heats/i }).click();
  await window.getByRole('button', { name: 'Discard' }).click();
  await score(window);
  await expect(places(window)).toHaveCount(0);
  await expect(window.getByText(BACK)).toBeHidden();
  await closeApp(app);
  fs.rmSync(dir, { recursive: true, force: true });
});

test('a wrong sail number is corrected in the middle of a finish order', async () => {
  const { app, window } = await launchApp();
  const name = uniqueName('Midway');
  await createEvent(window, name);
  await openEvent(window, name);
  await addSailor(window, { name: 'Alice', surname: 'Skipper', sail: '101' });
  await addSailor(window, { name: 'Bob', surname: 'Helm', sail: '102' });
  await addSailor(window, { name: 'Cara', surname: 'Crew', sail: '103' });
  await window.getByRole('button', { name: /Go to Scoring/i }).click();
  await createHeats(window, 1);
  await score(window);
  await type(window, '103 101');
  await expect(places(window)).toHaveCount(2);

  // Alice's sail says 111: off to the Entries page and back.
  await window.getByRole('button', { name: 'Entries', exact: true }).click();
  const question = window.getByRole('dialog', {
    name: 'Finish order not submitted',
  });
  await expect(question).toContainText('The finish order of Heat A1');
  await question.getByRole('button', { name: 'Leave and keep it' }).click();
  await window.getByRole('button', { name: /^Edit.*Alice/ }).click();
  const form = window.getByRole('dialog');
  await form.getByLabel(/Sail number/i).fill('111');
  await form.getByRole('button', { name: /Save/ }).click();
  await expect(form).toBeHidden();

  await window.getByRole('button', { name: 'Scoring', exact: true }).click();
  // The heat says that something waits in it.
  const waits = window.getByText('Not submitted: 2 of 3 boats');
  await expect(waits).toBeVisible();
  await score(window);
  await expect(window.getByText(BACK)).toBeVisible();
  await expect(places(window)).toHaveCount(2);
  await expect(places(window).nth(0)).toContainText('103');
  await expect(places(window).nth(1)).toContainText('111');
  await type(window, '102');
  await window.getByRole('button', { name: /Submit Scores/i }).click();
  await expect(window.getByText('Race saved')).toBeVisible();
  await expect(waits).toBeHidden();
  await closeApp(app);
});

test('a finish order typed in survives going back and forward in the history', async () => {
  const { app, window } = await launchApp();
  const name = uniqueName('Forth');
  await createEvent(window, name);
  await openEvent(window, name);
  await addSailor(window, { name: 'Alice', surname: 'Skipper', sail: '101' });
  await addSailor(window, { name: 'Bob', surname: 'Helm', sail: '102' });
  await addSailor(window, { name: 'Cara', surname: 'Crew', sail: '103' });
  await window.getByRole('button', { name: /Go to Scoring/i }).click();
  await createHeats(window, 1);
  await score(window);
  await type(window, '103 101');
  await expect(places(window)).toHaveCount(2);

  // The heat itself is taken back while it is scored, and brought back.
  const history = window.getByRole('dialog');
  await window.getByRole('button', { name: 'Undo / History' }).click();
  await history.getByRole('button', { name: 'Undo last change' }).click();
  await history.getByRole('button', { name: 'Yes, undo it' }).click();
  await history.getByRole('button', { name: 'Bring everything back' }).click();
  await history.getByRole('button', { name: 'Yes, bring it back' }).click();
  await expect(history.getByText('The event is here now')).toBeVisible();
  await history.getByRole('button', { name: 'Close' }).click();
  // The page's own message waits until the history is closed.
  await expect(window.getByText(/What you typed is kept/)).toBeVisible();

  await expect(window.getByText('Not submitted: 2 of 3 boats')).toBeVisible();
  await score(window);
  await expect(window.getByText(BACK)).toBeVisible();
  await expect(places(window)).toHaveCount(2);
  await expect(places(window).first()).toContainText('103');
  await closeApp(app);
});
