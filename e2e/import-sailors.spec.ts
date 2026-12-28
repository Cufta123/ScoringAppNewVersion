import fs from 'fs';
import os from 'os';
import path from 'path';
import { test, expect } from '@playwright/test';
import ExcelJS from 'exceljs';
import {
  launchApp,
  closeApp,
  createEvent,
  openEvent,
  uniqueName,
} from './helpers';

test('a club’s own Excel list is imported as it is', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'iom-import-'));
  const file = path.join(dir, 'Prijave.xlsx');
  const book = new ExcelJS.Workbook();
  book
    .addWorksheet('Prijave')
    .addRows([
      ['Prijave za Kup Kvarnera'],
      [],
      ['Rb.', 'Prezime', 'Ime', 'Država', 'Broj jedra', 'Klub'],
      [1, 'Lukšić', 'Ana', 'CRO', 145, 'JK Split'],
      [2, 'Đurić', 'Iva', 'SLO', 146, 'JK Piran'],
    ]);
  await book.xlsx.writeFile(file);

  const { app, window } = await launchApp();
  const name = uniqueName('Import');
  await createEvent(window, name);
  await openEvent(window, name);
  await window
    .getByRole('button', { name: 'Excel or CSV', exact: true })
    .click();
  await expect(
    window.getByRole('button', { name: /Download template/ }),
  ).toBeVisible();
  await window.getByLabel('Choose sailors file').setInputFiles(file);
  await window.getByRole('button', { name: 'Import 2 sailors' }).click();
  await expect(window.getByText('146', { exact: true })).toBeVisible();
  await expect(window.getByText(/Lukšić/).first()).toBeVisible();

  // One made by a website, with a table, a comment and a chart in it.
  await window
    .getByLabel('Choose sailors file')
    .setInputFiles(
      path.join(__dirname, 'fixtures', 'entries-from-a-website.xlsx'),
    );
  await window.getByRole('button', { name: 'Import 2 sailors' }).click();
  await expect(window.getByText('46', { exact: true })).toBeVisible();
  await closeApp(app);
});
