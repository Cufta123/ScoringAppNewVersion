/**
 * A boat entered after racing has started, from the Entries page to the
 * results, and back again: as the race office does it, in the real app.
 */
import { test, expect, type Locator, type Page } from '@playwright/test';
import {
  launchApp,
  closeApp,
  createEvent,
  openEvent,
  addSailor,
  createHeats,
  dismissToasts,
  uniqueName,
} from './helpers';

const SAILORS = ['Ana', 'Bob', 'Cara', 'Dan', 'Eva', 'Fran', 'Gita', 'Hana'];

const section = async (window: Page, name: string) => {
  await dismissToasts(window);
  await window
    .getByRole('navigation', { name: 'Event sections' })
    .getByRole('button', { name })
    .click();
};
const card = (window: Page, heat: string): Locator =>
  window.locator(`.heat-column[aria-label="${heat}"]`);
const startScoring = async (window: Page, heat: string) => {
  await dismissToasts(window);
  await card(window, heat)
    .getByRole('button', { name: /^Score (race|this heat)/ })
    .click();
  await expect(
    window.getByRole('button', { name: /Submit Scores/i }),
  ).toBeVisible();
};
const typeSails = async (window: Page, sails: string) => {
  const box = window.getByLabel('Add sail numbers manually');
  await box.fill(sails);
  await box.press('Enter');
};
const score = async (window: Page, heat: string, sails: string) => {
  await startScoring(window, heat);
  await typeSails(window, sails);
  await window.getByRole('button', { name: /Submit Scores/i }).click();
  await expect(window.getByText('Race saved')).toBeVisible();
};
const sailsIn = async (window: Page, heat: string) => {
  const sails = card(window, heat).locator('.heat-sail-number');
  await expect(sails.first()).toBeVisible();
  return sails.allInnerTexts();
};
/** Answer the question that opens now (a click at once is the same press). */
const confirm = async (window: Page, button: string | RegExp) => {
  const dialog = window.getByRole('dialog').last();
  await expect(dialog).toBeVisible();
  await window.waitForTimeout(700);
  await dialog.getByRole('button', { name: button }).click();
};
/** The late boat's form, up to the question. */
const addLate = async (window: Page, sail: string, open = true) => {
  await section(window, 'Entries');
  if (open) {
    await window.getByRole('button', { name: 'Add a late boat…' }).click();
  }
  await window.getByLabel('First Name').fill('Late');
  await window.getByLabel('Surname').fill(`Boat${sail}`);
  await window.getByLabel('Club').fill('JK Opatija');
  await window.getByLabel('Sail Number').fill(sail);
  await window.getByLabel('Country').selectOption('CRO');
  await window.getByLabel('Subgroup').selectOption({ index: 1 });
  await window.getByRole('button', { name: 'Add Sailor' }).click();
};
const question = (window: Page) =>
  window.getByRole('dialog', { name: /entered after the start of racing/ });
const answer = async (window: Page, sail: string) => {
  // The button of the dialog that has just opened: not the same press.
  await window.waitForTimeout(700);
  await question(window)
    .getByRole('button', { name: `Add CRO ${sail}` })
    .click();
  await expect(question(window)).toBeHidden();
};
/** Her line on the leaderboard: net, then each race. */
const line = async (window: Page, sail: string) => {
  await section(window, 'Leaderboard');
  // (A heat's card has a row with her number too.)
  await expect(
    window.getByRole('button', { name: 'Edit Results' }),
  ).toBeVisible();
  const row = window.getByRole('row', { name: new RegExp(`\\b${sail}\\b`) });
  await expect(row).toBeVisible();
  const cells = await row.locator('td').allInnerTexts();
  return cells
    .slice(cells.indexOf(sail) + 1)
    .map((text) => text.replace(/\s+/g, ' ').trim())
    .filter(Boolean);
};

const setUp = async (window: Page, boats: number, heats: number) => {
  const name = uniqueName('Late');
  await createEvent(window, name);
  await openEvent(window, name);
  for (let i = 0; i < boats; i += 1) {
    // eslint-disable-next-line no-await-in-loop
    await addSailor(window, {
      name: SAILORS[i],
      surname: 'Test',
      sail: String(101 + i),
    });
  }
  await window.getByRole('button', { name: /Go to Scoring/i }).click();
  await createHeats(window, heats);
};

