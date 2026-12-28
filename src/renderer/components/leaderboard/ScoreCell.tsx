import {
  memo,
  useEffect,
  useState,
  type Dispatch,
  type SetStateAction,
} from 'react';
import { PENALTY_CODES, scoringAbbreviation } from 'regatta-core';
import useLanguage from '../../hooks/useLanguage';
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
import { LEVEL, NOT_LEVEL } from '../../utils/leaderboardEdit';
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
import { say, t } from '../../../shared/i18n';

/** A race of one boat: `raceIndex` counts the columns of `entry`. */
interface RaceOfBoat {
  entry: LeaderboardEntry;
  raceIndex: number;
}

interface CellLook {
  isShared?: boolean;
  /** Extra classes of the cell (a qualifying column in the final table). */
  cellClassName?: string;
}

interface EditCellProps extends RaceOfBoat, CellLook {
  /** Number of boats in this race/fleet — caps the finishing place input. */
  maxPosition?: number;
  /** Not as saved: the edit changed it, here or in another boat's result. */
  isChanged?: boolean;
  onRaceChange: RaceChangeHandler;
  rdg2Picker?: Rdg2PickerState | null;
  setRdg2Picker: Dispatch<SetStateAction<Rdg2PickerState | null>>;
  confirmRdg2: () => void;
  /** Series of this cell, for RDG2 race labels (SHRS 5.6). */
  seriesPrefix?: 'Q' | 'F';
}

const statusOf = ({ entry, raceIndex }: RaceOfBoat): string =>
  entry.race_statuses?.[raceIndex] || 'FINISHED';

const cellClass = ({
  isShared = false,
  isChanged = false,
  cellClassName = '',
}: CellLook & { isChanged?: boolean }) =>
  `lb-race${isShared ? ' is-shared' : ''}${isChanged ? ' is-changed' : ''}${
    cellClassName ? ` ${cellClassName}` : ''
  }`;

/** A result as saved, coloured, with its points where they are not the place. */
export function ReadCell({
  entry,
  raceIndex,
  isShared = false,
  cellClassName = '',
}: RaceOfBoat & CellLook) {
  // A boat without this race (no qualifying record) has a dash.
  const race = entry.races?.[raceIndex] ?? '–';
  const raceStatus = statusOf({ entry, raceIndex });
  const { displayText, displayColor, isPenalty, isRdgCell, isExcluded } =
    getRaceCellDisplay(race, raceStatus);
  // A plain penalty shows its points beside the code ("ZFP 5.2").
  const penaltyPoints = getPenaltyPointsText(entry, raceIndex, raceStatus);
  // A dead heat shows its shared points beside the place ("2 (2.5)").
  const sharedPoints = getSharedPlacePoints(entry, raceIndex, raceStatus);

  // Hovering a penalty/redress cell explains the code in plain language, so a
  // bare "BFD" on the printed standings never has to be recalled from memory.
  let statusTitle: string | undefined;
  if (isPenalty || isRdgCell) statusTitle = penaltyLabel(raceStatus);
  else if (sharedPoints != null) statusTitle = say(SHARED_PLACE_NOTE);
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
        isShared
          ? t('Shared race cell: {cellText}', { cellText })
          : t('Race cell: {cellText}', { cellText })
      }
      className={cellClass({ isShared, cellClassName })}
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

/**
 * The result codes in regatta-core's order. Labels come from the shared
 * penaltyLabels map so codes never appear bare in the open menu; the chosen
 * one shows as its code alone, which is all the narrow closed menu has room
 * for (its meaning is the tooltip). Kept as long as the choice is the same: an
 * edit draws the whole table again, and it has a menu in every race cell.
 */
const StatusOptions = memo(function Options({ chosen }: { chosen: string }) {
  useLanguage();
  const option = (code: string) => (
    <option key={code} value={code}>
      {code === chosen ? workingCode(code) : penaltyLabel(code)}
    </option>
  );
  return (
    <>
      <option value="FINISHED">{t('Finish')}</option>
      {/* A dead heat is of two finishes: a boat with a code has none to
          share, and one with a penalty is made level first. */}
      {(chosen === 'FINISHED' || chosen === LEVEL) && (
        <option value={LEVEL}>
          {chosen === LEVEL
            ? t('Level')
            : t('Level with the boat ahead (dead heat)')}
        </option>
      )}
      {RESULT_CODES.filter((code) => !RDG_TYPES.includes(code)).map(option)}
      <optgroup label={t('RDG – Redress')}>{RDG_TYPES.map(option)}</optgroup>
    </>
  );
});

/**
 * A result being edited: a box for the place (or the committee's points), a
 * menu for the code, and the RDG2 picker when it is open for this cell.
 */
