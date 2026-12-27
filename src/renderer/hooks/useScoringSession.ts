import { useCallback, useEffect, useRef, useState } from 'react';
import { heatRaceDB } from '../api/db';
import { keepDraft } from '../api/finishDrafts';
import { queries } from '../api/queries';
import { useReadNow, useWrite } from '../api/writes';
import {
  confirmAction,
  reportError,
  reportWarning,
  reportSuccess,
} from '../utils/userFeedback';
import {
  raceAgainWarning,
  SCORE_ANYWAY,
  unmatchedSailsMessage,
} from '../utils/heatRounds';
import type { ScoredBoat } from '../utils/finishOrder';
import type { EventRow } from '../types';
import type { ScoringHeat } from './useScoringInput';

interface Options {
  event: EventRow | null;
  finalSeriesStarted: boolean;
}

/**
 * The scoring view of the Heat Race page: which heat is selected, whether its
 * score-entry screen is open, whether a finish order has been typed but not
 * submitted, the submit itself, and the guards that stop that finish order
 * being thrown away by accident (leaving the view, closing the window).
 */
export default function useScoringSession({
  event,
  finalSeriesStarted,
}: Options) {
  const [selectedHeat, setSelectedHeat] = useState<ScoringHeat | null>(null);
  const [isScoring, setIsScoring] = useState(false);
  // True while the scoring view holds an entered-but-not-yet-submitted finish
  // order. Guards "Back to Heats" so a misclick can't silently discard it.
  const [hasUnsavedEntry, setHasUnsavedEntry] = useState(false);
  // Holds the in-flight submit so an exit path can await its REAL outcome
  // instead of guessing. Null whenever no submit is pending.
  const submitInFlightRef = useRef<Promise<boolean> | null>(null);
  // Mirrors the ref for rendering (a ref alone would not re-render the button).
  const [isSubmitting, setIsSubmitting] = useState(false);
  const readNow = useReadNow();
  // Resolves once the event (heats, races, standings) is read again.
  const submitRace = useWrite(
    (...args: Parameters<typeof heatRaceDB.submitHeatRaceScoresAtomic>) =>
      heatRaceDB.submitHeatRaceScoresAtomic(...args),
    (_result, [scores]) => ({ eventId: scores.event_id }),
  );

  /** The finish order was submitted or thrown away: do not bring it back. */
  const forgetEntry = () => {
    if (event && selectedHeat) {
      keepDraft(event.event_id, selectedHeat.heat_id, null);
    }
  };

  const startScoring = useCallback(() => {
    setHasUnsavedEntry(false);
    setIsScoring(true);
  }, []);

  /** Leave the scoring view without asking (the heat itself changed). */
  const closeScoring = useCallback(() => {
    setIsScoring(false);
    setSelectedHeat(null);
    setHasUnsavedEntry(false);
  }, []);

  // Shared guard for any exit from the scoring view that would drop an
  // entered-but-unsubmitted finish order. Returns true when it is safe to leave.
  const confirmDiscardEntry = async (): Promise<boolean> => {
    // The user may have hit Submit and then immediately tried to leave. Wait
    // for the save to actually resolve rather than assuming it succeeded: on
    // success there is nothing left to discard, and on failure the entered
    // order must stay on screen, because it lives only in the scoring
    // component's local state and unmounting would lose it for good.
    const inFlight = submitInFlightRef.current;
    if (inFlight) return inFlight;
    if (!isScoring || !hasUnsavedEntry) return true;
    const discard = await confirmAction(
      'You have entered a finish order that has not been submitted yet. ' +
        'Leaving will discard it.',
      'Discard finish order?',
      {
        confirmLabel: 'Discard',
        cancelLabel: 'Keep scoring',
        confirmClassName: 'btn-danger',
      },
    );
    if (discard) forgetEntry();
    return discard;
  };

  // Navigate away from the scoring view, confirming first if there is unsaved
  // work. Every navigation from the Navbar goes through it, so every exit —
  // not just "Back to Heats" — is protected.
  const guardedNavigate = async (navigateAway: () => void) => {
    if (!(await confirmDiscardEntry())) return;
    setHasUnsavedEntry(false);
    navigateAway();
  };

  const backToHeats = async () => {
    if (!(await confirmDiscardEntry())) return;
    setHasUnsavedEntry(false);
    setIsScoring(false);
  };

  // Warn before closing/reloading the window while a finish order is entered
  // but not submitted, so it can't be lost to an accidental close.
  useEffect(() => {
    if (!(isScoring && hasUnsavedEntry)) return undefined;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [isScoring, hasUnsavedEntry]);

  const submitScores = async (placeNumbers: ScoredBoat[]) => {
    if (!selectedHeat || !event) return;
    // Resolves true only when the scores are actually persisted, so a
    // concurrent exit attempt can wait on the real result.
    const runSubmit = async (): Promise<boolean> => {
      // SHRS 3.1 / 3.2: in a qualifying round of several heats each heat
      // races once, then the boats are redistributed. The event status
      // (regatta-core) says whether this heat's next race is one the round
      // still has to sail; the rules allow another (older records have
      // them), so it is a warning, asked before scoring.
      const status = await readNow(queries.eventStatus(event.event_id));
      const shown = status.heats.find(
        (heat) => heat.heat_id === selectedHeat.heat_id,
      );
      if (shown && shown.races > 0 && !shown.score.offered) {
        const proceed = await confirmAction(
          raceAgainWarning(selectedHeat.heat_name, shown.races),
          'Scoring warning',
          { confirmLabel: SCORE_ANYWAY },
        );
        if (!proceed) return false;
      }

      // One call: the main process hands the race to regatta-core as one
      // decision and writes the tables in one transaction (see
      // submitHeatRaceScoresAtomic).
      const result = await submitRace({
        event_id: event.event_id,
        heat_id: selectedHeat.heat_id,
        placeNumbers,
        isFinalSeries: finalSeriesStarted,
      });

      if (result.ok === false) {
        // Read as any string: a reason this screen does not know is a fault.
        const { reason } = result;
        if (reason === 'UNMATCHED_SAILS') {
          reportWarning(
            unmatchedSailsMessage(
              selectedHeat.heat_name,
              result.unmatched ?? [],
            ),
            'Invalid sail number mapping',
          );
        } else {
          // Not a refusal the app knows: treat it as a fault (code + log).
          reportError(
            'Could not save race scores. Nothing was saved.',
            new TypeError(`submit refused: ${reason}`),
          );
        }
        return false;
      }

      forgetEntry();
      setHasUnsavedEntry(false);
      setIsScoring(false);
      setSelectedHeat({ ...selectedHeat, raceNumber: result.raceNumber });
      reportSuccess(
        'Race saved',
        `Race scores for "${selectedHeat.heat_name}" were saved.`,
      );
      return true;
    };

    // Publish the promise BEFORE awaiting it: runSubmit() only runs up to its
    // first await synchronously, so no click can interleave before the guard
    // can see it.
    const pending = runSubmit().catch((error) => {
      reportError('Could not save race scores.', error);
      return false;
    });
    submitInFlightRef.current = pending;
    setIsSubmitting(true);
    try {
      await pending;
    } finally {
      submitInFlightRef.current = null;
      setIsSubmitting(false);
    }
  };

  return {
    selectedHeat,
    selectHeat: setSelectedHeat,
    isScoring,
    isSubmitting,
    setHasUnsavedEntry,
    startScoring,
    closeScoring,
    backToHeats,
    guardedNavigate,
    submitScores,
  };
}
