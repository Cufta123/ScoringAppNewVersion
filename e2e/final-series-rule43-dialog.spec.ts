import {
  test,
  expect,
  type ElectronApplication,
  type Page,
} from '@playwright/test';
import {
  launchApp,
  closeApp,
  openEvent,
  addSailor,
  createEvent,
  createHeats,
  dismissToasts,
  uniqueName,
} from './helpers';

/**
 * Regression test for the contradictory Final-Series confirmation dialogs.
 *
 * Reported scenario: a 6–7 race qualifying series where a NEW round of heats
 * (e.g. Heat A7/B7) has been created but not yet sailed (0 races in that round).
 *
 * The bug: `getFinalSeriesEligibility` derived `noRacesCompleted` from the
 * latest round's race count only, so it reported "no races completed" while at
 * the same time `rule43Applies` (derived from the scored-race count) reported
 * "6–7 completed races". Starting the Final Series then fired two contradictory
 * prompts back-to-back:
 *
 *   1. "No qualifying races have been completed yet. Boats will be assigned to
 *       fleets based on their initial seeding only."
 *   2. "SHRS 2026-1 Rule 4.3 applies for 6-7 completed qualifying races."
 *
 * This test scores 6 rounds, creates a 7th (unsailed) round, then starts the
 * Final Series and asserts the bogus "no races completed" prompt never appears,
 * while the legitimate Rule 4.3 prompt does.
 */

// Long single flow that drives the real app end-to-end; give it room.
test.setTimeout(240_000);

let app: ElectronApplication;
let window: Page;

const EVENT_NAME = uniqueName('Rule43 Dialog Regression');
const HEAT_GROUPS = 2;
const BOATS = 8;
// Score 6 rounds (lands inside the SHRS 4.3 6–7 window), then create a 7th
// round of heats WITHOUT scoring it (the 0-races-in-the-new-round case).
const SCORED_ROUNDS = 6;

// Score every boat in the named heat (click each sail cell to add it to the
// finish order, then submit). Returns to the heat list when done.
async function scoreHeat(label: string): Promise<void> {
  await dismissToasts(window);
  await window
    .locator(`.heat-column[aria-label="${label}"]`)
    .first()
    .getByRole('button', { name: /^Score (race|this heat)/ })
    .click();
  await expect(
    window.getByRole('button', { name: /Submit Scores/i }),
  ).toBeVisible();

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
    window.locator(`.heat-column[aria-label="${label}"]`),
  ).toBeVisible();
}

// Redistribute the fleet from the current leaderboard, creating the next round
// of qualifying heats. Confirms the dialog and waits for the new round's cards.
async function createNextRoundOfHeats(round: number): Promise<void> {
  await dismissToasts(window);
  await window.getByRole('button', { name: /^Create Round \d+/ }).click();
  await window
    .getByRole('dialog')
    .getByRole('button', { name: 'Create heats' })
    .click();
  await expect(
    window.locator(`.heat-column[aria-label="Heat A${round}"]`),
  ).toBeVisible();
}

test.beforeAll(async () => {
  ({ app, window } = await launchApp());
});

test.afterAll(async () => {
  await closeApp(app);
});

test('an unsailed new round is undone before the Final Series starts (parity R7), never "no races completed"', async () => {
  // ── Set up the event, boats, and the first round of heats ─────────────────
  await createEvent(window, EVENT_NAME);
  await openEvent(window, EVENT_NAME);

  const countries = ['CRO', 'ITA', 'GER', 'FRA', 'ESP', 'GBR', 'USA', 'AUS'];
  /* eslint-disable no-await-in-loop */
  for (let i = 0; i < BOATS; i += 1) {
    await dismissToasts(window);
    await addSailor(window, {
      name: `Sailor${i}`,
      surname: `Crew${i}`,
      sail: String(301 + i),
      country: countries[i],
    });
  }
  /* eslint-enable no-await-in-loop */

  await window.getByRole('button', { name: /Go to Scoring/i }).click();
  await createHeats(window, HEAT_GROUPS);

  // ── Score 6 full rounds (6 completed qualifying races) ────────────────────
  for (let round = 1; round <= SCORED_ROUNDS; round += 1) {
    if (round > 1) {
      // eslint-disable-next-line no-await-in-loop
      await createNextRoundOfHeats(round);
    }
    // eslint-disable-next-line no-await-in-loop
    await scoreHeat(`Heat A${round}`);
    // eslint-disable-next-line no-await-in-loop
    await scoreHeat(`Heat B${round}`);
  }

  // ── Create a 7th round of heats but DO NOT score it (0 races in round 7) ───
  await createNextRoundOfHeats(SCORED_ROUNDS + 1);
  await expect(
    window.locator('.heat-column[aria-label="Heat A7"]'),
  ).toBeVisible();

  // ── Start the Final Series ────────────────────────────────────────────────
  await dismissToasts(window);
  await window.getByRole('button', { name: /Start Final Series/i }).click();

  // Parity R7: the fleets are split from the races as sailed, so round 7,
  // built but not sailed, is refused in words that say what to do; never
  // the contradictory "no races completed".
  await expect(
    window.getByText(/Round 7 has been created but not sailed/i),
  ).toBeVisible();
  await expect(window.getByText(/Undo round/).first()).toBeVisible();
  await expect(
    window.getByText(/No qualifying races have been completed yet/i),
  ).toHaveCount(0);

  // Take round 7 back, as the message says, and start again.
  await dismissToasts(window);
  await window.getByRole('button', { name: /^Undo round$/ }).click();
  await window
    .getByRole('dialog')
    .getByRole('button', { name: 'Undo redistribution' })
    .click();
  await expect(
    window.locator('.heat-column[aria-label="Heat A7"]'),
  ).toHaveCount(0);
  await dismissToasts(window);
  await window.getByRole('button', { name: /Start Final Series/i }).click();

  // Next is the recovery-snapshot offer — skip it.
  await expect(
    window.getByRole('heading', { name: /Save recovery backup/i }),
  ).toBeVisible();
  await window
    .getByRole('dialog')
    .getByRole('button', { name: 'Skip backup' })
    .click();

  // The legitimate Rule 4.3 prompt must still be offered (6 completed races is
  // inside its 6–7 window).
  await expect(
    window.getByRole('heading', { name: /Rule 4\.3/i }),
  ).toBeVisible();

  // And it must never be accompanied by the contradictory "no races" copy.
  await expect(
    window.getByText(/No qualifying races have been completed yet/i),
  ).toHaveCount(0);
});
