import React, { useRef, useState } from 'react';
import { holdsPlace } from 'regatta-core';
import FinishPlaceInput from './FinishPlaceInput';
import { formatPlaceDisplay } from '../../utils/finishEntry';
import { tieKey } from '../../utils/finishOrder';
import type { SailNumber } from '../../utils/finishOrder';
import type { ScoringBoat } from '../../hooks/useScoringInput';
import { sailorFullName } from '../../utils/sailorName';

function tieButtonTitle(
  index: number,
  isDisplacing: boolean,
  isTied: boolean,
): string {
  if (index === 0) return 'The first boat has no boat above to be level with';
  if (isDisplacing) return 'Penalised boats are not tied at the finishing line';
  if (isTied) {
    return 'She gets a place of her own again, after the boat above';
  }
  return 'She finished level with the boat above: both get its place and share the points (RRS A7)';
}

/** "12", "12 and 13", "12, 13 and 14". */
const listOf = (sails: SailNumber[]): string =>
  sails.length <= 1
    ? sails.join('')
    : `${sails.slice(0, -1).join(', ')} and ${sails[sails.length - 1]}`;

/**
 * The boats above `index` that the boat there is level with: the one directly
 * above her, and every boat that one is level with in turn.
 */
const levelWith = (
  boatNumbers: SailNumber[],
  ties: Set<string>,
  index: number,
): SailNumber[] => {
  let first = index;
  while (
    first > 0 &&
    ties.has(tieKey(boatNumbers[first], boatNumbers[first - 1]))
  ) {
    first -= 1;
  }
  return boatNumbers.slice(first, index);
};

interface FinishOrderListProps {
  boatNumbers: SailNumber[];
  penalties: Record<string, string>;
  ties: Set<string>;
  placeNumbers: Record<string, number>;
  boatByKey: Map<string, ScoringBoat>;
  isInvalidSail: (sail: SailNumber) => boolean;
  onMove: (fromIndex: number, toIndex: number) => void;
  onToggleTie: (sail: SailNumber, index: number) => void;
  onRemove: (index: number) => void;
}

/**
 * The ranked finish order: type a place, drag, or use the arrows. "Tie with
 * above" marks an RRS A7 dead heat with the boat directly above, and the
 * screen then shows what that did without anyone having to know the rule:
 * the level boats are drawn as one joined block, and each tied row says in
 * words whom she is level with and which place they share. (A bare "=" that
 * only changed a number in the place box was not understood.) The drag
 * position changes on every dragover, so it lives here rather than redrawing
 * the whole scoring screen.
 */
