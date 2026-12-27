/**
 * The chosen text size, in a small file beside the database, and the window
 * drawn in it. A setting of this computer, not of an event.
 */
import fs from 'fs';
import type { WebContents } from 'electron';
import writeWhole from './writeWhole';
import { isTextSize, TEXT_SIZES, type TextSizeId } from '../../shared/textSize';

type ZoomedWindow = Pick<WebContents, 'setZoomFactor'>;

export interface TextSize {
  current(): TextSizeId;
  /** Draw this window in the chosen size: again after each load and page. */
  apply(window: ZoomedWindow): void;
  set(window: ZoomedWindow, size: TextSizeId): Promise<void>;
  /** One size bigger (1) or smaller (-1), or back to normal (0). */
  step(window: ZoomedWindow, by: 1 | -1 | 0): Promise<void>;
}

function readFile(file: string): TextSizeId {
  try {
    const { size } = JSON.parse(fs.readFileSync(file, 'utf8'));
    return isTextSize(size) ? size : 'normal';
  } catch {
    // Never chosen, or not readable.
    return 'normal';
  }
}

export default function createTextSize(file: string): TextSize {
  let chosen = readFile(file);
  const place = () => TEXT_SIZES.findIndex(({ id }) => id === chosen);
  const apply = (window: ZoomedWindow) =>
    window.setZoomFactor(TEXT_SIZES[place()].zoom);
  const set = async (window: ZoomedWindow, size: TextSizeId) => {
    if (size === chosen) return;
    chosen = size;
    apply(window);
    await writeWhole(file, JSON.stringify({ size }));
  };
  return {
    current: () => chosen,
    apply,
    set,
    step: (window, by) => {
      const next = by === 0 ? 0 : place() + by;
      const last = TEXT_SIZES.length - 1;
      return set(window, TEXT_SIZES[Math.min(Math.max(next, 0), last)].id);
    },
  };
}
