/**
 * The language the app is in: English or Croatian. One choice for the screens,
 * the system's menus and the manual (Help > Language), kept by the main process
 * (functions/appLanguage.ts). Each process holds the current one here.
 */
export type AppLanguage = 'en' | 'hr';

export const APP_LANGUAGES: { id: AppLanguage; label: string }[] = [
  { id: 'en', label: 'English' },
  { id: 'hr', label: 'Hrvatski' },
];

export const isAppLanguage = (value: unknown): value is AppLanguage =>
  APP_LANGUAGES.some(({ id }) => id === value);

/** Never chosen: by the computer's own language. */
export const languageOfComputer = (locale: string): AppLanguage =>
  /^(hr|bs|sr)\b/i.test(locale) ? 'hr' : 'en';

let current: AppLanguage = 'en';
const listeners = new Set<() => void>();

export const appLanguage = (): AppLanguage => current;

export const setAppLanguage = (language: AppLanguage): void => {
  if (language === current) return;
  current = language;
  listeners.forEach((listener) => listener());
};

export const onAppLanguage = (listener: () => void): (() => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};
