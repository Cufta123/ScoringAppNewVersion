import { useCallback, useEffect, useMemo, useReducer, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { queries, useReportQueryError } from '../api/queries';
import { entryKeysFor } from '../../shared/boatKeys';
import useExclusiveAction from './useExclusiveAction';
import useFinishDraft from './useFinishDraft';
import {
  confirmAction,
  describeError,
  reportError,
  reportInfo,
  reportWarning,
} from '../utils/userFeedback';
import {
  buildPlaceNumbers,
  buildScoredRace,
  normalizeBoatNumber,
  tieKey,
} from '../utils/finishOrder';
import type { SailNumber, ScoredBoat } from '../utils/finishOrder';
import {
  addFinishers,
  boatsNotEntered,
  emptyFinishEntry,
  findSubmittedStrangers,
  formatPlaceDisplay,
  hasFinishEntry,
  missingBoatsLine,
  moveFinisher,
  removeFinisher,
  scoringProgress,
  setBoatPenalty,
  setPenaltyForRest,
  stillMissingBoats,
  toggleTie,
} from '../utils/finishEntry';
import { applyStep, noSteps } from '../utils/entrySteps';
import type { StepAction } from '../utils/entrySteps';
import { penaltyLabel } from '../constants/penaltyLabels';
import {
  resolveTypedSails,
  tokenizeSailInput,
  typedAfterSkipped,
  typedAgain,
  whereUnknown,
} from '../utils/sailInput';

export interface ScoringBoat {
  boat_id: number;
  /** The sailor is LEFT JOINed: a boat with no sailor has no name. */
  name: string | null;
  surname: string | null;
  country: string | null;
  sail_number: SailNumber;
}

export interface ScoringHeat {
  heat_id: number;
  heat_name: string;
  raceNumber?: number;
  boats: ScoringBoat[];
}

interface Options {
  eventId: number;
  heat: ScoringHeat;
  onSubmit: (boatPlaces: ScoredBoat[]) => void | Promise<void>;
  /** Told whenever an unsubmitted finish order exists (or stops existing). */
  onDirtyChange: (dirty: boolean) => void;
}

/**
 * What the typing box could not use: shown under the box, in the page, until
 * the next entry. (A toast for it sat on the finish list's buttons.)
 */
interface TypedSailNote {
  tone: 'danger' | 'info';
  title: string;
  text: string;
}

type EditAction = Extract<StepAction, { kind: 'edit' }>;

/** "sail 12", "5 boats". */
const boatsNamed = (sails: SailNumber[]): string =>
  sails.length === 1 ? `sail ${sails[0]}` : `${sails.length} boats`;

/**
 * State and actions behind the scoring-entry screen: the boats of the heat as
 * the database has them, the finish order being typed in, and the submit.
 * The finish-order rules are in utils/finishEntry and utils/finishOrder; this
 * wires them to React and to the heat's IPC read. For one heat: the screen is
 * made anew for another (ScoringInputComponent).
 */
export default function useScoringInput({
  eventId,
  heat,
  onSubmit,
  onDirtyChange,
}: Options) {
  const [steps, step] = useReducer(applyStep, undefined, noSteps);
  const { entry } = steps;
  /** Every change of the entry goes through here, with what it did in words. */
  const edit = useCallback(
    (label: EditAction['label'], change: EditAction['edit']) =>
      step({ kind: 'edit', label, edit: change }),
    [],
  );
  const [invalidBoatNumbers, setInvalidBoatNumbers] = useState<string[]>([]);
  // The boats the last failed submit named as missing, and a counter that
  // changes with every failed submit (the boat table scrolls to the first one
  // each time). A boat is shown as missing only while it still has neither a
  // place nor a penalty (see `missingSails` below).
  const [missingMarked, setMissingMarked] = useState<SailNumber[]>([]);
  const [missingToken, setMissingToken] = useState(0);
  // What the last typed entry could not use (see TypedSailNote).
  const [typedNotes, setTypedNotes] = useState<TypedSailNote[]>([]);
  // The heat's boats as the database has them. A failure shows a persistent
  // banner with a Retry button (fetchError), not just a fleeting toast.
  const boatsQuery = useQuery(queries.heatBoats(eventId, heat.heat_id));
  useReportQueryError(boatsQuery, 'Could not load boats for selected heat.');
  const fetchError =
    boatsQuery.isError && !boatsQuery.isFetching
      ? describeError(boatsQuery.error, 'loading the boats of a heat')
      : null;
  // The other heats of the round, for "Sail 45 is in Heat B1".
  const heats = useQuery(queries.heatList(eventId));
  const status = useQuery(queries.eventStatus(eventId));
  const validBoats = useMemo<SailNumber[]>(() => {
    const boats = boatsQuery.data ?? [];
    const keys = entryKeysFor(boats);
    return boats.map((boat) => keys.get(String(boat.boat_id))!);
  }, [boatsQuery.data]);
  // Guards against a double-submit writing the same heat twice (SHRS
  // integrity): locked from the first click until the atomic write settles.
  const { busy: submitting, runExclusive } = useExclusiveAction();

  // The name each boat is entered by: her sail number, or "ITA 12" when
  // another boat in the heat is also 12.
  const heatKeys = useMemo(() => entryKeysFor(heat.boats), [heat.boats]);
  const entryKeyOf = useCallback(
    (boat: ScoringBoat): string =>
      heatKeys.get(String(boat.boat_id)) ?? String(boat.sail_number),
    [heatKeys],
  );
  const boatByKey = useMemo(() => {
    const byKey = new Map<string, ScoringBoat>();
    heat.boats.forEach((boat) => {
      const key = entryKeyOf(boat);
      if (!byKey.has(key)) byKey.set(key, boat);
    });
    return byKey;
  }, [heat.boats, entryKeyOf]);

  // A finish order typed in before the app stopped is brought back.
  const draft = useFinishDraft({
    eventId,
    heatName: heat.heat_name,
    raceNumber: heat.raceNumber ?? 0,
    boats: heat.boats,
    entry,
    onRestore: (restored) => step({ kind: 'open', entry: restored }),
  });
  const startAgain = async () => {
    const sure = await confirmAction(
      'The finish order on the screen will be cleared, and you enter the race from the first boat.',
      'Start again?',
      {
        confirmLabel: 'Clear and start again',
        cancelLabel: 'Keep it',
        confirmClassName: 'btn-danger',
      },
    );
    if (!sure) return;
    edit('the whole order cleared', () => emptyFinishEntry());
    setInvalidBoatNumbers([]);
    setMissingMarked([]);
    setTypedNotes([]);
    draft.hideRestored();
  };

  // Tell the parent whenever an unsubmitted finish order exists so it can warn
  // before navigating away (a place or a penalty counts as work-in-progress).
  const dirty = hasFinishEntry(entry);
  useEffect(() => {
    onDirtyChange(dirty);
  }, [dirty, onDirtyChange]);

  const placeNumbers = useMemo(
    () => buildPlaceNumbers(entry.boatNumbers, entry.ties),
    [entry.boatNumbers, entry.ties],
  );
  const progress = useMemo(
    () => scoringProgress(validBoats, entry),
    [validBoats, entry],
  );
  const missingSails = useMemo(
    () =>
      new Set(stillMissingBoats(missingMarked, entry).map(normalizeBoatNumber)),
    [missingMarked, entry],
  );
  const isMissingSail = useCallback(
    (sailNumber: SailNumber): boolean =>
      missingSails.has(normalizeBoatNumber(sailNumber)),
    [missingSails],
  );
  const invalidSails = useMemo(
    () => new Set(invalidBoatNumbers.map(normalizeBoatNumber)),
    [invalidBoatNumbers],
  );
  const isInvalidSail = useCallback(
    (sailNumber: SailNumber): boolean =>
      invalidSails.has(normalizeBoatNumber(sailNumber)),
    [invalidSails],
  );

  const getPlaceDisplay = (sailNumber: SailNumber): string =>
    formatPlaceDisplay(placeNumbers[sailNumber], entry.penalties[sailNumber]);

  // Clicking a row immediately adds the boat — no separate button needed.
  const addBoat = useCallback(
    (sailNumber: SailNumber) => {
      setTypedNotes([]);
      edit(`sail ${sailNumber} added`, (state) =>
        addFinishers(state, validBoats, [sailNumber]),
      );
    },
    [edit, validBoats],
  );

  /** Add what was typed into the sail-number field ("101 205 ITA 12"). */
  const addTyped = (text: string) => {
    const boats = heat.boats.map((boat) => ({
      ...boat,
      key: entryKeyOf(boat),
    }));
    const tokens = tokenizeSailInput(
      text,
      boats.map((boat) => boat.sail_number),
    );
    const { validKeys, ambiguous, unknown } = resolveTypedSails(tokens, boats);
    // Each entry starts clean: the notes of the one before are gone.
    const notes: TypedSailNote[] = [];
    if (ambiguous.length > 0) {
      notes.push({
        tone: 'danger',
        title: 'Which boat?',
        text: ambiguous
          .map(
            ({ number, options }) =>
              `Sail ${number} is in ${heat.heat_name} more than once: type ${options.join(' or ')}, or click the boat in the list.`,
          )
          .join(' '),
      });
    }
    if (unknown.length > 0) {
      notes.push({
        tone: 'danger',
        title: 'Unknown sail numbers.',
        text: whereUnknown(unknown, heat, heats.data ?? []),
      });
    }
    const alreadyInOrder = new Set(entry.boatNumbers.map(normalizeBoatNumber));
    const newlyAdded = validKeys.filter((key) => !alreadyInOrder.has(key));
    // "101 45 205" without 45 puts 205 second, not third.
    const movedUp = typedAfterSkipped(tokens, boats).filter((key) =>
      newlyAdded.includes(key),
    );
    const everyBoatIn =
      alreadyInOrder.size + newlyAdded.length >= validBoats.length;
    if (movedUp.length > 0 && !everyBoatIn) {
      notes.push({
        tone: 'danger',
        title: 'Check the places.',
        text: `Typed after the one left out, so too high now: ${movedUp.join(', ')}. Add the missing boat, then move her up in front of ${movedUp[0]}.`,
      });
    }
    // Every typed number was valid but already scored, and nothing else was
    // added — without this note the input just clears and the action looks
    // like it silently failed.
    if (
      newlyAdded.length === 0 &&
      validKeys.length > 0 &&
      unknown.length === 0 &&
      ambiguous.length === 0
    ) {
      notes.push({
        tone: 'info',
        title: 'No change.',
        text: `Already in the finish order: ${validKeys.join(', ')}.`,
      });
    }
    // "101 205 101": one of the two is another boat, misread or mistyped.
    const again = typedAgain(tokens, boats, alreadyInOrder);
    if (again.length > 0 && newlyAdded.length > 0) {
      notes.push({
        tone: 'info',
        title: 'Typed twice.',
        text: `Already in the finish order, and left where they were: ${again.join(', ')}. If you meant another boat, add her and move her to her place.`,
      });
    }
    setTypedNotes(notes);
    edit(`${boatsNamed(newlyAdded)} added`, (state) =>
      addFinishers(state, validBoats, newlyAdded),
    );
  };

  const removeBoat = useCallback(
    (index: number) =>
      edit(
        (state) => `sail ${state.boatNumbers[index]} removed`,
        (state) => removeFinisher(state, index),
      ),
    [edit],
  );
  const moveBoat = useCallback(
    (fromIndex: number, toIndex: number) =>
      edit(
        (state) => `sail ${state.boatNumbers[fromIndex]} moved`,
        (state) => moveFinisher(state, fromIndex, toIndex),
      ),
    [edit],
  );
  const changePenalty = useCallback(
    (boatNumber: SailNumber, penalty: string) =>
      edit(
        penalty
          ? `${penalty} for sail ${boatNumber}`
          : `no penalty for sail ${boatNumber}`,
        (state) => setBoatPenalty(state, boatNumber, penalty),
      ),
    [edit],
  );
  const penaltyForRest = async (penalty: string) => {
    const rest = boatsNotEntered(validBoats, entry);
    const sure = await confirmAction(
      `Sail ${rest.join(', ')}.\n\nYou can still change any of them before you submit.`,
      `${penaltyLabel(penalty)}: ${rest.length === 1 ? '1 boat' : `${rest.length} boats`}?`,
      { confirmLabel: `Yes, ${penalty} for all`, cancelLabel: 'Cancel' },
    );
    if (sure) {
      edit(`${penalty} for ${boatsNamed(rest)}`, (state) =>
        setPenaltyForRest(state, rest, penalty),
      );
    }
  };
  /** Withdrawn in an earlier race, and not entered in this one yet. */
  const withdrawn = boatsNotEntered(
    heat.boats
      .filter(({ boat_id }) => status.data?.withdrawn.includes(boat_id))
      .map(entryKeyOf),
    entry,
  );
  const scoreWithdrawn = () =>
    edit(`WTH for ${boatsNamed(withdrawn)}`, (state) =>
      setPenaltyForRest(state, withdrawn, 'WTH'),
    );
  const toggleBoatTie = useCallback(
    (boatNumber: SailNumber, index: number) =>
      edit(
        (state) =>
          state.ties.has(tieKey(boatNumber, state.boatNumbers[index - 1]))
            ? `sail ${boatNumber} no longer level`
            : `sail ${boatNumber} level with ${state.boatNumbers[index - 1]}`,
        (state) => toggleTie(state, boatNumber, index),
      ),
    [edit],
  );

  // What the last typed entry could not use is about an order that is gone.
  const undoStep = useCallback(() => {
    setTypedNotes([]);
    step({ kind: 'undo' });
  }, []);
  const redoStep = useCallback(() => {
    setTypedNotes([]);
    step({ kind: 'redo' });
  }, []);

  const retryFetch = () => {
    boatsQuery.refetch();
  };

  const submit = async () => {
    // Ignore re-entrant clicks while a submit is already in flight.
    if (submitting) return;
    // Prevent creating an empty race when the heat has no boats.
    if (validBoats.length === 0) {
      reportInfo(
        'This heat has no boats assigned — nothing to score.',
        'Empty heat',
      );
      return;
    }
    const strangers = findSubmittedStrangers(validBoats, entry);
    if (strangers.length > 0) {
      setInvalidBoatNumbers(strangers);
      reportWarning(
        `These sail numbers are not in ${heat.heat_name}: ${strangers.join(', ')}.\n\n` +
          'Remove them from finish order and score only boats in this heat.',
        'Invalid sail numbers',
        { inline: true },
      );
      return;
    }
    setInvalidBoatNumbers([]);

    const { boatPlaces, missingBoats } = buildScoredRace({
      boatNumbers: entry.boatNumbers,
      penalties: entry.penalties,
      placeNumbers,
      validBoats,
    });
    if (missingBoats.length > 0) {
      // The boat table marks and scrolls to the missing boats, so the warning
      // only has to say which ones and what to do about them.
      setMissingMarked(missingBoats);
      setMissingToken((token) => token + 1);
      reportWarning(
        `${missingBoatsLine(missingBoats)}\n` +
          'Give each a place (click its row) or a penalty such as DNS.',
        'Some boats are not scored yet',
        { inline: true },
      );
      return;
    }
    setMissingMarked([]);

    try {
      // On success the parent unmounts this view; on a warning/error path it
      // stays mounted, so the button comes back either way.
      await runExclusive(async () => onSubmit(boatPlaces));
    } catch (error) {
      reportError('Could not save race scores.', error);
    }
  };

  return {
    boatNumbers: entry.boatNumbers,
    penalties: entry.penalties,
    ties: entry.ties,
    placeNumbers,
    ...progress,
    validBoats,
    invalidBoatNumbers,
    fetchError,
    submitting,
    entryKeyOf,
    boatByKey,
    isInvalidSail,
    isMissingSail,
    missingToken,
    typedNotes,
    draft,
    startAgain,
    getPlaceDisplay,
    addBoat,
    addTyped,
    removeBoat,
    moveBoat,
    changePenalty,
    penaltyForRest,
    withdrawn,
    scoreWithdrawn,
    toggleBoatTie,
    lastStep: steps.past.at(-1)?.label ?? null,
    undoneStep: steps.undone.at(-1)?.label ?? null,
    undoStep,
    redoStep,
    retryFetch,
    submit,
  };
}

export type ScoringInputState = ReturnType<typeof useScoringInput>;
