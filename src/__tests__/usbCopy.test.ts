/** @jest-environment node */
/**
 * The copy of every event on a USB stick, on real files: a folder stands for
 * the stick, and taking the folder away for pulling the stick out.
 */
import fs from 'fs';
import os from 'os';
import path from 'path';
import createUsbCopy, { type UsbCopy } from '../main/functions/usbCopy';
import { USB_COPY_FOLDER, type UsbCopyStatus } from '../shared/usbCopy';

let root: string;
let stick: string;
let events: { eventId: number; name: string; results: string }[];
let count: number;
let built: number[];
let errors: unknown[];
let copy: UsbCopy;

const make = () =>
  createUsbCopy({
    settingsFile: path.join(root, 'usb-copy.json'),
    dbPath: path.join(root, 'app.db'),
    listEvents: () => events,
    buildFile: (id) => {
      built.push(id);
      const event = events.find((e) => e.eventId === id)!;
      if (event.results === 'damaged') throw new Error('malformed');
      return {
        exportedAt: `${Math.random()}`,
        results: event.results,
      } as { exportedAt: string };
    },
    changeCount: () => count,
    onError: (error) => errors.push(error),
    settleMs: 20,
    checkMs: 40,
  });

beforeEach(() => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), 'iom-usb-'));
  stick = path.join(root, 'STICK');
  fs.mkdirSync(stick);
  events = [
    { eventId: 1, name: 'Kup Šibenika', results: 'one race' },
    { eventId: 2, name: 'Zima 2026', results: 'none' },
  ];
  count = 1;
  built = [];
  errors = [];
  copy = make();
});
afterEach(() => {
  copy.stop();
  fs.rmSync(root, { recursive: true, force: true });
});

const files = () => fs.readdirSync(path.join(stick, USB_COPY_FOLDER)).sort();
const resultsIn = (name: string) =>
  JSON.parse(fs.readFileSync(path.join(stick, USB_COPY_FOLDER, name), 'utf8'))
    .results;
const wait = (ms: number) =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
const until = async (done: () => boolean) => {
  for (let i = 0; i < 100 && !done(); i += 1) {
    // eslint-disable-next-line no-await-in-loop
    await wait(10);
  }
  expect(done()).toBe(true);
};

it('does nothing until a stick is picked', async () => {
  copy.changed();
  expect(await copy.copyNow()).toMatchObject({ folder: null, problem: null });
  expect(copy.isBehind()).toBe(false);
  expect(built).toEqual([]);
});

it('puts every event on the stick, with a note how to use them', async () => {
  const status = await copy.use(stick);
  expect(status).toMatchObject({ folder: stick, problem: null });
  expect(status.lastCopyAt).toEqual(expect.any(String));
  expect(files()).toEqual([
    'Kup Šibenika.json',
    'READ ME.txt',
    'Zima 2026.json',
  ]);
  expect(resultsIn('Kup Šibenika.json')).toBe('one race');
});

it('writes a changed event again by itself, and only that one', async () => {
  await copy.use(stick);
  const other = path.join(stick, USB_COPY_FOLDER, 'Zima 2026.json');
  const before = fs.readFileSync(other, 'utf8');
  events[0].results = 'two races';
  count += 1;
  expect(copy.isBehind()).toBe(true);
  copy.changed();
  await until(() => resultsIn('Kup Šibenika.json') === 'two races');
  await until(() => !copy.isBehind());
  expect(fs.readFileSync(other, 'utf8')).toBe(before);
});

it('reads nothing from the database while nothing was written', async () => {
  await copy.use(stick);
  built = [];
  copy.changed();
  await copy.copyNow();
  expect(built).toEqual([]);
});

