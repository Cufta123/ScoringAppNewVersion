import {
  classifyDatabaseFailure,
  newErrorRef,
} from '../shared/errors/explainError';
import type { BackgroundProblem } from '../shared/ipc';
import { logError } from './errorLog';

/**
 * What went wrong while nobody was waiting for an answer: a copy, the history,
 * a file the app keeps for itself, a fault outside any call. It used to be in
 * the error log only. Now the user is told each time: what it means for the
 * results, why, and what to do. (A call from the window answers with its own
 * failure: ipcHandlers/handle.ts.)
 */

type Send = (problem: BackgroundProblem) => void;

let send: Send | null = null;
let waiting: BackgroundProblem[] = [];
const told = new Set<string>();

/** The page listens; what happened before it did is told now. */
export function windowListens(to: Send): void {
  send = to;
  const kept = waiting;
  waiting = [];
  kept.forEach(to);
}

/** The page is gone or loads again: keep what happens until it listens. */
export function windowIsAway(): void {
  send = null;
}

/** Tell the user something about the app itself that is no single error. */
export function tellUser(problem: BackgroundProblem): void {
  if (send) send(problem);
  else waiting.push(problem);
}

/** Why, in words, and what to do about it. */
export function causeOf(error: unknown, ref: string): string {
  switch (classifyDatabaseFailure(error)) {
    case 'full':
      return 'The disk is full. Free some space on this computer.';
    case 'readonly':
    case 'unreadable':
      return 'The app cannot write in its data folder. Check that the drive is connected and not read-only.';
    case 'damaged':
      return 'The data file is damaged. Close the app and start it again: it then opens its last safety copy by itself.';
    default:
      return `If it happens again, tell us with Help > Report a problem (code ${ref}).`;
  }
}

interface Report {
  /** For the error log: what the app was doing. */
  where: string;
  error: unknown;
  /** What did not work, as the user knows it. */
  title: string;
  /** What it means for the results. */
  meaning: string;
  /** Something tried again and again is told the first time only. */
  once?: boolean;
}

/** Log an error nobody was waiting for, and tell the user. */
export default function reportProblem({
  where,
  error,
  title,
  meaning,
  once = false,
}: Report): void {
  const ref = newErrorRef();
  logError(where, error, { ref, kind: 'background' });
  if (once && told.has(title)) return;
  told.add(title);
  tellUser({
    kind: 'error',
    title,
    message: `${meaning} ${causeOf(error, ref)}`,
  });
}
