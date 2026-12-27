import { useEffect, useRef, useState } from 'react';
import { keepDraft, readDraft } from '../api/finishDrafts';
import { fromDraft, fromTakenBack, toDraft } from '../utils/finishDraft';
import { hasFinishEntry } from '../utils/finishEntry';
import type { FinishEntryState } from '../utils/finishEntry';
import type { KeyedBoat } from '../../shared/boatKeys';

interface Options {
  eventId: number;
  heatId: number;
  heatName: string;
  raceNumber: number;
  boats: KeyedBoat[];
  entry: FinishEntryState;
  /** Put a kept finish order on the screen. */
  onRestore: (entry: FinishEntryState) => void;
}

/**
 * Keeps the finish order being typed in after every change, and brings it back
 * when the heat is opened again after the app stopped before it was submitted.
 * The order of a race that was taken back is only offered. For one heat: the
 * scoring screen is made anew for another.
 */
export default function useFinishDraft({
  eventId,
  heatId,
  heatName,
  raceNumber,
  boats,
  entry,
  onRestore,
}: Options) {
  /** The last change of the finish order brought back, until OK is pressed. */
  const [restoredFrom, setRestoredFrom] = useState<string | null>(null);
  /** The race taken back, until it is used or another entry is begun. */
  const [offer, setOffer] = useState<FinishEntryState | null>(null);
  // Nothing is kept before the last one was read: it would be lost.
  const [wasRead, setWasRead] = useState(false);
  /** The entry the file has. */
  const keptEntry = useRef<FinishEntryState | null>(null);
  const latest = useRef({ entry, boats, onRestore });
  latest.current = { entry, boats, onRestore };

  useEffect(() => {
    let left = false;
    const open = async () => {
      const draft = await readDraft(eventId, heatId);
      if (left) return;
      const now = latest.current;
      const race = { heatName, raceNumber };
      // A boat entered in the meantime: the officer has begun anew.
      if (draft && !hasFinishEntry(now.entry)) {
        if ('takenBack' in draft) {
          setOffer(fromTakenBack(draft, race, now.boats));
        } else {
          const restored = fromDraft(draft, race, now.boats);
          if (restored) {
            keptEntry.current = restored;
            now.onRestore(restored);
            setRestoredFrom(draft.savedAt);
          }
        }
      }
      setWasRead(true);
    };
    open();
    return () => {
      left = true;
    };
  }, [eventId, heatId, heatName, raceNumber]);

  useEffect(() => {
    if (!wasRead || entry === keptEntry.current) return;
    if (hasFinishEntry(entry)) {
      keptEntry.current = entry;
      setOffer(null);
      const { boats: inHeat } = latest.current;
      keepDraft(
        eventId,
        heatId,
        toDraft({ heatName, raceNumber }, entry, inHeat),
      );
    } else if (keptEntry.current) {
      keptEntry.current = null;
      keepDraft(eventId, heatId, null);
    }
  }, [wasRead, entry, eventId, heatId, heatName, raceNumber]);

  return {
    restoredFrom,
    hideRestored: () => setRestoredFrom(null),
    offer,
    takeOffer: () => {
      if (offer) onRestore(offer);
    },
    refuseOffer: () => {
      setOffer(null);
      keepDraft(eventId, heatId, null);
    },
  };
}
