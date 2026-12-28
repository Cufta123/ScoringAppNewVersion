/**
 * Many people double-click every button. The first click does what they want;
 * the second falls on whatever is at that spot by then.
 */

/** Two clicks this close together are one press. */
export const SAME_PRESS_MS = 600;

/**
 * Call it when the screen changes under the pointer (another page, the scoring
 * view, a dialog closed): the second click of a double click then does nothing
 * for a moment. Single clicks work at once.
 */
export const ignoreSecondClick = (): void => {
  const ignore = (event: MouseEvent) => {
    if (event.detail < 2) return;
    event.preventDefault();
    event.stopPropagation();
  };
  document.addEventListener('mousedown', ignore, true);
  document.addEventListener('click', ignore, true);
  setTimeout(() => {
    document.removeEventListener('mousedown', ignore, true);
    document.removeEventListener('click', ignore, true);
  }, SAME_PRESS_MS);
};

/**
 * The whole app: a double click on a button is one press. The second one
 * switched "Compare" or the Help menu straight off again, or pressed the button
 * that had come to the same spot (another boat's ✕). Returns the way to stop.
 */
export const watchDoubleClicks = (): (() => void) => {
  const onePress = (event: MouseEvent) => {
    if (event.detail < 2) return;
    if (!(event.target as Element).closest('button, summary')) return;
    event.preventDefault();
    event.stopPropagation();
  };
  document.addEventListener('click', onePress, true);
  return () => document.removeEventListener('click', onePress, true);
};
