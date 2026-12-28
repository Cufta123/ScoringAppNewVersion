/** What the screens say, for texts that name their buttons (guides, manual). */
import { nameOnScreen } from '../../shared/i18n';
import { appLanguage, setAppLanguage } from '../../shared/i18n/language';

/** The same in both languages. */
const NOT_TRANSLATED = ['PDF', 'Excel', 'HTML', 'Net'];

/**
 * Whether a screen has it: every word of the screens is in the dictionary,
 * and nothing else is (i18nScreens.test.ts).
 */
export const isOnAScreen = (name: string): boolean => {
  if (NOT_TRANSLATED.includes(name)) return true;
  const before = appLanguage();
  setAppLanguage('hr');
  const isKnown = nameOnScreen(name) !== name;
  setAppLanguage(before);
  return isKnown;
};

/** The [buttons] a text names, and the other [[names]]. */
export const buttonsIn = (text: string): string[] =>
  [...text.matchAll(/\[\[(.+?)\]\]|\[(.+?)\]/g)].map(
    (match) => match[1] ?? match[2],
  );
