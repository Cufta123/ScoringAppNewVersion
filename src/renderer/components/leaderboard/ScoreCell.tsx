import React from 'react';
import { PENALTY_CODES, scoringAbbreviation } from 'regatta-core';
import {
  RESULT_CODES,
  RDG_TYPES,
  SHARED_PLACE_NOTE,
  getPenaltyPointsText,
  getRaceCellDisplay,
  getSharedPlacePoints,
  stripExclusionParens,
} from '../../utils/leaderboardUtils';
import { penaltyLabel, workingCode } from '../../constants/penaltyLabels';
import Rdg2Picker from './Rdg2Picker';
import { useReportInvalidCell } from './editValidity';
import {
  checkRaceCellInput,
  type RaceCellInputKind,
} from '../../utils/raceCellInput';
import type {
  LeaderboardEntry,
  RaceChangeHandler,
  Rdg2PickerState,
} from '../../types';

interface ScoreCellProps {
  race: string | number;
  raceStatus: string;
  raceIndex: number;
  boatId: number;
  entry: LeaderboardEntry;
  editMode: boolean;
  isEditable?: boolean;
  isShared?: boolean;
  /** Number of boats in this race/fleet — caps the finishing place input. */
  maxPosition?: number;
  /** Extra classes of the cell (a qualifying column in the final table). */
  cellClassName?: string;
  onRaceChange: RaceChangeHandler;
  rdg2Picker?: Rdg2PickerState | null;
  setRdg2Picker: React.Dispatch<React.SetStateAction<Rdg2PickerState | null>>;
  confirmRdg2: () => void;
  /** Series of this cell, for RDG2 race labels (SHRS 5.6). */
  seriesPrefix?: 'Q' | 'F';
}

/**
 * A single score table cell.
 *
 * In read mode: renders a coloured <span> for the value.
 * In edit mode: renders an <input> + <select> for status, plus the RDG2 picker
 * when this is the active cell.
 *
 * Pass isEditable=false to force read-only even when the table is in edit mode
 * (used for qualifying columns inside the final-series table).
 */