export default function FinishOrderList({
  boatNumbers,
  penalties,
  ties,
  placeNumbers,
  boatByKey,
  isInvalidSail,
  onMove,
  onToggleTie,
  onRemove,
}: FinishOrderListProps) {
  // The line drawn, and the drag itself. The drop reads the drag, not what is
  // drawn: a slow laptop is behind the mouse, and the boat landed at the place
  // before, or was not moved at all.
  const [dropIndex, setDropIndex] = useState<number | null>(null);
  const drag = useRef<{ from: number; to: number | null } | null>(null);
  const moveLine = (to: number) => {
    if (drag.current) drag.current.to = to;
    setDropIndex(to);
  };
  const endDrag = () => {
    drag.current = null;
    setDropIndex(null);
  };
  // The press began on a button or the place box: it is no drag, however much
  // the hand shakes. A move of two or three pixels started one, and the button
  // did nothing.
  const pressedControl = useRef(false);

  const handleDragStart = (e: React.DragEvent, index: number) => {
    if (pressedControl.current) e.preventDefault();
    else drag.current = { from: index, to: null };
  };

  const handleDragOver =
    (index: number) => (e: React.DragEvent<HTMLLIElement>) => {
      e.preventDefault();
      // The <ul> also has an onDragOver for the tail zone (drop after the last
      // item). Without stopping propagation, that handler fires after this one
      // and overwrites dropIndex with boatNumbers.length, so every drop lands at
      // the end and the per-item indicator never shows.
      e.stopPropagation();
      // The upper half of a row is the gap above it, the lower half the gap
      // below: the line shows which.
      const { top, height } = e.currentTarget.getBoundingClientRect();
      const below = height > 0 && e.clientY > top + height / 2;
      moveLine(below ? index + 1 : index);
    };

  // Handled once, on the list: a drop on a row, on the line between two rows
  // or below the last one goes where the line is.
  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    if (drag.current && drag.current.to !== null) {
      const { from, to } = drag.current;
      // The line is a gap between rows; once the boat is lifted out from
      // above it, the rows under her move up one.
      onMove(from, to > from ? to - 1 : to);
    }
    endDrag();
  };

  /** The pointer is on the line itself: the line stays. */
  const keepLine = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  return (
    <ul
      className="finish-list"
      onMouseDownCapture={(e) => {
        pressedControl.current =
          (e.target as Element).closest('button, input') !== null;
      }}
      onDragOver={(e) => {
        e.preventDefault();
        // Allow dropping at the very end of the list (after the last item).
        moveLine(boatNumbers.length);
      }}
      onDrop={handleDrop}
    >
      {boatNumbers.map((number, index) => {
        const boat = boatByKey.get(String(number));
        const name = boat ? sailorFullName(boat) : '';
        const invalid = isInvalidSail(number);
        const penalty = penalties[number];
        const isDisplacing = Boolean(penalty && !holdsPlace(penalty));
        const isTied =
          index > 0 && ties.has(tieKey(number, boatNumbers[index - 1]));
        // The boat below is level with this one: this row heads (or is inside)
        // a block of level boats.
        const tiedBelow =
          index < boatNumbers.length - 1 &&
          ties.has(tieKey(boatNumbers[index + 1], number));
        return (
          <React.Fragment key={number}>
            {dropIndex === index && (
              <div className="drop-indicator" onDragOver={keepLine} />
            )}
            <li
              data-invalid={invalid}
              className={`finish-item${invalid ? ' is-invalid' : ''}${
                isTied ? ' is-tied' : ''
              }${tiedBelow ? ' has-tie-below' : ''}`}
              draggable
              onDragStart={(e) => handleDragStart(e, index)}
              onDragOver={handleDragOver(index)}
              onDragEnd={endDrag}
            >
              {penalty ? (
                <span className="finish-place">
                  {formatPlaceDisplay(placeNumbers[number], penalty, {
                    sep: ' ',
                    placeSuffix: '.',
                  })}
                </span>
              ) : (
                <FinishPlaceInput
                  place={placeNumbers[number]}
                  max={boatNumbers.length}
                  sail={number}
                  onCommit={(newPlace) =>
                    onMove(
                      index,
                      Math.min(Math.max(newPlace, 1), boatNumbers.length) - 1,
                    )
                  }
                />
              )}
              <span className="finish-label">
                <span className="finish-sail">Sail #{number}</span>
                {name ? <span className="finish-name">{name}</span> : null}
                {invalid && (
                  <span className="finish-not-in-heat">Not in this heat</span>
                )}
                {isTied && (
                  <span className="finish-level-note">
                    {/* Two halves that each stay on one line: in a narrow
                        window the note breaks between them, never before
                        the place number. */}
                    <span>
                      Level with {listOf(levelWith(boatNumbers, ties, index))}:
                    </span>{' '}
                    <span>they share place {placeNumbers[number]}</span>
                  </span>
                )}
              </span>
              <button
                type="button"
                className="finish-move-btn"
                aria-label={`Move sail ${number} up`}
                onClick={() => onMove(index, index - 1)}
                disabled={index === 0 || isDisplacing}
                title={
                  isDisplacing
                    ? `Boats with ${penalty} stay at the end of the finish order (SHRS 5.3)`
                    : 'Move up'
                }
              >
                ↑
              </button>
              <button
                type="button"
                className="finish-move-btn"
                aria-label={`Move sail ${number} down`}
                onClick={() => onMove(index, index + 1)}
                disabled={index === boatNumbers.length - 1 || isDisplacing}
                title={
                  isDisplacing
                    ? `Boats with ${penalty} stay at the end of the finish order (SHRS 5.3)`
                    : 'Move down'
                }
              >
                ↓
              </button>
              <button
                type="button"
                className="finish-tie-btn"
                aria-label={`Sail ${number} tied with the boat above`}
                aria-pressed={isTied}
                onClick={() => onToggleTie(number, index)}
                disabled={index === 0 || isDisplacing}
                title={tieButtonTitle(index, isDisplacing, isTied)}
              >
                {isTied ? 'Untie' : 'Tie with above'}
              </button>
              <button
                type="button"
                className="finish-remove-btn"
                onClick={() => onRemove(index)}
                aria-label={`Remove sail ${number} from finish order`}
                title="Remove"
              >
                ✕
              </button>
            </li>
          </React.Fragment>
        );
      })}
      {dropIndex === boatNumbers.length && (
        <div className="drop-indicator" onDragOver={keepLine} />
      )}
    </ul>
  );
}
