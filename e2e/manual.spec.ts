/**
 * The pictures of the user manual, taken from the app itself. Each run walks
 * the whole way, so a button the manual points at and the app has no more is
 * noticed. `MANUAL_PICTURES=1` writes them anew (after a change of the look):
 * manual/pictures/<language>/*.webp, and <language>.ts beside them, where the
 * numbers go.
 */
import fs from 'fs';
import os from 'os';
import path from 'path';
import {
  test,
  expect,
  type ElectronApplication,
  type Locator,
  type Page,
} from '@playwright/test';
import { nameOnScreen as named } from '../src/shared/i18n';
import {
  APP_LANGUAGES,
  setAppLanguage,
  type AppLanguage,
} from '../src/shared/i18n/language';
import { launchApp, closeApp, openEvent } from './helpers';

const WRITE = process.env.MANUAL_PICTURES === '1';
const FOLDER = path.join(
  __dirname,
  '..',
  'src',
  'renderer',
  'manual',
  'pictures',
);
const PICTURE_COUNT = fs.readdirSync(path.join(FOLDER, 'en')).length;

type Marks = Record<number, Locator | Locator[]>;
interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}
interface Taken {
  name: string;
  width: number;
  height: number;
  marks: {
    step: number;
    left: number;
    top: number;
    width: number;
    height: number;
  }[];
}

/** Air around what is in the picture, and around what a mark frames. */
const AROUND = 16;
const FRAME = 6;

const boxOf = async (what: Locator): Promise<Box> => {
  await expect(what).toBeVisible({ timeout: 5000 });
  const box = await what.boundingBox();
  if (!box) throw new Error(`Nothing to see: ${what}`);
  return box;
};

const around = (boxes: Box[], air: number): Box => {
  const x = Math.min(...boxes.map((box) => box.x)) - air;
  const y = Math.min(...boxes.map((box) => box.y)) - air;
  return {
    x,
    y,
    width: Math.max(...boxes.map((box) => box.x + box.width)) + air - x,
    height: Math.max(...boxes.map((box) => box.y + box.height)) + air - y,
  };
};

const percent = (part: number, whole: number) =>
  Math.round((part / whole) * 10000) / 100;

/** 1.5 pixels for each on screen: sharp, and a third of the PNG's size. */
const toWebp = (window: Page, png: Buffer, wide: number, high: number) =>
  window.evaluate(
    async ({ data, width, height }) => {
      const image = new Image();
      image.src = `data:image/png;base64,${data}`;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(width * 1.5);
      canvas.height = Math.round(height * 1.5);
      const context = canvas.getContext('2d')!;
      context.imageSmoothingQuality = 'high';
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      return canvas.toDataURL('image/webp', 0.82).split(',')[1];
    },
    { data: png.toString('base64'), width: wide, height: high },
  );

const camera = (window: Page, language: AppLanguage) => {
  const taken: Taken[] = [];
  /** One picture of these parts of the screen, with a number on each mark. */
  const take = async (name: string, parts: Locator[], marks: Marks) => {
    // Nothing half drawn, nothing under the pointer, no message over it.
    await window.mouse.move(0, 0);
    await window.evaluate(() =>
      (document.activeElement as HTMLElement | null)?.blur(),
    );
    await window.waitForTimeout(WRITE ? 350 : 0);
    const view = await window.evaluate(() => ({
      width: document.documentElement.clientWidth,
      height: globalThis.innerHeight,
    }));
    const all = around(await Promise.all(parts.map(boxOf)), AROUND);
    const x = Math.max(0, Math.floor(all.x));
    const y = Math.max(0, Math.floor(all.y));
    const width = Math.min(view.width, Math.ceil(all.x + all.width)) - x;
    const height = Math.min(view.height, Math.ceil(all.y + all.height)) - y;

    const drawn: Taken['marks'] = [];
    for (const [step, what] of Object.entries(marks)) {
      for (const one of [what].flat()) {
        const box = around([await boxOf(one)], FRAME);
        const inside =
          box.x + FRAME >= x &&
          box.y + FRAME >= y &&
          box.x + box.width - FRAME <= x + width + 1 &&
          box.y + box.height - FRAME <= y + height + 1;
        // The window can be lower than asked for on a small screen (CI).
        if (WRITE) {
          expect(inside, `${name}: step ${step} is in the picture`).toBe(true);
        }
        drawn.push({
          step: Number(step),
          left: percent(box.x - x, width),
          top: percent(box.y - y, height),
          width: percent(box.width, width),
          height: percent(box.height, height),
        });
      }
    }
    taken.push({ name, width, height, marks: drawn });
    if (!WRITE) return;
    const png = await window.screenshot({ clip: { x, y, width, height } });
    fs.writeFileSync(
      path.join(FOLDER, language, `${name}.webp`),
      Buffer.from(await toWebp(window, png, width, height), 'base64'),
    );
  };
  return { take, taken };
};

