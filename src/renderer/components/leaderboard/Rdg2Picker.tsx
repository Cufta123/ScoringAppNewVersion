import React from 'react';
import { createPortal } from 'react-dom';
import type { LeaderboardEntry, Rdg2PickerState } from '../../types';
import useDialogFocus from '../../hooks/useDialogFocus';

interface Rdg2PickerProps {
  entry: LeaderboardEntry;
  raceIndex: number;
  rdg2Picker: Rdg2PickerState | null;
  setRdg2Picker: React.Dispatch<React.SetStateAction<Rdg2PickerState | null>>;
  confirmRdg2: () => void;
  /** Label prefix for the listed races: 'F' in the Final Series, 'Q' while the
   * event is still qualifying-only. Cosmetic — the races themselves are always
   * `entry.races`, i.e. the cell's own series (SHRS 5.6). */
  seriesPrefix?: 'Q' | 'F';
}

/**
 * The races to average for an RDG2 redress, asked in a dialog of the standard
 * layout: its title says for which boat and race, the races are tick boxes
 * in columns, and it ends with Cancel and the green "Use these races". (It
 * used to be a small pop-up beside the cell, which covered Save Changes and
 * did not say whose redress it was.)
 *
 * SHRS 5.6: "averages shall be calculated separately for each of the Qualifying
 * and Final Series." The selectable races are therefore only the races of the
 * series the edited cell belongs to (`entry.races`) — a final-series redress is
 * never averaged over qualifying races, or vice versa.
 */
function Rdg2Picker({
  entry,
  raceIndex,
  rdg2Picker,
  setRdg2Picker,
  confirmRdg2,
  seriesPrefix = 'Q',
}: Rdg2PickerProps) {
  const dialogRef = React.useRef<HTMLDivElement>(null);
  const close = () => setRdg2Picker(null);

  // Focus in, Tab trapped, Escape closes, focus handed back to the cell
  // control: the same behaviour as every other dialog.
  useDialogFocus(dialogRef, Boolean(rdg2Picker), close);

  if (!rdg2Picker) return null;

  const totalSelected = rdg2Picker.selectedIndices?.size ?? 0;
  const boat =
    `${entry.country ?? ''} ${entry.boat_number ?? ''}`.trim() || 'this boat';
  const title = `RDG2 for ${boat} in ${seriesPrefix}${raceIndex + 1}: average of which races?`;

  return createPortal(
    <div
      className="feedback-modal-overlay"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) close();
      }}
    >
      <div
        ref={dialogRef}
        className="dialog"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
      >
        <header className="dialog-head">
          <h3 className="dialog-title">{title}</h3>
        </header>

        <div className="dialog-body">
          {entry.races.length <= 1 && (
            <p>
              No other race of this series has been sailed, so there is nothing
              to average yet. Choose RDG1 or RDG3 instead.
            </p>
          )}
          <div className="rdg2-races">
            {/* SHRS 5.6: only this cell's own series is offered — see the
                file header. `entry.races` is the active series' race list. */}
            {entry.races.map((_, rIdx) => {
              if (rIdx === raceIndex) return null;
              const checked = rdg2Picker.selectedIndices?.has(rIdx) ?? false;
              const label = `${seriesPrefix}${rIdx + 1}`;
              return (
                // The checkbox control is nested directly inside this label,
                // which is a valid implicit association the rule misses here.
                // eslint-disable-next-line jsx-a11y/label-has-associated-control
                <label
                  // eslint-disable-next-line react/no-array-index-key
                  key={`f-${rIdx}`}
                  className={`rdg2-race${checked ? ' is-checked' : ''}`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => {
                      const newSet = new Set(rdg2Picker.selectedIndices);
                      if (checked) newSet.delete(rIdx);
                      else newSet.add(rIdx);
                      setRdg2Picker({ ...rdg2Picker, selectedIndices: newSet });
                    }}
                  />
                  {label}
                </label>
              );
            })}
          </div>
        </div>

        <div className="dialog-foot">
          <span className="dialog-hint">
            {totalSelected === 0
              ? 'Tick at least one race.'
              : `${totalSelected} ${totalSelected === 1 ? 'race' : 'races'} ticked.`}
          </span>
          <button type="button" className="btn-outline" onClick={close}>
            Cancel
          </button>
          <button
            type="button"
            className="btn-success"
            onClick={confirmRdg2}
            disabled={totalSelected === 0}
            title={
              totalSelected === 0
                ? 'Tick at least one race to average'
                : undefined
            }
          >
            Use these races
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

export default Rdg2Picker;
