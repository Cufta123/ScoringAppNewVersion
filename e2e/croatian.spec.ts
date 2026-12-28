/**
 * The app in Croatian, walked through screen by screen: no English may be left
 * on any of them. A text the dictionary does not have is found here, wherever
 * it was put together. CROATIAN_SHOTS=<folder> keeps a picture of each screen
 * (CROATIAN_SIZE=771x540).
 */
import fs from 'fs';
import path from 'path';
import { test, expect, type Locator, type Page } from '@playwright/test';
import { launchApp, closeApp, type LaunchedApp } from './helpers';

const SHOTS = process.env.CROATIAN_SHOTS;

/** Words no Croatian text has; those that are Croatian too are not here. */
const ENGLISH =
  /(?<![\p{L}-])(e\.g|the|is|are|was|were|this|that|with|from|for|has|have|cannot|could|not|and|of|it|her|she|you|your|boats?|races?|rounds?|scored?|scores|scoring|events?|results?|by|or|undo|undone|changed?|changes|removed?|add|added|edit|save|saved|close|open|opened|delete|deleted|show|hide|place|points?|name|surname|sailors?|entries|entry|entered|leaderboard|history|help|print|finish|finished|started|starts|end|language|page|press|choose|select|next|back|cancel|create|created|new|all|last|first|out|sail|number|country|birthday|heat \d+|fleets?|overall|qualifying|loading|search|find|copy|file|today|yesterday|today)(?![\p{L}-])/giu;

/** What is English there on purpose: names, and what the files are called. */
const ALLOWED =
  /IOM Regatta Manager|Simple Heat Racing System|Racing Rules of Sailing|English|e-mail|\.[a-z]{3,4}\b/g;

async function englishOn(page: Page): Promise<string[]> {
  const texts = await page.evaluate(() => {
    const found = new Set<string>();
    const isShown = (element: Element) => {
      const box = element.getBoundingClientRect();
      const style = getComputedStyle(element);
      return box.width > 0 && style.visibility !== 'hidden';
    };
    document.querySelectorAll('body *').forEach((element) => {
      if (element.closest('[lang="en"], script, style, iframe')) return;
      if (!isShown(element) && element.tagName !== 'OPTION') return;
      element.childNodes.forEach((node) => {
        if (node.nodeType === Node.TEXT_NODE && node.textContent?.trim()) {
          found.add(node.textContent.trim().replace(/\s+/g, ' '));
        }
      });
      ['aria-label', 'title', 'placeholder', 'alt'].forEach((name) => {
        const value = element.getAttribute(name);
        if (value) found.add(`${name}: ${value}`);
      });
    });
    return [...found];
  });
  return texts.filter((text) => {
    // Andorra
    if (text === 'AND') return false;
    const words = text
      .replace(/^(aria-label|title|placeholder|alt): /, '')
      .replace(ALLOWED, '');
    return words.match(ENGLISH) !== null;
  });
}

/** What was left in English, by the screen it was on. */
function lookout({ app, window }: LaunchedApp) {
  // A name that is not there is found out soon.
  window.setDefaultTimeout(8_000);
  const left: Record<string, string[]> = {};
  const known = new Set<string>();
  let shot = 0;
  return {
    left,
    look: async (screen: string) => {
      await window.waitForTimeout(150);
      const found = (await englishOn(window)).filter(
        (text) => !known.has(text),
      );
      found.forEach((text) => known.add(text));
      if (found.length > 0) left[screen] = [...(left[screen] ?? []), ...found];
      if (!SHOTS) return;
      fs.mkdirSync(SHOTS, { recursive: true });
      shot += 1;
      const file = `${test.info().title.slice(0, 8)}-${String(shot).padStart(2, '0')}-${screen}.png`;
      await window.waitForTimeout(250);
      await window.screenshot({ path: path.join(SHOTS, file) });
    },
    resize: async () => {
      const [wide, high] = (process.env.CROATIAN_SIZE ?? '')
        .split('x')
        .map(Number);
      if (!high) return;
      await app.evaluate(
        ({ BrowserWindow }, size) =>
          BrowserWindow.getAllWindows()[0].setContentSize(size[0], size[1]),
        [wide, high],
      );
    },
  };
}

const press = (within: Page | Locator, name: string | RegExp) =>
  within.getByRole('button', { name, exact: true }).first().click();

