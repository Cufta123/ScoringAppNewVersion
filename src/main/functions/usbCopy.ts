/**
 * A copy of every event on a USB stick, kept up to date by itself.
 *
 * The automatic backups (database/backup.ts) are on the laptop's own disk and
 * are lost with it. The user picks the stick once; from then on each event's
 * backup file, the one "Import from backup…" opens on any computer, is
 * written there shortly after every change. A stick that is taken out is
 * looked for again and brought up to date when it is back.
 *
 * A file is written under another name, forced onto the stick and only then
 * put in place of the old one, so a stick pulled out half-way still has the
 * copy before. A file the app did not write (another laptop's, of an event
 * with the same name) is never written over: the copy gets a name of its own.
 */
import { createHash } from 'crypto';
import fs from 'fs';
import path from 'path';
import {
  USB_COPY_FOLDER,
  type UsbCopyProblem,
  type UsbCopyStatus,
} from '../../shared/usbCopy';
import { cleanFileName } from './exportDocument';

interface CopiedFile {
  name: string;
  /** Of what was written, without the moment it was written. */
  hash: string;
  size: number;
}

/** What is remembered between runs, in a file beside the database. */
interface Remembered {
  folder: string | null;
  lastCopyAt: string | null;
  /** By event id. */
  files: Record<string, CopiedFile>;
}

interface UsbCopyOptions {
  settingsFile: string;
  /** The database file: a stick is on another disk than this. */
  dbPath: string;
  /** The events on the list (deleted ones are not copied). */
  listEvents: () => { eventId: number; name: string }[];
  /** An event's backup file; `exportedAt` differs every time. */
  buildFile: (eventId: number) => { exportedAt: string };
  /** Changes with every write to the database. */
  changeCount: () => number;
  onError?: (error: unknown) => void;
  /** After a change, wait for the next one this long before copying. */
  settleMs?: number;
  /** How often a missing stick is looked for, and a present one checked. */
  checkMs?: number;
}

export interface UsbCopy {
  status(): UsbCopyStatus;
  onStatus(listener: (status: UsbCopyStatus) => void): void;
  /** Copy to this folder from now on, everything at once. */
  use(folder: string): Promise<UsbCopyStatus>;
  /** No more copies; the files on the stick stay. */
  stop(): UsbCopyStatus;
  /** Something may have been written: copy soon, if it was. */
  changed(): void;
  /** Bring the stick up to date now. */
  copyNow(): Promise<UsbCopyStatus>;
  /** Changes not on the stick yet, with a stick to put them on. */
  isBehind(): boolean;
  start(): void;
}

const READ_ME = `IOM Regatta Manager: copies of your events
==========================================

Each .json file is one event with its sailors, heats and all results.
The app keeps the files up to date while this stick is in the computer.

If the computer breaks:
  1. Open IOM Regatta Manager on another computer.
  2. On the first screen press "Import from backup..."
  3. Choose the file with the name of your event.


IOM Regatta Manager: kopije tvojih natjecanja
=============================================

Svaka .json datoteka je jedno natjecanje, sa svim jedriličarima, grupama
i rezultatima. Dok je stick u računalu, aplikacija ih sama osvježava.

Ako se računalo pokvari:
  1. Otvori IOM Regatta Manager na drugom računalu.
  2. Na prvom ekranu pritisni "Import from backup..."
  3. Odaberi datoteku s imenom svog natjecanja.
`;

/** Windows reads the file in the right alphabet only with this mark. */
const BOM = '\uFEFF';

const problemOf = (error: unknown): UsbCopyProblem => {
  switch ((error as { code?: unknown })?.code) {
    case 'ENOSPC':
    case 'EDQUOT':
      return 'full';
    case 'EACCES':
    case 'EPERM':
    case 'EROFS':
      return 'readonly';
    case 'ENOENT':
    case 'ENOTDIR':
    case 'ENODEV':
    case 'ENXIO':
      return 'missing';
    default:
      return 'failed';
  }
};

/** As a stick has it: "Kup.json" and "KUP.json" are one file. */
const sameName = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

const sizeOf = async (file: string): Promise<number | null> => {
  try {
    return (await fs.promises.stat(file)).size;
  } catch (error) {
    if ((error as { code?: unknown }).code === 'ENOENT') return null;
    throw error;
  }
};

