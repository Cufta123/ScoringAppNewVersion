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
  createEvent,
  launchApp,
  closeApp,
  errorLogOf,
  gotoHome,
} from './helpers';

/** TUTORIAL_SHOTS=<folder>: a picture of every step, to look at
 *  (TUTORIAL_LANGUAGE=Hrvatski, TUTORIAL_SIZE=771x540). */
const SHOTS = process.env.TUTORIAL_SHOTS;

const bar = (window: Page) => window.getByRole('region', { name: 'Tutorial' });
const press = (window: Page, name: string | RegExp) =>
  window.getByRole('button', { name, exact: true }).click();
/** What the tutorial has a frame around. */
const spotlight = (window: Page) => window.locator('.tutorial-spotlight');
const onStep = (window: Page, title: string | RegExp) =>
  expect(bar(window).getByRole('heading', { name: title })).toBeVisible();

/** The size of the window for the pictures. */
async function asAsked(app: ElectronApplication) {
  const [wide, high] = (process.env.TUTORIAL_SIZE ?? '').split('x').map(Number);
  if (high) {
    await app.evaluate(
      ({ BrowserWindow }, size) =>
        BrowserWindow.getAllWindows()[0].setContentSize(size[0], size[1]),
      [wide, high],
    );
  }
}

/** A whole lesson with "Do it for me", up to its last step. */
async function letItBeDone(window: Page, lesson: string) {
  const step = bar(window).locator('.tutorial-place > span').nth(1);
  await expect(step).toHaveText(/^\w+ 1 \w+ \d+$/);
  const count = Number((await step.textContent())!.match(/\d+$/)![0]);
  for (let number = 1; number <= count; number += 1) {
    await expect(step).toHaveText(new RegExp(` ${number} \\w+ ${count}$`), {
      timeout: 15_000,
    });
    // Every step shows where to look, clear of the strip itself.
    await expect(spotlight(window)).toBeVisible();
    await expect
      .poll(() =>
        window.evaluate(() => {
          const box = (of: string) =>
            document.querySelector(of)!.getBoundingClientRect();
          const lit = box('.tutorial-spotlight');
          const floor = box('.tutorial-bar').top;
          const dialog = document.querySelector('.dialog');
          const at = document.elementFromPoint(
            lit.left + lit.width / 2,
            Math.min(lit.top + lit.height / 2, floor - 2),
          );
          return (
            (lit.height > floor || lit.bottom <= floor + 1) &&
            // Never on something that an open dialog covers.
            (!dialog || dialog.contains(at))
          );
        }),
      )
      .toBe(true);
    await window.waitForTimeout(SHOTS ? 500 : 0);
    if (SHOTS) {
      const file = `${lesson}-${String(number).padStart(2, '0')}.png`;
      await window.screenshot({ path: `${SHOTS}/${file}` });
    }
    if (number < count) {
      await bar(window)
        .getByRole('button', { name: /^(Next|Do it for me)$/ })
        .click();
    }
  }
}

test('the first start offers the tutorial once, and "Do it for me" gets to the end of the first lesson', async () => {
  test.setTimeout(120_000);
  const { app, window } = await launchApp({}, { keepWelcome: true });
  try {
    await asAsked(app);
    const welcome = window.getByRole('dialog', { name: /Welcome to/ });
    await expect(welcome).toBeVisible();
    if (process.env.TUTORIAL_LANGUAGE) {
      await press(window, process.env.TUTORIAL_LANGUAGE);
    }
    if (SHOTS) await window.screenshot({ path: `${SHOTS}/00-welcome.png` });
    await press(window, 'Start the tutorial');

    await letItBeDone(window, 'basics');
    // Asked at the end, not begun by itself.
    await press(window, 'Practise two heats');
    await onStep(window, /^24 /);
    await press(window, 'End tutorial');
    await window
      .getByRole('dialog')
      .getByRole('button', { name: 'End tutorial' })
      .click();

    // Home, with nothing of the practice left, and not offered again.
    await expect(bar(window)).toHaveCount(0);
    await expect(window.getByLabel('Event name')).toBeVisible();
    await expect(window.getByText('Practice regatta')).toHaveCount(0);
    await window.reload();
    await expect(window.getByLabel('Event name')).toBeVisible();
    await expect(welcome).toHaveCount(0);
    // No page of a practice that is over asks for it once more.
    expect(await errorLogOf(app)).toBe('');
  } finally {
    await closeApp(app);
  }
});

