/**
 * Finish orders typed in but not submitted, one per race, in a small file
 * beside the database. A laptop that dies with 80 boats half entered gives
 * them back when the heat is scored again.
 *
 * They are not results and not part of the event: nothing is scored, exported
 * or put in the history from them.
 */
import fs from 'fs';
import reportProblem from '../backgroundProblems';
import writeWhole from './writeWhole';
import type { DraftRace, FinishDraft } from '../../shared/finishDraft';

export interface FinishDrafts {
  read(eventId: number, race: DraftRace): FinishDraft | null;
  /** Keep this one instead of the last; null: none any more. */
  keep(
    eventId: number,
    race: DraftRace,
    draft: FinishDraft | null,
  ): Promise<void>;
}

/** A regatta is over by then: the file does not grow for ever. */
const KEEP_DAYS = 30;

/**
 * By the heat's name, not her id: a round taken back and brought back in the
 * history has new ids. By race: undoing one of a heat leaves the order typed
 * for the next one alone.
 */
const keyOf = (eventId: number, { heatName, raceNumber }: DraftRace) =>
  `${eventId}/${heatName}/${raceNumber}`;

function readFile(file: string): Map<string, FinishDraft> {
  try {
    const oldest = Date.now() - KEEP_DAYS * 24 * 60 * 60 * 1000;
    const kept = JSON.parse(fs.readFileSync(file, 'utf8')) as Record<
      string,
      FinishDraft
    >;
    return new Map(
      Object.entries(kept).filter(
        ([, draft]) => Date.parse(draft?.savedAt) > oldest,
      ),
    );
  } catch (error) {
    // None kept yet.
    if ((error as { code?: unknown }).code === 'ENOENT') return new Map();
    reportProblem({
      where: 'reading the finish orders not submitted',
      error,
      title: 'A finish order you had started may be lost',
      meaning:
        'The file that keeps finish orders not yet submitted cannot be read. Submitted races are safe.',
    });
    return new Map();
  }
}

/** `file` null: only while the app is open (the practice regatta). */
export default function createFinishDrafts(file: string | null): FinishDrafts {
  const drafts = file ? readFile(file) : new Map<string, FinishDraft>();
  let writing: Promise<void> | null = null;
  let next: Promise<void> | null = null;

  const write = async () => {
    if (file)
      await writeWhole(file, JSON.stringify(Object.fromEntries(drafts)));
  };

  /** One write at a time; changes made during one go out together after it. */
  const save = (): Promise<void> => {
    if (next) return next;
    if (writing) {
      next = writing
        .catch(() => {})
        .then(() => {
          next = null;
          return save();
        });
      return next;
    }
    writing = write().finally(() => {
      writing = null;
    });
    return writing;
  };

  return {
    read: (eventId, race) => drafts.get(keyOf(eventId, race)) ?? null,
    async keep(eventId, race, draft) {
      const key = keyOf(eventId, race);
      if (draft) drafts.set(key, draft);
      else if (!drafts.delete(key)) return;
      await save();
    },
  };
}
