import type { FinishDraft } from '../../shared/finishDraft';
import type { FinishEntryState } from './finishEntry';
import { normalizeBoatNumber } from './finishOrder';

/** The race a finish order is typed in for. */
interface DraftRace {
  heatName: string;
  raceNumber: number;
}

/** The entry as it is kept between runs of the app. */
export const toDraft = (
  race: DraftRace,
  { ties, autoAdded, ...entry }: FinishEntryState,
): FinishDraft => ({
  ...race,
  savedAt: new Date().toISOString(),
  entry: { ...entry, ties: [...ties], autoAdded: [...autoAdded] },
});

/**
 * The kept entry again, or null when it is not of this race any more: the
 * heat has been raced or renamed since, or a boat in it is not in the heat.
 */
export function fromDraft(
  draft: FinishDraft | null | undefined,
  race: DraftRace,
  boatsInHeat: string[],
): FinishEntryState | null {
  if (
    !draft ||
    draft.heatName !== race.heatName ||
    draft.raceNumber !== race.raceNumber
  ) {
    return null;
  }
  const { ties, autoAdded, ...entry } = draft.entry;
  const inHeat = new Set(boatsInHeat.map(normalizeBoatNumber));
  const boats = [...entry.boatNumbers, ...Object.keys(entry.penalties)];
  if (boats.length === 0) return null;
  if (!boats.every((boat) => inHeat.has(normalizeBoatNumber(boat)))) {
    return null;
  }
  return { ...entry, ties: new Set(ties), autoAdded: new Set(autoAdded) };
}
