import { test, expect } from '@playwright/test';
import {
  launchApp,
  openEvent,
  addSailor,
  createHeats,
  dismissToasts,
  uniqueName,
  openCreateForm,
} from './helpers';

test.setTimeout(180000);

test('full advanced-settings -> 7 rounds -> final series', async () => {
  const { app, window } = await launchApp();
  const pageErrors: string[] = [];
  window.on('pageerror', (e) => pageErrors.push(e.message));

  async function scoreHeat(label: string) {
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
    const n = await sailCells.count();
    for (let i = 0; i < n; i++) await sailCells.nth(i).click();
    await window.getByRole('button', { name: /Submit Scores/i }).click();
    await expect(
      window.locator(`.heat-column[aria-label="${label}"]`),
    ).toBeVisible();
  }

  // ── advanced event ──
  const name = uniqueName('Big SHRS');
  await openCreateForm(window);
  await window.getByLabel('Event Name').fill(name);
  await window.getByLabel('Location').fill('Rules Bay');
  await window.getByLabel('Start Date').fill('2026-06-01');
  await window.getByLabel('End Date').fill('2026-06-10');
  await window.getByLabel(/Advanced SHRS options/i).check();
  await window
    .getByLabel('Qualifying Assignment Mode')
    .selectOption('pre-assigned');
  await window
    .getByLabel('Final fleets over 20 boats')
    .selectOption('confirm-allow-oversize');
  await window.getByLabel('Qualifying Discards').selectOption('custom');
  await window.getByPlaceholder('e.g. 4,8,16,24').fill('3,6,9');
  await window.getByRole('button', { name: /Create Event/i }).click();
  await expect(window.getByText(name)).toBeVisible();

  await openEvent(window, name);
  const countries = ['CRO', 'ITA', 'GER', 'FRA', 'ESP', 'GBR', 'USA', 'AUS'];
  for (let i = 0; i < 8; i++) {
    await dismissToasts(window);
    await addSailor(window, {
      name: `S${i}`,
      surname: `L${i}`,
      sail: String(201 + i),
      country: countries[i],
    });
  }
  await window.getByRole('button', { name: /Go to Scoring/i }).click();
  await createHeats(window, 2);

  for (let r = 1; r <= 7; r++) {
    if (r > 1) {
      await dismissToasts(window);
      await window.getByRole('button', { name: /^Create Round \d+/ }).click();
      await window
        .getByRole('dialog')
        .getByRole('button', { name: 'Create heats' })
        .click();
      await expect(
        window.locator(`.heat-column[aria-label="Heat A${r}"]`),
      ).toBeVisible();
    }
    await scoreHeat(`Heat A${r}`);
    await scoreHeat(`Heat B${r}`);
  }

  // ── verify custom discard profile correlates on the leaderboard ──
  await dismissToasts(window);
  await window
    .getByRole('navigation', { name: 'Event sections' })
    .getByRole('button', { name: 'Entries' })
    .click();
  await window
    .getByRole('navigation', { name: 'Event sections' })
    .getByRole('button', { name: 'Leaderboard' })
    .click();
  await expect(window.getByText('Q7')).toBeVisible();
  const firstRow = window.locator('.leaderboard tbody tr').first();
  const excluded = firstRow.getByText(/^\(\d+(\.\d+)?\)$/);
  // Discards 3,6,9: seven races sailed, so two are excluded.
  await expect(excluded).toHaveCount(2);

  // back to scoring to start the final series
  await window
    .getByRole('navigation', { name: 'Event sections' })
    .getByRole('button', { name: 'Entries' })
    .click();
  await window.getByRole('button', { name: /Go to Scoring/i }).click();

  // ── start final series: snapshot prompt -> 4.3 prompt -> confirm ──
  await dismissToasts(window);
  await window.getByRole('button', { name: /Start Final Series/i }).click();
  await expect(
    window.getByRole('heading', { name: /Save recovery backup/i }),
  ).toBeVisible();
  await window
    .getByRole('dialog')
    .getByRole('button', { name: 'Skip backup' })
    .click();
  await expect(
    window.getByRole('heading', { name: /Rule 4\.3/i }),
  ).toBeVisible();
  await window.getByRole('button', { name: /Apply Rule 4\.3/i }).click();
  await expect(
    window.getByRole('dialog').getByText(/final fleet/i),
  ).toBeVisible();
  await window
    .getByRole('button', { name: /Yes, Start Final Series/i })
    .click();

  await expect(
    window.locator('.heat-column', { hasText: 'Gold' }),
  ).toBeVisible();
  await expect(
    window.locator('.heat-column', { hasText: 'Silver' }),
  ).toBeVisible();
  expect(pageErrors).toEqual([]);
  await app.close();
});
