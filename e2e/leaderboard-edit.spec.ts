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
  addSailor,
  createHeats,
  dismissToasts,
  answerConfirm,
  uniqueName,
} from './helpers';

/**
 * Full coverage of the editable leaderboard.
 *
 * Setup: a single-fleet event (1 heat, 4 boats), scored for 3 races with a
 * fixed finish order (101 < 102 < 103 < 104 every race). With < 4 races there
 * are no discards, so the qualifying totals are simply the summed places:
 *   101 → 3, 102 → 6, 103 → 9, 104 → 12.
 *
 * The tests then exercise the edit workflow end to end:
 *  - read-mode baseline ranks/scores;
 *  - entering edit mode reveals the per-race inputs/selects;
 *  - a penalty edit updates the live preview and is reverted by Cancel/Discard;
 *  - a numeric edit + a penalty edit persist through Save and recompute;
 *  - leaving the page with unsaved edits is guarded.
 *
 * Shared event, serial execution. Only the "Save" test persists changes.
 */
test.describe.configure({ mode: 'serial' });

let app: ElectronApplication;
let window: Page;

const EVENT_NAME = uniqueName('Leaderboard Edit E2E');

// Score a heat with the boats clicked in ascending sail order (101..104), so
// each boat's place equals its rank in every race. Returns to the heat list.
async function scoreHeatInOrder(): Promise<void> {
  await dismissToasts(window);
  await window
    .locator('.heat-column[aria-label="Heat A1"]')
    .first()
    .getByRole('button', { name: /^Score (race|this heat)/ })
    .click();
  await expect(
    window.getByRole('button', { name: /Submit Scores/i }),
  ).toBeVisible();

  // The left table lists boats in roster order (101..104); click top to bottom.
  const sailCells = window.locator(
    '.scoring-table tbody tr .scoring-sail-cell',
  );
  const count = await sailCells.count();
  for (let i = 0; i < count; i += 1) {
    // eslint-disable-next-line no-await-in-loop
    await sailCells.nth(i).click();
  }
  await window.getByRole('button', { name: /Submit Scores/i }).click();
  await expect(
    window.locator('.heat-column[aria-label="Heat A1"]'),
  ).toBeVisible();
}

// Return to the event page from wherever we are (scoring page, leaderboard
// page, or the landing page), then open the leaderboard from there.
async function openLeaderboard(): Promise<void> {
  await dismissToasts(window);
  // Inside the event the navbar has the sections; on the landing page,
  // open the event first.
  const sections = window.getByRole('navigation', { name: 'Event sections' });
  if (!(await sections.count())) {
    await window.getByText(EVENT_NAME).first().click();
  }
  await expect(
    window
      .getByRole('navigation', { name: 'Event sections' })
      .getByRole('button', { name: 'Leaderboard' }),
  ).toBeVisible();
  await window
    .getByRole('navigation', { name: 'Event sections' })
    .getByRole('button', { name: 'Leaderboard' })
    .click();
  await expect(window.getByText(/Qualifying Series/i)).toBeVisible();
}

// The Net column of a boat's row (points after exclusions), found by column
// rather than position: the Type column only shows with mixed models.
function netCell(rowName: RegExp) {
  return window
    .getByRole('row', { name: rowName })
    .locator('td[data-col="net"]');
}

test.beforeAll(async () => {
  ({ app, window } = await launchApp());

  await createEvent(window, EVENT_NAME);
  await openEvent(window, EVENT_NAME);

  await addSailor(window, { name: 'Alice', surname: 'Skipper', sail: '101' });
  await addSailor(window, { name: 'Bob', surname: 'Helm', sail: '102' });
  await addSailor(window, { name: 'Cara', surname: 'Crew', sail: '103' });
  await addSailor(window, { name: 'Dan', surname: 'Bow', sail: '104' });

  await window.getByRole('button', { name: /Go to Scoring/i }).click();
  await createHeats(window, 1);

  // Three identical-order races ⇒ deterministic, discard-free totals.
  await scoreHeatInOrder();
  await scoreHeatInOrder();
  await scoreHeatInOrder();
});

test.afterAll(async () => {
  await closeApp(app);
});