/** Whole or not at all: see the top of this file. */
async function writeWhole(file: string, text: string): Promise<void> {
  const unfinished = `${file}.unfinished`;
  try {
    const handle = await fs.promises.open(unfinished, 'w');
    try {
      await handle.writeFile(text, 'utf8');
      await handle.sync();
    } finally {
      await handle.close();
    }
    await fs.promises.rename(unfinished, file);
  } catch (error) {
    await fs.promises.rm(unfinished, { force: true }).catch(() => {});
    throw error;
  }
}

/** The event could not be read from the database: nothing the stick did. */
class UnreadableEvent extends Error {
  constructor(readonly cause: unknown) {
    super('The event could not be read.');
  }
}

const NOTHING: Remembered = { folder: null, lastCopyAt: null, files: {} };

function remembered(settingsFile: string): Remembered {
  try {
    const read = JSON.parse(fs.readFileSync(settingsFile, 'utf8'));
    return {
      folder: typeof read.folder === 'string' ? read.folder : null,
      lastCopyAt: typeof read.lastCopyAt === 'string' ? read.lastCopyAt : null,
      files: read.files && typeof read.files === 'object' ? read.files : {},
    };
  } catch {
    // Never set up, or not readable: the stick is picked again.
    return { ...NOTHING };
  }
}