function ScoreCell({
  race,
  raceStatus,
  raceIndex,
  boatId,
  entry,
  editMode,
  isEditable = true,
  isShared = false,
  maxPosition = 0,
  cellClassName = '',
  onRaceChange,
  rdg2Picker = null,
  setRdg2Picker,
  confirmRdg2,
  seriesPrefix = 'Q',
}: ScoreCellProps) {
  const { displayText, displayColor, isPenalty, isRdgCell, isExcluded } =
    getRaceCellDisplay(
      typeof race === 'string' ? race : String(race),
      raceStatus,
    );

  // A plain penalty shows its points beside the code ("ZFP 5.2").
  const penaltyPoints = getPenaltyPointsText(entry, raceIndex, raceStatus);
  // A dead heat shows its shared points beside the place ("2 (2.5)").
  const sharedPoints = getSharedPlacePoints(entry, raceIndex, raceStatus);

  const isPickerOpen =
    rdg2Picker?.boatId === boatId && rdg2Picker?.raceIndex === raceIndex;

  // Local draft of the typed text. `draft === null` means "show the stored
  // value". Typed text is never corrected on the fly: an impossible place
  // (0, 15 in a 10-boat heat, 2.5) stays visible in red with the reason, is
  // not applied to the preview, and blocks Save until it is fixed.
  const rawNumeric = stripExclusionParens(race);
  const [draft, setDraft] = React.useState<string | null>(null);
  const inputValue = draft ?? rawNumeric;

  const isManualRdg = raceStatus === 'RDG3';
  // DPI (RRS A10) is a PC-typed numeric score, entered exactly like manual RDG.
  const isManualDpi = raceStatus === 'DPI';
  const isManualPoints = isManualRdg || isManualDpi;
  // Position-keeping penalties (ZFP/SCP/T1) are DEFINED by their finishing
  // place, so their place stays typeable; only hard penalties (DNS/DSQ/…)
  // and computed RDG cells lock the numeric input. Manual-points cells
  // (RDG3, DPI) stay typeable.
  const keepsFinishingPlace = (PENALTY_CODES as readonly string[]).includes(
    raceStatus,
  );
  const isInputLocked = isPenalty && !keepsFinishingPlace && !isManualPoints;
  const inputKind: RaceCellInputKind = isManualPoints ? 'points' : 'place';

  const check =
    draft === null || isInputLocked || !editMode || !isEditable
      ? null
      : checkRaceCellInput(draft, inputKind, maxPosition);
  const invalid = check && !check.ok ? check : null;
  const placeRange = maxPosition > 0 ? ` (1–${maxPosition})` : '';
  const inputHint = isManualPoints
    ? 'Points set by the protest committee (more than 0, up to 99)'
    : `Finishing place${placeRange}`;

  // Tell the leaderboard which cells cannot be saved, by sail and race.
  const reportInvalid = useReportInvalidCell();
  const cellKey = `${boatId}-${raceIndex}`;
  const cellName = `Sail ${entry.boat_number ?? boatId}, ${seriesPrefix}${raceIndex + 1}`;
  const invalidMessage = invalid ? `${cellName}: ${invalid.message}` : null;
  React.useEffect(() => {
    reportInvalid(cellKey, invalidMessage);
  }, [reportInvalid, cellKey, invalidMessage]);
  React.useEffect(
    () => () => reportInvalid(cellKey, null),
    [reportInvalid, cellKey],
  );

  // A status that locks the number (DNS, DSQ, RDG1…) makes a half-typed
  // place irrelevant: drop it.
  React.useEffect(() => {
    if (isInputLocked) setDraft(null);
  }, [isInputLocked]);
  // Leaving edit mode (Save or Cancel) forgets whatever was typed.
  React.useEffect(() => {
    if (!editMode) setDraft(null);
  }, [editMode]);

  const tdClass = `lb-race${isShared ? ' is-shared' : ''}${
    cellClassName ? ` ${cellClassName}` : ''
  }`;

  // ── Read mode ─────────────────────────────────────────────────────────────
  if (!editMode || !isEditable) {
    // Hovering a penalty/redress cell explains the code in plain language, so a
    // bare "BFD" on the printed standings never has to be recalled from memory.
    let statusTitle: string | undefined;
    if (isPenalty || isRdgCell) statusTitle = penaltyLabel(raceStatus);
    else if (sharedPoints != null) statusTitle = SHARED_PLACE_NOTE;
    // "ZFP 5.2", "(DSQ 11)": the discard brackets stay around both. The
    // code is the RRS A10 abbreviation (a post-race penalty prints SCP).
    const printedCode = scoringAbbreviation(raceStatus);
    const open = isExcluded ? '(' : '';
    const close = isExcluded ? ')' : '';
    let cellText = displayText;
    if (penaltyPoints != null) {
      cellText = `${open}${printedCode} ${penaltyPoints}${close}`;
    } else if (sharedPoints != null) {
      cellText = `${open}${stripExclusionParens(race)} (${sharedPoints})${close}`;
    }
    return (
      <td
        title={statusTitle}
        aria-label={
          isShared ? `Shared race cell: ${cellText}` : `Race cell: ${cellText}`
        }
        className={tdClass}
      >
        <span
          style={{
            color: displayColor,
            fontWeight: isPenalty && !isExcluded ? 600 : 'inherit',
          }}
        >
          {penaltyPoints != null && (
            <>
              {open}
              {printedCode}
              <span className="penalty-points"> {penaltyPoints}</span>
              {close}
            </>
          )}
          {penaltyPoints == null && sharedPoints != null && (
            <>
              {open}
              {stripExclusionParens(race)}
              <span className="penalty-points"> ({sharedPoints})</span>
              {close}
            </>
          )}
          {penaltyPoints == null && sharedPoints == null && displayText}
        </span>
      </td>
    );
  }

  // ── Edit mode ─────────────────────────────────────────────────────────────
  const selectedStatus = raceStatus === 'RAF' ? 'RET' : raceStatus;
  let statusTone = '';
  if (isRdgCell) statusTone = ' is-redress';
  else if (isPenalty) statusTone = ' is-code';
  const optionLabel = (code: string) =>
    code === selectedStatus ? workingCode(code) : penaltyLabel(code);
  return (
    <td
      aria-label={isShared ? 'Shared race editable cell' : 'Editable race cell'}
      className={tdClass}
    >
      {/* The place box and the code menu side by side (they were stacked,
          which made every row 91px high). */}
      <div className="race-cell-edit">
        {/* Typed place or points. A text field, not type="number": a number
            field changes its value on the mouse wheel and the arrow keys, so
            scrolling the table could silently change a result. */}
        <input
          type="text"
          inputMode={isManualPoints ? 'decimal' : 'numeric'}
          autoComplete="off"
          maxLength={5}
          value={inputValue}
          disabled={isInputLocked}
          onFocus={(e) => e.target.select()}
          onChange={(e) => {
            const text = e.target.value;
            setDraft(text);
            const typed = checkRaceCellInput(text, inputKind, maxPosition);
            if (!typed.ok) return;
            let statusForChange = 'FINISHED';
            if (isManualRdg) {
              statusForChange = 'RDG3';
            } else if (isManualDpi) {
              // Typing a value must not clear the DPI penalty (RRS A10).
              statusForChange = 'DPI';
            } else if (keepsFinishingPlace) {
              // Typing a new place must not clear the ZFP/SCP/T1 penalty.
              statusForChange = raceStatus;
            }
            onRaceChange(
              boatId,
              raceIndex,
              String(typed.value),
              statusForChange,
            );
          }}
          onBlur={() => {
            // Keep wrong input on screen until it is fixed.
            if (!invalid) setDraft(null);
          }}
          aria-label={`Race ${raceIndex + 1} value`}
          aria-invalid={invalid ? true : undefined}
          title={invalid ? invalid.message : inputHint}
          className={`race-cell-input${invalid ? ' is-invalid' : ''}`}
        />
        {/* Status selector */}
        <select
          value={selectedStatus}
          onChange={(e) => {
            if (e.target.value === 'RDG2') {
              setRdg2Picker({
                boatId,
                raceIndex,
                selectedIndices: new Set<number>(),
              });
            } else {
              // LB-3: selecting any non-RDG2 status closes this cell's open RDG2
              // picker. Otherwise the picker stays open and clicking Apply
              // (confirmRdg2) would silently revert the user back to RDG2.
              if (isPickerOpen) setRdg2Picker(null);
              onRaceChange(boatId, raceIndex, null, e.target.value);
            }
          }}
          aria-label={`Race ${raceIndex + 1} status`}
          title={
            selectedStatus === 'FINISHED'
              ? 'Finished: pick a code here if the boat has one'
              : penaltyLabel(selectedStatus)
          }
          className={`race-cell-status${statusTone}`}
        >
          <option value="FINISHED">Finish</option>
          {/* The codes in regatta-core's order. Labels come from the shared
              penaltyLabels map so codes never appear bare in the open menu;
              the chosen one shows as its code alone, which is all the narrow
              closed menu has room for (its meaning is the tooltip). */}
          {RESULT_CODES.filter((code) => !RDG_TYPES.includes(code)).map(
            (code) => (
              <option key={code} value={code}>
                {optionLabel(code)}
              </option>
            ),
          )}
          <optgroup label="RDG – Redress">
            <option value="RDG1">{optionLabel('RDG1')}</option>
            <option value="RDG2">{optionLabel('RDG2')}</option>
            <option value="RDG3">{optionLabel('RDG3')}</option>
          </optgroup>
        </select>

        {invalid && (
          <span className="race-cell-error" role="alert">
            {invalid.short}
          </span>
        )}

        {/* RDG2 picker — anchored to this cell */}
        {isPickerOpen && (
          <Rdg2Picker
            entry={entry}
            raceIndex={raceIndex}
            rdg2Picker={rdg2Picker}
            setRdg2Picker={setRdg2Picker}
            confirmRdg2={confirmRdg2}
            seriesPrefix={seriesPrefix}
          />
        )}

        {isShared && <span className="race-cell-shared-tag">Shared</span>}
      </div>
    </td>
  );
}

export default ScoreCell;
