/**
 * The "back" button of a mouse goes to the page before, past every button of
 * the app: results being edited were gone without a question. Here it asks what
 * the top bar asks (`guardNavigation`), and does nothing while a dialog is open.
 */

type Guard = (go: () => void) => void;

let guard: Guard | null = null;
/** Where the page on screen is in the window's history (React Router's count). */
let shownIndex: number | null = null;
/** Our own steps, which ask nothing. */
let ownSteps = 0;

const historyIndex = (): number | null => {
  const index = window.history.state?.idx;
  return typeof index === 'number' ? index : null;
};

const step = (by: number) => {
  ownSteps += 1;
  window.history.go(by);
};

/** The top bar: how its page is left (null: freely). */
export const setLeaveGuard = (next: Guard | null): void => {
  guard = next;
};

/** Leave the page as the top bar does: with its question, if it has one. */
export const leavePage = (go: () => void): void => {
  if (guard) guard(go);
  else go();
};

/** Another page is on screen. */
export const rememberPage = (): void => {
  shownIndex = historyIndex();
};

/**
 * Watches the back and forward buttons; returns the way to stop. It must listen
 * before the router does (the window asks its listeners in the order they came),
 * or the page is gone before the question: start it in a layout effect of a
 * component inside the router.
 */
export const watchBackButton = (): (() => void) => {
  let ask: (() => void) | null = null;

  const onPop = (event: PopStateEvent) => {
    if (ownSteps > 0) {
      ownSteps -= 1;
      if (!ask) return; // The way out that was agreed to: the router's turn.
      // Back on the page that was never left, as far as the router knows.
      event.stopImmediatePropagation();
      const question = ask;
      ask = null;
      question();
      return;
    }
    const to = historyIndex();
    if (to === null || shownIndex === null || to === shownIndex) return;
    const dialogOpen = document.querySelector('[aria-modal="true"]') !== null;
    if (!dialogOpen && !guard) return;

    event.stopImmediatePropagation();
    const by = to - shownIndex;
    const leave = guard;
    ask = () => {
      if (!dialogOpen) leave?.(() => step(by));
    };
    step(-by);
  };

  window.addEventListener('popstate', onPop);
  return () => window.removeEventListener('popstate', onPop);
};
