/**
 * Messages that were already on the page when a dialog opened belong to the
 * page, behind the dialog. On a small laptop a "Race saved" toast otherwise
 * sat on the buttons of the Undo dialog, and one that stays until dismissed
 * (an error, a warning) for as long as it was there. They are hidden while a
 * dialog is open and are back when it closes; what the dialog itself reports
 * comes after it opened, so it shows. A hidden toast's time still runs out
 * (App.css hides with `visibility`, so its progress bar keeps going).
 */
const BEHIND = 'data-behind-dialog';

let dialogIsOpen = false;

/** A dialog opens: the toasts on screen now go behind it. */
export function putToastsBehindDialog(): void {
  dialogIsOpen = true;
  document
    .querySelectorAll('.Toastify__toast')
    .forEach((toast) => toast.setAttribute(BEHIND, ''));
}

/** The last open dialog closed: the page's own toasts are back. */
export function bringToastsBack(): void {
  dialogIsOpen = false;
  document
    .querySelectorAll(`[${BEHIND}]`)
    .forEach((toast) => toast.removeAttribute(BEHIND));
}

/**
 * A message of the page came up while a dialog is open over it: it waits
 * behind the dialog too.
 */
export function putNewToastBehindDialog(content: Element | null): void {
  if (!dialogIsOpen) return;
  content?.closest('.Toastify__toast')?.setAttribute(BEHIND, '');
}

/** A hidden message was reported again, now by the dialog: show it. */
export function bringToastBack(toastId: string): void {
  document.getElementById(toastId)?.removeAttribute(BEHIND);
}
