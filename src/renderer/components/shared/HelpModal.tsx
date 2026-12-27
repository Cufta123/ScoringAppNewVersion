import React, { useRef } from 'react';
import useDialogFocus from '../../hooks/useDialogFocus';
import {
  PENALTY_DESCRIPTIONS,
  workingCode,
} from '../../constants/penaltyLabels';

interface HelpModalProps {
  open: boolean;
  onClose: () => void;
}

// Order the glossary the way a race officer meets the codes: position-keeping
// penalties, then non-finishers, then disqualifications, then redress.
const GLOSSARY_CODES = [
  'ZFP',
  'SCP',
  'T1',
  'DNS',
  'DNF',
  'RET',
  'NSC',
  'OCS',
  'DNC',
  'WTH',
  'UFD',
  'BFD',
  'DSQ',
  'DNE',
  'DPI',
  'RDG1',
  'RDG2',
  'RDG3',
];

/**
 * Task-focused help + a code glossary, opened from the Navbar. Kept intentionally
 * short: what a volunteer race officer needs mid-event, not a full manual.
 */
function HelpModal({ open, onClose }: HelpModalProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  useDialogFocus(dialogRef, open, onClose, closeRef);

  if (!open) return null;

  return (
    <div
      className="feedback-modal-overlay"
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        className="dialog dialog--form help-modal"
        role="dialog"
        aria-modal="true"
        aria-label="Help and glossary"
        tabIndex={-1}
      >
        <header className="dialog-head">
          <h3 className="dialog-title">
            <i className="fa fa-circle-question" aria-hidden="true" /> Help and
            glossary
          </h3>
        </header>

        <div className="dialog-body help-modal-body">
          <section>
            <h4>Getting started</h4>
            <ol>
              <li>
                <strong>Create an event</strong> with its name, place and dates.
              </li>
              <li>
                <strong>Open the event</strong> and add sailors &amp; boats —
                one by one, or import a CSV file.
              </li>
              <li>
                <strong>Create heats</strong> on the <em>Scoring</em> page, then
                score each heat there by entering its finish order.
              </li>
              <li>
                <strong>Check the leaderboard</strong> any time, and export the
                starting list, heats and results as PDF, Excel or HTML.
              </li>
            </ol>
          </section>

          <section>
            <h4>Fixing a mistake</h4>
            <ul>
              <li>
                <strong>A wrong result:</strong> on the leaderboard press{' '}
                <em>Edit Results</em>, type the right place or pick the code,
                then <em>Save Changes</em>. What you see is what is saved.
                During the final series press <em>Edit Final</em> or{' '}
                <em>Edit Qualifying</em>.
              </li>
              <li>
                <strong>A race entered wrongly:</strong> on the <em>Scoring</em>{' '}
                page press <em>Undo</em> on that heat&apos;s card, then score it
                again.
              </li>
              <li>
                <strong>Anything else:</strong> press <em>Undo / History</em> at
                the top, then <em>Undo last change</em>. To go back further,
                press <em>Go back to here</em> on the last line that was still
                right. The app first shows what will be taken back. Nothing is
                lost: <em>Bring everything back</em> brings it all back.
              </li>
            </ul>
          </section>

          <section>
            <h4>When a message appears</h4>
            <ul>
              <li>
                <strong>Red or yellow message:</strong> the first line says what
                did not happen, the next says why and what to do. Nothing is
                changed by an action that was refused.
              </li>
              <li>
                <strong>“Unexpected problem” with a code:</strong> check the
                screen before going on. If it happens again, open{' '}
                <em>Help &gt; Open Error Log</em> in the menu bar and send the
                file, with the code, to whoever looks after the app.
              </li>
              <li>
                <strong>“Automatic backup failed”:</strong> results are still
                saved, but no safety copies are made until there is free disk
                space again.
              </li>
            </ul>
          </section>

          <section>
            <h4>Key terms</h4>
            <dl className="help-terms">
              <dt>Qualifying vs Final Series</dt>
              <dd>
                With two or more heats, boats first sail a Qualifying Series,
                then split into final fleets (Gold, Silver, …) for the Final
                Series. A single heat is scored as one fleet.
              </dd>
              <dt>Discard</dt>
              <dd>
                A boat’s worst race score(s) can be dropped from its total once
                enough races have been sailed. The number of discards grows with
                the race count.
              </dd>
              <dt>Redress (RDG)</dt>
              <dd>
                A corrected score awarded by the protest committee — an average
                of all races (RDG1), an average of selected races (RDG2), or a
                manual value (RDG3).
              </dd>
              <dt>Tie-break</dt>
              <dd>
                When two boats have equal points, the result is decided by their
                race scores. Use <em>Compare</em> on the leaderboard to see
                exactly how a tie was resolved.
              </dd>
            </dl>
          </section>

          <section>
            <h4>Result &amp; penalty codes</h4>
            <dl className="help-glossary">
              {GLOSSARY_CODES.map((code) => (
                <div className="help-glossary-row" key={code}>
                  <dt>{workingCode(code)}</dt>
                  <dd>{PENALTY_DESCRIPTIONS[code]}</dd>
                </div>
              ))}
            </dl>
          </section>
        </div>

        <div className="dialog-foot">
          <button
            ref={closeRef}
            type="button"
            className="btn-outline"
            onClick={onClose}
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

export default HelpModal;
