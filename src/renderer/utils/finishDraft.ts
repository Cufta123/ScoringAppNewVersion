import { holdsPlace } from 'regatta-core';
import { entryKeysFor } from '../../shared/boatKeys';
import type { KeyedBoat } from '../../shared/boatKeys';
import type {
  DraftRace,
  FinishDraft,
  TakenBackRace,
  UnsubmittedOrder,
} from '../../shared/finishDraft';
import { FINISH_ENTRY_PENALTY_CODES } from '../constants/penaltyLabels';
import {
  addFinishers,
  emptyFinishEntry,
  setBoatPenalty,
  toggleTie,
} from './finishEntry';
import type { FinishEntryState } from './finishEntry';
import { getOrderedBoatNumbers, normalizeBoatNumber } from './finishOrder';

/** The entry as it is kept between runs of the app. */
export const toDraft = (
  race: DraftRace,
  { ties, autoAdded, ...entry }: FinishEntryState,
  boatsInHeat: KeyedBoat[],
): UnsubmittedOrder => ({
  ...race,
  savedAt: new Date().toISOString(),
  boats: Object.fromEntries(
    [...entryKeysFor(boatsInHeat)].map(([id, key]) => [key, Number(id)]),
  ),
  entry: { ...entry, ties: [...ties], autoAdded: [...autoAdded] },
});

const isOfRace = (draft: DraftRace, race: DraftRace): boolean =>
  draft.heatName === race.heatName && draft.raceNumber === race.raceNumber;

/** The entry with each boat under the name `nameOf` gives her now. */
function renamed(
  { ties, autoAdded, ...entry }: UnsubmittedOrder['entry'],
  nameOf: (boat: string) => string,
): FinishEntryState {
  const penalties = Object.fromEntries(
    Object.entries(entry.penalties).map(([boat, code]) => [nameOf(boat), code]),
  );
  return {
    boatNumbers: getOrderedBoatNumbers(
      entry.boatNumbers.map((boat) => nameOf(normalizeBoatNumber(boat))),
      penalties,
    ),
    penalties,
    ties: new Set(ties.map((tie) => tie.split('::').map(nameOf).join('::'))),
    autoAdded: new Set(autoAdded.map(nameOf)),
    ...(entry.line ? { line: entry.line.map(nameOf) } : {}),
    ...(entry.levelWith
      ? {
          levelWith: Object.fromEntries(
            Object.entries(entry.levelWith).map(([boat, others]) => [
              nameOf(boat),
              others.map(nameOf),
            ]),
          ),
        }
      : {}),
  };
}

/**
 * The kept entry again, or null when it is not of this race any more: the
 * heat has been raced or renamed since, or a boat in it is not in the heat.
 * A boat whose sail number was corrected in the meantime keeps her place.
 */
export function fromDraft(
  draft: FinishDraft | null | undefined,
  race: DraftRace,
  boatsInHeat: KeyedBoat[],
): FinishEntryState | null {
  if (!draft || !('entry' in draft) || !isOfRace(draft, race)) return null;
  const { entry } = draft;
  const keys = entryKeysFor(boatsInHeat);
  const inHeat = new Set(keys.values());
  const nameNow = (boat: string): string | undefined => {
    // Kept by an older version: only her number is known.
    if (!draft.boats) return inHeat.has(boat) ? boat : undefined;
    return keys.get(String(draft.boats[boat]));
  };
  const boats = [...entry.boatNumbers, ...Object.keys(entry.penalties)];
  if (boats.length === 0) return null;
  if (!boats.every((boat) => nameNow(normalizeBoatNumber(boat)))) return null;
  return renamed(entry, (boat) => nameNow(boat) ?? boat);
}

/**
 * A race taken back, as if it was typed in on the scoring screen: the finish
 * order with its dead heats and codes. A boat with redress or a DPI, which
 * the committee gives on the leaderboard, is a finisher at the place she
 * kept, or left out when she had none. Null when it is not of this race.
 */
export function fromTakenBack(
  draft: TakenBackRace,
  race: DraftRace,
  boatsInHeat: KeyedBoat[],
): FinishEntryState | null {
  if (!isOfRace(draft, race)) return null;
  const keys = entryKeysFor(boatsInHeat);
  const lines = draft.takenBack.map((line) => ({
    ...line,
    boat: keys.get(String(line.boatId)),
    code: FINISH_ENTRY_PENALTY_CODES.includes(line.status) ? line.status : null,
  }));
  if (lines.length === 0 || lines.some(({ boat }) => boat === undefined)) {
    return null;
  }
  const hasPlace = ({ code, place }: (typeof lines)[number]) =>
    place != null && (code === null || holdsPlace(code));
  const finishers = lines
    .filter(hasPlace)
    .sort((a, b) => Number(a.place) - Number(b.place));
  const order = finishers.map(({ boat }) => boat as string);
  let entry = addFinishers(emptyFinishEntry(), [...keys.values()], order);
  finishers.forEach(({ boat, place }, i) => {
    if (i > 0 && finishers[i - 1].place === place) {
      entry = toggleTie(entry, boat as string, i);
    }
  });
  lines.forEach(({ boat, code }) => {
    if (code) entry = setBoatPenalty(entry, boat as string, code);
  });
  return entry;
}
