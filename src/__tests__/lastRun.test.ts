/** @jest-environment node */
import fs from 'fs';
import os from 'os';
import path from 'path';
import { runEnds, runStarts } from '../main/functions/lastRun';

describe('how the app ended last time', () => {
  let dir: string;
  const file = () => path.join(dir, 'running');
  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'last-run-'));
  });
  afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

  it('nothing to say the first time, or after it was closed', () => {
    expect(runStarts(file(), { now: 100, computerStarted: 50 })).toBe('closed');
    runEnds(file());
    expect(runStarts(file(), { now: 200, computerStarted: 50 })).toBe('closed');
  });

  it('knows a computer that was started again since', () => {
    runStarts(file(), { now: 100, computerStarted: 50 });
    expect(runStarts(file(), { now: 300, computerStarted: 200 })).toBe(
      'computer',
    );
  });

  it('does not guess when the computer says nothing', () => {
    runStarts(file(), { now: 100, computerStarted: 50 });
    expect(runStarts(file(), { now: 300, computerStarted: 50 })).toBe(
      'unknown',
    );
    fs.writeFileSync(file(), '');
    expect(runStarts(file(), { now: 400, computerStarted: 350 })).toBe(
      'unknown',
    );
  });
});
