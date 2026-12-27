import { holdsPlace } from 'regatta-core';
import { workingCode } from '../constants/penaltyLabels';
import {
  getOrderedBoatNumbers,
  normalizeBoatNumber,
  pruneTies,
  reorderBoats,
  tieKey,
} from './finishOrder';
import type { SailNumber } from './finishOrder';

/**
 * What the scorer has entered for one heat so far, and the edits that change
 * it. Every edit is a pure function of the previous state, so the scoring
 * screen can apply them through a reducer: two quick clicks in one tick each
 * see the other's result, which a handler closing over the last render cannot
 * promise.
 *
 * Finishing places are NOT stored: they follow from the order and the ties
 * (`buildPlaceNumbers`), so they cannot disagree with them.
 */
export interface FinishEntryState {
  /** The finish order, SHRS 5.3 penalty ordering already applied. */
  boatNumbers: SailNumber[];
  /** Penalty code per boat (a boat with none has no key). */
  penalties: Record<string, string>;
  /** RRS A7 dead heats: keys are `tieKey(lower, upper)`, see finishOrder. */
  ties: Set<string>;
  /**
   * Boats (normalised) that are in the order ONLY because a penalty was picked
   * for them — never clicked or typed. Clearing the penalty takes them out
   * again instead of leaving them behind as orphan finishers.
   */
  autoAdded: Set<string>;
  /**
   * The boats (normalised) in the order they crossed the line, those that lost
   * their place to a code still in their slot. A code picked by mistake and
   * cleared puts her back between the same boats, whatever was entered,
   * removed or moved in between. Kept by `withLine`.
   */
  line?: string[];
  /**
   * For a boat that lost her place to a code: the boats (normalised) she was
   * level with at the line. Clearing the code makes her level with them again.
   */
  levelWith?: Record<string, string[]>;
}

export const emptyFinishEntry = (): FinishEntryState => ({
  boatNumbers: [],
  penalties: {},
  ties: new Set(),
  autoAdded: new Set(),
});

/** An entered-but-unsubmitted result exists (a place or a penalty counts). */
export const hasFinishEntry = (state: FinishEntryState): boolean =>
  state.boatNumbers.length > 0 || Object.keys(state.penalties).length > 0;

/** The finishers of an entry: the boats no code has taken the place from. */
const placed = (
  boatNumbers: SailNumber[],
  penalties: Record<string, string>,
): string[] =>
  boatNumbers
    .filter((boat) => !penalties[boat] || holdsPlace(penalties[boat]))
    .map(normalizeBoatNumber);

/**
 * `line` for the finishers as they are now: a boat with a code stays behind
 * the finisher she crossed behind.
 */
function lineFor(line: string[], finishers: string[], kept: string[]) {
  const current = new Set(finishers);
  const inEntry = new Set(kept);
  const behind = new Map<string | null, string[]>();
  let ahead: string | null = null;
  line.forEach((boat) => {
    if (current.has(boat)) ahead = boat;
    else if (inEntry.has(boat)) {
      behind.set(ahead, [...(behind.get(ahead) ?? []), boat]);
    }
  });
  return [null, ...finishers].flatMap((boat) => [
    ...(boat === null ? [] : [boat]),
    ...(behind.get(boat) ?? []),
  ]);
}

/** The state with its `line` brought up to date; every edit ends here. */
const withLine = (
  state: FinishEntryState,
  before: FinishEntryState,
): FinishEntryState => ({
  ...state,
  line: lineFor(
    before.line ?? placed(before.boatNumbers, before.penalties),
    placed(state.boatNumbers, state.penalties),
    state.boatNumbers.map(normalizeBoatNumber),
  ),
});

/** The boats of `boat`'s dead heat, herself left out (none when not tied). */
const blockOf = (state: FinishEntryState, boat: string): string[] => {
  const boats = state.boatNumbers.map(normalizeBoatNumber);
  const at = boats.indexOf(boat);
  const tied = (index: number) =>
    index > 0 &&
    index < boats.length &&
    state.ties.has(tieKey(boats[index], boats[index - 1]));
  let first = at;
  let last = at;
  while (tied(first)) first -= 1;
  while (tied(last + 1)) last += 1;
  if (at === -1) return [];
  // The boats that crossed level with her and lost their place before her.
  const gone = Object.entries(state.levelWith ?? {})
    .filter(([, others]) => others.includes(boat))
    .map(([other]) => other);
  return [
    ...boats.slice(first, last + 1).filter((other) => other !== boat),
    ...gone,
  ];
};

/**
 * The ties once `boat` is back among the finishers, `order`: level
 * again with the neighbours she crossed level with. When the officer has
 * parted those two in the meantime, she is left level with neither.
 */
const rejoined = (
  state: FinishEntryState,
  order: string[],
  boat: string,
): Set<string> => {
  const block = state.levelWith?.[boat] ?? [];
  const at = order.indexOf(boat);
  const above = block.find((other) => other === order[at - 1]);
  const below = block.find((other) => other === order[at + 1]);
  const ties = new Set(state.ties);
  if (above && below && !ties.has(tieKey(below, above))) return ties;
  if (above) ties.add(tieKey(boat, above));
  if (below) ties.add(tieKey(below, boat));
  return ties;
};