test('read-mode leaderboard shows the expected ranks and net totals', async () => {
  await openLeaderboard();

  // Alice is first with three 1st places (net 3); Dan last with three 4ths (12).
  const aliceRow = window.getByRole('row', { name: /Alice/ });
  await expect(aliceRow.getByLabel('Race cell: 1')).toHaveCount(3);
  await expect(netCell(/Alice/)).toHaveText('3');
  await expect(netCell(/Dan/)).toHaveText('12');
});

test('entering edit mode reveals per-race inputs and the save controls', async () => {
  await openLeaderboard();

  // No inputs in read mode.
  await expect(window.getByLabel('Race 1 value')).toHaveCount(0);

  await window.getByRole('button', { name: 'Edit Results' }).click();

  // Edit chrome appears: numeric inputs, status selects, Save + cancel controls.
  await expect(window.getByLabel('Race 1 value').first()).toBeVisible();
  await expect(window.getByLabel('Race 1 status').first()).toBeVisible();
  await expect(
    window.getByRole('button', { name: 'Save Changes' }),
  ).toBeVisible();
  await expect(
    window.getByRole('button', { name: 'Cancel Editing' }),
  ).toBeVisible();

  // Leave cleanly (no changes ⇒ no discard prompt).
  await window.getByRole('button', { name: 'Cancel Editing' }).click();
  await expect(
    window.getByRole('button', { name: 'Edit Results' }),
  ).toBeVisible();
});

test('a penalty edit updates the live total and Cancel discards it', async () => {
  await openLeaderboard();
  await window.getByRole('button', { name: 'Edit Results' }).click();

  // Apply DNS to Cara's first race. Heat has 4 boats ⇒ DNS scores 4+1 = 5, so
  // Cara's live net rises from 9 to 5+3+3 = 11.
  const caraRow = window.getByRole('row', { name: /Cara/ });
  await caraRow.getByLabel('Race 1 status').selectOption('DNS');

  // The race input is disabled for a non-position-keeping penalty.
  await expect(caraRow.getByLabel('Race 1 value')).toBeDisabled();
  // Live preview total reflects the edit immediately (before saving).
  await expect(netCell(/Cara/)).toHaveText('11');

  // Cancel editing ⇒ discard confirmation ⇒ the edit is thrown away.
  await window.getByRole('button', { name: 'Cancel Editing' }).click();
  await expect(
    window.getByRole('heading', { name: /Discard changes/i }),
  ).toBeVisible();
  await answerConfirm(window, 'Discard', { title: /Discard changes/i });

  // Back in read mode, Cara is unchanged: no DNS, net still 9.
  await expect(
    window.getByRole('button', { name: 'Edit Results' }),
  ).toBeVisible();
  await expect(
    window.getByRole('row', { name: /Cara/ }).getByText('DNS'),
  ).toHaveCount(0);
  await expect(netCell(/Cara/)).toHaveText('9');
});

test('two boats that finished together share the points, and can be parted', async () => {
  await openLeaderboard();
  await window.getByRole('button', { name: 'Edit Results' }).click();
  const menu = window
    .getByRole('row', { name: /Cara/ })
    .getByLabel('Race 1 status');

  // 2nd and 3rd level: 2.5 points each (RRS A7), Dan stays 4th.
  await menu.selectOption({ label: 'Level with the boat ahead (dead heat)' });
  await expect(netCell(/Cara/)).toHaveText('8.5');
  await expect(netCell(/Bob/)).toHaveText('6.5');
  await expect(netCell(/Dan/)).toHaveText('12');
  // Both show it.
  await expect(menu.locator('option:checked')).toHaveText('Level');
  await expect(
    window
      .getByRole('row', { name: /Bob/ })
      .getByLabel('Race 1 status')
      .locator('option:checked'),
  ).toHaveText('Level');

  // Parted again: as it was, so there is nothing to discard.
  await menu.selectOption({ label: 'Finish' });
  await expect(netCell(/Cara/)).toHaveText('9');
  await expect(netCell(/Bob/)).toHaveText('6');
  await window.getByRole('button', { name: 'Cancel Editing' }).click();
  await expect(
    window.getByRole('button', { name: 'Edit Results' }),
  ).toBeVisible();
});

