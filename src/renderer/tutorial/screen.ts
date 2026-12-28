/**
 * How the tutorial finds things on the screen and presses them for the user.
 * By what the user sees, a button's words or a field's label, so a renamed
 * button is noticed by its test (e2e/tutorial.spec.ts). They are named here in
 * English and looked for in the language the app is in.
 */
import { nameOnScreen } from '../../shared/i18n';

const isShown = (element: Element): boolean =>
  element.getClientRects().length > 0;

const words = (element: Element): string =>
  (element.textContent ?? '').replace(/\s+/g, ' ').trim();

/** The newest dialog, which covers the rest; null when none is open. */
export const openDialog = (title?: string): Element | null => {
  const dialogs = [...document.querySelectorAll('.dialog[role="dialog"]')];
  const newest = dialogs[dialogs.length - 1] ?? null;
  if (!newest || title === undefined) return newest;
  return newest.getAttribute('aria-label') === nameOnScreen(title)
    ? newest
    : null;
};

/** The first of these that is on the screen. */
export const see = (
  selector: string,
  within: ParentNode | null = document,
): HTMLElement | null =>
  [...(within?.querySelectorAll<HTMLElement>(selector) ?? [])].find(isShown) ??
  null;

/** A button that can be pressed, by its words or its label for a reader. */
export const button = (
  name: string,
  within: ParentNode | null = document,
): HTMLElement | null => {
  const wanted = nameOnScreen(name);
  const is = (text: string | null) => text === wanted;
  return (
    [...(within?.querySelectorAll<HTMLButtonElement>('button') ?? [])].find(
      (one) =>
        !one.disabled &&
        isShown(one) &&
        (is(words(one)) || is(one.getAttribute('aria-label'))),
    ) ?? null
  );
};

type Box = HTMLInputElement | HTMLSelectElement;

/** A box, while it does not have this in it yet. */
export const boxWithout = (
  value: string,
  selector: string,
  within: ParentNode | null = document,
): HTMLElement | null => {
  const box = see(selector, within) as Box | null;
  return box && box.value !== value ? box : null;
};

/** Fill a box as if it was typed in or chosen. */
export function fill(box: HTMLElement, value: string): void {
  const kind =
    box instanceof HTMLSelectElement ? HTMLSelectElement : HTMLInputElement;
  // React watches the element's own `value`; the browser's setter goes past it.
  Object.getOwnPropertyDescriptor(kind.prototype, 'value')?.set?.call(
    box,
    value,
  );
  box.dispatchEvent(new Event('input', { bubbles: true }));
  box.dispatchEvent(new Event('change', { bubbles: true }));
}
