import React from 'react';
import { toast } from 'react-toastify';
import type { ToastOptions, ToastPosition } from 'react-toastify';
import ToastMessage from '../components/shared/ToastMessage';
import { bringToastBack } from './toastsBehindDialog';
import { requestConfirm, type ConfirmChoice } from './confirmController';
import { isOwnMessage } from '../../shared/i18n';
import type { BackgroundProblem } from '../../shared/ipc';
import {
  isTechnicalText,
  messageOf,
  newErrorRef,
  stripIpcWrapping,
  unexpectedMessage,
} from '../../shared/errors/explainError';

interface ConfirmOptions {
  confirmLabel?: string;
  cancelLabel?: string;
  confirmClassName?: string;
}

interface ConfirmChoiceOptions extends ConfirmOptions {
  extraLabel?: string;
  extraClassName?: string;
}

/** The error's own text, without Electron's "Error invoking remote method". */
export const getErrorMessage = (error: unknown): string =>
  stripIpcWrapping(messageOf(error)) || 'Unexpected error. Please try again.';

/** The errors a screen has already put into words for the user. */
const told = new WeakSet<object>();
export const wasTold = (error: unknown): boolean =>
  typeof error === 'object' && error !== null && told.has(error);

/**
 * The reason a refusal gives, worded for the person at the screen, or null
 * when the message is technical. The main process already turns its own
 * failures into plain words (shared/errors/explainError); this keeps a
 * technical message from the window itself off the screen.
 */
export const plainReason = (error: unknown): string | null => {
  if (typeof error === 'object' && error !== null) told.add(error);
  // A TypeError, RangeError, … is a fault in the app whatever it says; the
  // app's own refusals (and everything from the main process) are plain Errors.
  if (
    error instanceof Error &&
    Object.getPrototypeOf(error) !== Error.prototype
  ) {
    return null;
  }
  const reason = stripIpcWrapping(messageOf(error));
  if (!reason || reason.length > 600) return null;
  if (isTechnicalText(reason) || !isOwnMessage(reason)) return null;
  return reason;
};

/** Send an error of the window itself to the error log (best effort). */
export const logToErrorLog = (
  where: string,
  error: unknown,
  ref?: string,
): void => {
  try {
    window.electron?.appEvents?.logError({
      where,
      message: messageOf(error) || String(error),
      stack: error instanceof Error ? error.stack : undefined,
      ref,
    });
  } catch {
    // The log is a convenience; never fail the screen over it.
  }
};

/**
 * Why something failed, in words the user can act on: the reason the app
 * gave, or — for a fault in the app — "unexpected problem" with a code that
 * is also written, with the details, to the error log.
 */
export const describeError = (error: unknown, where = 'window'): string => {
  const reason = plainReason(error);
  if (reason) return reason;
  const ref = newErrorRef();
  logToErrorLog(where, error, ref);
  return unexpectedMessage(ref);
};

type ToastKind = 'error' | 'warning' | 'info' | 'success';

/**
 * A stable id for a toast: the same kind, title and body is the same toast.
 * Clicking Submit five times then shows one warning, not five.
 */
export const toastKey = (kind: ToastKind, title: string, body = ''): string =>
  `${kind}|${title}|${body}`;

/**
 * Where a toast appears on the screen being shown now. Bottom-LEFT everywhere
 * (it covers only names and ranks there), except the scoring screen
 * (`/heat-race`): its boat table runs down the left and, with boats missing,
 * is longer than the finish-order column on the right, so a left toast would
 * cover exactly the amber "Missing" rows the judge must click next. The
 * right column's lower area is free. The same while boats are entered: the
 * form is on the left, with its button at the foot. Read from the page at the moment the
 * toast is shown, so no call site has to know.
 */
export const toastPosition = (): ToastPosition =>
  typeof window !== 'undefined' &&
  (/\/heat-race(?:[/?]|$)/.test(window.location?.hash ?? '') ||
    document.querySelector('.entries-layout.is-adding') !== null)
    ? 'bottom-right'
    : 'bottom-left';

/**
 * How long a toast that closes by itself stays: long enough for a slow reader
 * of English to see it and read it to the end (150 words a minute), and never
 * less than `least`. "Race saved" goes in 5 seconds; three sentences on why
 * the Final Series cannot start, and what to do, stay for 20.
 */
export const readingMs = (title: string, body = '', least = 5000): number => {
  const words = `${title} ${body}`.trim().split(/\s+/).length;
  return Math.max(least, 2000 + words * 400);
};

/** Messages that are about the computer, not about what is on screen. */
export const BACKUP_TOAST = 'automatic-backup-status';
const BACKGROUND = 'background|';

/** The events on screen are others now: what was said about them goes. */
export const dismissReports = (): void => {
  document.querySelectorAll('.Toastify__toast').forEach(({ id }) => {
    if (id && id !== BACKUP_TOAST && !id.startsWith(BACKGROUND)) {
      toast.dismiss(id);
    }
  });
};

/**
 * Show a toast with a bold title and the explanation under it. An identical
 * toast that is still on screen is refreshed instead of stacked.
 */