const without = (set: Set<string>, value: string): Set<string> => {
  if (!set.has(value)) return set;
  const next = new Set(set);
  next.delete(value);
  return next;
};

/**
 * Add boats to the finish order. Comparison is on normalised values, so typed
 * input ("101") matches sail numbers stored as numbers or strings; boats that
 * are not in the heat, or already listed, are left out.
 */
export function addFinishers(
  state: FinishEntryState,
  validBoats: SailNumber[],
  sailNumbers: SailNumber[],
): FinishEntryState {
  const existing = new Set(state.boatNumbers.map(normalizeBoatNumber));
  const validSet = new Set(validBoats.map(normalizeBoatNumber));
  const validNew = sailNumbers.filter((n) => {
    const normalized = normalizeBoatNumber(n);
    if (existing.has(normalized) || !validSet.has(normalized)) return false;
    existing.add(normalized);
    return true;
  });
  if (validNew.length === 0) return state;

  // An explicit add overrides any penalty-only auto-add bookkeeping.
  const autoAdded = new Set(state.autoAdded);
  validNew.forEach((n) => autoAdded.delete(normalizeBoatNumber(n)));

  return withLine(
    {
      ...state,
      boatNumbers: getOrderedBoatNumbers(
        [...state.boatNumbers, ...validNew],
        state.penalties,
      ),
      autoAdded,
    },
    state,
  );
}

export function removeFinisher(
  state: FinishEntryState,
  index: number,
): FinishEntryState {
  if (index < 0 || index >= state.boatNumbers.length) return state;
  const remaining = [...state.boatNumbers];
  const [removed] = remaining.splice(index, 1);

  const penalties = { ...state.penalties };
  delete penalties[removed];
  const levelWith = { ...state.levelWith };
  delete levelWith[normalizeBoatNumber(removed)];

  const boatNumbers = getOrderedBoatNumbers(remaining, penalties);
  return withLine(
    {
      boatNumbers,
      penalties,
      ties: pruneTies(boatNumbers, penalties, state.ties),
      autoAdded: without(state.autoAdded, normalizeBoatNumber(removed)),
      levelWith,
    },
    state,
  );
}

/** Move a boat within the order; unchanged when the move is not possible. */
export function moveFinisher(
  state: FinishEntryState,
  fromIndex: number,
  toIndex: number,
): FinishEntryState {
  const next = reorderBoats(
    state.boatNumbers,
    state.penalties,
    state.ties,
    fromIndex,
    toIndex,
  );
  if (!next) return state;
  return withLine(
    { ...state, boatNumbers: next.boats, ties: next.ties },
    state,
  );
}

/**
 * Set or clear a boat's penalty. Picking one adds a boat that is not in the
 * order yet (and remembers that the penalty alone put it there); clearing it
 * takes such a boat out again, but keeps a boat that was added as a finisher.
 */
export function setBoatPenalty(
  state: FinishEntryState,
  boatNumber: SailNumber,
  penalty: string,
): FinishEntryState {
  const norm = normalizeBoatNumber(boatNumber);
  const wasAutoAdded = state.autoAdded.has(norm);
  const wasInList = state.boatNumbers.some(
    (b) => normalizeBoatNumber(b) === norm,
  );

  const autoAdded = new Set(state.autoAdded);
  let { boatNumbers } = state;
  const lostPlace = (code: string | undefined) =>
    Boolean(code) && !holdsPlace(code as string);
  const hadLost = lostPlace(state.penalties[boatNumber]);
  const { line } = state;
  const levelWith = { ...state.levelWith };
  if (!hadLost && lostPlace(penalty)) levelWith[norm] = blockOf(state, norm);
  if (hadLost && !lostPlace(penalty) && line?.includes(norm)) {
    // Back in front of the first finisher who crossed after her.
    const after = new Set(line.slice(line.indexOf(norm) + 1));
    const finishers = new Set(placed(boatNumbers, state.penalties));
    const others = boatNumbers.filter((b) => normalizeBoatNumber(b) !== norm);
    const next = others.findIndex((b) => {
      const key = normalizeBoatNumber(b);
      return finishers.has(key) && after.has(key);
    });
    const at = next === -1 ? finishers.size : next;
    boatNumbers = [...others.slice(0, at), boatNumber, ...others.slice(at)];
  }
  if (penalty) {
    if (!wasInList) {
      autoAdded.add(norm);
      boatNumbers = [...boatNumbers, boatNumber];
    }
  } else {
    autoAdded.delete(norm);
    if (wasAutoAdded) {
      boatNumbers = boatNumbers.filter((b) => normalizeBoatNumber(b) !== norm);
    }
  }

  const penalties = { ...state.penalties, [boatNumber]: penalty };
  if (!penalty) delete penalties[boatNumber];

  const ordered = getOrderedBoatNumbers(boatNumbers, penalties);
  const isBack = hadLost && !lostPlace(penalty);
  const ties = isBack
    ? rejoined(state, placed(ordered, penalties), norm)
    : state.ties;
  if (isBack) delete levelWith[norm];
  return withLine(
    {
      boatNumbers: ordered,
      penalties,
      ties: pruneTies(ordered, penalties, ties),
      autoAdded,
      levelWith,
    },
    state,
  );
}

