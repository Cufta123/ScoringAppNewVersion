import { NO_PLACE_CODES, PENALTY_CODES } from 'regatta-core';
import { t, type ScreenText } from '../../shared/i18n';

/**
 * Single source of truth for the plain-language meaning of every scoring status
 * code (SHRS 2026-1 / RRS Appendix A). Both the finish-order entry screen and
 * the leaderboard edit/read views draw their labels from here so a race officer
 * always sees the same explanation for a code — never a bare "BFD" they must
 * recall from memory.
 */

/** Short description for each status code, WITHOUT the code prefix. */
export const PENALTY_DESCRIPTIONS: Partial<Record<string, ScreenText>> = {
  FINISHED: 'Finished',
  ZFP: '20% penalty (keeps finish place)',
  SCP: 'Scoring penalty 20% (keeps finish place)',
  T1: 'Post-race penalty, RRS T1 (keeps finish place)',
  DNS: 'Did not start',
  DNF: 'Did not finish',
  RET: 'Retired',
  RAF: 'Retired after finishing',
  NSC: 'Did not sail the course',
  OCS: 'Over the start line early',
  DNC: 'Did not come to the start area',
  WTH: 'Withdrawn from series',
  UFD: 'U-flag disqualification',
  BFD: 'Black-flag disqualification',
  DSQ: 'Disqualified',
  DNE: 'Disqualified (cannot be discarded)',
  DPI: 'Discretionary penalty (points set by protest committee)',
  RDG1: 'Redress: average of all races',
  RDG2: 'Redress: average of selected races',
  RDG3: 'Redress: manual score',
};

/**
 * A code as the working screens name it (menus, tooltips, the finish list,
 * the glossary). RRS A10 has one abbreviation, SCP, for every scoring
 * penalty, so the post-race penalty of RRS T1 (the library's `T1`) is
 * "SCP 30%" here, to tell it from the 20% one where no points are shown.
 * The three kinds of redress keep their working names RDG1, RDG2, RDG3.
 * Results (the leaderboard, the exports, the explanations) print the A10
 * abbreviation itself: regatta-core's `scoringAbbreviation`.
 */
export const workingCode = (code: string): string =>
  code === 'T1' ? 'SCP 30%' : code;

/**
 * "CODE — description" for menus and tooltips. Falls back to the bare code if a
 * description is missing so a new/unknown status never renders blank.
 */
export const penaltyLabel = (code: string): string => {
  const description = PENALTY_DESCRIPTIONS[code];
  return description
    ? `${workingCode(code)} — ${t(description)}`
    : workingCode(code);
};

/**
 * The codes offered during finish-order entry, in regatta-core's order:
 * the penalties that keep the place, then the no-place codes in SHRS 5.3
 * order. RDG* and DPI carry a score the protest committee sets, entered on
 * the leaderboard (where the points field exists), not here.
 */
export const FINISH_ENTRY_PENALTY_CODES: readonly string[] = [
  ...PENALTY_CODES,
  ...NO_PLACE_CODES,
];
