import { useEffect, useRef, useState } from 'react';
import { keepDraft, readDraft } from '../api/finishDrafts';
import { fromDraft, toDraft } from '../utils/finishDraft';
import { hasFinishEntry } from '../utils/finishEntry';
import type { FinishEntryState } from '../utils/finishEntry';

interface Options {
  eventId: number;
  heatId: number;
  heatName: string;
  raceNumber: number;
  /** The names the heat's boats are entered by. */
  boatKeys: string[];
  entry: FinishEntryState;
  /** Put the kept finish order on the screen. */
  onRestore: (entry: FinishEntryState) => void;
}

/**
 * Keeps the finish order being typed in after every change, and brings it back
 * when the heat is opened again after the app stopped before it was submitted.
 * For one heat: the scoring screen is made anew for another.
 */
export default function useFinishDraft({
  eventId,
  heatId,
  heatName,
  raceNumber,
  boatKeys,
  entry,
  onRestore,
}: Options) {
  /** The last change of the finish order brought back, until OK is pressed. */
  const [restoredFrom, setRestoredFrom] = useState<string | null>(null);
  // Nothing is kept before the last one was read: it would be lost.
  const [wasRead, setWasRead] = useState(false);
  /** The entry the file has. */
  const keptEntry = useRef<FinishEntryState | null>(null);
  const latest = useRef({ entry, boatKeys, onRestore });
  latest.current = { entry, boatKeys, onRestore };

  useEffect(() => {
    let left = false;
    const bringBack = async () => {
      const draft = await readDraft(eventId, heatId);
      if (left) return;
      const now = latest.current;
      const restored = fromDraft(draft, { heatName, raceNumber }, now.boatKeys);
      // A boat entered in the meantime: the officer has begun anew.
      if (draft && restored && !hasFinishEntry(now.entry)) {
        keptEntry.current = restored;
        now.onRestore(restored);
        setRestoredFrom(draft.savedAt);
      }
      setWasRead(true);
    };
    bringBack();
    return () => {
      left = true;
    };
  }, [eventId, heatId, heatName, raceNumber]);

  useEffect(() => {
    if (!wasRead || entry === keptEntry.current) return;
    if (hasFinishEntry(entry)) {
      keptEntry.current = entry;
      keepDraft(eventId, heatId, toDraft({ heatName, raceNumber }, entry));
    } else if (keptEntry.current) {
      keptEntry.current = null;
      keepDraft(eventId, heatId, null);
    }
  }, [wasRead, entry, eventId, heatId, heatName, raceNumber]);

  return { restoredFrom, hideRestored: () => setRestoredFrom(null) };
}
