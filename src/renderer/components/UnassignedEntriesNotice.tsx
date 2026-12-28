import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { MAX_HEAT_SIZE } from 'regatta-core';
import { heatRaceDB } from '../api/db';
import { queries } from '../api/queries';
import { useWrite } from '../api/writes';
import type { EventBoatRow } from '../types';
import { reportError } from '../utils/userFeedback';
import { findUnassignedEntries, suggestHeat } from '../utils/unassignedEntries';
import type { HeatForAssignment } from '../utils/unassignedEntries';
import { sailorFullName } from '../utils/sailorName';
import { getHeatGroupFromName } from '../../shared/heatNames';
import plural from '../../shared/plural';
import { t } from '../../shared/i18n';
import T from './shared/T';

interface UnassignedEntriesNoticeProps {
  eventId: number;
  heats: HeatForAssignment[];
  raceHappened: boolean;
  finalSeriesStarted: boolean;
  /** Disables the Add buttons while another heat action runs. */
  busy: boolean;
  runExclusive: (action: () => Promise<void>) => Promise<unknown>;
}

/**
 * Warns when an entered boat is in no heat of the current qualifying round:
 * entered after the heats were built. Before the first race the fix is
 * "Recreate heats", or a heat as they are when they are published already;
 * after it, any heat she can still sail in (smallest first, SHRS 2.2), else
 * the next round takes her.
 */
export default function UnassignedEntriesNotice({
  eventId,
  heats,
  raceHappened,
  finalSeriesStarted,
  busy,
  runExclusive,
}: UnassignedEntriesNoticeProps) {
  // Advisory only: a read that fails shows no notice (the heats view itself
  // reports load failures), and must never take the heats view down.
  const entries = useQuery(queries.entries(eventId)).data ?? [];
  const [targets, setTargets] = useState<Record<number, number>>({});
  // The heats are read again once she is in one.
  const insertHeatBoat = useWrite(
    (heatId: number, boatId: number) =>
      heatRaceDB.insertHeatBoat(heatId, boatId),
    { eventId },
  );

  const { unassigned, openHeats } = findUnassignedEntries(
    entries,
    heats,
    finalSeriesStarted,
  );
  if (unassigned.length === 0) return null;

  const suggested = suggestHeat(openHeats);
  const label = (boat: EventBoatRow) =>
    `${boat.boat_country ?? ''} ${boat.sail_number} — ${sailorFullName(boat)}`.trim();

  const addToHeat = (boat: EventBoatRow) =>
    runExclusive(async () => {
      const heatId = targets[boat.boat_id] ?? suggested;
      if (heatId == null) return;
      try {
        await insertHeatBoat(heatId, boat.boat_id);
      } catch (error) {
        reportError(
          `Could not add sail ${boat.sail_number} to the heat.`,
          error,
        );
      }
    });

  const boats = { n: unassigned.length };
  const oneFleet =
    new Set(heats.map((heat) => getHeatGroupFromName(heat.heat_name))).size ===
    1;
  let guidance: React.ReactNode;
  if (!raceHappened) {
    guidance = (
      <T
        text="Press **Recreate heats** to divide the fleet again with {n|her|them} included. If the heats are published already, add {n|her|them} to one of them here instead: the other boats then stay where they are."
        values={boats}
      />
    );
  } else if (openHeats.length > 0) {
    guidance = oneFleet
      ? t(
          'Add {n|her|them} to the heat to sail from the next race on. Races missed are scored DNC (RRS A5.1).',
          boats,
        )
      : t(
          'Add {n|her|them} to a heat of this round that has not raced yet. Races missed are scored DNC (RRS A5.1).',
          boats,
        );
  } else if (oneFleet) {
    guidance = t(
      'The heat has {most} boats, the most the rules allow (SHRS 2.3).',
      { most: MAX_HEAT_SIZE },
    );
  } else {
    guidance = t(
      'No heat of this round is left for {n|her|them}. When you create the next round, the app puts {n|her|them} in its smallest heat; if you start the Final Series instead, in a fleet of it. Races missed are scored DNC (RRS A5.1).',
      boats,
    );
  }

  return (
    <div className="notice notice--warn" role="status">
      <i className="fa fa-triangle-exclamation" aria-hidden="true" />
      <div>
        <strong>
          {t(
            '{n} entered {n|boat is|boats are} not in any heat of the current round.',
            boats,
          )}
        </strong>{' '}
        {guidance}
        <ul className="unassigned-list">
          {unassigned.map((boat) => (
            <li key={boat.boat_id}>
              {label(boat)}
              {openHeats.length > 0 && (
                <>
                  {' '}
                  <select
                    aria-label={t('Heat for sail {sailNumber}', {
                      sailNumber: boat.sail_number,
                    })}
                    value={targets[boat.boat_id] ?? suggested ?? ''}
                    onChange={(event) =>
                      setTargets((prev) => ({
                        ...prev,
                        [boat.boat_id]: Number(event.target.value),
                      }))
                    }
                    disabled={busy}
                  >
                    {openHeats.map((heat) => (
                      <option key={heat.heat_id} value={heat.heat_id}>
                        {heat.heat_name} ({plural(heat.boats.length, 'boat')})
                      </option>
                    ))}
                  </select>{' '}
                  <button
                    type="button"
                    className="btn-outline btn-sm"
                    onClick={() => addToHeat(boat)}
                    disabled={busy}
                  >
                    {t('Add to heat')}
                  </button>
                </>
              )}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