function EditCell({
  entry,
  raceIndex,
  isShared = false,
  isChanged = false,
  maxPosition = 0,
  cellClassName = '',
  onRaceChange,
  rdg2Picker = null,
  setRdg2Picker,
  confirmRdg2,
  seriesPrefix = 'Q',
}: EditCellProps) {
  const boatId = entry.boat_id;
  const raceStatus = statusOf({ entry, raceIndex });
  const { isPenalty, isRdgCell } = getRaceCellDisplay(
    entry.races[raceIndex],
    raceStatus,
  );
  const isPickerOpen =
    rdg2Picker?.boatId === boatId && rdg2Picker?.raceIndex === raceIndex;

  // Local draft of the typed text. `draft === null` means "show the stored
  // value". Typed text is never corrected on the fly: an impossible place
  // (0, 15 in a 10-boat heat, 2.5) stays visible in red with the reason, is
  // not applied to the preview, and blocks Save until it is fixed.
  const rawNumeric = stripExclusionParens(entry.races[raceIndex]);
  const [draft, setDraft] = useState<string | null>(null);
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
    draft === null || isInputLocked
      ? null
      : checkRaceCellInput(draft, inputKind, maxPosition);
  const invalid = check && !check.ok ? check : null;
  const placeRange = maxPosition > 0 ? ` (1–${maxPosition})` : '';
  const inputHint = isManualPoints
    ? t('Points set by the protest committee (more than 0, up to 99)')
    : `${t('Finishing place')}${placeRange}`;

  // Tell the leaderboard which cells cannot be saved, by sail and race.
  const reportInvalid = useReportInvalidCell();
  const cellKey = `${boatId}-${raceIndex}`;
  const cellName = t('Sail {sail}, {race}', {
    sail: entry.boat_number ?? boatId,
    race: `${seriesPrefix}${raceIndex + 1}`,
  });
  const invalidMessage = invalid
    ? `${cellName}: ${say(invalid.message)}`
    : null;
  useEffect(() => {
    reportInvalid(cellKey, invalidMessage);
  }, [reportInvalid, cellKey, invalidMessage]);
  useEffect(() => () => reportInvalid(cellKey, null), [reportInvalid, cellKey]);

  // A status that locks the number (DNS, DSQ, RDG1…) makes a half-typed
  // place irrelevant: drop it.
  useEffect(() => {
    if (isInputLocked) setDraft(null);
  }, [isInputLocked]);

  let selectedStatus = raceStatus === 'RAF' ? 'RET' : raceStatus;
  const isLevel =
    raceStatus === 'FINISHED' &&
    getSharedPlacePoints(entry, raceIndex, raceStatus) != null;
  if (isLevel) selectedStatus = LEVEL;
  let statusTitle = penaltyLabel(selectedStatus);
  if (isLevel) {
    statusTitle = `${say(SHARED_PLACE_NOTE)} ${t('Pick Finish to put her behind the other boat.')}`;
  } else if (selectedStatus === 'FINISHED') {
    statusTitle = t('Finished: pick a code here if the boat has one');
  }
  let statusTone = '';
  if (isRdgCell) statusTone = ' is-redress';
  else if (isPenalty) statusTone = ' is-code';
  return (
    <td
      aria-label={
        isShared ? t('Shared race editable cell') : t('Editable race cell')
      }
      className={cellClass({ isShared, isChanged, cellClassName })}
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
          aria-label={t('Race {raceIndex} value', { raceIndex: raceIndex + 1 })}
          aria-invalid={invalid ? true : undefined}
          title={invalid ? say(invalid.message) : inputHint}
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
              // Selecting any non-RDG2 status closes this cell's open RDG2
              // picker. Otherwise the picker stays open and clicking Apply
              // (confirmRdg2) would silently revert the user back to RDG2.
              if (isPickerOpen) setRdg2Picker(null);
              const parted = isLevel && e.target.value === 'FINISHED';
              if (parted || e.target.value === LEVEL) setDraft(null);
              onRaceChange(
                boatId,
                raceIndex,
                null,
                parted ? NOT_LEVEL : e.target.value,
              );
            }
          }}
          aria-label={t('Race {raceIndex} status', {
            raceIndex: raceIndex + 1,
          })}
          title={statusTitle}
          className={`race-cell-status${statusTone}`}
        >
          <StatusOptions chosen={selectedStatus} />
        </select>

        {invalid && (
          <span className="race-cell-error" role="alert">
            {say(invalid.short)}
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

        {isShared && (
          <span className="race-cell-shared-tag">{t('Shared')}</span>
        )}
      </div>
    </td>
  );
}

/** One race of one boat that can be edited: as saved, or its editor. */
export default function ScoreCell({
  editMode,
  entry,
  raceIndex,
  isShared = false,
  isChanged = false,
  maxPosition = 0,
  cellClassName = '',
  onRaceChange,
  rdg2Picker = null,
  setRdg2Picker,
  confirmRdg2,
  seriesPrefix = 'Q',
}: EditCellProps & { editMode: boolean }) {
  return editMode ? (
    <EditCell
      entry={entry}
      raceIndex={raceIndex}
      isShared={isShared}
      isChanged={isChanged}
      maxPosition={maxPosition}
      cellClassName={cellClassName}
      onRaceChange={onRaceChange}
      rdg2Picker={rdg2Picker}
      setRdg2Picker={setRdg2Picker}
      confirmRdg2={confirmRdg2}
      seriesPrefix={seriesPrefix}
    />
  ) : (
    <ReadCell
      entry={entry}
      raceIndex={raceIndex}
      isShared={isShared}
      cellClassName={cellClassName}
    />
  );
}
