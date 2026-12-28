import IOC_NATIONS from '../constants/iocNations';
import { appLanguage, type AppLanguage } from '../../shared/i18n/language';

export interface Nation {
  code: string;
  name: string;
}

/** Those that share the flag, and so the ISO code, of another. */
const OWN_NAMES: Record<string, string> = {
  AHO: 'Nizozemski Antili',
  SHP: 'Ascension',
  TAH: 'Tahiti',
};

const inCroatian = (): Nation[] => {
  // The browser knows every country in Croatian; without, the English name.
  const names = new Intl.DisplayNames(['hr'], {
    type: 'region',
    fallback: 'none',
  });
  return Object.entries(IOC_NATIONS)
    .map(([code, { name, flag }]) => ({
      code,
      name: OWN_NAMES[code] ?? names.of(flag) ?? name,
    }))
    .sort((a, b) => a.name.localeCompare(b.name, 'hr'));
};

const lists: Partial<Record<AppLanguage, Nation[]>> = {};

/** The countries to choose from, by name in the language of the app. */
export default function nations(
  language: AppLanguage = appLanguage(),
): Nation[] {
  lists[language] ??=
    language === 'hr'
      ? inCroatian()
      : Object.entries(IOC_NATIONS).map(([code, { name }]) => ({ code, name }));
  return lists[language];
}