/** Every boat (normalised) that has a place or a penalty entered. */
const enteredBoats = (
  state: Pick<FinishEntryState, 'boatNumbers' | 'penalties'>,
): Set<string> =>
  new Set(
    [...state.boatNumbers, ...Object.keys(state.penalties)].map(
      normalizeBoatNumber,
    ),
  );

/** The heat's boats that have neither a place nor a penalty yet. */
export function boatsNotEntered(
  validBoats: SailNumber[],
  state: Pick<FinishEntryState, 'boatNumbers' | 'penalties'>,
): SailNumber[] {
  const entered = enteredBoats(state);
  return validBoats.filter((sail) => !entered.has(normalizeBoatNumber(sail)));
}

/** One penalty for those of `boats` that have nothing entered yet. */
export function setPenaltyForRest(
  state: FinishEntryState,
  boats: SailNumber[],
  penalty: string,
): FinishEntryState {
  return boatsNotEntered(boats, state).reduce(
    (next, sail) => setBoatPenalty(next, sail, penalty),
    state,
  );
}

/**
 * Toggle an RRS A7 dead heat: mark or unmark this boat as tied with the boat
 * directly above it in the finish order.
 */
export function toggleTie(
  state: FinishEntryState,
  boatNumber: SailNumber,
  index: number,
): FinishEntryState {
  if (index < 1 || index >= state.boatNumbers.length) return state;
  const key = tieKey(boatNumber, state.boatNumbers[index - 1]);
  const ties = new Set(state.ties);
  if (ties.has(key)) ties.delete(key);
  else ties.add(key);
  return { ...state, ties };
}

export interface ScoringProgress {
  scoredCount: number;
  totalBoats: number;
  /** Every boat of the heat has a place or a penalty. */
  allScored: boolean;
  /** The heat has no boats at all. */
  isEmpty: boolean;
}

/** How many of the heat's boats already have a place or a penalty. */
export function scoringProgress(
  validBoats: SailNumber[],
  state: Pick<FinishEntryState, 'boatNumbers' | 'penalties'>,
): ScoringProgress {
  const assigned = enteredBoats(state);
  const scoredCount = validBoats.filter((sail) =>
    assigned.has(normalizeBoatNumber(sail)),
  ).length;
  const totalBoats = validBoats.length;
  return {
    scoredCount,
    totalBoats,
    allScored: totalBoats > 0 && scoredCount === totalBoats,
    isEmpty: totalBoats === 0,
  };
}

/**
 * The boats that were reported missing by a failed submit AND still have
 * neither a place nor a penalty. A boat leaves the list the moment it gets
 * one (and comes back if that is taken away again before the next submit).
 */
export function stillMissingBoats(
  marked: SailNumber[],
  state: Pick<FinishEntryState, 'boatNumbers' | 'penalties'>,
): SailNumber[] {
  if (marked.length === 0) return marked;
  const assigned = enteredBoats(state);
  return marked.filter((sail) => !assigned.has(normalizeBoatNumber(sail)));
}

/** How many missing boats the warning names before it says "and N more". */
const MAX_NAMED_MISSING = 6;

/**
 * The short line a failed submit shows: which boats are still missing. The
 * boat table marks every one of them, so a long list is cut off here.
 */
export function missingBoatsLine(missing: SailNumber[]): string {
  const named = missing
    .slice(0, MAX_NAMED_MISSING)
    .map((sail) => `sail ${sail}`)
    .join(', ');
  const more = missing.length - MAX_NAMED_MISSING;
  return more > 0
    ? `Still missing: ${named} and ${more} more.`
    : `Still missing: ${named}.`;
}

/** Entered boats (places or penalties) that are not boats of the heat. */
export function findSubmittedStrangers(
  validBoats: SailNumber[],
  state: Pick<FinishEntryState, 'boatNumbers' | 'penalties'>,
): string[] {
  const valid = new Set(validBoats.map(normalizeBoatNumber));
  return [...enteredBoats(state)].filter((boat) => !valid.has(boat));
}

interface PlaceFormat {
  sep?: string;
  placeSuffix?: string;
  emptyFallback?: string;
}

/**
 * A boat's finishing place + penalty code. Position-keeping penalties
 * (ZFP/SCP/T1) retain the finishing place, so it is shown alongside the code;
 * other penalties have no finishing place, so the code alone is correct.
 * `sep`/`placeSuffix`/`emptyFallback` adapt it to each display context.
 */
export function formatPlaceDisplay(
  place: number | undefined,
  penalty: string | undefined,
  { sep = ' · ', placeSuffix = '', emptyFallback = '—' }: PlaceFormat = {},
): string {
  const placeText = `${place}${placeSuffix}`;
  if (penalty) {
    return holdsPlace(penalty) && place
      ? `${placeText}${sep}${workingCode(penalty)}`
      : workingCode(penalty);
  }
  return place ? placeText : emptyFallback;
}
