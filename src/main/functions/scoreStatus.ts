// The result codes a request may carry, read into the library's vocabulary.
// Which codes exist, and their order, are regatta-core's (RESULT_CODES);
// this only checks and normalises what was sent or stored.
import { FINISHED, RESULT_CODES, currentCode } from 'regatta-core';

export const allowedScoreStatuses = new Set<string>([
  FINISHED,
  ...RESULT_CODES,
]);

/**
 * A status as sent or stored: blank is a finish, letters are upper-cased,
 * and a code of an older rule book is read as today's (RRS 2025-2028,
 * A10): RAF is RET, DGM is DNE. Refuses a code the library does not know,
 * in words.
 */
export function normalizeScoreStatus(status: unknown): string {
  if (typeof status !== 'string' || status.trim() === '') {
    return FINISHED;
  }
  const typed = status.trim().toUpperCase();
  if (typed === 'RAF') {
    return 'RET';
  }
  const normalized = currentCode(typed);
  if (!allowedScoreStatuses.has(normalized)) {
    throw new Error(
      `"${status}" is not a result code this app knows. Use a place, or one of: ${[
        ...allowedScoreStatuses,
      ].join(', ')}.`,
    );
  }
  return normalized;
}

// Shared with the renderer (unassigned-entry notice); see shared/heatNames.
export { getHeatRoundFromName } from '../../shared/heatNames';