export default function createUsbCopy({
  settingsFile,
  dbPath,
  listEvents,
  buildFile,
  changeCount,
  onError = () => {},
  settleMs = 1500,
  checkMs = 15_000,
}: UsbCopyOptions): UsbCopy {
  let memory = remembered(settingsFile);
  let problem: UsbCopyProblem | null = null;
  let sameDisk = false;
  /** `changeCount` when everything was last found on the stick. */
  let copiedAt: number | null = null;
  let settling: ReturnType<typeof setTimeout> | null = null;
  let running: Promise<void> | null = null;
  let listener: (status: UsbCopyStatus) => void = () => {};
  let told = '';

  const status = (): UsbCopyStatus => ({
    folder: memory.folder,
    lastCopyAt: memory.lastCopyAt,
    problem,
    sameDisk,
  });
  const tell = () => {
    const now = JSON.stringify(status());
    if (now === told) return;
    told = now;
    listener(status());
  };
  const remember = (next: Remembered) => {
    memory = next;
    try {
      const temp = `${settingsFile}.tmp`;
      fs.writeFileSync(temp, JSON.stringify(memory, null, 2), 'utf8');
      fs.renameSync(temp, settingsFile);
    } catch (error) {
      onError(error);
    }
  };

  const read = (eventId: number) => {
    try {
      return buildFile(eventId);
    } catch (error) {
      throw new UnreadableEvent(error);
    }
  };

  /** The name for an event's file: its own from before, else a free one. */
  const nameFor = async (
    dir: string,
    eventId: number,
    eventName: string,
  ): Promise<string> => {
    const mine = memory.files[eventId];
    const others = new Set(
      Object.entries(memory.files)
        .filter(([id]) => Number(id) !== eventId)
        .map(([, file]) => file.name.toLowerCase()),
    );
    // Short enough that the number is not what cleanFileName cuts off.
    const stem = eventName.slice(0, 100);
    for (let n = 1; ; n += 1) {
      const mark = n === 1 ? '' : ` (${n})`;
      const name = cleanFileName(`${stem}${mark}.json`, 'json');
      if (!others.has(name.toLowerCase())) {
        // eslint-disable-next-line no-await-in-loop
        const size = await sizeOf(path.join(dir, name));
        if (size === null) return name;
        if (mine && sameName(mine.name, name) && mine.size === size) {
          return name;
        }
      }
    }
  };

  /** `nothingNew`: only look whether the file is still there. */
  const copyEvent = async (
    dir: string,
    eventId: number,
    eventName: string,
    nothingNew: boolean,
  ) => {
    const mine = memory.files[eventId];
    if (nothingNew && mine) {
      if ((await sizeOf(path.join(dir, mine.name))) === mine.size) return;
    }
    const { exportedAt, ...content } = read(eventId);
    const hash = createHash('sha256')
      .update(JSON.stringify(content))
      .digest('hex');
    const name = await nameFor(dir, eventId, eventName);
    const before = memory.files[eventId];
    if (before?.name === name && before.hash === hash) {
      const there = await sizeOf(path.join(dir, name));
      if (there === before.size) return;
    }
    const text = JSON.stringify({ exportedAt, ...content }, null, 2);
    await writeWhole(path.join(dir, name), text);
    // Renamed since: the file under the old name was this event's too.
    if (before && !sameName(before.name, name)) {
      const old = path.join(dir, before.name);
      if ((await sizeOf(old)) === before.size) await fs.promises.rm(old);
    }
    remember({
      ...memory,
      lastCopyAt: new Date().toISOString(),
      files: {
        ...memory.files,
        [eventId]: { name, hash, size: Buffer.byteLength(text) },
      },
    });
  };

  const copyAll = async (folder: string) => {
    let unreadable: unknown = null;
    try {
      const count = changeCount();
      const nothingNew = copiedAt === count;
      // The picked folder must be there: making it would put the copies on
      // the computer's own disk, where the stick used to be.
      const { dev } = await fs.promises.stat(folder);
      sameDisk = dev === (await fs.promises.stat(path.dirname(dbPath))).dev;
      const dir = path.join(folder, USB_COPY_FOLDER);
      // Not `recursive`: that would make the stick's own folder as well.
      await fs.promises.mkdir(dir).catch((error) => {
        if (error.code !== 'EEXIST') throw error;
      });
      const readMe = path.join(dir, 'READ ME.txt');
      if ((await sizeOf(readMe)) === null) {
        await writeWhole(readMe, `${BOM}${READ_ME.replace(/\n/g, '\r\n')}`);
      }
      // One event at a time, with a breath between them for the window.
      // eslint-disable-next-line no-restricted-syntax
      for (const { eventId, name } of listEvents()) {
        if (memory.folder !== folder) return;
        try {
          // eslint-disable-next-line no-await-in-loop
          await copyEvent(dir, eventId, name, nothingNew);
        } catch (error) {
          // An event that cannot be read must not keep the others back.
          if (!(error instanceof UnreadableEvent)) throw error;
          unreadable = error.cause;
        }
      }
      if (unreadable) throw unreadable;
      copiedAt = count;
      problem = null;
    } catch (error) {
      const found = problemOf(error);
      // Said once, not at every look for a stick that is still away.
      if (found !== problem && found !== 'missing') onError(error);
      copiedAt = null;
      problem = found;
    }
  };

  /** One copy at a time; asked for during one, another follows it. */
  const copy = async (asked: boolean): Promise<UsbCopyStatus> => {
    if (settling) clearTimeout(settling);
    settling = null;
    while (running) {
      // eslint-disable-next-line no-await-in-loop
      await running;
    }
    if (memory.folder !== null) {
      running = copyAll(memory.folder);
      await running;
      running = null;
      // Asked for, and found that the stick has everything: as good as new.
      if (asked && !problem && memory.folder !== null) {
        remember({ ...memory, lastCopyAt: new Date().toISOString() });
      }
      tell();
    }
    return status();
  };

  const isBehind = () => memory.folder !== null && copiedAt !== changeCount();

  return {
    status,
    onStatus(next) {
      listener = next;
    },
    use(picked) {
      // The app's own folder on the stick picked instead of the stick.
      const folder =
        path.basename(picked) === USB_COPY_FOLDER
          ? path.dirname(picked)
          : picked;
      const same = folder === memory.folder;
      remember({
        folder,
        lastCopyAt: same ? memory.lastCopyAt : null,
        files: memory.files,
      });
      copiedAt = null;
      return copy(true);
    },
    stop() {
      if (settling) clearTimeout(settling);
      settling = null;
      problem = null;
      sameDisk = false;
      // The files stay known, so picking the stick again goes on with them.
      remember({ ...memory, folder: null, lastCopyAt: null });
      tell();
      return status();
    },
    changed() {
      if (settling || problem === 'missing' || !isBehind()) return;
      settling = setTimeout(() => copy(false), settleMs);
    },
    copyNow: () => copy(true),
    isBehind,
    start() {
      copy(false);
      const timer = setInterval(() => {
        // Also when nothing changed: the stick may be gone, or back.
        if (!running && !settling) copy(false);
      }, checkMs);
      timer.unref?.();
    },
  };
}
