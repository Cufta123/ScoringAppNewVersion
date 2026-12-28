/** @jest-environment node */
/**
 * A race taken back is offered when its heat is scored again, exactly as it
 * was entered: real handlers, real SQLite, the real file.
 */
import fs from 'fs';
import { call, handlerRegistry, openDb } from './helpers/mainProcess';
import { realEvent } from './fixtures/realEvent';
import { fromTakenBack } from '../renderer/utils/finishDraft';
import {
  buildPlaceNumbers,
  buildScoredRace,
} from '../renderer/utils/finishOrder';
import type { TakenBackRace } from '../shared/finishDraft';

jest.mock('electron', () =>
  jest.requireActual('./helpers/mainProcess').electronMock(),
);
jest.mock('../main/database/DBManager', () =>
  jest.requireActual('./helpers/mainProcess').dbManagerMock(),
);

let db: any;
let eventId: number;
let heat: number;

/** Two level on 1st, a ZFP on 3rd, one plain, a DSQ and a DNF. */
const SHEET = [
  { place: 1, status: 'FINISHED' },
  { place: 1, status: 'FINISHED' },
  { place: 3, status: 'ZFP' },
  { place: 4, status: 'FINISHED' },
  { place: 0, status: 'DSQ' },
  { place: 0, status: 'DNF' },
];

const boatsIn = () => call('readBoatsByHeat', heat) as Promise<any[]>;
const submit = async () => {
  const boats = await boatsIn();
  const result = await call('submitHeatRaceScoresAtomic', {
    event_id: eventId,
    heat_id: heat,
    placeNumbers: SHEET.map((line, i) => ({
      boatNumber: String(boats[i].sail_number),
      ...line,
    })),
  });
  expect(result.ok).toBe(true);
};
const raceOf = (raceNumber: number) => ({ heatName: 'Heat A1', raceNumber });
const offered = (raceNumber = 0) =>
  call(
    'readFinishDraft',
    eventId,
    raceOf(raceNumber),
  ) as Promise<TakenBackRace | null>;
const pointsNow = () =>
  db
    .prepare('SELECT boat_id, points, status FROM Scores ORDER BY boat_id')
    .all();
/** The offer brought back and submitted from the scoring screen. */
const submitOffer = async (raceNumber: number) => {
  const boats = await boatsIn();
  const entry = fromTakenBack(
    (await offered(raceNumber))!,
    raceOf(raceNumber),
    boats,
  )!;
  const { boatPlaces, missingBoats } = buildScoredRace({
    boatNumbers: entry.boatNumbers,
    penalties: entry.penalties,
    placeNumbers: buildPlaceNumbers(entry.boatNumbers, entry.ties),
    validBoats: boats.map((boat) => String(boat.sail_number)),
  });
  expect(missingBoats).toEqual([]);
  await call('submitHeatRaceScoresAtomic', {
    event_id: eventId,
    heat_id: heat,
    placeNumbers: boatPlaces,
  });
};

beforeAll(() => {
  require('../main/ipcHandlers/EventHandler');
  require('../main/ipcHandlers/HeatRaceHandler');
  require('../main/ipcHandlers/FinishDraftHandler');
  // The history has one entry per call, as in the app.
  const { setCallObserver } = require('../main/ipcHandlers/handle');
  const { journalObserver } = require('../main/functions/changeJournal');
  setCallObserver(journalObserver);
});
beforeEach(async () => {
  db = openDb();
  const event = realEvent(db, call);
  eventId = await event.createEvent('Taken back');
  await event.enterBoats(eventId, [101, 102, 103, 104, 105, 106]);
  await call('createInitialHeatsAtomic', eventId, 1);
  heat = event.heatId(eventId, 'Heat A1');
  await call('keepFinishDraft', eventId, raceOf(0), null);
  await call('keepFinishDraft', eventId, raceOf(1), null);
});
afterEach(() => jest.restoreAllMocks());

it('gives the same race when it is brought back and submitted unchanged', async () => {
  await submit();
  const before = pointsNow();
  expect(await offered()).toBeNull();
  await call('undoLastScoredRaceForHeat', heat);
  expect(pointsNow()).toEqual([]);
  expect(await offered()).toMatchObject({ heatName: 'Heat A1', raceNumber: 0 });
  await submitOffer(0);
  expect(pointsNow()).toEqual(before);
});

it('is offered after going back in the history, the first race of several', async () => {
  const start = await call('readEventHistory', eventId);
  await submit();
  await submit();
  await call('restoreEventToHistoryPoint', eventId, start[0].action_id);
  expect(pointsNow()).toEqual([]);
  expect(await offered()).toMatchObject({ raceNumber: 0 });
});

it('a race still there is not of the next one', async () => {
  await submit();
  await submit();
  await call('undoLastScoredRaceForHeat', heat);
  const offer = (await offered(1))!;
  expect(offer.raceNumber).toBe(1);
  expect(await offered(0)).toBeNull();
  expect(fromTakenBack(offer, raceOf(2), await boatsIn())).toBeNull();
});

it('undoing a race leaves the order typed for the next one alone', async () => {
  await submit();
  const typed = { ...raceOf(1), savedAt: new Date().toISOString(), entry: {} };
  await call('keepFinishDraft', eventId, raceOf(1), typed);
  await call('undoLastScoredRaceForHeat', heat);
  expect(await offered(0)).toMatchObject({ raceNumber: 0 });
  expect(await offered(1)).toEqual(typed);
});

it('a boat with redress is a finisher where she stood, or left out', () => {
  const boats = [1, 2, 3].map((id) => ({
    boat_id: id,
    country: 'CRO',
    sail_number: 100 + id,
  }));
  const entry = fromTakenBack(
    {
      heatName: 'Heat A1',
      raceNumber: 0,
      savedAt: '',
      takenBack: [
        { boatId: 1, status: 'FINISHED', place: 1 },
        { boatId: 3, status: 'RDG1', place: 2 },
        { boatId: 2, status: 'RDG3', place: null },
      ],
    },
    { heatName: 'Heat A1', raceNumber: 0 },
    boats,
  )!;
  expect(entry.boatNumbers).toEqual(['101', '103']);
  expect(entry.penalties).toEqual({});
});

it('the undo goes through when the offer cannot be kept', async () => {
  jest.spyOn(console, 'error').mockImplementation(() => {});
  await submit();
  const open = jest
    .spyOn(fs.promises, 'open')
    .mockRejectedValue(new Error('disk full'));
  const result = await call('undoLastScoredRaceForHeat', heat);
  expect(result.success).toBe(true);
  expect(pointsNow()).toEqual([]);
  await new Promise((resolve) => {
    setTimeout(resolve, 20);
  });
  expect(open).toHaveBeenCalled();
  expect(handlerRegistry.undoLastScoredRaceForHeat).toBeDefined();
});
