/**
 * What a heat's scoring screen is given when it opens, as kept between runs of
 * the app (main/functions/finishDrafts.ts): a finish order typed in but not
 * submitted, or a race that was taken back.
 */

/** The race it is for: one of another race is not used. */
export interface DraftRace {
  heatName: string;
  /** The heat's races before it. */
  raceNumber: number;
}

/** Typed in and not submitted: put back on the screen (utils/finishDraft.ts). */
export interface UnsubmittedOrder extends DraftRace {
  /** ISO moment of the last change. */
  savedAt: string;
  /**
   * The boat id behind each sail number in `entry`: her number may be
   * corrected before the order is submitted.
   */
  boats?: Record<string, number>;
  entry: {
    boatNumbers: (string | number)[];
    penalties: Record<string, string>;
    ties: string[];
    autoAdded: string[];
    line?: string[];
    levelWith?: Record<string, string[]>;
  };
}

/** Taken back (main/functions/takenBackRaces.ts): only offered. */
export interface TakenBackRace extends DraftRace {
  /** ISO moment it was taken back. */
  savedAt: string;
  /** In finishing order; `place` is null for a boat that has none. */
  takenBack: { boatId: number; status: string; place: number | null }[];
}

export type FinishDraft = UnsubmittedOrder | TakenBackRace;
