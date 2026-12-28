/**
 * The language of the tutorial and the manual. The app itself is in English;
 * what teaches it is also in Croatian. Kept in the window's own storage: one
 * choice for both, and nothing is lost when it is gone.
 */
import { useSyncExternalStore } from 'react';

export type GuideLanguage = 'en' | 'hr';

/** A text of the tutorial or the manual, in both. */
export type InBoth<T = string> = Record<GuideLanguage, T>;

export const GUIDE_LANGUAGES: { id: GuideLanguage; label: string }[] = [
  { id: 'en', label: 'English' },
  { id: 'hr', label: 'Hrvatski' },
];

const KEY = 'guide-language';
const listeners = new Set<() => void>();
let chosen: GuideLanguage | null = null;

const read = (): GuideLanguage => {
  if (chosen) return chosen;
  let stored: string | null = null;
  try {
    stored = window.localStorage.getItem(KEY);
  } catch {
    // Without storage the computer's language decides.
  }
  if (stored === 'en' || stored === 'hr') chosen = stored;
  else chosen = /^(hr|bs|sr)\b/i.test(navigator.language) ? 'hr' : 'en';
  return chosen;
};

export const setGuideLanguage = (language: GuideLanguage): void => {
  chosen = language;
  try {
    window.localStorage.setItem(KEY, language);
  } catch {
    // It holds until the app is closed.
  }
  listeners.forEach((listener) => listener());
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export const useGuideLanguage = (): GuideLanguage =>
  useSyncExternalStore(subscribe, read);
