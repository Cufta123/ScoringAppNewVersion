import { useEffect, useRef } from 'react';
import {
  FINISH_ENTRY_PENALTY_CODES,
  penaltyLabel,
} from '../../constants/penaltyLabels';
import type { ScoringBoat } from '../../hooks/useScoringInput';
import type { SailNumber } from '../../utils/finishOrder';
import RestOfHeat from './RestOfHeat';
import { sailorFullName } from '../../utils/sailorName';

// Plain-language labels so non-expert scorers know what each code means.
// Sourced from the shared penaltyLabels module so entry and leaderboard-edit
// stay in sync.
const PENALTY_OPTIONS = FINISH_ENTRY_PENALTY_CODES.map((value) => ({
  value,
  label: penaltyLabel(value),
}));

interface BoatPickerPanelProps {
  boats: ScoringBoat[];
  entryKeyOf: (boat: ScoringBoat) => string;
  /** The finish order, to show who is already in it. */
  boatNumbers: SailNumber[];
  penalties: Record<string, string>;
  getPlaceDisplay: (sail: SailNumber) => string;
  isInvalidSail: (sail: SailNumber) => boolean;
  /** Named by a failed submit as having neither a place nor a penalty. */
  isMissingSail: (sail: SailNumber) => boolean;
  /** Changes with every failed submit; the table scrolls to the first missing boat. */
  missingToken: number;
  fetchError: string | null;
  onRetry: () => void;
  onBoatClick: (sail: SailNumber) => void;
  onPenaltyChange: (sail: SailNumber, penalty: string) => void;
  /** How many boats have neither a place nor a penalty yet. */
  boatsToGo: number;
  /** The same penalty for all of those. */
  onPenaltyForRest: (penalty: string) => void;
}

/** Left panel: the heat's boats; click one or pick a penalty to score it. */
export default function BoatPickerPanel({
  boats,
  entryKeyOf,
  boatNumbers,
  penalties,
  getPlaceDisplay,
  isInvalidSail,
  isMissingSail,
  missingToken,
  fetchError,
  onRetry,
  onBoatClick,
  onPenaltyChange,
  boatsToGo,
  onPenaltyForRest,
}: BoatPickerPanelProps) {
  const added = new Set(boatNumbers.map(String));
  const bodyRef = useRef<HTMLTableSectionElement>(null);

  // After a failed submit, bring the first missing boat into view: with 20
  // boats the table scrolls, and the warning only names them.
  useEffect(() => {
    if (missingToken === 0) return;
    bodyRef.current
      ?.querySelector('tr[data-missing="true"]')
      ?.scrollIntoView?.({ block: 'center' });
  }, [missingToken]);
  return (
    <div className="scoring-panel">
      <h2 className="scoring-panel-title">Boats</h2>
      {fetchError && (
        <div role="alert" className="notice notice--danger">
          <i className="fa fa-circle-exclamation" aria-hidden="true" />
          <div>
            <p>Could not load boats: {fetchError}</p>
            <div className="notice-actions">
              <button
                type="button"
                className="btn-outline btn-sm"
                onClick={onRetry}
              >
                Retry
              </button>
            </div>
          </div>
        </div>
      )}
      {!fetchError && (
        <>
          <p className="scoring-hint">
            Click a boat (or Tab to it and press Enter), or pick a penalty, to
            add her to the finish order.
          </p>
          <div className="scoring-table-wrap">
            <table className="data-table scoring-table">
              <thead>
                <tr>
                  {/* First, as on the printed sheet: she is looked up by it. */}
                  <th scope="col">Sail #</th>
                  <th scope="col">Sailor</th>
                  <th scope="col">Country</th>
                  <th scope="col" className="scoring-place-cell">
                    Place
                  </th>
                  <th scope="col">Penalty</th>
                </tr>
              </thead>
              <tbody ref={bodyRef}>
                {boats.map((boat) => {
                  // The name this boat is entered by: her sail number, or
                  // "ITA 12" when another boat in the heat is also 12.
                  const key = entryKeyOf(boat);
                  const isAdded = added.has(key);
                  const invalid = isInvalidSail(key);
                  const missing = !isAdded && isMissingSail(key);
                  let title = 'Click or press Enter to add to finish order';
                  if (isAdded) {
                    title = `Already added at place ${getPlaceDisplay(key)}`;
                  } else if (missing) {
                    title = 'Not scored yet: click or press Enter to add';
                  }
                  return (
                    <tr
                      key={boat.boat_id}
                      onClick={() => onBoatClick(key)}
                      // Keyboard users reach the row with Tab and add the boat
                      // with Enter or Space. Only when the row itself has the
                      // focus: the penalty select inside keeps its own keys.
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.target !== e.currentTarget) return;
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onBoatClick(key);
                        }
                      }}
                      data-missing={missing ? 'true' : undefined}
                      className={`${isAdded ? 'is-added' : ''}${invalid ? ' is-invalid' : ''}${missing ? ' is-missing' : ''}`}
                      title={title}
                    >
                      <td className="scoring-sail-cell">{boat.sail_number}</td>
                      <td>
                        {sailorFullName(boat)}
                        {/* The check is always there (hidden until added) so
                          adding a boat never reflows the row. The badge takes
                          its place, beside the name or under it when the name
                          leaves no room (the space lets it go there). */}
                        {missing ? (
                          <>
                            {' '}
                            <span className="pill pill--warn">Not scored</span>
                          </>
                        ) : (
                          <span
                            className={`scoring-added-check${isAdded ? '' : ' is-placeholder'}`}
                            aria-hidden={!isAdded}
                          >
                            ✓
                          </span>
                        )}
                      </td>
                      <td>{boat.country}</td>
                      <td
                        className={`scoring-place-cell${isAdded ? ' is-added' : ''}`}
                      >
                        {getPlaceDisplay(key)}
                      </td>
                      <td>
                        <select
                          className="penalty-select"
                          value={penalties[key] || ''}
                          onChange={(e) => onPenaltyChange(key, e.target.value)}
                          onClick={(e) => e.stopPropagation()}
                          aria-label={`Penalty for sail ${key}`}
                        >
                          <option value="">None</option>
                          {PENALTY_OPTIONS.map((option) => (
                            <option key={option.value} value={option.value}>
                              {option.label}
                            </option>
                          ))}
                        </select>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {boats.length > 1 && (
            <RestOfHeat boats={boatsToGo} onCode={onPenaltyForRest} />
          )}
        </>
      )}
    </div>
  );
}
