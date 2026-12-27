import { holdsPlace } from 'regatta-core';
import { workingCode } from '../constants/penaltyLabels';
import {
  getPenaltyPointsText,
  getRaceCellDisplay,
  getSharedPlacePoints,
  stripExclusionParens,
} from './leaderboardUtils';
import type { LeaderboardEntry } from '../types';

/** What an edit of the results has changed so far, saved or not. */
export interface EditChanges {
  /** Every result that is not as saved, as `${boatId}-${raceIndex}`. */
  cells: ReadonlySet<string>;
  /** One line for each race: "Q3: CRO 25 from 3 to DSQ. 9 others move." */
  lines: string[];
}

export const NO_CHANGES: EditChanges = { cells: new Set(), lines: [] };

/** One result in words: "3", "3 (3.5)", "3 ZFP (5.2)", "DSQ", "RDG (4.2)". */
function resultText(row: LeaderboardEntry, raceIndex: number): string {
  const status = row.race_statuses?.[raceIndex] || 'FINISHED';
  const place = stripExclusionParens(row.races[raceIndex] ?? '–');
  const { displayText, isPenalty } = getRaceCellDisplay(place, status);
  if (status === 'FINISHED') {
    const shared = getSharedPlacePoints(row, raceIndex, status);
    return shared == null ? place : `${place} (${shared})`;
  }
  if (!isPenalty || displayText.includes('(')) return displayText;
  const code = workingCode(status);
  if (!holdsPlace(status)) return code;
  // Her points change without her place when another boat is made level.
  const points = getPenaltyPointsText(row, raceIndex, status);
  return `${place} ${code}${points == null ? '' : ` (${points})`}`;
}

/**
 * The results on screen against the saved ones. The cells the user edited are
 * named with both results; those that changed with them (the boats behind move
 * up, an average is another) are counted. One edited and put back is no change.
 */
export function editChanges(
  saved: LeaderboardEntry[],
  draft: LeaderboardEntry[],
  isEdited: (cell: string) => boolean,
  series: 'Q' | 'F',
): EditChanges {
  const savedRows = new Map(saved.map((row) => [row.boat_id, row]));
  const cells = new Set<string>();
  const races: { named: string[]; others: number }[] = [];
  draft.forEach((row) => {
    const before = savedRows.get(row.boat_id);
    if (!before) return;
    row.races.forEach((_race, raceIndex) => {
      const from = resultText(before, raceIndex);
      const to = resultText(row, raceIndex);
      if (from === to) return;
      const cell = `${row.boat_id}-${raceIndex}`;
      cells.add(cell);
      races[raceIndex] ??= { named: [], others: 0 };
      if (isEdited(cell)) {
        const boat = `${row.country ?? ''} ${row.boat_number ?? ''}`.trim();
        races[raceIndex].named.push(`${boat} from ${from} to ${to}`);
      } else races[raceIndex].others += 1;
    });
  });
  // forEach leaves out the races without a change.
  const lines: string[] = [];
  races.forEach(({ named, others }, raceIndex) => {
    const parts = named.length > 0 ? [named.join(', ')] : [];
    if (others > 0) {
      parts.push(
        `${others} ${named.length > 0 ? 'other ' : ''}${others === 1 ? 'result changes' : 'results change'} with it`,
      );
    }
    lines.push(`${series}${raceIndex + 1}: ${parts.join('. ')}.`);
  });
  return cells.size > 0 ? { cells, lines } : NO_CHANGES;
}
