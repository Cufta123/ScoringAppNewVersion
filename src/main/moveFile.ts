/**
 * Give a finished file its name, in place of the one that has it. On Windows
 * an antivirus or the search indexer often holds a file just written for a
 * moment, and moving it then fails as if it were not allowed. It is tried
 * again for about a second, so that is not reported as a failed backup or a
 * read-only stick; what is really not allowed fails as before.
 */
import fs from 'fs';

const HELD = ['EACCES', 'EPERM', 'EBUSY'];
/** Milliseconds to wait before each next try. */
const WAITS = [20, 50, 100, 200, 300, 400];

const isHeld = (error: unknown): boolean =>
  HELD.includes(String((error as { code?: unknown })?.code));

export async function moveFile(from: string, to: string): Promise<void> {
  for (let tries = 0; ; tries += 1) {
    try {
      // eslint-disable-next-line no-await-in-loop
      await fs.promises.rename(from, to);
      return;
    } catch (error) {
      if (tries === WAITS.length || !isHeld(error)) throw error;
      // eslint-disable-next-line no-await-in-loop
      await new Promise((resolve) => {
        setTimeout(resolve, WAITS[tries]);
      });
    }
  }
}

/** The same where nothing may happen in between; the window waits with it. */
export function moveFileSync(from: string, to: string): void {
  const clock = new Int32Array(new SharedArrayBuffer(4));
  for (let tries = 0; ; tries += 1) {
    try {
      fs.renameSync(from, to);
      return;
    } catch (error) {
      if (tries === WAITS.length || !isHeld(error)) throw error;
      Atomics.wait(clock, 0, 0, WAITS[tries]);
    }
  }
}