const showToast = (
  kind: ToastKind,
  title: string,
  body: string | undefined,
  options: ToastOptions,
  toastId = toastKey(kind, title, body),
  ofPage = false,
): void => {
  const content = React.createElement(ToastMessage, { title, body, ofPage });
  const placed = { ...options, position: toastPosition() };
  if (toast.isActive(toastId)) {
    toast.update(toastId, { render: content, ...placed });
    if (!ofPage) bringToastBack(toastId);
    return;
  }
  toast[kind](content, { ...placed, toastId });
};

export const reportError = (
  title: string | undefined,
  error?: unknown,
): void => {
  // The raw detail stays in the console and the error log; the screen gets
  // what happened (the title) and why (the reason, in plain words).
  if (error !== undefined) {
    // eslint-disable-next-line no-console
    console.error(title ?? 'Application error', error);
  }
  const heading =
    title && title.trim() ? title : 'Something went wrong. Please try again.';
  const reason =
    error === undefined ? null : describeError(error, heading.slice(0, 200));
  // Errors stay on screen until dismissed so slower readers never miss them.
  showToast(
    'error',
    heading,
    reason && reason !== heading ? reason : undefined,
    { autoClose: false, closeOnClick: true },
  );
};

/**
 * What went wrong with no screen waiting for it: in the background, or a read
 * whose failure no screen shows. One of a kind at a time, and it stays.
 */
export const reportBackground = (
  { kind, title, message }: BackgroundProblem,
  toastId = `${BACKGROUND}${title}`,
): void =>
  showToast(
    kind === 'error' ? 'error' : 'warning',
    title,
    message,
    { autoClose: false, closeOnClick: true },
    toastId,
    true,
  );

/** A neutral notice: something to know, nothing went wrong and nothing was done. */
export const reportInfo = (message?: string, title = 'Notice'): void => {
  const body = message || 'Done.';
  showToast('info', title, body, { autoClose: readingMs(title, body) });
};

/**
 * Something the user asked for was done: green edge and a tick, the colour
 * "done" has everywhere else. The title names what happened ("Heats created",
 * "Race saved"), never just "Success"; the body is optional.
 */
export const reportSuccess = (title: string, message?: string): void => {
  showToast('success', title, message, {
    autoClose: readingMs(title, message),
  });
};

/** How long a warning whose problem is also marked on the page stays, at least. */
const INLINE_WARNING_MS = 8000;

// Blocking validation the user must act on (e.g. "these sail numbers are not in
// this heat", "some boats are not scored yet"). Unlike reportInfo these do NOT
// auto-dismiss, so a slower reader has time to read multi-step instructions
// before they vanish. `white-space: pre-line` on the toast body (see App.css)
// keeps the numbered "1) … 2) …" steps on separate lines.
//
// `inline: true` is for a warning whose problem is ALSO marked where it is
// (the missing boats in the boat table, the red leaderboard cells): that mark
// is the lasting signal, so the toast closes by itself once it can be read
// (`readingMs`, at least INLINE_WARNING_MS; it pauses while the pointer or keyboard focus is on it)
// instead of sitting over the work. Say so explicitly; a warning with no
// mark on the page must stay until it is dismissed.
//
// `ofPage: true` is for a warning the page behind raises by itself, whatever
// the user is doing: when a dialog is open it waits until that closes, rather
// than lie on the dialog's buttons (utils/toastsBehindDialog).
export const reportWarning = (
  message?: string,
  title = 'Please check',
  {
    toastId = undefined,
    inline = false,
    ofPage = false,
  }: { toastId?: string; inline?: boolean; ofPage?: boolean } = {},
): void => {
  const body = message || 'Please review your input.';
  showToast(
    'warning',
    title,
    body,
    {
      autoClose: inline ? readingMs(title, body, INLINE_WARNING_MS) : false,
      closeOnClick: true,
    },
    toastId,
    ofPage,
  );
};

const safeString = (value: unknown, fallback: string): string =>
  typeof value === 'string' && value.trim() ? value : fallback;

/**
 * Asks in a dialog with a primary action, Cancel and, when `extraLabel` is
 * given, an alternative action between them. Resolves to which button was pressed:
 * 'confirm', 'extra', or 'cancel' (also returned on Escape/backdrop dismiss).
 */
export const confirmChoice = (
  message?: string,
  title = 'Please confirm',
  options: ConfirmChoiceOptions = {},
): Promise<ConfirmChoice> =>
  requestConfirm({
    title,
    body: message || 'Are you sure you want to continue?',
    confirmLabel: safeString(options?.confirmLabel, 'Confirm'),
    cancelLabel: safeString(options?.cancelLabel, 'Cancel'),
    // Default to the neutral "proceed" colour (matching AppModal). Red is
    // reserved for genuinely destructive confirms, which opt in via
    // confirmClassName: 'btn-danger'. This stops benign confirms (start final
    // series, create new heats, continue anyway…) from signalling danger.
    confirmClassName: safeString(options?.confirmClassName, 'btn-success'),
    extraLabel: options?.extraLabel,
    extraClassName: safeString(options?.extraClassName, 'btn-danger'),
  });

/** A yes/no question: true when the primary action was chosen. */
export const confirmAction = async (
  message?: string,
  title?: string,
  options: ConfirmOptions = {},
): Promise<boolean> =>
  (await confirmChoice(message, title, options)) === 'confirm';