const camel = (name: string) =>
  name.replace(/-(\w)/g, (_, letter: string) => letter.toUpperCase());

/** pictures/<language>.ts: each picture's file, its size and its numbers. */
const listOf = (taken: Taken[], language: AppLanguage) => `/**
 * Written by e2e/manual.spec.ts (MANUAL_PICTURES=1), not by hand: the pictures
 * of the manual, and where on each the number of a step goes, in percent.
 */
import picture from './picture';
${taken.map(({ name }) => `import ${camel(name)} from './${language}/${name}.webp';`).join('\n')}

const PICTURES = {
${taken
  .map(
    ({ name, width, height, marks }) =>
      `  '${name}': picture(${camel(name)}, ${width}, ${height}, ${marks
        .map((m) => `[${m.step}, ${m.left}, ${m.top}, ${m.width}, ${m.height}]`)
        .join(', ')}),`,
  )
  .join('\n')}
};

export default PICTURES;
`;

/** Windows keeps the size of a maximised window. */
const resize = (app: ElectronApplication, width: number, height: number) =>
  app.evaluate(
    ({ BrowserWindow }, size) => {
      const [shown] = BrowserWindow.getAllWindows();
      shown.unmaximize();
      shown.setContentSize(size.width, size.height);
    },
    { width, height },
  );

const NAMES = {
  en: {
    event: 'Kvarner Cup 2027',
    earlier: 'Winter Cup 2027',
    added: 'Summer Cup 2027',
    problem: 'Heat B1: the DNF of CRO 88 is not on the printed sheet.',
  },
  hr: {
    event: 'Kup Kvarnera 2027',
    earlier: 'Zimski kup 2027',
    added: 'Ljetni kup 2027',
    problem: 'Heat B1: na ispisu nema DNF-a za CRO 88.',
  },
};
const BOATS = [
  ['Ivan', 'Horvat', 7, 'CRO', 'JK Opatija'],
  ['Ana', 'Kovač', 18, 'CRO', 'JK Galeb'],
  ['Paolo', 'Rossi', 25, 'ITA', 'CV Trieste'],
  ['Emma', 'Clark', 33, 'GBR', 'Poole YC'],
  ['Jonas', 'Weber', 41, 'GER', 'SC Kiel'],
  ['Maja', 'Zupan', 56, 'SLO', 'JK Koper'],
  ['Marko', 'Perić', 64, 'CRO', 'JK Galeb'],
  ['Luc', 'Martin', 72, 'FRA', 'CN Sète'],
  ['Petar', 'Novak', 88, 'CRO', 'JK Opatija'],
  ['Eva', 'Gruber', 95, 'AUT', 'SC Attersee'],
  ['Marco', 'Bianchi', 103, 'ITA', 'CV Trieste'],
  ['Luka', 'Marić', 117, 'CRO', 'JK Galeb'],
  ['Hans', 'Maier', 121, 'GER', 'SC Kiel'],
  ['Peter', 'Wood', 130, 'GBR', 'Poole YC'],
  ['Iva', 'Matić', 139, 'CRO', 'JK Opatija'],
  ['Tine', 'Kralj', 145, 'SLO', 'JK Koper'],
  ['Hugo', 'Bernard', 152, 'FRA', 'CN Sète'],
  ['Franz', 'Huber', 160, 'AUT', 'SC Attersee'],
  ['Nikola', 'Vuković', 171, 'CRO', 'JK Galeb'],
  ['Carla', 'Conti', 184, 'ITA', 'CV Trieste'],
  ['James', 'Reed', 199, 'GBR', 'Poole YC'],
  ['Tomo', 'Barić', 205, 'CRO', 'JK Opatija'],
] as const;

