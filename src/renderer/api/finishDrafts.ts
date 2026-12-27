import { finishDraftDB } from './db';
import type { FinishDraft } from '../../shared/finishDraft';

/*
 * Finish orders typed in but not submitted. A help, never needed: when one
 * cannot be kept or read, scoring goes on as if there were none (the main
 * process has it in the error log).
 */

export async function readDraft(
  eventId: number,
  heatId: number,
): Promise<FinishDraft | null> {
  try {
    return await finishDraftDB.readFinishDraft(eventId, heatId);
  } catch {
    return null;
  }
}

/** Keep the heat's entry as it is now; null: submitted or thrown away. */
export async function keepDraft(
  eventId: number,
  heatId: number,
  draft: FinishDraft | null,
): Promise<void> {
  try {
    await finishDraftDB.keepFinishDraft(eventId, heatId, draft);
  } catch {
    // See above.
  }
}