test('one fleet: a boat comes while race 3 is being entered', async () => {
  const { app, window } = await launchApp();
  await setUp(window, 4, 1);
  await score(window, 'Heat A1', '101 102 103 104');
  await score(window, 'Heat A1', '102 101 103 104');
  const before = await line(window, '101');

  // Half of race 3 is entered when she comes.
  await section(window, 'Scoring');
  await startScoring(window, 'Heat A1');
  await typeSails(window, '104 101');
  await window
    .getByRole('navigation', { name: 'Event sections' })
    .getByRole('button', { name: 'Entries' })
    .click();
  await confirm(window, 'Leave and keep it');

  // Cancelled first: nothing has changed.
  await addLate(window, '145');
  await expect(question(window)).toContainText('missed 2 races (Q1 to Q2)');
  await expect(question(window)).toContainText('from race 3 on');
  await window.waitForTimeout(700);
  await question(window).getByRole('button', { name: 'Cancel' }).click();
  await expect(window.locator('.sailor-list-count')).toHaveText('4');
  // Then with the answer; the form is as it was.
  await window.getByRole('button', { name: 'Add Sailor' }).click();
  await expect(question(window).getByLabel(/^DNC: 6 points/)).toBeChecked();
  await answer(window, '145');
  await expect(window.getByText('She sails from race 3 on.')).toBeVisible();
  await expect(window.locator('.sailor-list-count')).toHaveText('5');

  // The half-entered race is back, and she is one of the boats to enter.
  await section(window, 'Scoring');
  await startScoring(window, 'Heat A1');
  await expect(window.locator('.finish-item')).toHaveCount(2);
  await typeSails(window, '145 102 103');
  await expect(window.locator('.finish-item')).toHaveCount(5);
  await window.getByRole('button', { name: /Submit Scores/i }).click();
  await expect(window.getByText('Race saved')).toBeVisible();

  expect(await line(window, '145')).toEqual([
    '15',
    '15',
    'DNC 6',
    'DNC 6',
    '3',
  ]);
  // Nobody else's places have changed.
  expect((await line(window, '101')).slice(2, 4)).toEqual(before.slice(2, 4));

  // In the history she is one step, and one step back takes all of it.
  await window.getByRole('button', { name: 'Undo / History' }).click();
  const history = window.getByRole('dialog').first();
  await expect(
    history.getByText('CRO 145 entered late, in Heat A1').first(),
  ).toBeVisible();
  await history.getByRole('button', { name: 'Undo last change' }).click();
  await history.getByRole('button', { name: 'Yes, undo it' }).click();
  await expect(history.getByText('You went back.')).toBeVisible();
  await history.getByRole('button', { name: 'Undo one more' }).click();
  await history.getByRole('button', { name: 'Yes, undo it' }).click();
  await expect(history.locator('strong').getByText(/entered late/)).toHaveCount(
    0,
  );
  await window.waitForTimeout(700);
  await window.keyboard.press('Escape');
  expect(await line(window, '101')).toEqual(before);
  await expect(window.getByRole('row', { name: /\b145\b/ })).toHaveCount(0);
  await closeApp(app);
});

test('three heats: a heat still to sail, a wrong entry, and the next round', async () => {
  const { app, window } = await launchApp();
  await setUp(window, 8, 3);
  const heatA = (await sailsIn(window, 'Heat A1')).join(' ');
  await score(window, 'Heat A1', heatA);

  // She can join B1 or C1; A1 has raced.
  await addLate(window, '145');
  const heats = question(window).getByLabel(/Which heat/);
  await expect(heats.locator('option')).toHaveCount(2);
  await expect(question(window).getByRole('radio')).toHaveCount(0);
  await heats.selectOption({ index: 1 });
  await answer(window, '145');
  await expect(window.getByText('She sails in Heat C1.')).toBeVisible();

  // It was a mistake: she has not raced, so she can be removed, and a boat
  // that has raced cannot.
  await expect(
    window.getByLabel(`Remove boat ${heatA.split(' ')[0]} from event`),
  ).toHaveCount(0);
  await dismissToasts(window);
  await window.getByLabel('Remove boat 145 from event').click();
  await confirm(window, 'Remove boat');
  await expect(window.locator('.sailor-list-count')).toHaveText('8');

  // The round is sailed without her; then she is really there.
  await section(window, 'Scoring');
  expect(await sailsIn(window, 'Heat C1')).not.toContain('145');
  for (const heat of ['Heat B1', 'Heat C1']) {
    // eslint-disable-next-line no-await-in-loop
    await score(window, heat, (await sailsIn(window, heat)).join(' '));
  }
  await section(window, 'Entries');
  await expect(
    window.getByRole('button', { name: 'Add a late boat…' }),
  ).toBeVisible();
  await addLate(window, '145');
  await expect(question(window)).toContainText('missed 1 race (Q1)');
  await expect(question(window)).toContainText('from round 2');
  await question(window)
    .getByLabel(/Other points/)
    .check();
  await question(window).getByLabel('Points', { exact: true }).fill('2,5');
  await answer(window, '145');
  await expect(
    window.getByText(/She gets a heat when you create round 2/),
  ).toBeVisible();

  await section(window, 'Scoring');
  await expect(
    window.getByText(/the app puts her in its smallest heat/),
  ).toBeVisible();
  await window.getByRole('button', { name: /Create round 2/i }).click();
  await confirm(window, 'Create heats');
  await expect(window.getByText('Late entries have a heat')).toBeVisible();
  const told = await window
    .getByText(/CRO 145 is in Heat [ABC]2\./)
    .innerText();
  const hers = told.match(/Heat [ABC]2/)![0];
  expect(await sailsIn(window, hers)).toContain('145');
  await expect(window.getByText(/is not in any heat/)).toBeHidden();
  const sizes = await Promise.all(
    ['Heat A2', 'Heat B2', 'Heat C2'].map(
      async (heat) => (await sailsIn(window, heat)).length,
    ),
  );
  expect(sizes).toEqual([3, 3, 3]);
  for (const heat of ['Heat A2', 'Heat B2', 'Heat C2']) {
    // eslint-disable-next-line no-await-in-loop
    await score(window, heat, (await sailsIn(window, heat)).join(' '));
  }
  const results = await line(window, '145');
  expect(results[2]).toBe('RDG (2.5)');
  expect(results[3]).toMatch(/^[1-3]$/);
  await closeApp(app);
});

