/** @jest-environment node */
/** Finish orders typed in but not submitted: the file, and what comes back. */
import fs from 'fs';
import os from 'os';
import path from 'path';
import createFinishDrafts from '../main/functions/finishDrafts';
import { fromDraft, toDraft } from '../renderer/utils/finishDraft';
import {
  addFinishers,
  emptyFinishEntry,
  setBoatPenalty,
  toggleTie,
} from '../renderer/utils/finishEntry';
import type { FinishDraft } from '../shared/finishDraft';

const RACE = { heatName: 'Heat A1', raceNumber: 2 };
const BOATS = ['101', '102', 'ITA 12', '104'];
/** Two boats level, one with a code that lost her place. */
const entry = () =>
  setBoatPenalty(
    toggleTie(addFinishers(emptyFinishEntry(), BOATS, BOATS), '102', 1),
    'ITA 12',
    'DNF',
  );

describe('the entry', () => {
  it('comes back exactly as it was, through the file', () => {
    const kept = JSON.parse(JSON.stringify(toDraft(RACE, entry())));
    const back = fromDraft(kept, RACE, BOATS)!;
    expect(back).toEqual(entry());
    // Also what is only seen in the next edit: she returns to her own place.
    expect(setBoatPenalty(back, 'ITA 12', '')).toEqual(
      setBoatPenalty(entry(), 'ITA 12', ''),
    );
  });

  it.each([
    ['the heat was raced since', { ...RACE, raceNumber: 3 }, BOATS],
    ['the heat has another name', { ...RACE, heatName: 'Heat B1' }, BOATS],
    ['a boat in it left the heat', RACE, ['101', '102', '104']],
  ])('does not come back when %s', (_why, race, boats) => {
    expect(fromDraft(toDraft(RACE, entry()), race, boats)).toBeNull();
  });

  it('comes back when a boat joined the heat', () => {
    expect(
      fromDraft(toDraft(RACE, entry()), RACE, [...BOATS, '105']),
    ).not.toBeNull();
  });

  it('is nothing when nothing was kept', () => {
    expect(fromDraft(null, RACE, BOATS)).toBeNull();
    expect(
      fromDraft(toDraft(RACE, emptyFinishEntry()), RACE, BOATS),
    ).toBeNull();
  });
});

describe('the file', () => {
  let dir: string;
  let file: string;
  const draft = (raceNumber: number, savedAt = new Date().toISOString()) =>
    ({ ...toDraft(RACE, entry()), raceNumber, savedAt }) as FinishDraft;

  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'iom-drafts-'));
    file = path.join(dir, 'finish-drafts.json');
  });
  afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

  it('has each heat apart, after a new start of the app too', async () => {
    const drafts = createFinishDrafts(file);
    expect(drafts.read(1, 5)).toBeNull();
    await drafts.keep(1, 5, draft(1));
    await drafts.keep(1, 6, draft(2));
    const next = createFinishDrafts(file);
    expect(next.read(1, 5)?.raceNumber).toBe(1);
    expect(next.read(1, 6)?.raceNumber).toBe(2);
    expect(next.read(2, 5)).toBeNull();
    await next.keep(1, 5, null);
    expect(createFinishDrafts(file).read(1, 5)).toBeNull();
    expect(createFinishDrafts(file).read(1, 6)?.raceNumber).toBe(2);
  });

  it('has the last of many quick changes', async () => {
    const drafts = createFinishDrafts(file);
    await Promise.all(
      Array.from({ length: 30 }, (_, i) => drafts.keep(1, 5, draft(i))),
    );
    expect(createFinishDrafts(file).read(1, 5)?.raceNumber).toBe(29);
    expect(fs.readdirSync(dir)).toEqual(['finish-drafts.json']);
  });

  it('works again after a write that failed', async () => {
    const drafts = createFinishDrafts(path.join(dir, 'gone', 'd.json'));
    await expect(drafts.keep(1, 5, draft(1))).rejects.toThrow('ENOENT');
    fs.mkdirSync(path.join(dir, 'gone'));
    await drafts.keep(1, 5, draft(2));
    expect(
      createFinishDrafts(path.join(dir, 'gone', 'd.json')).read(1, 5),
    ).toMatchObject({ raceNumber: 2 });
  });

  it('lets go of a month-old one, and of a file it cannot read', async () => {
    const old = new Date(Date.now() - 31 * 24 * 60 * 60 * 1000).toISOString();
    await createFinishDrafts(file).keep(1, 5, draft(1, old));
    expect(createFinishDrafts(file).read(1, 5)).toBeNull();
    fs.writeFileSync(file, '{"1/5":');
    expect(createFinishDrafts(file).read(1, 5)).toBeNull();
  });
});
