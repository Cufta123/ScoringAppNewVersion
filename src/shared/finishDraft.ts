/**
 * A finish order that was typed in but not submitted, as kept between runs of
 * the app (main/functions/finishDrafts.ts). The entry itself is the scoring
 * screen's (renderer/utils/finishDraft.ts); here it is only carried.
 */
export interface FinishDraft {
  /** The race it is for: a draft of another one is not brought back. */
  heatName: string;
  raceNumber: number;
  /** ISO moment of the last change. */
  savedAt: string;
  entry: {
    boatNumbers: (string | number)[];
    penalties: Record<string, string>;
    ties: string[];
    autoAdded: string[];
    line?: string[];
    levelWith?: Record<string, string[]>;
  };
}
