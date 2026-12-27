import type { Decision } from 'regatta-core';
import {
  normalizeHeatOverflowPolicy,
  normalizeQualifyingAssignmentMode,
} from '../../shared/eventSettings';
import { toDiscardProfile } from '../../shared/discardProfile';

/**
 * An event's scoring settings, as the form sends them or the Events table
 * holds them, as a decision. regatta-core refuses a change of a value the
 * racing has fixed (the assignment method once qualifying started, discards
 * once their series raced, SHRS 5.4, the fleets setting once the fleets are
 * made); a value saved again unchanged is no change.
 */
export default function settingsDecision(
  assignment: unknown,
  qualifyingDiscards: unknown,
  finalDiscards: unknown,
  overflow: unknown,
): Decision {
  return {
    type: 'settingsChanged',
    settings: {
      qualifyingMode: normalizeQualifyingAssignmentMode(assignment),
      discards: {
        qualifying: toDiscardProfile(qualifyingDiscards),
        final: toDiscardProfile(finalDiscards),
      },
      finalOverflow:
        normalizeHeatOverflowPolicy(overflow) === 'auto-increase'
          ? 'add-fleets'
          : 'allow-oversize',
    },
  };
}
