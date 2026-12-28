import { test, expect } from '@playwright/test';
import { launchApp, closeApp, uniqueName } from './helpers';

/** A skipper asks "where am I?": one row out of many, before and after the split. */
test('a boat is found in the entries and in the results', async () => {
  const name = uniqueName('Find');
  const { app, window } = await launchApp();
  await window.evaluate(async (eventName) => {
    const { eventDB, sailorDB, heatRaceDB } = (window as any).electron.sqlite;
    const added = await eventDB.insertEvent(
      eventName,
      'Rijeka',
      '2026-06-01',
      '2026-06-06',
      'progressive',
      'standard',
      'standard',
      'auto-increase',
    );
    const id = Number(added.lastInsertRowid);
    const enter = async (i: number): Promise<void> => {
      if (i === 24) return;
      await sailorDB.enterSailorInEvent(
        {
          name: i === 6 ? 'Ivan' : 'Ana',
          surname: i === 6 ? 'Šarić' : `Horvat${i}`,
          birthday: '',
          clubName: 'JK Split',
          country: 'CRO',
          sailNumber: String(31 + i),
          model: 'IOM',
          categoryId: 4,
        },
        id,
      );
      await enter(i + 1);
    };
    await enter(0);
    const score = async (heats: any[]): Promise<void> => {
      const [heat, ...rest] = heats;
      if (!heat) return;
      const boats = await heatRaceDB.readBoatsByHeat(heat.heat_id);
      await heatRaceDB.submitHeatRaceScoresAtomic({
        event_id: id,
        heat_id: heat.heat_id,
        isFinalSeries: heat.heat_type === 'Final',
        placeNumbers: boats.map((boat: any, i: number) => ({
          boatNumber: boat.sail_number,
          boat_id: boat.boat_id,
          place: i + 1,
          status: 'FINISHED',
        })),
      });
      await score(rest);
    };
    await heatRaceDB.createInitialHeatsAtomic(id, 2);
    await score(await heatRaceDB.readAllHeats(id));
  }, name);
  await window.reload();
  await window.getByRole('button', { name: new RegExp(name) }).click();
  const box = window.getByLabel('Find a boat');
  const rows = window.locator('tbody tr');

  await box.fill('saric');
  await expect(rows).toHaveCount(1);
  await window.getByRole('button', { name: 'Leaderboard' }).click();
  await expect(rows).toHaveCount(24);
  const rowOf = (text: string) => rows.filter({ hasText: text });
  const standing = await rowOf('Šarić').innerText();
  await box.fill('37');
  await expect(rows).toHaveCount(1);
  expect(await rows.innerText()).toBe(standing);
  await box.fill('99');
  await expect(
    window.getByText('All 24 are still in the results.'),
  ).toBeVisible();

  // Two boats to compare: the one picked stays while the other is looked for.
  // (Double-clicked, as many people do: it stays on.)
  // Later than the moment after a page opens, which has a rule of its own.
  await window.waitForTimeout(700);
  await window.getByRole('button', { name: 'Compare' }).dblclick();
  await box.fill('37');
  await rows.click();
  await box.fill('horvat3');
  await rowOf('Horvat3').first().click();
  await expect(rowOf('Šarić')).toHaveCount(1);
  await window.getByRole('button', { name: 'Exit compare' }).click();

  // Every boat is in sight while editing.
  await window.getByRole('button', { name: 'Edit results' }).click();
  await expect(box).toBeHidden();
  await expect(rows).toHaveCount(24);
  await expect(window.getByText('Nothing is changed yet.')).toBeVisible();
  const saric = rowOf('Šarić').getByLabel('Race 1 status');
  await saric.selectOption('DSQ');
  await expect(
    window.getByText(/^Q1: CRO 37 from \d+ to DSQ\. \d+ other results change/),
  ).toBeVisible();
  await saric.selectOption('FINISHED');
  await expect(window.getByText('Nothing is changed yet.')).toBeVisible();
  // Nor does a double click press Compare, which comes to the same spot.
  await window.getByRole('button', { name: 'Cancel editing' }).dblclick();
  await expect(
    window.getByRole('button', { name: 'Edit results' }),
  ).toBeVisible();
  await expect(
    window.getByRole('button', { name: 'Exit compare' }),
  ).toHaveCount(0);

  // The fleets are made, no final race yet: the qualifying places are shown,
  // explained and compared ("why is she in Gold and not me?").
  await window.evaluate(async (eventName) => {
    const { eventDB, heatRaceDB } = (window as any).electron.sqlite;
    const event = (await eventDB.readAllEvents()).find(
      (row: any) => row.event_name === eventName,
    );
    await heatRaceDB.startFinalSeriesAtomic(event.event_id);
  }, name);
  await window.reload();
  await expect(window.getByText('No final race is scored yet.')).toBeVisible();
  await rows.nth(2).getByRole('button').first().click();
  await expect(window.getByRole('dialog')).toContainText('place 3');
  await window.getByRole('dialog').getByRole('button').last().click();
  await window.getByRole('button', { name: 'Compare' }).click();
  await rows.nth(0).click();
  await rows.nth(2).click();
  // The answer is under 24 rows, and comes into sight by itself.
  const answer = window.getByText(/^Status: (NOT )?TIED/);
  await expect(answer).toBeInViewport({ ratio: 1 });

  // The button at the foot of a long card opens the scoring view at its top.
  await window.getByRole('button', { name: 'Scoring', exact: true }).click();
  await window
    .locator('.heat-column[aria-label="Final Silver"]')
    .getByRole('button', { name: /^Score/ })
    .click();
  await expect(
    window.getByRole('button', { name: 'Back to heats' }),
  ).toBeInViewport({ ratio: 1 });
  await expect(window.getByLabel('Add sail numbers manually')).toBeFocused();
  await window.getByRole('button', { name: 'Leaderboard' }).click();

  // In the final fleets: hers only.
  await window.evaluate(async (eventName) => {
    const { eventDB, heatRaceDB } = (window as any).electron.sqlite;
    const event = (await eventDB.readAllEvents()).find(
      (row: any) => row.event_name === eventName,
    );
    const heats = await heatRaceDB.readAllHeats(event.event_id);
    const gold = heats.find((heat: any) => /Gold/.test(heat.heat_name));
    const boats = await heatRaceDB.readBoatsByHeat(gold.heat_id);
    await heatRaceDB.submitHeatRaceScoresAtomic({
      event_id: event.event_id,
      heat_id: gold.heat_id,
      isFinalSeries: true,
      placeNumbers: boats.map((boat: any, i: number) => ({
        boatNumber: boat.sail_number,
        boat_id: boat.boat_id,
        place: i + 1,
        status: 'FINISHED',
      })),
    });
  }, name);
  await window.reload();
  const fleets = window.getByRole('heading', { name: /^(Gold|Silver) Fleet$/ });
  await expect(fleets).toHaveCount(2);
  await window.getByRole('button', { name: 'Compare' }).click();
  await expect(
    window.getByText('Click two boats of the same fleet to compare them.'),
  ).toBeVisible();
  await rows.nth(0).click();
  await rows.nth(1).click();
  await expect(answer).toBeInViewport({ ratio: 1 });
  await window.getByRole('button', { name: 'Exit compare' }).click();
  await box.fill('saric');
  await expect(rows).toHaveCount(1);
  await expect(fleets).toHaveCount(1);
  await closeApp(app);
});
