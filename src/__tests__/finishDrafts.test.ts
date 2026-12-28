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
/** The heat: 12 is in it twice, so she is entered by her letters too. */
const HEAT = [
  { boat_id: 1, country: 'CRO', sail_number: 101 },
  { boat_id: 2, country: 'CRO', sail_number: 102 },
  { boat_id: 3, country: 'ITA', sail_number: 12 },
  { boat_id: 4, country: 'CRO', sail_number: 104 },
  { boat_id: 5, country: 'CRO', sail_number: 12 },
];
/** Two boats level, one with a code that lost her place. */
const entry = () =>
  setBoatPenalty(
    toggleTie(addFinishers(emptyFinishEntry(), BOATS, BOATS), '102', 1),
    'ITA 12',
    'DNF',
  );

describe('the entry', () => {
  it('comes back exactly as it was, through the file', () => {
    const kept = JSON.parse(JSON.stringify(toDraft(RACE, entry(), HEAT)));
    const back = fromDraft(kept, RACE, HEAT)!;
    expect(back).toEqual(entry());
    // Also what is only seen in the next edit: she returns to her own place.
    expect(setBoatPenalty(back, 'ITA 12', '')).toEqual(
      setBoatPenalty(entry(), 'ITA 12', ''),
    );
  });

  it.each([
    ['the heat was raced since', { ...RACE, raceNumber: 3 }, HEAT],
    ['the heat has another name', { ...RACE, heatName: 'Heat B1' }, HEAT],
    ['a boat in it left the heat', RACE, HEAT.slice(1)],
  ])('does not come back when %s', (_why, race, boats) => {
    expect(fromDraft(toDraft(RACE, entry(), HEAT), race, boats)).toBeNull();
  });

  it('a boat whose sail number was corrected keeps her place', () => {
    // 102, level with 101, is 77; and ITA 12 is 21, so CRO 12 is just 12.
    const corrected = HEAT.map((boat) => ({
      ...boat,
      sail_number: { 2: 77, 3: 21 }[boat.boat_id as number] ?? boat.sail_number,
    }));
    const back = fromDraft(toDraft(RACE, entry(), HEAT), RACE, corrected)!;
    expect(back.boatNumbers).toEqual(['101', '77', '104', '21']);
    expect(back.penalties).toEqual({ '21': 'DNF' });
    expect([...back.ties]).toEqual(['77::101']);
    // Her code cleared: back to where she crossed.
    expect(setBoatPenalty(back, '21', '').boatNumbers).toEqual([
      '101',
      '77',
      '21',
      '104',
    ]);
  });

  it('two boats whose numbers were exchanged keep their places', () => {
    const exchanged = HEAT.map((boat) => ({
      ...boat,
      sail_number:
        { 1: 104, 4: 101 }[boat.boat_id as number] ?? boat.sail_number,
    }));
    const back = fromDraft(toDraft(RACE, entry(), HEAT), RACE, exchanged)!;
    expect(back.boatNumbers).toEqual(['104', '102', '101', 'ITA 12']);
  });

  it('of an older version, without the boats behind the numbers', () => {
    const { boats: _boats, ...old } = toDraft(RACE, entry(), HEAT);
    expect(fromDraft(old, RACE, HEAT)).toEqual(entry());
    expect(fromDraft(old, RACE, HEAT.slice(1))).toBeNull();
  });

  it('comes back when a boat joined the heat', () => {
    expect(
      fromDraft(toDraft(RACE, entry(), HEAT), RACE, [
        ...HEAT,
        { boat_id: 6, country: 'CRO', sail_number: 105 },
      ]),
    ).not.toBeNull();
  });

  it('is nothing when nothing was kept', () => {
    expect(fromDraft(null, RACE, HEAT)).toBeNull();
    expect(
      fromDraft(toDraft(RACE, emptyFinishEntry(), HEAT), RACE, HEAT),
    ).toBeNull();
  });
});

describe('the file', () => {
  let dir: string;
  let file: string;
  const draft = (raceNumber: number, savedAt = new Date().toISOString()) =>
    ({ ...toDraft(RACE, entry(), HEAT), raceNumber, savedAt }) as FinishDraft;

  const raceOf = (heatName: string, raceNumber = 1) => ({
    heatName,
    raceNumber,
  });
  const A = raceOf('Heat A1');
  const B = raceOf('Heat B1');

  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'iom-drafts-'));
    file = path.join(dir, 'finish-drafts.json');
  });
  afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

  it('has each heat apart, after a new start of the app too', async () => {
    const drafts = createFinishDrafts(file);
    expect(drafts.read(1, A)).toBeNull();
    await drafts.keep(1, A, draft(1));
    await drafts.keep(1, B, draft(2));
    const next = createFinishDrafts(file);
    expect(next.read(1, A)?.raceNumber).toBe(1);
    expect(next.read(1, B)?.raceNumber).toBe(2);
    expect(next.read(2, A)).toBeNull();
    await next.keep(1, A, null);
    expect(createFinishDrafts(file).read(1, A)).toBeNull();
    expect(createFinishDrafts(file).read(1, B)?.raceNumber).toBe(2);
  });

  it('has the order of each race of a heat apart', async () => {
    const drafts = createFinishDrafts(file);
    await drafts.keep(1, raceOf('Heat A1', 2), draft(2));
    await drafts.keep(1, A, draft(1));
    await drafts.keep(1, A, null);
    expect(drafts.read(1, A)).toBeNull();
    expect(drafts.read(1, raceOf('Heat A1', 2))?.raceNumber).toBe(2);
  });

  it('has the last of many quick changes', async () => {
    const drafts = createFinishDrafts(file);
    await Promise.all(
      Array.from({ length: 30 }, (_, i) => drafts.keep(1, A, draft(i))),
    );
    expect(createFinishDrafts(file).read(1, A)?.raceNumber).toBe(29);
    expect(fs.readdirSync(dir)).toEqual(['finish-drafts.json']);
  });

  it('works again after a write that failed', async () => {
    const drafts = createFinishDrafts(path.join(dir, 'gone', 'd.json'));
    await expect(drafts.keep(1, A, draft(1))).rejects.toThrow('ENOENT');
    fs.mkdirSync(path.join(dir, 'gone'));
    await drafts.keep(1, A, draft(2));
    expect(
      createFinishDrafts(path.join(dir, 'gone', 'd.json')).read(1, A),
    ).toMatchObject({ raceNumber: 2 });
  });

  it('lets go of a month-old one, and of a file it cannot read', async () => {
    const old = new Date(Date.now() - 31 * 24 * 60 * 60 * 1000).toISOString();
    await createFinishDrafts(file).keep(1, A, draft(1, old));
    expect(createFinishDrafts(file).read(1, A)).toBeNull();
    fs.writeFileSync(file, '{"1/Heat A1/1":');
    expect(createFinishDrafts(file).read(1, A)).toBeNull();
  });
});
