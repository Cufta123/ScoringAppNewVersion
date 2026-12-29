/**
 * How the app ended last time. A small file beside the database is there while
 * the app runs; found at the start, it says that the app was never closed: the
 * computer lost its power or was restarted, or the app itself stopped.
 */
import fs from 'fs';
import { logError } from '../errorLog';

/** 'computer': surely the computer; 'unknown': the computer or the app. */
export type LastEnd = 'closed' | 'computer' | 'unknown';

/** Note that the app runs, and say how it ended before. */
export function runStarts(
  file: string,
  { now, computerStarted }: { now: number; computerStarted: number },
): LastEnd {
  let last: LastEnd = 'closed';
  if (fs.existsSync(file)) {
    const startedAt = Number(fs.readFileSync(file, 'utf8'));
    // Windows does not always count a shutdown as a new start of the computer,
    // so the other way round nothing is sure.
    last =
      startedAt > 0 && computerStarted > startedAt ? 'computer' : 'unknown';
  }
  fs.writeFileSync(file, String(now), 'utf8');
  return last;
}

/** Closed as it should be. */
export function runEnds(file: string): void {
  try {
    fs.rmSync(file, { force: true });
  } catch (error) {
    logError('noting that the app was closed', error);
  }
}
