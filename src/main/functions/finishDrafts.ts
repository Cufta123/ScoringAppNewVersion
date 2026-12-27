/**
 * Finish orders typed in but not submitted, one per heat, in a small file
 * beside the database. A laptop that dies with 80 boats half entered gives
 * them back when the heat is scored again.
 *
 * They are not results and not part of the event: nothing is scored, exported
 * or put in the history from them.
 */
import fs from 'fs';
import writeWhole from './writeWhole';
import type { FinishDraft } from '../../shared/finishDraft';

export interface FinishDrafts {
  read(eventId: number, heatId: number): FinishDraft | null;
  /** Keep this one instead of the last; null: none any more. */
  keep(
    eventId: number,
    heatId: number,
    draft: FinishDraft | null,
  ): Promise<void>;
}

/** A regatta is over by then: the file does not grow for ever. */
const KEEP_DAYS = 30;

const keyOf = (eventId: number, heatId: number) => `${eventId}/${heatId}`;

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
  } catch {
    // None kept yet, or not readable: they are a help, never needed.
    return new Map();
  }
}

export default function createFinishDrafts(file: string): FinishDrafts {
  const drafts = readFile(file);
  let writing: Promise<void> | null = null;
  let next: Promise<void> | null = null;

  const write = () =>
    writeWhole(file, JSON.stringify(Object.fromEntries(drafts)));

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
    read: (eventId, heatId) => drafts.get(keyOf(eventId, heatId)) ?? null,
    async keep(eventId, heatId, draft) {
      const key = keyOf(eventId, heatId);
      if (draft) drafts.set(key, draft);
      else if (!drafts.delete(key)) return;
      await save();
    },
  };
}
