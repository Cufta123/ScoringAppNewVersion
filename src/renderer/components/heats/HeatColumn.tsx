import React from 'react';
import Flag from 'react-world-flags';
import useLanguage from '../../hooks/useLanguage';
import { getFlagCode } from '../../utils/leaderboardUtils';
import { BOAT_DRAG_MIME, serializeBoatDrag } from '../../utils/heatView';
import type { HeatWithBoats } from '../../utils/heatView';
import type { HeatBoatRow } from '../../types';
import { sailorFullName } from '../../utils/sailorName';
import { say, t } from '../../../shared/i18n';

/** Another heat a boat can be moved to. */
interface HeatMoveTarget {
  heat_id: number;
  heat_name: string;
}

interface HeatColumnProps {
  heat: HeatWithBoats;
  /** Boats in a finish order typed for it and not submitted yet. */
  boatsInKeptOrder?: number;
  /** Boats may be moved to another heat (no race scored, no final series). */
  boatsDraggable: boolean;
  onBoatDrop: (e: React.DragEvent, toHeatId: number) => void;
  /**
   * The heats a boat can be moved to from the "Move…" menu of her row (the
   * keyboard and touchpad way; dragging the row does the same). The menu is
   * shown while boats may be moved and another heat exists.
   */
  moveTargets?: HeatMoveTarget[];
  onMoveBoat?: (
    boat: HeatBoatRow,
    fromHeatId: number,
    toHeatId: number,
  ) => void;
  /**
   * Passed when the event status offers the action for this heat (a heat
   * of the round being sailed, or a fleet); older heats are done.
   */
  onScore?: ((heat: HeatWithBoats) => void) | null;
  onUndoLastRace?: ((heat: HeatWithBoats) => void) | null;
  /** Why the rules refuse it now (the button is disabled with this title). */
  scoreRefused?: string | null;
  undoRefused?: string | null;
  actionsDisabled?: boolean;
  /**
   * A qualifying round of several heats: each heat sails once, so the card
   * says "Score this heat", not "Score race 1" (the round bar says "Round 4"
   * and the printed sheet "Q4"; "race 1" in round 4 made the officer stop).
   */
  oneRacePerHeat?: boolean;
  /**
   * The race the fleets (or the one fleet) are sailing now. The badge then
   * speaks about that race ("Race 2 not scored yet"), as the round bar does,
   * instead of saying "Scored" because an earlier race was.
   */
  raceBeingSailed?: number | null;
}

const allowDrop = (e: React.DragEvent) => {
  e.preventDefault();
};

const NO_TARGETS: HeatMoveTarget[] = [];

/** Whether this heat still has to sail, readable at a glance. */
function HeatStatus({
  heat,
  boatsInKeptOrder,
  raceBeingSailed,
}: {
  heat: HeatWithBoats;
  boatsInKeptOrder: number;
  raceBeingSailed: number | null;
}) {
  if (boatsInKeptOrder > 0) {
    return (
      <span className="pill pill--warn heat-status heat-status-waiting">
        {t('Not submitted: {boatsInKeptOrder} of {length} boats', {
          boatsInKeptOrder,
          length: heat.boats.length,
        })}
      </span>
    );
  }
  if (raceBeingSailed != null) {
    return heat.raceNumber >= raceBeingSailed ? (
      <span className="pill pill--ok heat-status heat-status-done">
        <i className="fa fa-check" aria-hidden="true" />{' '}
        {t('Race {race} scored', { race: raceBeingSailed })}
      </span>
    ) : (
      <span className="pill pill--warn heat-status heat-status-waiting">
        {t('Race {race} not scored yet', { race: raceBeingSailed })}
      </span>
    );
  }
  return heat.raceNumber > 0 ? (
    <span className="pill pill--ok heat-status heat-status-done">
      <i className="fa fa-check" aria-hidden="true" />{' '}
      {heat.raceNumber === 1
        ? t('Scored')
        : t('{raceNumber} races scored', { raceNumber: heat.raceNumber })}
    </span>
  ) : (
    <span className="pill pill--warn heat-status heat-status-waiting">
      {t('Not scored yet')}
    </span>
  );
}

/**
 * One heat card: its name and scored state, the boat table (sail number
 * first, as on the printed heat list), and for the current round its own
 * Score / Undo buttons (no select-then-act step).
 * Memoised: a heat view can hold
 * 26 heats of 20 boats, and none of them should redraw because a button
 * elsewhere on the page went busy.
 */
