/** @jest-environment node */
/** A file an antivirus holds for a moment, as on Windows. */
import fs from 'fs';
import os from 'os';
import path from 'path';
import { moveFile, moveFileSync } from '../main/moveFile';

let dir: string;
let from: string;
let to: string;

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'iom-move-'));
  from = path.join(dir, 'new.unfinished');
  to = path.join(dir, 'kept.json');
  fs.writeFileSync(from, 'new');
  fs.writeFileSync(to, 'old');
});
afterEach(() => {
  jest.restoreAllMocks();
  fs.rmSync(dir, { recursive: true, force: true });
});

const failure = (code: string) =>
  Object.assign(new Error(`${code}: rename`), { code });

/**
 * The first `times` moves of `from` fail with `code`. Only of that file: a
 * test file run before this one may still be writing its own.
 */
const holdFor = (times: number, code: string) => {
  let left = times;
  const { rename } = fs.promises;
  const { renameSync } = fs;
  const held = (file: fs.PathLike) => {
    if (file !== from) return false;
    left -= 1;
    return left >= 0;
  };
  return {
    later: jest
      .spyOn(fs.promises, 'rename')
      .mockImplementation(async (...files) => {
        if (held(files[0])) throw failure(code);
        return rename(...files);
      }),
    now: jest.spyOn(fs, 'renameSync').mockImplementation((...files) => {
      if (held(files[0])) throw failure(code);
      renameSync(...files);
    }),
  };
};

const MOVES: [string, (a: string, b: string) => void | Promise<void>][] = [
  ['moveFile', moveFile],
  ['moveFileSync', moveFileSync],
];

describe.each(MOVES)('%s', (_name, move) => {
  it.each(['EPERM', 'EACCES', 'EBUSY'])(
    'waits for a file that is held (%s)',
    async (code) => {
      holdFor(3, code);
      await move(from, to);
      expect(fs.readFileSync(to, 'utf8')).toBe('new');
      expect(fs.existsSync(from)).toBe(false);
    },
  );

  it('gives up after about a second and leaves both files', async () => {
    holdFor(100, 'EPERM');
    const start = Date.now();
    await expect((async () => move(from, to))()).rejects.toThrow('EPERM');
    expect(Date.now() - start).toBeGreaterThan(900);
    expect(Date.now() - start).toBeLessThan(3000);
    expect(fs.readFileSync(to, 'utf8')).toBe('old');
    expect(fs.readFileSync(from, 'utf8')).toBe('new');
  });

  it('does not try again when the reason is another', async () => {
    const { later, now } = holdFor(1, 'ENOSPC');
    await expect((async () => move(from, to))()).rejects.toThrow('ENOSPC');
    const moves = [...later.mock.calls, ...now.mock.calls];
    expect(moves.filter(([file]) => file === from)).toHaveLength(1);
  });
});
