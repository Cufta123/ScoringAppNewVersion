/**
 * Whether the folder a backup file was picked from has a newer copy of the
 * same event. A stick used in two computers has "Kup.json" of the first and
 * "Kup (2).json" of the second (usbCopy.ts), and the name does not say which
 * has the last races.
 */
import fs from 'fs';
import path from 'path';
import type { EventSnapshotInput } from '../../shared/eventSnapshot';
import type { BackupCopy } from '../../shared/rows';

/** No event's file is near this big. */
const MAX_BYTES = 30 * 1024 * 1024;

/** What the event is called, however an import had to name it, and its start. */
const eventOf = (snapshot: EventSnapshotInput): string | null => {
  const event = snapshot?.tables?.Events?.[0];
  const name = String(event?.event_name ?? '')
    .replace(/ \((imported|restored)( \d+)?\)$/, '')
    .trim()
    .toLowerCase();
  return name ? `${name} ${event?.start_date}` : null;
};

const copyAt = (
  file: string,
  snapshot: EventSnapshotInput,
): BackupCopy | null => {
  const savedAt = String(snapshot?.exportedAt ?? '');
  return Number.isNaN(Date.parse(savedAt))
    ? null
    : { file, fileName: path.basename(file), savedAt };
};

const read = (file: string): EventSnapshotInput | null => {
  try {
    if (fs.statSync(file).size > MAX_BYTES) return null;
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return null; // Not a backup, or not readable: nothing to offer.
  }
};

/** The picked file and the newest other copy, when that one is newer. */
export default function newerCopy(
  file: string,
  snapshot: EventSnapshotInput,
): { chosen: BackupCopy; newest: BackupCopy } | null {
  const event = eventOf(snapshot);
  const chosen = copyAt(file, snapshot);
  if (!event || !chosen) return null;
  let names: string[];
  try {
    names = fs.readdirSync(path.dirname(file));
  } catch {
    return null;
  }
  const [newest] = names
    .filter((name) => /^[^.].*\.json$/i.test(name) && name !== chosen.fileName)
    .flatMap((name) => {
      const other = path.join(path.dirname(file), name);
      const found = read(other);
      const copy = found && eventOf(found) === event && copyAt(other, found);
      return copy ? [copy] : [];
    })
    .filter((copy) => Date.parse(copy.savedAt) > Date.parse(chosen.savedAt))
    .sort((a, b) => Date.parse(b.savedAt) - Date.parse(a.savedAt));
  return newest ? { chosen, newest } : null;
}
