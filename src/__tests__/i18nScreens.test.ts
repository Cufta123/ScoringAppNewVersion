/** The dictionary of the screens: whole, in use, and the same in both. */
import fs from 'fs';
import path from 'path';
import SCREENS from '../shared/i18n/hr/screens';
import MESSAGES from '../shared/i18n/hr/messages';
import { t, say, nameOnScreen, type ScreenText } from '../shared/i18n';
import fill from '../shared/i18n/fill';
import { languageOfComputer, setAppLanguage } from '../shared/i18n/language';

const SRC = path.join(__dirname, '..');
const sources = (fs.readdirSync(SRC, { recursive: true }) as string[])
  .filter((file) => /\.tsx?$/.test(file) && !/__tests__|i18n[\\/]hr/.test(file))
  .map((file) => fs.readFileSync(path.join(SRC, file), 'utf8'))
  .join('\n')
  .replace(/\\'/g, "'")
  .replace(/\s+/g, ' ');

/** {name} and {n|one|more}: what is filled in. */
const placesOf = (text: string) =>
  new Set([...text.matchAll(/\{(\w+)/g)].map(([, name]) => name));

afterEach(() => setAppLanguage('en'));

it('has no text that no screen uses', () => {
  const unused = Object.keys(SCREENS).filter(
    (text) => !sources.includes(text.replace(/\s+/g, ' ')),
  );
  expect(unused).toEqual([]);
});

it.each([
  ['screens', SCREENS as Record<string, string>],
  ['messages', MESSAGES],
])('fills in the same in both languages: %s', (_name, texts) => {
  const other = Object.entries(texts).filter(([english, croatian]) => {
    const [en, hr] = [placesOf(english), placesOf(croatian)];
    return [...hr].some((name) => !en.has(name));
  });
  expect(other).toEqual([]);
});

it('gives every count its three Croatian forms, and English its two', () => {
  const forms = (text: string) =>
    [...text.matchAll(/\{\w+((?:\|[^|{}]*)+)\}/g)].map(
      ([, all]) => all.split('|').length - 1,
    );
  Object.entries({ ...SCREENS, ...MESSAGES }).forEach(([english, croatian]) => {
    expect([english, forms(english).every((n) => n === 2)]).toEqual([
      english,
      true,
    ]);
    expect([croatian, forms(croatian).every((n) => n === 3)]).toEqual([
      croatian,
      true,
    ]);
  });
});

it('counts as Croatian does', () => {
  const boats = (n: number) => fill('{n} {n|brod|broda|brodova}', { n }, 'hr');
  expect([1, 2, 5, 11, 12, 21, 22, 25, 101, 111].map(boats)).toEqual([
    '1 brod',
    '2 broda',
    '5 brodova',
    '11 brodova',
    '12 brodova',
    '21 brod',
    '22 broda',
    '25 brodova',
    '101 brod',
    '111 brodova',
  ]);
});

it('says a screen, a button and a message in the language chosen', () => {
  const all = () => [
    t('Create heats' as ScreenText),
    nameOnScreen('Score Heat A1'),
    nameOnScreen('Finish##tutorial'),
    say('Heat B2 has not raced yet.'),
  ];
  expect(all()).toEqual([
    'Create heats',
    'Score Heat A1',
    'Finish',
    'Heat B2 has not raced yet.',
  ]);
  setAppLanguage('hr');
  expect(all()).toEqual([
    'Napravi heatove',
    'Upiši Heat A1',
    'Kraj',
    'Heat B2 još nije jedrio.',
  ]);
});

it('leaves what it does not know as it is: a name, a new message', () => {
  setAppLanguage('hr');
  ['My Cup in Split', 'Cup: the best of 3', 'Close to you Regatta'].forEach(
    (text) => expect(say(text)).toBe(text),
  );
});

it('starts in the language of the computer', () => {
  expect(
    ['hr-HR', 'hr', 'bs-BA', 'sr-Latn-RS'].map(languageOfComputer),
  ).toEqual(['hr', 'hr', 'hr', 'hr']);
  expect(['en-GB', 'de', '', 'hu-HU'].map(languageOfComputer)).toEqual([
    'en',
    'en',
    'en',
    'en',
  ]);
});