/** Two events: the one in the pictures, and one before it with other boats. */
const seed = (window: Page, names = NAMES.en) =>
  window.evaluate(
    async ({ event: name, earlier: before, boats }) => {
      const api = (globalThis as any).electron.sqlite;
      const create = async (title: string, from: string, to: string) =>
        Number(
          (
            await api.eventDB.insertEvent(
              title,
              'Opatija',
              from,
              to,
              'progressive',
              'standard',
              'standard',
              'auto-increase',
            )
          ).lastInsertRowid,
        );
      const enter = (event: number, [first, last, sail, country, club]: any) =>
        api.sailorDB.enterSailorInEvent(
          {
            name: first,
            surname: last,
            birthday: null,
            clubName: club,
            country,
            sailNumber: String(sail),
            model: 'IOM',
            categoryId: 4,
          },
          event,
        );
      const earlier = await create(before, '2027-02-06', '2027-02-07');
      for (const boat of [
        ['Nina', 'Babić', 12, 'CRO', 'JK Opatija'],
        ['Tom', 'Baker', 29, 'GBR', 'Poole YC'],
      ]) {
        await enter(earlier, boat);
      }
      const event = await create(name, '2027-05-01', '2027-05-03');
      for (const boat of boats) await enter(event, boat);
    },
    { ...names, boats: BOATS.map((boat) => [...boat]) },
  );

