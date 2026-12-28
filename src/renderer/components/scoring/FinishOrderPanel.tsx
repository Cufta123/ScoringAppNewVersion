/* eslint-disable no-nested-ternary */
import React, { useEffect, useRef, useState } from 'react';
import FinishOrderList from './FinishOrderList';
import LastStep from './LastStep';
import RestoredEntryNotice from './RestoredEntryNotice';
import TakenBackNotice from './TakenBackNotice';
import WithdrawnNotice from './WithdrawnNotice';
import type { ScoringProgress } from '../../utils/finishEntry';
import type {
  ScoringHeat,
  ScoringInputState,
} from '../../hooks/useScoringInput';

/** The shortcut that submits the race from anywhere on the scoring screen. */
const SUBMIT_SHORTCUT =
  typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)
    ? 'Cmd+Enter'
    : 'Ctrl+Enter';

interface SubmitBarProps extends ScoringProgress {
  submitting: boolean;
  onSubmit: () => void;
}

/**
 * How many boats are scored and the Submit button: the first row of the bar
 * that stays in view however long the finish list grows.
 */
function SubmitBar({
  scoredCount,
  totalBoats,
  allScored,
  isEmpty,
  submitting,
  onSubmit,
}: SubmitBarProps) {
  let progress: React.ReactNode = 'No boats in this heat';
  if (!isEmpty && allScored) {
    progress = (
      <>
        <span className="finish-progress-count">All {totalBoats} scored</span>
        <span>ready to submit ✓</span>
      </>
    );
  } else if (!isEmpty) {
    progress = (
      <>
        <span className="finish-progress-count">
          {scoredCount} / {totalBoats}
        </span>
        <span className="sr-only">boats scored,</span>
        <span>{totalBoats - scoredCount} to go</span>
      </>
    );
  }
  return (
    <div className="finish-actionbar-row">
      {/* The count of boats still to score is the one number that says
          whether the race can be submitted, so it is large. */}
      <p
        id="finish-progress-status"
        aria-live="polite"
        className={`finish-progress${allScored ? ' is-done' : ''}`}
      >
        {progress}
      </p>
      {/* The button stays actionable even when not all boats are scored: a
          click surfaces a warning naming the missing boats, which is more
          helpful than a dead disabled control. So it must NOT claim
          aria-disabled (that would tell assistive tech it's inert while it
          still acts). Readiness is conveyed by the aria-live status above,
          referenced here via aria-describedby. */}
      <button
        type="button"
        className={`btn-success submit-scores-btn${allScored ? '' : ' is-unavailable'}`}
        aria-describedby="finish-progress-status"
        disabled={submitting}
        title={
          isEmpty
            ? 'No boats to score in this heat'
            : allScored
              ? `Submit the scores (${SUBMIT_SHORTCUT})`
              : `Score every boat (a place or a penalty) before submitting (${SUBMIT_SHORTCUT})`
        }
        onClick={onSubmit}
      >
        {submitting ? 'Saving…' : 'Submit Scores'}
      </button>
    </div>
  );
}

/**
 * The manual sail-number field. It keeps what is being typed to itself, so a
 * keystroke redraws this row and not the boat table and finish list.
 */
function AddSailRow({ onAdd }: { onAdd: (text: string) => void }) {
  const [text, setText] = useState('');
  // Focus the field as soon as a heat opens for scoring, so an RO can read the
  // finish order aloud and type straight away without reaching for the mouse.
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  // A number typed anywhere on this screen is a sail number. After a click on
  // a boat, a penalty or "Tie with above" the typing went nowhere, and the
  // Enter after it pressed that button again (the tie was off). The field has
  // the focus before the browser puts the digit in, so none is lost.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!/^\d$/.test(event.key)) return;
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.defaultPrevented) return;
      // Another box to type in keeps its digits, and so does a dialog.
      if ((event.target as Element).closest?.('input, textarea')) return;
      if (document.querySelector('[aria-modal="true"]')) return;
      inputRef.current?.focus();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, []);

  const add = () => {
    onAdd(text);
    setText('');
  };

  return (
    <div className="finish-add-row">
      <input
        ref={inputRef}
        type="text"
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key !== 'Enter') return;
          // Ctrl/Cmd+Enter on an empty field submits the race (the panel
          // listens for it); with numbers typed it only adds them, so a
          // half-entered finish is never submitted without them.
          if ((e.ctrlKey || e.metaKey) && text.trim() === '') return;
          e.preventDefault();
          add();
        }}
        placeholder="Type sail numbers (e.g. 101 205 88), press Enter"
        aria-label="Add sail numbers manually"
        aria-describedby="finish-entry-notes"
      />
      <button
        type="button"
        className="btn-outline"
        onClick={add}
        aria-label="Add sail number to finish order"
      >
        Add
      </button>
    </div>
  );
}

