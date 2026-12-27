/**
 * Why the Final Series cannot start yet, in words a scorer can act on.
 *
 * SHRS eligibility itself (the round sailed, races completed, the Rule 4.3
 * window) is regatta-core's (`eventStatus`, read as `readEventStatus`); the
 * renderer only turns its verdict into a prompt. Keeping that mapping here
 * makes each message checkable without driving the heats screen.
 */

import type { FinalSeriesEligibility as SharedFinalSeriesEligibility } from '../../shared/finalSeriesEligibility';

/**
 * The verdict as the renderer reads it. The fields are the main process's
 * (shared/finalSeriesEligibility); here they are all optional and `reason`
 * may be any text, so an unfamiliar verdict still gets an actionable prompt.
 */
export type FinalSeriesEligibility = Partial<
  Omit<SharedFinalSeriesEligibility, 'reason'>
> & { reason?: string };

export function finalSeriesBlockedMessage(
  eligibility: FinalSeriesEligibility,
): string {
  switch (eligibility.reason) {
    case 'STARTED':
      return 'The Final Series has already started.';
    case 'REFUSED':
      return `Cannot start the Final Series: ${eligibility.message ?? 'the rules do not allow it yet.'}`;
    case 'NO_HEATS':
      return 'No qualifying heats found. Please create heats before starting the Final Series.';
    case 'SINGLE_FLEET':
      return 'With only one heat the event is a single-fleet event (SHRS 1.1) — no Final Series applies.';
    case 'LATEST_ROUND_UNSAILED':
      return unsailedLatestRoundMessage(eligibility);
    case 'NO_RACES_COMPLETED':
      // SHRS 4.2 divides fleets by the Qualifying Series ranking, so
      // there is no seeding-only start to offer.
      return 'No qualifying races have been completed yet. Final-fleet assignment is based on the Qualifying Series ranking (SHRS 4.2), so complete at least one qualifying race before starting the Final Series.';
    default: {
      const breakdown = (eligibility.raceCountBreakdown || [])
        .map(
          (heat) =>
            `${heat.name}: ${heat.count === 1 ? '1 race' : `${heat.count} races`}`,
        )
        .join('\n');
      return `Cannot start the Final Series — not all heats have the same number of races:\n\n${breakdown}\n\nFinish the current round first.`;
    }
  }
}

/**
 * A newer round of heats exists but has no completed races. That is not "no
 * races completed" — earlier rounds were sailed — so the empty round is
 * ignored and the last completed one is used. The scorer confirms first.
 */
/**
 * Parity R7: the fleets are split from the qualifying races as sailed, so a
 * round built but not sailed is taken back (or sailed) first.
 */
export function unsailedLatestRoundMessage(
  eligibility: FinalSeriesEligibility,
): string {
  const round = eligibility.latestRoundNumber
    ? `Round ${eligibility.latestRoundNumber}`
    : 'The latest round';
  return (
    `${round} has been created but not sailed. ` +
    'The Final Series is split from the qualifying races as sailed, so first take that round back with "Undo round" on the Scoring page (or sail it), then start the Final Series.'
  );
}