test('who comes from an older version, with events, is offered it once too', async () => {
  test.setTimeout(90_000);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'iom-older-'));
  const env = { SCORING_APP_DB_PATH: path.join(dir, 'scoring_app.db') };
  let { app, window } = await launchApp(env);
  await createEvent(window, 'Spring Cup');
  await closeApp(app);
  // Versions before 5 leave the events, and nothing about a tutorial.
  fs.rmSync(path.join(dir, 'browser'), { recursive: true });

  ({ app, window } = await launchApp(env, { keepWelcome: true }));
  const welcome = window.getByRole('dialog', { name: /Welcome to the new/ });
  await expect(welcome).toContainText('Your events are still here.');
  if (SHOTS) await window.screenshot({ path: `${SHOTS}/older-en.png` });
  await welcome.getByRole('button', { name: 'Hrvatski' }).click();
  const dobrodosli = window.getByRole('dialog', { name: /Dobro došli u novi/ });
  await expect(dobrodosli).toContainText('Tvoja natjecanja su i dalje ovdje.');
  if (SHOTS) await window.screenshot({ path: `${SHOTS}/older-hr.png` });
  await dobrodosli.getByRole('button', { name: 'English' }).click();
  await press(window, 'Start the tutorial');
  await expect(bar(window)).toBeVisible();
  await expect(window.getByText('Spring Cup')).toHaveCount(0);
  await press(window, 'End tutorial');
  await window
    .getByRole('dialog')
    .getByRole('button', { name: 'End tutorial' })
    .click();
  await expect(window.getByText('Spring Cup')).toBeVisible();
  await closeApp(app);

  ({ app, window } = await launchApp(env, { keepWelcome: true }));
  try {
    await expect(window.getByText('Spring Cup')).toBeVisible();
    await window.waitForTimeout(1000);
    await expect(window.getByRole('dialog')).toHaveCount(0);
  } finally {
    await closeApp(app);
  }
});

test('done by hand from the Help menu, the practice leaves the real events alone', async () => {
  test.setTimeout(120_000);
  const { app, window } = await launchApp();
  try {
    await createEvent(window, 'Real Cup');
    await window.getByRole('button', { name: 'Help' }).click();
    await window.getByRole('menuitem', { name: /Tutorial/ }).click();
    await press(window, 'First steps');
    await onStep(window, 'This is a practice regatta');
    await press(window, 'Next');

    await onStep(window, 'Add a sailor');
    await window.getByLabel('First name').fill('Vesna');
    await window.getByLabel('Surname').fill('Jurić');
    await window.getByLabel('Club', { exact: true }).fill('JK Test');
    await window.getByLabel('Sail number').fill('150');
    await window.getByLabel('Country').selectOption('CRO');
    await window.getByLabel('Subgroup').selectOption('L');
    await press(window, 'Add sailor');

    await onStep(window, 'Correct a spelling mistake');
    await press(window, 'Edit Ivan Hrovat');
    const edit = window.getByRole('dialog', { name: 'Edit sailor' });
    await edit.getByLabel('Surname').fill('Horvat');
    await edit.getByRole('button', { name: 'Save changes' }).click();

    await onStep(window, 'Remove a boat');
    await press(window, 'Remove boat 99 from event');
    await press(window, 'Remove boat');

    // Lost on the way: the tutorial brings the user back.
    await onStep(window, 'The entries are ready');
    await press(window, 'Go to Scoring');
    await onStep(window, 'Make the heats');
    await gotoHome(window);
    await expect(window.getByText('Real Cup')).toHaveCount(0);
    await press(window, 'New event');
    await window.getByLabel('Event name').fill('Lost Cup');
    await window.getByLabel('Location').fill('Here');
    await window.getByLabel('Start date').fill('2026-06-01');
    await window.getByLabel('End date').fill('2026-06-02');
    await press(window, 'Create event');
    await expect(window.getByText(/nothing made in it is kept/)).toBeVisible();
    await press(window, 'Take me back');

    await press(window, 'Create heats');
    await onStep(window, 'The first race is over');
    await press(window, 'Score Heat A1');
    await onStep(window, 'Type the finish order');
    const order = await bar(window).locator('strong').first().textContent();
    const typing = window.getByLabel('Add sail numbers manually');
    await typing.fill(order!);
    await typing.press('Enter');
    await onStep(window, 'One boat did not finish');
    await expect(bar(window)).toContainText('Sail 150 (Vesna Jurić)');
    await window.getByLabel('Penalty for sail 150').selectOption('DNF');
    await onStep(window, 'Submit the race');
    await press(window, 'Submit scores');
    await onStep(window, 'See the standings');

    // Ended half way, after a question: the real events are there again.
    await press(window, 'End tutorial');
    await window
      .getByRole('dialog', { name: 'End the tutorial?' })
      .getByRole('button', { name: 'End tutorial' })
      .click();
    await expect(window.getByText('Real Cup')).toBeVisible();
    await expect(window.getByText('Practice regatta')).toHaveCount(0);
    const [boats, clubs] = await window.evaluate(async () => {
      const { sailorDB } = (window as any).electron.sqlite;
      return [
        (await sailorDB.readAllBoats()).length,
        (await sailorDB.readAllClubs()).length,
      ];
    });
    expect([boats, clubs]).toEqual([0, 0]);
  } finally {
    await closeApp(app);
  }
});