it('says when the stick is gone, and catches up when it is back', async () => {
  const told: UsbCopyStatus[] = [];
  copy.onStatus((status) => told.push(status));
  await copy.use(stick);
  copy.start();
  fs.renameSync(stick, `${stick}-away`);
  await until(() => copy.status().problem === 'missing');
  // Never made again on the computer's own disk.
  expect(fs.existsSync(stick)).toBe(false);

  events[0].results = 'two races';
  count += 1;
  copy.changed();
  await wait(100);
  expect(told.filter((s) => s.problem === 'missing')).toHaveLength(1);

  fs.renameSync(`${stick}-away`, stick);
  await until(() => copy.status().problem === null);
  expect(resultsIn('Kup Šibenika.json')).toBe('two races');
  expect(errors).toEqual([]);
});

it('puts back a file that was deleted from the stick', async () => {
  await copy.use(stick);
  fs.rmSync(path.join(stick, USB_COPY_FOLDER, 'Zima 2026.json'));
  await copy.copyNow();
  expect(files()).toContain('Zima 2026.json');
});

it('never writes over a file of another computer', async () => {
  const dir = path.join(stick, USB_COPY_FOLDER);
  fs.mkdirSync(dir);
  fs.writeFileSync(path.join(dir, 'Zima 2026.json'), '{"results":"theirs"}');
  await copy.use(stick);
  expect(resultsIn('Zima 2026.json')).toBe('theirs');
  expect(resultsIn('Zima 2026 (2).json')).toBe('none');
  events[1].results = 'one';
  count += 1;
  await copy.copyNow();
  expect(files()).toHaveLength(4);
  expect(resultsIn('Zima 2026 (2).json')).toBe('one');
});

it('renames the file with the event', async () => {
  await copy.use(stick);
  events[1].name = 'Zimski kup';
  count += 1;
  await copy.copyNow();
  expect(files()).toEqual([
    'Kup Šibenika.json',
    'READ ME.txt',
    'Zimski kup.json',
  ]);
  // Only in capitals: one and the same file on a stick.
  events[1].name = 'ZIMSKI KUP';
  count += 1;
  await copy.copyNow();
  expect(files().filter((name) => /zimski/i.test(name))).toHaveLength(1);
  expect(files()).toHaveLength(3);
});

it('keeps the file of a deleted event', async () => {
  await copy.use(stick);
  events.pop();
  count += 1;
  await copy.copyNow();
  expect(files()).toContain('Zima 2026.json');
});

it('copies the others when one event cannot be read, and says so', async () => {
  events[0].results = 'damaged';
  expect((await copy.use(stick)).problem).toBe('failed');
  expect(files()).toEqual(['READ ME.txt', 'Zima 2026.json']);
  expect(errors).toHaveLength(1);
});

it('leaves the copy before when the stick is full', async () => {
  await copy.use(stick);
  events[0].results = 'two races';
  count += 1;
  const rename = jest
    .spyOn(fs.promises, 'rename')
    .mockRejectedValue(Object.assign(new Error('full'), { code: 'ENOSPC' }));
  expect((await copy.copyNow()).problem).toBe('full');
  rename.mockRestore();
  expect(resultsIn('Kup Šibenika.json')).toBe('one race');
  expect(files()).toHaveLength(3);
  expect((await copy.copyNow()).problem).toBeNull();
  expect(resultsIn('Kup Šibenika.json')).toBe('two races');
});

it('goes on after the app is started again, with the same files', async () => {
  await copy.use(stick);
  copy = make();
  expect(copy.status().folder).toBe(stick);
  await copy.copyNow();
  expect(files()).toHaveLength(3);

  // Stopped, and the same stick picked again (its inner folder this time).
  copy.stop();
  expect(make().status().folder).toBeNull();
  await copy.use(path.join(stick, USB_COPY_FOLDER));
  expect(copy.status().folder).toBe(stick);
  expect(files()).toHaveLength(3);
});

it('knows a folder on the computer itself is no other place', async () => {
  expect((await copy.use(stick)).sameDisk).toBe(true);
});