/** The names of the buttons are English here, looked up when it is Croatian. */
const walk = async (language: AppLanguage) => {
  setAppLanguage(language);
  const names = NAMES[language];
  const { app, window } = await launchApp({}, { language });
  // A name that is not there is found out soon.
  window.setDefaultTimeout(10_000);
  const { take, taken } = camera(window, language);
  const button = (name: string | RegExp, within: Page | Locator = window) =>
    within.getByRole('button', {
      name: typeof name === 'string' ? named(name) : name,
      exact: true,
    });
  // From its start: "Ime" is in "Prezime" too.
  const labelled = (label: string, within: Page | Locator = window) =>
    within.getByLabel(new RegExp(`^${named(label).replace(/[?.]/g, '\\$&')}`));
  const dialog = () => window.getByRole('dialog').last();
  /** A box to fill in, with the words above it. */
  const field = (label: string) => labelled(label).locator('..');
  const bar = window.locator('.app-navbar');
  const title = window.getByRole('heading', { level: 1 });
  const section = async (name: string) => {
    await button(name, bar).click();
    await expect(button(name, bar)).toHaveAttribute('aria-current', 'page');
  };
  /** Press what a dialog that has just opened asks (not a double click). */
  const answer = async (name: string | RegExp) => {
    await expect(dialog()).toBeVisible();
    await window.waitForTimeout(700);
    await button(name, dialog()).click();
  };
  const help = async (item: string) => {
    await button('Help').click();
    await window.getByRole('menuitem', { name: named(item) }).click();
    await expect(dialog()).toBeVisible();
  };
  const closeDialog = async () => {
    await window.waitForTimeout(400);
    await window.keyboard.press('Escape');
    await expect(window.getByRole('dialog')).toHaveCount(0);
  };

  try {
    await resize(app, 1024, 800);
    await seed(window, names);
    await window.reload();
    await window.addStyleTag({
      content: '.Toastify { visibility: hidden !important; }',
    });
    await expect(window.getByText(names.event)).toBeVisible();

    // ── First steps ──────────────────────────────────────────────────────
    const rows = window.locator('.event-row');
    const row = rows.filter({ hasText: names.event });
    await take('events', [title, button('New event'), rows.last()], {
      1: row.getByText(named('Open'), { exact: true }),
      2: button('Edit event', row),
      3: button('Delete event', row),
    });
    await take('import-backup', [title, button('New event'), rows.first()], {
      2: button('Import from backup…'),
    });
    await button('New event').click();
    await labelled('Event name').fill(names.added);
    await labelled('Location').fill('Opatija');
    await labelled('Start date').fill('2027-07-10');
    await labelled('End date').fill('2027-07-11');
    await take(
      'new-event',
      [title, button('Import from backup…'), button('Create event')],
      {
        2: [field('Event name'), field('Location')],
        3: [field('Start date'), field('End date')],
        4: button('Create event'),
      },
    );
    await window.reload();
    await window.addStyleTag({
      content: '.Toastify { visibility: hidden !important; }',
    });
    await openEvent(window, names.event);
    await take('pages', [bar, title], {
      1: button('Entries', bar),
      2: button('Scoring', bar),
      3: button('Leaderboard', bar),
    });

    // ── Entries ──────────────────────────────────────────────────────────
    const form = window.locator('.entries-add');
    await labelled('First name').fill('Filip');
    await labelled('Surname').fill('Jurić');
    await labelled('Club').fill('JK Galeb');
    await labelled('Sail number').fill('126');
    await labelled('Country').selectOption('CRO');
    await labelled('Subgroup').selectOption({ index: 1 });
    await title.click();
    await take('add-sailor', [bar, form], {
      1: button('Entries', bar),
      2: form.locator('.sailor-form-grid'),
      3: button('Add sailor'),
    });
    await button('Boats on file').click();
    await form.getByRole('combobox').click();
    await window.getByRole('option').first().click();
    await title.click();
    await take('boats-on-file', [form], {
      1: button('Boats on file'),
      2: form.locator('.boat-select'),
      3: form.locator('.btn-success'),
    });
    await button('Excel or CSV').click();
    await labelled('Choose sailors file').setInputFiles({
      name: 'entries.csv',
      mimeType: 'text/csv',
      buffer: Buffer.from(
        'First name,Surname,Country,Sail number,Club\n' +
          'Karlo,Matić,CRO,134,JK Galeb\nSara,Vidmar,SLO,142,JK Koper\n',
      ),
    });
    await take('import-file', [form], {
      1: button('Excel or CSV'),
      2: button('Choose Excel or CSV file'),
      3: button('Import 2 sailors'),
    });
    await button('Cancel', form).click();
    const list = window.locator('.entries-list');
    const second = list.locator('tbody tr').nth(1);
    await second.scrollIntoViewIfNeeded();
    await window.evaluate(() => globalThis.scrollBy(0, 200));
    await take(
      'correct-entry',
      [list.locator('thead'), list.locator('tbody tr').nth(3)],
      {
        1: second.getByRole('button').first(),
        2: second.getByRole('button').last(),
      },
    );
    await button('Export starting list…').click();
    await window.waitForTimeout(700);
    const options = window.locator('.export-dialog-options');
    await take('starting-list', [dialog()], {
      2: options,
      3: [
        button('Print…', dialog()),
        button('Save as PDF', dialog()),
        button('Save as Excel', dialog()),
      ],
    });
    await closeDialog();

    // ── Heats and races ──────────────────────────────────────────────────
    await section('Scoring');
    const howMany = labelled('Number of heats');
    await howMany.selectOption('2');
    await take('make-heats', [bar, window.locator('.round-bar')], {
      1: button('Scoring', bar),
      2: howMany,
      3: button('Create heats'),
    });
    await button('Create heats').click();
    const card = (name: string) =>
      window.locator(`.heat-column[aria-label="${name}"]`);
    await expect(card('Heat B1')).toBeVisible();
    await take('move-boat', [card('Heat A1'), card('Heat B1')], {
      1: card('Heat A1').getByRole('combobox').first(),
    });
    await button('Export heats…').click();
    await window.waitForTimeout(700);
    const sheets = labelled('Scoring sheets', dialog());
    await sheets.check();
    await sheets.locator('..').scrollIntoViewIfNeeded();
    await window.waitForTimeout(700);
    await take('print-heats', [dialog()], {
      2: sheets.locator('..'),
      3: [button('Print…', dialog()), button('Save as PDF', dialog())],
    });
    await closeDialog();
    /** The round bar and the first boats of each heat. */
    const heatTops = [
      window.locator('.round-bar'),
      card('Heat A1').locator('tbody tr').nth(3),
      card('Heat B1').locator('tbody tr').nth(3),
    ];
    await take('open-race', heatTops, { 1: button('Score Heat A1') });

    const sails = async (name: string) =>
      (await card(name).locator('.heat-sail-number').allInnerTexts()).map(
        (sail) => sail.trim(),
      );
    const sailBox = labelled('Add sail numbers manually');
    const submit = button('Submit scores');
    const inA = await sails('Heat A1');
    const inB = await sails('Heat B1');
    await button('Score Heat A1').click();
    await sailBox.fill(inA.slice(0, -1).reverse().join(' '));
    await sailBox.press('Enter');
    const lastRow = window.locator('.scoring-table tbody tr').last();
    await lastRow.getByRole('combobox').selectOption('DNF');
    await window.evaluate(() => globalThis.scrollTo(0, 0));
    await take(
      'finish-order',
      [
        window.locator('.scoring-table'),
        submit,
        window.locator('.finish-item').last(),
      ],
      { 2: sailBox, 3: lastRow.getByRole('combobox'), 4: submit },
    );
    const placed = window.locator('.finish-item');
    await take('fix-order', [button('Undo'), sailBox, placed.nth(3)], {
      1: button('Undo'),
      2: [
        placed.nth(0).locator('input'),
        placed.nth(0).getByRole('button').nth(1),
      ],
      3: placed.nth(1).getByRole('button').nth(2),
      4: placed.nth(2).getByRole('button').last(),
    });
    await submit.click();
    await expect(card('Heat B1')).toBeVisible();
    await button('Score Heat B1').click();
    await sailBox.fill(inB.join(' '));
    await sailBox.press('Enter');
    await submit.click();
    await expect(button('Create round 2')).toBeVisible();
    const bothCards = [
      window.locator('.round-bar'),
      card('Heat A1'),
      card('Heat B1'),
    ];
    await take('next-round', heatTops, { 1: button('Create round 2') });
    await take('final-series', heatTops, { 1: button('Start Final Series') });
    await take('undo-heat', bothCards, {
      1: button('Undo this heat', card('Heat B1')),
    });
    await button('Undo this heat', card('Heat B1')).click();
    await answer('Undo race');
    await button('Score Heat B1').click();
    await take(
      'bring-order',
      [
        button('Back to heats'),
        submit,
        window.locator('.scoring-table tbody tr').nth(2),
      ],
      { 2: button('Bring the order back'), 3: submit },
    );
    await button('Bring the order back').click();
    await submit.click();
    await expect(button('Create round 2')).toBeVisible();

    // ── Results ──────────────────────────────────────────────────────────
    await section('Leaderboard');
    const table = window.locator('.leaderboard').first();
    const standing = table.locator('tbody tr');
    const top = [title, button('Export…'), standing.nth(3)];
    await take('net-points', top, {
      1: standing.nth(1).locator('.score-explain-btn'),
    });
    await take('edit-results', top, { 1: button('Edit results') });
    await button('Edit results').click();
    const cell = (at: number) => standing.nth(at);
    await labelled('Race 1 value', cell(4)).fill('2');
    await labelled('Race 1 status', cell(5)).selectOption('DSQ');
    await take('edit-cell', [title, button('Save changes'), standing.nth(6)], {
      2: labelled('Race 1 value', cell(4)),
      3: labelled('Race 1 status', cell(5)),
      4: button('Save changes'),
    });
    await button('Save changes').click();
    await expect(button('Edit results')).toBeVisible();
    await button('Edit results').click();
    await labelled('Race 1 status', cell(4)).selectOption('RDG3');
    await labelled('Race 1 value', cell(4)).fill('2.5');
    await take('redress', [title, button('Save changes'), standing.nth(6)], {
      2: labelled('Race 1 status', cell(4)),
      3: labelled('Race 1 value', cell(4)),
      4: button('Save changes'),
    });
    await button('Cancel editing').click();
    await answer('Discard');
    await expect(button('Compare')).toBeVisible();
    await button('Compare').click();
    await standing.nth(0).click();
    await standing.nth(1).click();
    await take(
      'compare',
      [title, button('Exit compare'), window.locator('.compare-panel')],
      { 2: [standing.nth(0), standing.nth(1)], 3: button('Exit compare') },
    );
    await button('Exit compare').click();
    await button('Export…').click();
    await window.waitForTimeout(700);
    await take('print-results', [dialog()], {
      2: options,
      3: [
        button('Print…', dialog()),
        button('Save as PDF', dialog()),
        button('Save as HTML', dialog()),
      ],
    });
    await closeDialog();

    // ── Taking back a mistake ────────────────────────────────────────────
    await button('Undo / History').click();
    const point = dialog().locator('.history-row').nth(2);
    const lines = [
      dialog().locator('.dialog-head'),
      dialog().locator('.history-row').nth(4),
    ];
    await take('undo-last', lines, { 2: button('Undo last change') });
    await take('go-back', lines, { 2: point.locator('.btn-outline') });
    await point.locator('.btn-outline').click();
    await take('go-back-question', [dialog()], { 3: button('Yes, go back') });
    await answer('Yes, go back');
    await expect(button('Bring everything back')).toBeEnabled();
    await take('bring-back', lines, {
      1: button('Bring everything back'),
      2: dialog().locator('.history-row .btn-outline').first(),
    });
    await button('Bring everything back').click();
    await answer('Yes, bring them back');
    await expect(button('Undo last change')).toBeEnabled();
    await closeDialog();

    // ── A late boat ──────────────────────────────────────────────────────
    await section('Entries');
    await take('late-boat', [bar, list.locator('tbody tr').nth(1)], {
      1: button('Add a late boat…'),
    });
    await button('Add a late boat…').click();
    await labelled('First name').fill('Filip');
    await labelled('Surname').fill('Jurić');
    await labelled('Club').fill('JK Galeb');
    await labelled('Sail number').fill('126');
    await labelled('Country').selectOption('CRO');
    await labelled('Subgroup').selectOption({ index: 1 });
    await button('Add sailor').click();
    await expect(dialog()).toBeVisible();
    await take('late-question', [dialog()], {
      2: dialog().locator('.late-entry-missed'),
      3: button('Add CRO 126', dialog()),
    });
    await answer('Cancel');

    // ── Copies and trouble ───────────────────────────────────────────────
    await help('Copy on a USB stick…');
    await take('usb', [dialog()], { 2: button('Choose the USB stick…') });
    await closeDialog();
    await help('Report a problem…');
    await labelled('What kind of problem?', dialog()).selectOption({
      index: 1,
    });
    await labelled('What went wrong?', dialog()).fill(names.problem);
    await take('report', [dialog()], {
      2: [field('What kind of problem?'), field('What went wrong?')],
      3: button('Send report', dialog()),
    });
    await window.waitForTimeout(400);
    await window.keyboard.press('Escape');
    await answer('Discard report');
    await button('Help').click();
    const sizes = window.getByRole('group', { name: named('Text size') });
    await take('text-size', [button('Help'), window.getByRole('menu')], {
      1: button('Help'),
      2: sizes,
    });
  } finally {
    await closeApp(app);
  }
  if (WRITE)
    fs.writeFileSync(
      path.join(FOLDER, `${language}.ts`),
      listOf(taken, language),
    );
};

