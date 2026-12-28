/** @jest-environment node */
/** The one-page guide names the app's real buttons, in both languages alike. */
import { QUICK_GUIDE, buildQuickGuide } from '../renderer/exports/quickGuide';
import { setAppLanguage } from '../shared/i18n/language';
import { buttonsIn, isOnAScreen } from './helpers/screenWords';

const buttonsOf = (steps: string[]) => steps.flatMap(buttonsIn);
const allSteps = (language: 'en' | 'hr') =>
  QUICK_GUIDE[language].sections.map((section) => section.steps);

it.each([...new Set(buttonsOf(allSteps('en').flat()))])(
  'the app has a button "%s"',
  (name) => expect(isOnAScreen(name)).toBe(true),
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
  // Named as the screen has them, whatever language the page is in.
  setAppLanguage('hr');
  expect(buildQuickGuide('hr', 'pdf').html).toContain(
    '<span class="btn">Poništi zadnju promjenu</span>',
  );
  setAppLanguage('en');
  expect(html).toContain('<strong>Bilo što drugo:</strong>');
  expect(html.slice(html.indexOf('<body'))).not.toMatch(/\*\*|\[|\]/);
  expect(fileBase).toBe('IOM_Regatta_Manager_Kratke_upute');
});