for (const lesson of ['Prvi koraci', 'Dva heata i finale']) {
  test(`${lesson}: the practice is all in Croatian`, async () => {
    test.setTimeout(150_000);
    const launched = await launchApp({}, { language: 'hr' });
    const { app, window } = launched;
    const { look, left, resize } = lookout(launched);
    try {
      await resize();
      await press(window, 'Pomoć');
      await look('help');
      await window.getByRole('menuitem', { name: /^Vježba/ }).click();
      await look('lessons');
      await press(window, lesson);
      const bar = window.getByRole('region', { name: 'Vježba' });
      const step = bar.locator('.tutorial-place > span').nth(1);
      await expect(step).toHaveText(/^Korak 1 od \d+$/);
      const count = Number((await step.textContent())!.match(/\d+$/)![0]);
      for (let number = 1; number <= count; number += 1) {
        await expect(step).toHaveText(`Korak ${number} od ${count}`, {
          timeout: 15_000,
        });
        await expect(window.locator('.tutorial-spotlight')).toBeVisible();
        await look(`step-${number}`);
        if (number < count) {
          await bar
            .getByRole('button', { name: /^(Dalje|Napravi umjesto mene)$/ })
            .click();
        }
      }
      expect(left).toEqual({});
    } finally {
      await closeApp(app);
    }
  });
}

/** A list of sailors as a file, for the import. */
const asFile = (lines: string[]) => ({
  name: 'prijave.csv',
  mimeType: 'text/csv',
  buffer: Buffer.from(lines.join('\n')),
});
const sailors = (count: number) => [
  'Ime,Prezime,Država,Broj jedra,Klub',
  ...Array.from(
    { length: count },
    (_, i) => `Ime${i + 1},Prezime${i + 1},CRO,${i + 1},JK Galeb`,
  ),
];

test('Every other window is in Croatian too', async () => {
  test.setTimeout(150_000);
  const launched = await launchApp({}, { language: 'hr' });
  const { app, window } = launched;
  const { look, left, resize } = lookout(launched);
  const help = async (item: RegExp) => {
    await press(window, 'Pomoć');
    await window.getByRole('menuitem', { name: item }).click();
  };
  const done = () => press(window.getByRole('dialog').last(), 'Zatvori');
  try {
    await resize();
    await look('first-page');
    // The system's own menu is redrawn in the same language.
    const menu = await app.evaluate(({ Menu }) =>
      Menu.getApplicationMenu()!.items.map(({ label }) => label),
    );
    expect(menu).toContain('Pomoć');

    await window.getByLabel('Naziv natjecanja').fill('Kup Kvarnera');
    await look('new-event');
    await window.getByText('Napredne postavke SHRS-a').click();
    await look('advanced');
    await window.getByLabel('Mjesto').fill('Rijeka');
    const days = window.locator('input[type="date"]');
    await days.nth(0).fill('2026-06-10');
    await days.nth(1).fill('2026-06-08');
    await press(window, 'Napravi natjecanje');
    await look('wrong-dates');
    await days.nth(1).fill('2026-06-12');
    await press(window, 'Napravi natjecanje');
    await window.getByText('Kup Kvarnera').click();
    await look('entries-empty');

    await press(window, 'Dodaj jedriličara');
    await look('entry-missing');
    await press(window, 'Excel ili CSV');
    await look('import');
    const wrong = [
      ...sailors(24),
      'Ana,Anić,Hrvatska,CRO 77,JK Val',
      ',,,,JK Val',
    ];
    const file = window.locator('input[type="file"]').first();
    await file.setInputFiles(asFile(wrong));
    await look('import-problems');
    await file.setInputFiles(asFile(sailors(24)));
    await look('import-preview');
    await press(window, /^Uvezi 24/);
    await look('entries');
    await press(window, 'Poznati brodovi');
    await look('boats-on-file');

    await press(window, 'Bodovanje');
    await look('scoring-empty');
    await press(window, 'Napravi heatove');
    await look('heats');
    await press(window, 'Ispis heatova…');
    await look('export-heats');
    await done();
    await press(window, 'Upiši Heat A1');
    await window.locator('.finish-add-row input').fill('1 999 2');
    await window.keyboard.press('Enter');
    await look('scoring-unknown');
    await press(window, 'Spremi rezultate');
    await look('scoring-missing');

    await press(window, /^Poništi \/ Povijest$/);
    await look('history');
    await press(window, 'Datoteka natjecanja');
    await look('backup-file');
    await done();

    await help(/^Kratke upute/);
    await look('quick-guide');
    await done();
    await help(/^Kopija na USB stick/);
    await look('usb');
    await done();
    await help(/^Prijavi problem/);
    await press(window.getByRole('dialog').last(), 'Pošalji prijavu');
    await look('report');
    await press(window.getByRole('dialog').last(), 'Odustani');
    await help(/^Priručnik/);
    await look('manual');
    const dialog = window.getByRole('dialog').last();
    const next = dialog.getByRole('button', { name: /^Sljedeće:/ });
    while (await next.isVisible()) {
      await next.click();
      await look('manual');
    }
    await press(dialog, 'Ispiši…');
    await look('manual-print');
    await done();
    await done();

    // And back: the same page, at once in English.
    await press(window, 'Pomoć');
    await window.getByRole('menuitemradio', { name: 'English' }).click();
    await expect(
      window.getByRole('button', { name: 'Submit scores' }),
    ).toBeVisible();
    expect(left).toEqual({});
  } finally {
    await closeApp(app);
  }
});

