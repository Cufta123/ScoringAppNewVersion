/** The button that goes on with it; the warning names it. */
export const SCORE_ANYWAY = 'Score anyway';

/** SHRS 3.2: a heat should race once per round before boats are redistributed. */
export const raceAgainWarning = (heatName: string, racesDone: number): string =>
  `Warning: "${heatName}" has already completed Race ${racesDone}.\n\n` +
  `According to SHRS 3.2 the boats should be divided into new heats before racing again.\n\n` +
  `Press "${SCORE_ANYWAY}" to score Race ${racesDone + 1} in this heat all the same, or "Cancel" to go back and use "Create Round" at the top of the heats.`;

export const unmatchedSailsMessage = (
  heatName: string,
  unmatched: ReadonlyArray<string | number>,
): string =>
  `Cannot save scores because these sail numbers are not in ${heatName}: ${unmatched.join(', ')}.\n\n` +
  'What to do:\n' +
  '1) Go back to heats and re-open scoring for this heat.\n' +
  '2) Check that each sail number belongs to the selected heat.\n' +
  '3) Re-enter the race results and submit again.';
