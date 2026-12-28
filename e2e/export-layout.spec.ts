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
  launchApp,
  closeApp,
  createEvent,
  openEvent,
  uniqueName,
} from './helpers';

/**
 * The layout of the results sheet, measured in the export dialog's preview:
 * the same HTML and CSS the PDF is printed from.
 */
test.describe.configure({ mode: 'serial' });

let app: ElectronApplication;
let window: Page;

const sheet = () => window.frameLocator('iframe[title="Document preview"]');

test.beforeAll(async () => {
  ({ app, window } = await launchApp());
  const name = uniqueName('Layout E2E');
  await createEvent(window, name);
  // Six boats in two heats, a race each with a DNF, then the final fleets.
  await window.evaluate(async (eventName) => {
    const api = (window as any).electron.sqlite;
    const events = await api.eventDB.readAllEvents();
    const { event_id: id } = events.find(
      (event: any) => event.event_name === eventName,
    );

    for (let i = 1; i <= 6; i += 1) {
      await api.sailorDB.enterSailorInEvent(
        {
          name: 'Ana',
          surname: `Horvat ${i}`,
          birthday: '1970-05-05',
          clubName: 'JK Test',
          country: 'CRO',
          sailNumber: String(i),
          model: i === 1 ? 'Kantun S Evolution 2026' : 'IOM',
          categoryId: 4,
        },
        id,
      );
    }
    await api.heatRaceDB.createInitialHeatsAtomic(id, 2);
    const score = async (only: (heatName: string) => boolean) => {
      const heats = await api.heatRaceDB.readAllHeats(id);
      for (const heat of heats.filter((h: any) => only(h.heat_name))) {
        const boats = await api.heatRaceDB.readBoatsByHeat(heat.heat_id);
        await api.heatRaceDB.submitHeatRaceScoresAtomic({
          heat_id: heat.heat_id,
          placeNumbers: boats.map((boat: any, i: number) => ({
            boatNumber: boat.sail_number,
            place: i + 1,
            status: i === boats.length - 1 ? 'DNF' : 'FINISHED',
          })),
        });
      }
    };
    await score(() => true);
    await api.heatRaceDB.startFinalSeriesAtomic(id);
    await score((heatName) => heatName.startsWith('Final'));
  }, name);
  await window.reload();
  await openEvent(window, name);
  await window.getByRole('button', { name: 'Leaderboard' }).click();
  await window.getByRole('button', { name: 'Export…', exact: true }).click();
  await expect(sheet().locator('table.results').first()).toBeVisible();
});

test.afterAll(async () => {
  await closeApp(app);
});

test('every meaning in the Croatian legend starts at the same place', async () => {
  await window.getByLabel('Language of the document').selectOption('hr');
  await expect(sheet().locator('.legend h3')).toHaveText('Legenda');
  const gaps = await sheet()
    .locator('.legend li')
    .evaluateAll((items) =>
      items.map((li) => {
        const text = li.lastChild as Text;
        const range = li.ownerDocument.createRange();
        range.setStart(text, text.data.search(/\S/));
        range.setEnd(text, text.data.length);
        const start = range.getClientRects()[0].left;
        return Math.round(start - li.getBoundingClientRect().left);
      }),
    );
  expect(gaps.length).toBeGreaterThan(2);
  expect(new Set(gaps).size).toBe(1);
});

test('a fleet table is exactly as wide as the band above it', async () => {
  const edges = await sheet()
    .locator('section.fleet')
    .evaluateAll((fleets) =>
      fleets.map((fleet) => {
        const band = fleet.querySelector('.band')!.getBoundingClientRect();
        const cells = [...fleet.querySelectorAll('tbody tr:first-child td')];
        const first = cells[0].getBoundingClientRect();
        const last = cells[cells.length - 1].getBoundingClientRect();
        return {
          left: Math.round(first.left - band.left),
          right: Math.round(last.right - band.right),
        };
      }),
    );
  expect(edges).toEqual([
    { left: 0, right: 0 },
    { left: 0, right: 0 },
  ]);
});

test('a long boat type is shown whole', async () => {
  const cell = sheet().locator('td.type', { hasText: 'Kantun' }).first();
  const { needed, wide } = await cell.evaluate((td) => ({
    needed: td.scrollWidth,
    wide: td.clientWidth,
  }));
  expect(needed).toBeLessThanOrEqual(wide);
});

test('a score with points is shown whole in a narrow race column', async () => {
  const cut = await sheet()
    .locator('table.results')
    .first()
    .evaluate((table) => {
      // As narrow as the columns of a sheet of sixteen races, which never has
      // the large letters of a short one.
      table.classList.remove('large');
      (table as HTMLElement).style.fontSize = '';
      const cells = [
        ...table.querySelectorAll<HTMLElement>('tbody tr:first-child td.r'),
      ];
      const cols = [...table.querySelectorAll<HTMLElement>('col')];
      cols[cols.length - cells.length].style.width = '10.5mm';
      return ['12 (12.5)', '(12 (12.5))', 'RDG (12.5)', '(ZFP 14.4)'].filter(
        (text) => {
          cells[0].textContent = text;
          return cells[0].scrollWidth > cells[0].clientWidth;
        },
      );
    });
  expect(cut).toEqual([]);
});

test('the Excel file is saved, its library loaded with the first one', async () => {
  const file = path.join(
    fs.mkdtempSync(path.join(os.tmpdir(), 'iom-e2e-xlsx-')),
    'results.xlsx',
  );
  // The system's save dialog, answered with this file.
  await app.evaluate(({ dialog }, filePath) => {
    dialog.showSaveDialog = async () => ({ canceled: false, filePath });
  }, file);
  await window.getByRole('button', { name: 'Save as Excel' }).click();
  await expect(window.getByText('Saved results.xlsx')).toBeVisible();
  // An .xlsx is a zip: it starts with "PK".
  expect(fs.readFileSync(file).subarray(0, 2).toString()).toBe('PK');
});
