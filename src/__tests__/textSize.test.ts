/** @jest-environment node */
import fs from 'fs';
import os from 'os';
import path from 'path';
import createTextSize from '../main/functions/textSize';

let folder: string;
let file: string;
const window = { setZoomFactor: jest.fn() };
const zoom = () => window.setZoomFactor.mock.lastCall?.[0];

beforeEach(() => {
  jest.clearAllMocks();
  folder = fs.mkdtempSync(path.join(os.tmpdir(), 'iom-text-'));
  file = path.join(folder, 'text-size.json');
});
afterEach(() => fs.rmSync(folder, { recursive: true }));

it('is normal until chosen, and kept for the next start', async () => {
  const size = createTextSize(file);
  expect(size.current()).toBe('normal');
  await size.set(window, 'largest');
  expect(zoom()).toBe(1.3);

  const next = createTextSize(file);
  expect(next.current()).toBe('largest');
  next.apply(window);
  expect(zoom()).toBe(1.3);
});

it('goes one size at a time and stops at the ends', async () => {
  const size = createTextSize(file);
  await size.step(window, -1);
  expect(size.current()).toBe('normal');
  await size.step(window, 1);
  expect(size.current()).toBe('large');
  await size.step(window, 1);
  await size.step(window, 1);
  expect(size.current()).toBe('largest');
  await size.step(window, 0);
  expect(size.current()).toBe('normal');
  expect(zoom()).toBe(1);
});

it.each(['{', '{"size":"huge"}', 'null'])(
  'a file it cannot use is as none: %s',
  (text) => {
    fs.writeFileSync(file, text);
    expect(createTextSize(file).current()).toBe('normal');
  },
);
