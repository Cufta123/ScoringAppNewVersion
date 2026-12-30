/** Starting the tutorial from anywhere (the Help menu); `Tutorial` listens. */
const START_EVENT = 'iom:start-tutorial';

export const requestTutorial = (): void => {
  window.dispatchEvent(new Event(START_EVENT));
};

export const onTutorialRequest = (listener: () => void): (() => void) => {
  window.addEventListener(START_EVENT, listener);
  return () => window.removeEventListener(START_EVENT, listener);
};

/**
 * Offered once on a computer; from then on it is in the Help menu. Versions
 * before 5 had no tutorial and never wrote this, so whoever comes from one is
 * offered it too.
 */
const OFFERED = 'tutorial-offered';

export const wasOffered = (): boolean => {
  try {
    return window.localStorage.getItem(OFFERED) !== null;
  } catch {
    return true;
  }
};

export const rememberOffered = (): void => {
  try {
    window.localStorage.setItem(OFFERED, '1');
  } catch {
    // Not remembered: it is offered again at the next start.
  }
};
