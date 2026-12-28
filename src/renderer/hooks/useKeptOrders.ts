import { useEffect, useState } from 'react';
import { readDraft } from '../api/finishDrafts';
import { fromDraft } from '../utils/finishDraft';
import type { HeatWithBoats } from '../utils/heatView';

const NONE: ReadonlyMap<number, number> = new Map();

/**
 * The heats whose finish order was typed in but not submitted ("Leave and keep
 * it", a power cut), by heat id: how many boats it has. Read again whenever
 * the heats are shown or change.
 */
export default function useKeptOrders(
  eventId: number,
  heats: HeatWithBoats[],
): ReadonlyMap<number, number> {
  const [kept, setKept] = useState(NONE);
  useEffect(() => {
    let left = false;
    const read = async () => {
      const found = await Promise.all(
        heats.map(async (heat) => {
          const race = {
            heatName: heat.heat_name,
            raceNumber: heat.raceNumber,
          };
          const entry = fromDraft(
            await readDraft(eventId, race),
            race,
            heat.boats,
          );
          return [heat.heat_id, entry?.boatNumbers.length ?? 0] as const;
        }),
      );
      if (left) return;
      const begun = found.filter(([, boats]) => boats > 0);
      setKept(begun.length > 0 ? new Map(begun) : NONE);
    };
    read();
    return () => {
      left = true;
    };
  }, [eventId, heats]);
  return kept;
}