it('gives very long names of two events a file each', async () => {
  const long = 'x'.repeat(200);
  events = [
    { eventId: 1, name: `${long}a`, results: 'a' },
    { eventId: 2, name: `${long}b`, results: 'b' },
  ];
  await copy.use(stick);
  expect(files()).toHaveLength(3);
});

it('two copies asked for at once do not run into each other', async () => {
  await Promise.all([copy.use(stick), copy.copyNow(), copy.copyNow()]);
  expect(files()).toHaveLength(3);
});

it('keeps the slash of a name like "Kup 2026/27" out of the file name', async () => {
  events[1].name = 'Kup 2026/27';
  await copy.use(stick);
  expect(files()).toContain('Kup 2026-27.json');
});

it('brings each of two sticks used in turn up to date, one file an event', async () => {
  const second = `${stick}-second`;
  const other = `${stick}-other`;
  const swap = () => {
    fs.renameSync(stick, second);
    fs.renameSync(other, stick);
    fs.renameSync(second, other);
  };
  await copy.use(stick);
  fs.mkdirSync(other);
  swap();
  // As long as before: only the content tells.
  events[0].results = 'two race';
  events[1].name = 'Zimski kup';
  count += 1;
  await copy.copyNow();
  expect(resultsIn('Kup Šibenika.json')).toBe('two race');
  swap();
  expect(resultsIn('Kup Šibenika.json')).toBe('one race');
  await copy.copyNow();
  expect(resultsIn('Kup Šibenika.json')).toBe('two race');
  expect(files()).toEqual([
    'Kup Šibenika.json',
    'READ ME.txt',
    'Zimski kup.json',
  ]);
});

it('writes a file again that was cut short', async () => {
  await copy.use(stick);
  const file = path.join(stick, USB_COPY_FOLDER, 'Zima 2026.json');
  fs.truncateSync(file, fs.statSync(file).size - 3);
  await copy.copyNow();
  expect(resultsIn('Zima 2026.json')).toBe('none');
});

it('does not take an empty folder where the stick was for the stick', async () => {
  // The stick on another disk than the database.
  const real = fs.promises.stat;
  let inside = true;
  const stat = jest.spyOn(fs.promises, 'stat').mockImplementation((async (
    file: string,
  ) => {
    const found = await real(file);
    if (file === stick && inside) found.dev += 1;
    return found;
  }) as typeof fs.promises.stat);
  try {
    expect((await copy.use(stick)).sameDisk).toBe(false);
    inside = false;
    fs.rmSync(path.join(stick, USB_COPY_FOLDER), { recursive: true });
    expect((await copy.copyNow()).problem).toBe('missing');
    expect(fs.readdirSync(stick)).toEqual([]);
    inside = true;
    expect((await copy.copyNow()).problem).toBeNull();
  } finally {
    stat.mockRestore();
  }
});

it('never removes the copy just made, however the stick spells its name', async () => {
  await copy.use(stick);
  const file = path.join(stick, USB_COPY_FOLDER, 'Kup Šibenika.json');
  // A Mac lists the "Š" of a stick as two characters.
  fs.renameSync(file, file.normalize('NFD'));
  events[0].results = 'two races';
  count += 1;
  await copy.copyNow();
  expect(resultsIn('Kup Šibenika.json')).toBe('two races');
  await copy.copyNow();
  expect(resultsIn('Kup Šibenika.json')).toBe('two races');
});

it("keeps the stick's newer files after the computer went back to a safety copy", async () => {
  await copy.use(stick);
  copy.keepWhatIsThere();
  events[0].results = 'none yet';
  count += 1;
  await copy.copyNow();
  expect(resultsIn('Kup Šibenika.json')).toBe('one race');
  expect(resultsIn('Kup Šibenika (2).json')).toBe('none yet');
  // Also after the next start of the app.
  copy.stop();
  copy = make();
  events[0].results = 'one again';
  await copy.use(stick);
  expect(resultsIn('Kup Šibenika.json')).toBe('one race');
  expect(resultsIn('Kup Šibenika (2).json')).toBe('one again');
});
