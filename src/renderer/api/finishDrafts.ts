import { finishDraftDB } from './db';
import { describeError, reportBackground } from '../utils/userFeedback';
import type { DraftRace, FinishDraft } from '../../shared/finishDraft';

/*
 * Finish orders typed in but not submitted. A help, never needed: when one
 * cannot be kept or read, scoring goes on as if there were none. The user is
 * told once, until it works again: a power cut would then cost the typing.
 */
let isFailing = false;
const tell = (title: string, meaning: string, error: unknown) => {
  if (isFailing) return;
  isFailing = true;
  reportBackground({
    kind: 'error',
    title,
    message: `${meaning} ${describeError(error, title)}`,
  });
};

export async function readDraft(
  eventId: number,
  race: DraftRace,
): Promise<FinishDraft | null> {
  try {
    return await finishDraftDB.readFinishDraft(eventId, race);
  } catch (error) {
    tell(
      'A finish order you had started cannot be read',
      'Submitted races are safe.',
      error,
    );
    return null;
  }
}

/** Keep the race's entry as it is now; null: submitted or thrown away. */
export async function keepDraft(
  eventId: number,
  race: DraftRace,
  draft: FinishDraft | null,
): Promise<void> {
  try {
    await finishDraftDB.keepFinishDraft(eventId, race, draft);
    isFailing = false;
  } catch (error) {
    tell(
      'The finish order you are typing is not kept',
      'You can go on, but submit it before you close the app.',
      error,
    );
  }
}
