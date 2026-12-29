/**
 * The app's words in the chosen language. English is written where it is used
 * and is the key to the Croatian (hr/):
 *
 * - `t('Create heats')` for a text of a screen. A text without its Croatian
 *   does not compile.
 * - `say(message)` for a message that is already made: what the main process,
 *   regatta-core or a hook tells the user. They all speak English, and it is
 *   translated in the one place that shows it (toasts, questions, history).
 *   Messages are found by their pattern in hr/messages.ts;
 *   `i18nMessages.test.ts` checks that none is missing.
 *
 * The same English with two meanings gets a note after ##: `t('Open##status')`.
 */
import fill, { type TextValues } from './fill';
import { appLanguage, type AppLanguage } from './language';
import SCREENS from './hr/screens';
import makeTranslator from './messages';
import MESSAGES from './hr/messages';

export type ScreenText = keyof typeof SCREENS;

const NOTE = /##.*$/s;

/** In a given language, whatever the app's is: a printed document has its own. */
export function textIn(
  language: AppLanguage,
  text: ScreenText,
  values: TextValues = {},
): string {
  const words = language === 'hr' ? SCREENS[text] : text.replace(NOTE, '');
  return fill(words, values, language);
}

export const t = (text: ScreenText, values?: TextValues): string =>
  textIn(appLanguage(), text, values);

const inCroatian = makeTranslator(MESSAGES, SCREENS);

export const say = (message: string): string =>
  appLanguage() === 'hr' ? inCroatian(message) : message;

/**
 * Whether the app made this message itself. Anything else (from Electron, a
 * library, the system) is in English and for developers: never shown as it is.
 */
export const isOwnMessage = (message: string): boolean =>
  inCroatian.knows(message);

const nameInCroatian = makeTranslator(SCREENS);

/**
 * What a button or a title is called on the screen now, from its English:
 * "Create heats", and also "Score Heat A1", made from 'Score {heat}'.
 */
export const nameOnScreen = (name: string): string => {
  const inEnglish = name.replace(NOTE, '');
  if (appLanguage() !== 'hr') return inEnglish;
  const words = nameInCroatian(name);
  return words === name ? inCroatian(inEnglish) : words;
};
