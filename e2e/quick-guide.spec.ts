import fs from 'fs';
import os from 'os';
import path from 'path';
import { test, expect } from '@playwright/test';
import { launchApp, closeApp } from './helpers';

/** A4 between the printed margins, at 96 dpi. */
const PAGE_PX = ((297 - 12 - 17) / 25.4) * 96;

test('the quick guide opens from Help and is one page in both languages', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'iom-guide-'));
  const { app, window } = await launchApp();
  try {
    // The system's save dialog, answered with the name it offers.
    await app.evaluate(({ dialog }, folder) => {
      dialog.showSaveDialog = async (...args: any[]) => {
        const { defaultPath } = args[args.length - 1];
        const name = defaultPath.split(/[\\/]/).pop();
        return { canceled: false, filePath: `${folder}/${name}` };
      };
    }, dir);
    await window.getByRole('button', { name: 'Help' }).click();
    await window
      .getByRole('menuitem', { name: /Quick guide to print/ })
      .click();
    const sheet = window.frameLocator('iframe[title="Document preview"]');

    for (const [language, title, file] of [
      ['hr', 'Kratke upute', 'IOM_Regatta_Manager_Kratke_upute.pdf'],
      ['en', 'Quick guide', 'IOM_Regatta_Manager_Quick_guide.pdf'],
    ]) {
      await window.getByLabel('Language of the guide').selectOption(language);
      await expect(sheet.getByRole('heading', { level: 1 })).toHaveText(title);
      // Room to spare, for a computer with wider letters (Linux: 946 px).
      const height = await sheet.locator('body').evaluate((body) => {
        const { top } = body.firstElementChild!.getBoundingClientRect();
        return body.lastElementChild!.getBoundingClientRect().bottom - top;
      });
      expect(height).toBeLessThan(PAGE_PX * 0.95);

      await window.getByRole('button', { name: 'Save as PDF' }).click();
      await expect(window.getByText(`Saved ${file}`)).toBeVisible();
      const pdf = fs.readFileSync(path.join(dir, file), 'latin1');
      expect(pdf.match(/\/Type\s*\/Page\b/g)).toHaveLength(1);
    }
  } finally {
    await closeApp(app);
    if (process.env.KEEP_GUIDE) {
      fs.cpSync(dir, process.env.KEEP_GUIDE, { recursive: true });
    }
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
