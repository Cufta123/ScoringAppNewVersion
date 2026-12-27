import fs from 'fs';
import { moveFile } from '../moveFile';

/**
 * Write a file whole or not at all: under another name, forced onto the disk,
 * and only then put in place of the old one. A power cut or a stick pulled
 * out half-way leaves the file from before.
 */
export default async function writeWhole(
  file: string,
  text: string,
): Promise<void> {
  const unfinished = `${file}.unfinished`;
  try {
    const handle = await fs.promises.open(unfinished, 'w');
    try {
      await handle.writeFile(text, 'utf8');
      await handle.sync();
    } finally {
      await handle.close();
    }
    await moveFile(unfinished, file);
  } catch (error) {
    await fs.promises.rm(unfinished, { force: true }).catch(() => {});
    throw error;
  }
}
