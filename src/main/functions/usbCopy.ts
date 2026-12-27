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
 * copy before.
 *
 * Each file begins with a mark: whose it is (this computer and event) and what
 * it holds. What is on the stick is always read from the marks, never
 * remembered, so two sticks used in turn are each brought up to date. A file
 * without this computer's mark (another laptop's, of an event with the same
 * name) is never written over: the copy gets a name of its own.
 */
import { createHash, randomUUID } from 'crypto';
import fs from 'fs';
import path from 'path';
import {
  USB_COPY_FOLDER,
  type UsbCopyProblem,
  type UsbCopyStatus,
} from '../../shared/usbCopy';
import { cleanFileName } from './exportDocument';

/** The mark at the start of every file. */
interface Mark {
  /** "<computer>/<event id>". */
  of: string;
  /** Of the content, without the moment it was written. */
  hash: string;
  /** Length of everything after the mark: a shorter file is damaged. */
  bytes: number;
}

/** What is remembered between runs, in a file beside the database. */
interface Remembered {
  /** This computer, in the marks. */
  computer: string;
  folder: string | null;
  /** The folder was on another disk when it was picked. */
  otherDisk: boolean;
  lastCopyAt: string | null;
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
  /**
   * The data went back to an older safety copy: from now on this is another
   * computer to the stick, so its newer files are not written over.
   */
  keepWhatIsThere(): void;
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

const sizeOf = async (file: string): Promise<number | null> => {
  try {
    return (await fs.promises.stat(file)).size;
  } catch (error) {
    if ((error as { code?: unknown }).code === 'ENOENT') return null;
    throw error;
  }
};

const MARK_START = '{"usbCopy":';

/** The file's text: the event's backup file with the mark as its first key. */
const markedText = (of: string, hash: string, rest: string): string => {
  const mark: Mark = { of, hash, bytes: Buffer.byteLength(rest) };
  return `${MARK_START}${JSON.stringify(mark)},${rest}`;
};

interface FileThere {
  /** null: not a file of this app's copies. */
  mark: Mark | null;
  /** All of it was written. */
  whole: boolean;
}

/** What the stick has under this name; null when nothing. */
async function look(file: string): Promise<FileThere | null> {
  let handle: fs.promises.FileHandle;
  try {
    handle = await fs.promises.open(file, 'r');
  } catch (error) {
    if ((error as { code?: unknown }).code === 'ENOENT') return null;
    throw error;
  }
  try {
    const { buffer, bytesRead } = await handle.read(
      Buffer.alloc(400),
      0,
      400,
      0,
    );
    const start = buffer.toString('utf8', 0, bytesRead);
    const end = start.indexOf('},');
    if (!start.startsWith(MARK_START) || end < 0) {
      return { mark: null, whole: true };
    }
    const mark: Mark = JSON.parse(start.slice(MARK_START.length, end + 1));
    const { size } = await handle.stat();
    return { mark, whole: size === end + 2 + mark.bytes };
  } catch (error) {
    if (error instanceof SyntaxError) return { mark: null, whole: true };
    throw error;
  } finally {
    await handle.close();
  }
}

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

function remembered(settingsFile: string): Remembered {
  try {
    const read = JSON.parse(fs.readFileSync(settingsFile, 'utf8'));
    return {
      computer:
        typeof read.computer === 'string' ? read.computer : randomUUID(),
      folder: typeof read.folder === 'string' ? read.folder : null,
      otherDisk: read.otherDisk === true,
      lastCopyAt: typeof read.lastCopyAt === 'string' ? read.lastCopyAt : null,
    };
  } catch {
    // Never set up, or not readable: the stick is picked again.
    return {
      computer: randomUUID(),
      folder: null,
      otherDisk: false,
      lastCopyAt: null,
    };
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
  /** Each event's content as it was then. */
  const hashes = new Map<number, string>();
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

  const ownerMark = (eventId: number) => `${memory.computer}/${eventId}`;

  /**
   * The file for an event: one it has or a name nobody has. The stick is
   * asked for each name, as only it knows which names it takes for one ("Kup"
   * and "KUP", an "Š" as one letter or two).
   */
  const fileFor = async (dir: string, eventId: number, eventName: string) => {
    // "Kup 2026/27": cleanFileName would take the slash for a folder. And
    // short enough that the number is not what it cuts off.
    const stem = eventName
      .normalize('NFC')
      .replace(/[\\/]/g, '-')
      .slice(0, 100);
    for (let n = 1; ; n += 1) {
      const number = n === 1 ? '' : ` (${n})`;
      const file = path.join(
        dir,
        cleanFileName(`${stem}${number}.json`, 'json'),
      );
      // eslint-disable-next-line no-await-in-loop
      const there = await look(file);
      if (!there || there.mark?.of === ownerMark(eventId)) {
        return { file, there };
      }
    }
  };

  /**
   * Whether the file had to be written. `nothingNew`: the event is as it was,
   * only the stick may not be.
   */
  const copyEvent = async (
    dir: string,
    { eventId, name }: { eventId: number; name: string },
    nothingNew: boolean,
  ): Promise<boolean> => {
    const { file, there } = await fileFor(dir, eventId, name);
    const has = (hash: string | undefined) =>
      there?.whole === true && there.mark?.hash === hash;
    if (nothingNew && has(hashes.get(eventId))) return false;

    const { exportedAt, ...content } = read(eventId);
    const hash = createHash('sha256')
      .update(JSON.stringify([name, content]))
      .digest('hex');
    hashes.set(eventId, hash);
    if (has(hash)) return false;
    const rest = JSON.stringify({ exportedAt, ...content }).slice(1);
    await writeWhole(file, markedText(ownerMark(eventId), hash, rest));
    remember({ ...memory, lastCopyAt: new Date().toISOString() });
    return true;
  };

  /**
   * An event's file from before it was renamed would be taken for the event.
   * It is known by what it holds: the file as it is now is never removed.
   */
  const removeOld = async (dir: string, eventIds: number[]) => {
    const now = new Map(
      eventIds.map((id) => [ownerMark(id), hashes.get(id)] as const),
    );
    const names = (await fs.promises.readdir(dir)).filter(
      (name) => /\.json$/i.test(name) && !name.startsWith('.'),
    );
    await Promise.all(
      names.map(async (name) => {
        // As it was written. A Mac lists "Š" as two characters, and on exFAT
        // removing it by that name says it worked but does nothing.
        const file = path.join(dir, name.normalize('NFC'));
        const mark = (await look(file))?.mark;
        const hash = mark && now.get(mark.of);
        if (hash && hash !== mark.hash) await fs.promises.rm(file);
      }),
    );
  };

  const copyAll = async (folder: string) => {
    let unreadable: unknown = null;
    let wrote = false;
    try {
      const count = changeCount();
      const nothingNew = copiedAt === count;
      // The picked folder must be there: making it would put the copies on
      // the computer's own disk, where the stick used to be.
      const { dev } = await fs.promises.stat(folder);
      const here = dev === (await fs.promises.stat(path.dirname(dbPath))).dev;
      // The stick is out, and an empty folder stands where it was.
      if (here && memory.otherDisk) {
        throw Object.assign(new Error('The stick is out.'), { code: 'ENODEV' });
      }
      if (!here && !memory.otherDisk) remember({ ...memory, otherDisk: true });
      sameDisk = here;
      const dir = path.join(folder, USB_COPY_FOLDER);
      // Not `recursive`: that would make the stick's own folder as well.
      await fs.promises.mkdir(dir).catch((error) => {
        if (error.code !== 'EEXIST') throw error;
      });
      const readMe = path.join(dir, 'READ ME.txt');
      if ((await sizeOf(readMe)) === null) {
        await writeWhole(readMe, `${BOM}${READ_ME.replace(/\n/g, '\r\n')}`);
      }
      const events = listEvents();
      // One event at a time, with a breath between them for the window.
      // eslint-disable-next-line no-restricted-syntax
      for (const event of events) {
        if (memory.folder !== folder) return;
        try {
          // eslint-disable-next-line no-await-in-loop
          if (await copyEvent(dir, event, nothingNew)) wrote = true;
        } catch (error) {
          // An event that cannot be read must not keep the others back.
          if (!(error instanceof UnreadableEvent)) throw error;
          unreadable = error.cause;
        }
      }
      if (unreadable) throw unreadable;
      if (wrote || !nothingNew) {
        await removeOld(
          dir,
          events.map((event) => event.eventId),
        );
      }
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
        ...memory,
        folder,
        otherDisk: false,
        lastCopyAt: same ? memory.lastCopyAt : null,
      });
      copiedAt = null;
      return copy(true);
    },
    stop() {
      if (settling) clearTimeout(settling);
      settling = null;
      problem = null;
      sameDisk = false;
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
    keepWhatIsThere() {
      remember({ ...memory, computer: randomUUID() });
    },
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
