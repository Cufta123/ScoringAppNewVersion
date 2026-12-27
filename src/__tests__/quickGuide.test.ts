/** @jest-environment node */
/** The one-page guide names the app's real buttons, in both languages alike. */
import fs from 'fs';
import path from 'path';
import { QUICK_GUIDE, buildQuickGuide } from '../renderer/exports/quickGuide';

const RENDERER = path.join(__dirname, '..', 'renderer');

/** Every screen's source on one line, without the screens that quote names. */
const screens = (fs.readdirSync(RENDERER, { recursive: true }) as string[])
  .filter((file) => file.endsWith('.tsx') && !/HelpModal|QuickGuide/.test(file))
  .map((file) => fs.readFileSync(path.join(RENDERER, file), 'utf8'))
  .join('\n')
  .replace(/^\s*(\/\/|\*|\/\*).*$/gm, '')
  .replace(/\s+/g, ' ');

const buttonsOf = (steps: string[]) =>
  steps.flatMap((step) => [...step.matchAll(/\[(.+?)\]/g)].map((m) => m[1]));
const allSteps = (language: 'en' | 'hr') =>
  QUICK_GUIDE[language].sections.map((section) => section.steps);

it.each([...new Set(buttonsOf(allSteps('en').flat()))])(
  'the app has a button "%s"',
  (name) => {
    // As the text of an element, or as a label in a string.
    const text = name.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
    expect(screens).toMatch(new RegExp(`[>'"}] ?${text} ?[<'"]`));
  },
);

it('says the same in both languages: the same buttons, step by step', () => {
  expect(
    allSteps('hr').map((steps) => steps.map((s) => buttonsOf([s]))),
  ).toEqual(allSteps('en').map((steps) => steps.map((s) => buttonsOf([s]))));
});

it('draws buttons and bold text, and leaves no marks behind', () => {
  const { html, fileBase } = buildQuickGuide('hr', 'pdf');
  expect(html).toContain('<html lang="hr">');
  expect(html).toContain('<span class="btn">Undo last change</span>');
  expect(html).toContain('<strong>Bilo što drugo:</strong>');
  expect(html.slice(html.indexOf('<body'))).not.toMatch(/\*\*|\[|\]/);
  expect(fileBase).toBe('IOM_Regatta_Manager_Kratke_upute');
});
