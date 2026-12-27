/** The text size chosen in the Help menu or with Ctrl + (functions/textSize.ts). */
import path from 'path';
import handle from './handle';
import { dbPath } from '../database/DBManager';
import createTextSize, { type TextSize } from '../functions/textSize';
import { isTextSize } from '../../shared/textSize';

let size: TextSize | null = null;

/** Made when first asked for: the data folder is there by then. */
export default function textSize(): TextSize {
  size ??= createTextSize(path.join(path.dirname(dbPath), 'text-size.json'));
  return size;
}

handle('readTextSize', () => textSize().current());

handle('setTextSize', async (event, wanted) => {
  if (!isTextSize(wanted)) throw new Error('There is no such text size.');
  await textSize().set(event.sender, wanted);
});