test('"Do it for me" gets to the end of the lesson with two heats', async () => {
  test.setTimeout(120_000);
  const { app, window } = await launchApp();
  try {
    await asAsked(app);
    await window.getByRole('button', { name: 'Help' }).click();
    await window.getByRole('menuitem', { name: /Tutorial/ }).click();
    if (process.env.TUTORIAL_LANGUAGE) {
      await press(window, process.env.TUTORIAL_LANGUAGE);
    }
    if (SHOTS) await window.screenshot({ path: `${SHOTS}/lessons.png` });
    await press(window, 'Two heats and the finals');
    await letItBeDone(window, 'heats');
    await press(window, 'Finish');
    await expect(bar(window)).toHaveCount(0);
    await expect(window.getByText('Practice regatta')).toHaveCount(0);
  } finally {
    await closeApp(app);
  }
});

test('two heats by hand: the order is given for the heat that is open', async () => {
  test.setTimeout(120_000);
  const { app, window } = await launchApp();
  try {
    await asAsked(app);
    await window.getByRole('button', { name: 'Help' }).click();
    await window.getByRole('menuitem', { name: /Tutorial/ }).click();
    await press(window, 'Two heats and the finals');
    await onStep(window, '24 boats, two heats');
    await expect(window.getByLabel('Number of heats')).toHaveValue('2');
    await press(window, 'Create heats');
    await press(window, 'Next');

    const typeOrder = async () => {
      const order = await bar(window).locator('strong').first().textContent();
      if (SHOTS) await window.screenshot({ path: `${SHOTS}/typing.png` });
      expect(order!.split(' ')).toHaveLength(12);
      const typing = window.getByLabel('Add sail numbers manually');
      // One boat first: the order to type stays the whole one.
      await typing.fill(order!.split(' ')[0]);
      await typing.press('Enter');
      await typing.fill(order!.split(' ').slice(1).join(' '));
      await typing.press('Enter');
      await press(window, 'Submit scores');
    };
    await onStep(window, 'Score the first heat');
    await press(window, 'Score Heat A1');
    await typeOrder();
    await onStep(window, 'Now the other heat');
    await expect(bar(window)).toContainText('Score Heat B1');
    await press(window, 'Score Heat B1');
    await typeOrder();

    await onStep(window, 'Make the next round');
    await press(window, 'Create round 2');
    await window
      .getByRole('dialog', { name: 'Create next round' })
      .getByRole('button', { name: 'Create heats' })
      .click();
    await onStep(window, 'Score round 2');
  } finally {
    await closeApp(app);
  }
});