test('numeric and penalty edits persist through Save and recompute', async () => {
  await openLeaderboard();
  await window.getByRole('button', { name: 'Edit Results' }).click();

  // Numeric edit on Bob's Race 3. A place past the last boat is refused,
  // not corrected: 9 in a 4-boat race stays in red with the allowed range,
  // changes nothing, and blocks Save until fixed.
  const bobR3 = window
    .getByRole('row', { name: /Bob/ })
    .getByLabel('Race 3 value');
  await bobR3.fill('9');
  await bobR3.blur();
  await expect(bobR3).toHaveValue('9');
  await expect(bobR3).toHaveAttribute('aria-invalid', 'true');
  await expect(
    window.getByRole('row', { name: /Bob/ }).getByRole('alert'),
  ).toHaveText('1–4');
  await expect(netCell(/Bob/)).toHaveText('6');

  // Moved to last place (4): the boats he passes make room — Cara 3rd -> 2nd,
  // Dan 4th -> 3rd, as if the race had been entered so. Bob 2 + 2 + 4 = 8,
  // Cara 3 + 3 + 2 = 8, Dan 4 + 4 + 3 = 11.
  await bobR3.fill('4');
  await bobR3.blur();
  await expect(bobR3).toHaveValue('4');
  await expect(bobR3).not.toHaveAttribute('aria-invalid', 'true');
  await expect(
    window.getByRole('row', { name: /Cara/ }).getByLabel('Race 3 value'),
  ).toHaveValue('2');
  await expect(netCell(/Bob/)).toHaveText('8');
  await expect(netCell(/Dan/)).toHaveText('11');

  // Penalty edit: Cara's Race 1 → DNS. The input disables for a hard penalty,
  // she scores 4 + 1 = 5, and Dan behind her moves up to 3rd (RRS A6.1).
  // Cara 5 + 3 + 2 = 10, Dan 3 + 4 + 3 = 10.
  await window
    .getByRole('row', { name: /Cara/ })
    .getByLabel('Race 1 status')
    .selectOption('DNS');
  await expect(
    window.getByRole('row', { name: /Cara/ }).getByLabel('Race 1 value'),
  ).toBeDisabled();
  await expect(netCell(/Cara/)).toHaveText('10');
  await expect(netCell(/Dan/)).toHaveText('10');

  // Save writes what the screen shows: no duplicate place to ask about.
  await window.getByRole('button', { name: 'Save Changes' }).click();
  await expect(
    window.getByRole('button', { name: 'Edit Results' }),
  ).toBeVisible();
  await expect(window.getByRole('dialog')).toHaveCount(0);

  await expect(
    window.getByRole('row', { name: /Bob/ }).getByLabel('Race cell: 4'),
  ).toHaveCount(1);
  await expect(netCell(/Bob/)).toHaveText('8');
  await expect(
    window.getByRole('row', { name: /Cara/ }).getByLabel('Race cell: DNS'),
  ).toHaveCount(1);
  await expect(netCell(/Cara/)).toHaveText('10');
  await expect(netCell(/Dan/)).toHaveText('10');
});

test('leaving the page with unsaved edits is guarded', async () => {
  await openLeaderboard();
  await window.getByRole('button', { name: 'Edit Results' }).click();

  // Make an unsaved change.
  await window
    .getByRole('row', { name: /Bob/ })
    .getByLabel('Race 3 value')
    .fill('7');

  // Attempt to navigate home ⇒ unsaved-changes guard appears.
  await window.getByRole('button', { name: 'Go to home page' }).click();
  await expect(
    window.getByRole('heading', { name: /Unsaved changes/i }),
  ).toBeVisible();

  // Cancel the navigation ⇒ stay on the leaderboard, still editing.
  await window
    .getByRole('dialog')
    .getByRole('button', { name: 'Cancel' })
    .click();
  await expect(
    window.getByRole('button', { name: 'Save Changes' }),
  ).toBeVisible();

  // Discard the pending edit so the app can close without a beforeunload prompt.
  await window.getByRole('button', { name: 'Cancel Editing' }).click();
  await answerConfirm(window, 'Discard', { title: /Discard changes/i });
  await expect(
    window.getByRole('button', { name: 'Edit Results' }),
  ).toBeVisible();
});