interface FinishOrderPanelProps {
  heat: ScoringHeat;
  scoring: ScoringInputState;
  /** The race being scored, as the paper names it ("Q4", "F2"). */
  raceCode?: string | null;
}

/** Right panel: progress + submit, the sail-number field and the finish order. */
export default function FinishOrderPanel({
  heat,
  scoring,
  raceCode = null,
}: FinishOrderPanelProps) {
  const invalidCount = scoring.invalidBoatNumbers.length;

  // Ctrl/Cmd+Enter submits from anywhere on the screen, so a whole race can be
  // scored from the keyboard: type the sail numbers, Enter, Ctrl+Enter. The
  // same checks as the button run (missing boats are named, not submitted).
  const submitRef = useRef(scoring.submit);
  submitRef.current = scoring.submit;
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Enter' || !(event.ctrlKey || event.metaKey)) return;
      if (event.defaultPrevented || event.repeat) return;
      // A dialog (confirmation, help, history) has its own keys.
      if (document.querySelector('[aria-modal="true"]')) return;
      event.preventDefault();
      submitRef.current();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, []);

  // Ctrl/Cmd+Z takes back the last step. A box with something typed in it keeps
  // the key for its own text.
  const { undoStep } = scoring;
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== 'z' || event.shiftKey || event.altKey) {
        return;
      }
      if (!(event.ctrlKey || event.metaKey) || event.defaultPrevented) return;
      if (document.querySelector('[aria-modal="true"]')) return;
      const box = (event.target as Element).closest?.('input');
      if (box?.value) return;
      event.preventDefault();
      undoStep();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [undoStep]);

  return (
    <div className="scoring-panel scoring-panel-right">
      <h2 className="scoring-panel-title">
        Finish order · {heat.heat_name}
        {raceCode ? ` · race ${raceCode}` : ''}
      </h2>

      {/* Pinned while the page scrolls: the count and Submit, the typing box
          (so the officer never scrolls back up to type) and what the last
          entry could not use. */}
      <div className="finish-actionbar">
        <SubmitBar
          scoredCount={scoring.scoredCount}
          totalBoats={scoring.totalBoats}
          allScored={scoring.allScored}
          isEmpty={scoring.isEmpty}
          submitting={scoring.submitting}
          onSubmit={scoring.submit}
        />

        <AddSailRow onAdd={scoring.addTyped} />

        <LastStep
          last={scoring.lastStep}
          undone={scoring.undoneStep}
          onUndo={scoring.undoStep}
          onRedo={scoring.redoStep}
        />

        {scoring.draft.restoredFrom && (
          <RestoredEntryNotice
            boats={scoring.scoredCount}
            savedAt={scoring.draft.restoredFrom}
            onOk={scoring.draft.hideRestored}
            onStartAgain={scoring.startAgain}
          />
        )}
        {scoring.draft.offer && (
          <TakenBackNotice
            boats={scoring.draft.offer.boatNumbers.length}
            onTake={scoring.draft.takeOffer}
            onRefuse={scoring.draft.refuseOffer}
          />
        )}
        {!scoring.draft.offer && scoring.withdrawn.length > 0 && (
          <WithdrawnNotice
            boats={scoring.withdrawn}
            onScore={scoring.scoreWithdrawn}
          />
        )}

        <div id="finish-entry-notes" aria-live="polite">
          {scoring.typedNotes.map((note) => (
            <div
              key={note.title}
              className={`notice notice--compact finish-entry-problem${
                note.tone === 'danger' ? ' notice--danger' : ''
              }`}
              role={note.tone === 'danger' ? 'alert' : 'status'}
            >
              <i
                className={`fa ${
                  note.tone === 'danger'
                    ? 'fa-circle-exclamation'
                    : 'fa-circle-info'
                }`}
                aria-hidden="true"
              />
              <p>
                <strong>{note.title}</strong> {note.text}
              </p>
            </div>
          ))}
        </div>
      </div>

      <FinishOrderList
        boatNumbers={scoring.boatNumbers}
        penalties={scoring.penalties}
        ties={scoring.ties}
        placeNumbers={scoring.placeNumbers}
        boatByKey={scoring.boatByKey}
        isInvalidSail={scoring.isInvalidSail}
        onMove={scoring.moveBoat}
        onToggleTie={scoring.toggleBoatTie}
        onRemove={scoring.removeBoat}
      />

      {invalidCount > 0 && (
        <div role="alert" className="pill pill--danger invalid-count-pill">
          {invalidCount} invalid sail{invalidCount === 1 ? '' : 's'} in finish
          order
        </div>
      )}
    </div>
  );
}