function HeatColumn({
  heat,
  boatsInKeptOrder = 0,
  boatsDraggable,
  onBoatDrop,
  moveTargets = NO_TARGETS,
  onMoveBoat = undefined,
  onScore = null,
  onUndoLastRace = null,
  scoreRefused = null,
  undoRefused = null,
  actionsDisabled = false,
  oneRacePerHeat = false,
  raceBeingSailed = null,
}: HeatColumnProps) {
  useLanguage();
  const nextRace = heat.raceNumber + 1;
  const otherHeats = moveTargets.filter(
    (target) => target.heat_id !== heat.heat_id,
  );
  const canMove =
    boatsDraggable && onMoveBoat !== undefined && otherHeats.length > 0;
  return (
    <section
      className="heat-column"
      aria-label={heat.heat_name}
      onDrop={(e) => onBoatDrop(e, heat.heat_id)}
      onDragOver={allowDrop}
    >
      <h4 className="heat-card-title">
        <span>{heat.heat_name}</span>
        <HeatStatus
          heat={heat}
          boatsInKeptOrder={boatsInKeptOrder}
          raceBeingSailed={raceBeingSailed}
        />
      </h4>
      <table className="data-table data-table--compact">
        <thead>
          <tr>
            <th scope="col" className="heat-sail-cell">
              {t('Sail #')}
            </th>
            <th scope="col" className="heat-name-cell">
              {t('Sailor')}
            </th>
            <th scope="col" className="heat-country-cell">
              {t('Country')}
            </th>
            {canMove && (
              <th scope="col" className="heat-move-cell">
                {t('Move')}
              </th>
            )}
          </tr>
        </thead>
        <tbody>
          {heat.boats.map((boat) => (
            <tr
              key={boat.boat_id}
              draggable={boatsDraggable}
              onDragStart={(e) =>
                e.dataTransfer.setData(
                  BOAT_DRAG_MIME,
                  serializeBoatDrag(boat, heat.heat_id),
                )
              }
              style={boatsDraggable ? { cursor: 'grab' } : undefined}
              title={
                boatsDraggable
                  ? t('Drag this boat onto another heat to move it')
                  : undefined
              }
            >
              <td className="heat-sail-cell heat-sail-number">
                {boat.sail_number}
              </td>
              <td className="heat-name-cell">{sailorFullName(boat)}</td>
              {/* Flag and code stay on one line: nowrap in the stylesheet. */}
              <td className="heat-country-cell">
                <Flag
                  code={getFlagCode(boat.country ?? '')}
                  className="heat-flag"
                />
                {boat.country}
              </td>
              {canMove && (
                <td className="heat-move-cell">
                  {/* Always shows "Move…": choosing a heat asks first, and
                      the boat then leaves this card. */}
                  <select
                    className="heat-move-select"
                    value=""
                    disabled={actionsDisabled}
                    aria-label={t('Move sail {sailNumber} to another heat', {
                      sailNumber: boat.sail_number,
                    })}
                    onChange={(e) => {
                      const toHeatId = Number(e.target.value);
                      if (toHeatId) onMoveBoat(boat, heat.heat_id, toHeatId);
                    }}
                  >
                    <option value="">{t('Move…')}</option>
                    {otherHeats.map((target) => (
                      <option key={target.heat_id} value={target.heat_id}>
                        {target.heat_name}
                      </option>
                    ))}
                  </select>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
      {(onScore || onUndoLastRace) && (
        <div className="heat-card-actions">
          {onScore && (
            <button
              type="button"
              className="btn-outline"
              onClick={() => onScore(heat)}
              disabled={actionsDisabled || scoreRefused !== null}
              title={scoreRefused ? say(scoreRefused) : undefined}
              aria-label={
                oneRacePerHeat
                  ? t('Score this heat ({heatName})', {
                      heatName: heat.heat_name,
                    })
                  : t('Score race {nextRace} in {heatName}', {
                      nextRace,
                      heatName: heat.heat_name,
                    })
              }
            >
              <i className="fa fa-play" aria-hidden="true" />{' '}
              {oneRacePerHeat
                ? t('Score this heat')
                : t('Score race {nextRace}', { nextRace })}
            </button>
          )}
          {onUndoLastRace && (
            <button
              type="button"
              className="btn-ghost"
              title={
                undoRefused ??
                (oneRacePerHeat
                  ? t('Delete the result of {heatName}', {
                      heatName: heat.heat_name,
                    })
                  : t('Delete Race {raceNumber} in {heatName}', {
                      raceNumber: heat.raceNumber,
                      heatName: heat.heat_name,
                    }))
              }
              disabled={actionsDisabled || undoRefused !== null}
              aria-busy={actionsDisabled}
              onClick={() => onUndoLastRace(heat)}
            >
              <i className="fa fa-undo" aria-hidden="true" />{' '}
              {oneRacePerHeat
                ? t('Undo this heat')
                : t('Undo race {raceNumber}', { raceNumber: heat.raceNumber })}
            </button>
          )}
        </div>
      )}
    </section>
  );
}

export default React.memo(HeatColumn);