APP_LANGUAGES.forEach(({ id }) => {
  test(`the pictures of the manual show what its steps say (${id})`, async () => {
    test.setTimeout(120_000);
    await walk(id);
  });
});

test('Help opens the manual at this screen, with its pictures', async () => {
  const { app, window } = await launchApp();
  try {
    await seed(window);
    await window.reload();
    await openEvent(window, NAMES.en.event);
    await window.getByRole('button', { name: 'Help' }).click();
    await window.getByRole('menuitem', { name: /User manual/ }).click();
    const manual = window.getByRole('dialog', { name: 'User manual' });
    await expect(
      manual.getByRole('heading', { name: 'Add a sailor' }),
    ).toBeVisible();
    const wide = () =>
      manual
        .locator('.manual-picture img')
        .evaluate((picture) => (picture as HTMLImageElement).naturalWidth);
    await expect.poll(wide).toBeGreaterThan(500);
    // The largest text on a small laptop: the contents are one line then.
    await resize(app, 771, 540);
    await manual.getByLabel('Contents').last().selectOption('codes');
    await expect(manual.getByText('Did not finish')).toBeInViewport();
    await window.keyboard.press('Escape');
    await expect(manual).toHaveCount(0);
  } finally {
    await closeApp(app);
  }
});

test('the manual is printed whole or by chapter, with its pictures', async () => {
  test.setTimeout(200_000);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'iom-manual-'));
  const { app, window } = await launchApp({ SCORING_APP_EXPORT_DIR: dir });
  try {
    await window.getByRole('button', { name: 'Help' }).click();
    await window.getByRole('menuitem', { name: /User manual/ }).click();
    await window.getByRole('button', { name: 'Print…' }).click();
    const print = window.getByRole('dialog', { name: 'Print the manual' });
    const sheet = window.frameLocator('iframe[title="Document preview"]');
    await expect(sheet.getByRole('heading', { level: 2 })).toHaveText(
      '1 First steps',
    );
    await print.getByLabel('How much').selectOption('all');
    for (const [language, title, file] of [
      ['hr', 'Priručnik', 'IOM_Regatta_Manager_Priručnik.pdf'],
      ['en', 'User manual', 'IOM_Regatta_Manager_User_manual.pdf'],
    ]) {
      await print.getByLabel('Language of the manual').selectOption(language);
      await expect(sheet.getByRole('heading', { level: 1 })).toHaveText(title);
      await expect(sheet.locator('.chapter')).toHaveCount(7);
      await expect
        .poll(() =>
          sheet
            .locator('img')
            .evaluateAll(
              (all) =>
                all.filter((one) => (one as HTMLImageElement).naturalWidth > 0)
                  .length,
            ),
        )
        .toBe(PICTURE_COUNT);
      // A frame or a word past the edge would be cut off by the printer.
      expect(
        await sheet
          .locator('html')
          .evaluate((page) => page.scrollWidth <= page.clientWidth),
      ).toBe(true);
      const pressed = Date.now();
      await print.getByRole('button', { name: 'Save as PDF' }).click();
      await expect(print.getByText(`Saved ${file}`)).toBeVisible({
        timeout: 70_000,
      });
      // eslint-disable-next-line no-console -- seen in the log of GitHub
      console.log(`${file}: ${Date.now() - pressed} ms`);
      const pdf = fs.readFileSync(path.join(dir, file), 'latin1');
      const pages = pdf.match(/\/Type\s*\/Page\b/g)!.length;
      expect(pages).toBeGreaterThan(10);
      expect(pages).toBeLessThan(35);
    }
    // Closed, the manual is there again, where it was.
    await print.getByRole('button', { name: 'Close' }).click();
    await expect(
      window.getByRole('dialog', { name: 'User manual' }),
    ).toBeVisible();
  } finally {
    await closeApp(app);
    if (process.env.KEEP_GUIDE) {
      fs.cpSync(dir, process.env.KEEP_GUIDE, { recursive: true });
    }
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