test('Results: every window of them is in Croatian', async () => {
  test.setTimeout(150_000);
  const launched = await launchApp({}, { language: 'hr' });
  const { app, window } = launched;
  const { look, left, resize } = lookout(launched);
  const dialog = () => window.getByRole('dialog').last();
  try {
    await resize();
    await window.getByLabel('Naziv natjecanja').fill('Kup Kvarnera');
    await window.getByLabel('Mjesto').fill('Rijeka');
    const days = window.locator('input[type="date"]');
    await days.nth(0).fill('2026-06-10');
    await days.nth(1).fill('2026-06-12');
    await press(window, 'Napravi natjecanje');
    await window.getByText('Kup Kvarnera').click();
    await press(window, 'Excel ili CSV');
    await window
      .locator('input[type="file"]')
      .first()
      .setInputFiles(asFile(sailors(5)));
    await press(window, /^Uvezi 5/);
    await expect(window.getByText('Prezime5').first()).toBeVisible();
    await press(window, 'Poredak');
    await look('leaderboard-empty');
    await press(window, 'Bodovanje');
    await press(window, 'Napravi heatove');
    for (const order of ['1 2 3 4 5', '2 1 3 5 4']) {
      await press(window, /^Upiši Heat A1/);
      await window.locator('.finish-add-row input').fill(order);
      await window.keyboard.press('Enter');
      await press(window, 'Spremi rezultate');
      await expect(window.locator('.scoring-layout')).toHaveCount(0);
    }
    await look('race-saved');
    await window.getByRole('button', { name: 'Poništi 2. utrku' }).click();
    await look('undo-race');
    await press(dialog(), 'Odustani');

    // A boat that comes late.
    await press(window, 'Prijave');
    await look('entries-racing');
    await press(window, 'Dodaj brod koji kasni…');
    await window.locator('#sf-name').fill('Ana');
    await window.locator('#sf-surname').fill('Kasnić');
    await window.locator('#sf-club').fill('JK Val');
    await window.locator('#sf-sail').fill('88');
    await window.locator('#sf-country').selectOption('SLO');
    await window.locator('#sf-subgroup').selectOption('GM');
    await press(window, 'Dodaj jedriličara');
    await look('late-question');
    await press(dialog(), /^Dodaj SLO 88/);
    await look('late-added');

    await press(window, 'Poredak');
    await window.locator('.score-explain-btn').first().click();
    await look('explanation');
    await press(dialog(), 'Zatvori');
    await press(window, 'Usporedi');
    await look('compare-start');
    const rows = window.locator('.lb-table tbody tr');
    await rows.nth(0).click();
    await rows.nth(1).click();
    await look('compare');
    await press(window, 'Zatvori usporedbu');

    await press(window, 'Ispravi rezultate');
    await look('edit');
    const places = window.locator('.lb-table input');
    await places.first().fill('77');
    await places.first().press('Tab');
    await look('edit-wrong');
    await press(window, 'Spremi promjene');
    await look('edit-refused');
    await places.first().fill('2');
    await places.first().press('Tab');
    const code = window.locator('.race-cell-status').nth(3);
    await code.selectOption('RDG2');
    await look('rdg2');
    await press(dialog(), 'Odustani');
    await code.selectOption('DSQ');
    await look('edit-changes');
    await press(window, 'Bodovanje');
    await look('leave-question');
    await press(dialog(), 'Nastavi uređivati').catch(() =>
      press(dialog(), 'Odustani'),
    );
    await press(window, 'Spremi promjene');
    await look('edit-saved');
    await press(window, 'Ispis…');
    await look('export-results');
    await press(dialog(), 'Zatvori');

    await press(window, 'Poništi / Povijest');
    const details = dialog().getByRole('button', { name: /^Pojedinosti/ });
    if (await details.first().isVisible()) await details.first().click();
    await look('history');
    await dialog().getByRole('button', { name: 'Vrati ovamo' }).last().click();
    await look('go-back-question');
    await press(dialog(), 'Da, vrati');
    await look('went-back');
    await press(dialog(), 'Zatvori');

    await press(window, 'Na početnu stranicu');
    await look('events');
    await window
      .getByRole('button', { name: /^Uredi/ })
      .first()
      .click();
    await look('event-edit');
    await press(window, 'Odustani');
    await window
      .getByRole('button', { name: /^Obriši/ })
      .first()
      .click();
    await look('delete-question');
    await press(dialog(), 'Obriši');
    await look('deleted');
    await window.getByText(/^Obrisana natjecanja/).click();
    await look('deleted-events');
    expect(left).toEqual({});
  } finally {
    await closeApp(app);
  }
});