test('a boat that sailed the last race but was not on the list', async () => {
  const { app, window } = await launchApp();
  await setUp(window, 3, 1);
  await score(window, 'Heat A1', '101 102 103');
  await score(window, 'Heat A1', '103 102 101');

  // As the question says: undo that race, add her, score it again.
  await card(window, 'Heat A1')
    .getByRole('button', { name: /Undo race 2/ })
    .click();
  await confirm(window, 'Undo race');
  await expect(window.getByText('Race undone')).toBeVisible();
  await addLate(window, '145');
  await expect(question(window)).toContainText('missed 1 race (Q1)');
  await answer(window, '145');
  await section(window, 'Scoring');
  await startScoring(window, 'Heat A1');
  await window.getByRole('button', { name: 'Bring the order back' }).click();
  await expect(window.locator('.finish-item')).toHaveCount(3);
  await typeSails(window, '145');
  await window.getByRole('button', { name: /Submit Scores/i }).click();
  await expect(window.getByText('Race saved')).toBeVisible();
  expect((await line(window, '145')).slice(2)).toEqual(['DNC 5', '4']);
  expect((await line(window, '103')).slice(2)).toEqual(['3', '1']);
  await closeApp(app);
});

test('the heats are published and nothing is scored: she joins one as they are', async () => {
  const { app, window } = await launchApp();
  await setUp(window, 5, 2);
  const [heatA, heatB] = [
    await sailsIn(window, 'Heat A1'),
    await sailsIn(window, 'Heat B1'),
  ];
  await section(window, 'Entries');
  await addSailor(window, { name: 'Late', surname: 'Boat', sail: '145' });
  await section(window, 'Scoring');
  await expect(window.getByText(/Recreate Heats/).first()).toBeVisible();
  await window.getByRole('button', { name: 'Add to heat' }).click();
  await expect(window.getByText(/is not in any heat/)).toBeHidden();
  // The other boats have not moved; she is in the smaller heat.
  expect(await sailsIn(window, 'Heat A1')).toEqual(heatA);
  expect(await sailsIn(window, 'Heat B1')).toEqual([...heatB, '145']);
  await closeApp(app);
});

test('one fleet: a boat that was left without a heat joins it after a race', async () => {
  const { app, window } = await launchApp();
  await setUp(window, 3, 1);
  await section(window, 'Entries');
  await addSailor(window, { name: 'Late', surname: 'Boat', sail: '145' });
  // The notice is not heeded, and race 1 is sailed without her.
  await section(window, 'Scoring');
  await expect(window.getByText(/is not in any heat/)).toBeVisible();
  await score(window, 'Heat A1', '101 102 103');
  await expect(window.getByText(/from the next race on/)).toBeVisible();
  await window.getByRole('button', { name: 'Add to heat' }).click();
  await expect(window.getByText(/is not in any heat/)).toBeHidden();
  await score(window, 'Heat A1', '145 101 102 103');
  expect((await line(window, '145')).slice(2)).toEqual(['DNC 5', '1']);
  await closeApp(app);
});
