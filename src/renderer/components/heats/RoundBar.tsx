import React from 'react';
import type { EventStatusView } from '../../../shared/eventStatus';
import type { HeatWithBoats } from '../../utils/heatView';
import { say, t } from '../../../shared/i18n';

interface RoundBarProps {
  /** Where the event stands and what may be done (readEventStatus). */
  status: EventStatusView | null;
  /** The heats on screen, to open the next heat's scoring. */
  heats: HeatWithBoats[];
  busy: boolean;
  noHeats: boolean;
  onScore: (heat: HeatWithBoats) => void;
  onCreateRound?: (() => void) | null;
  onUndoRedistribution?: (() => void) | null;
  onStartFinalSeries: () => void;
  onExport: () => void;
  /** Earlier rounds exist: offer to show them too. */
  hasMultipleRounds?: boolean;
  displayLastHeats?: boolean;
  onToggleDisplayMode?: () => void;
  /**
   * Number of heats and Create / Recreate heats, while heats can still be
   * set up. Before there are heats it is the next step (left, green); after,
   * it sits with the other round actions on the right.
   */
  setup?: React.ReactNode;
  heatsCreated?: boolean;
}

/**
 * One line on where the series stands, worded from the status: "Round 4 ·
 * 1 of 3 heats scored", or for one heat or the fleets the race being sailed.
 */
export function roundSummary(status: EventStatusView): string | null {
  const { heats, next } = status;
  if (status.series === 'entries' || heats.length === 0) return null;
  if (status.series === 'qualifying' && heats.length > 1) {
    const scored = heats.filter((heat) => heat.races > 0).length;
    return t('Round {round} · {done} of {all} heats scored', {
      round: status.round ?? 0,
      done: scored,
      all: heats.length,
    });
  }
  const race = next.kind === 'score' ? next.race : 1;
  if (heats.length === 1) return t('Race {race} next', { race });
  const done = heats.filter((heat) => heat.races >= race).length;
  return t(
    status.series === 'final'
      ? 'Race {race} · {done} of {all} fleets scored'
      : 'Race {race} · {done} of {all} heats scored',
    { race, done, all: heats.length },
  );
}

/**
 * The top of the heats: where the series stands, then its one next step (the
 * green button, on the left) and, apart from it on the right, the less
 * frequent round actions, all secondary: Recreate heats, Export heats…, Undo
 * round and Start Final Series (which ends the qualifying series, so it is
 * not the green button's neighbour).
 * What is offered, and whether it may be done, is the status's
 * (regatta-core's eventStatus); a refused action is shown disabled with the
 * reason as its title.
 */
export default function RoundBar({
  status,
  heats,
  busy,
  noHeats,
  onScore,
  onCreateRound = null,
  onUndoRedistribution = null,
  onStartFinalSeries,
  onExport,
  hasMultipleRounds = false,
  displayLastHeats = true,
  onToggleDisplayMode = () => {},
  setup = null,
  heatsCreated = true,
}: RoundBarProps) {
  const next = status?.next ?? null;
  const summary = status ? roundSummary(status) : null;
  const nextHeat =
    next?.kind === 'score'
      ? heats.find((heat) => heat.heat_id === next.heat_id)
      : undefined;
  const createRound = status?.createRound;
  const undoRound = status?.undoRound;
  return (
    <div className="round-bar">
      <h2 className="sr-only">{t('Heats')}</h2>
      <div className="round-bar-status">
        {status && summary && (
          <p role="status">
            <span className="pill round-bar-phase">
              {status.series === 'final' ? t('Final Series') : t('Qualifying')}
            </span>
            {summary}
            {hasMultipleRounds && (
              <button
                type="button"
                className="btn-outline btn-sm"
                onClick={onToggleDisplayMode}
              >
                {displayLastHeats
                  ? t('Show earlier rounds')
                  : t('Show this round only')}
              </button>
            )}
          </p>
        )}
      </div>

      <div className="round-bar-actions">
        {next?.kind === 'score' && nextHeat && (
          <button
            type="button"
            className="btn-success"
            onClick={() => onScore(nextHeat)}
            disabled={busy}
          >
            <i className="fa fa-play" aria-hidden="true" />
            {next.race > 1
              ? t('Score {heat} · race {race}', {
                  heat: next.heat_name,
                  race: next.race,
                })
              : t('Score {heat}', { heat: next.heat_name })}
          </button>
        )}
        {next?.kind === 'createRound' &&
          createRound?.offered &&
          onCreateRound && (
            <button
              type="button"
              className="btn-success"
              onClick={onCreateRound}
              disabled={busy || !createRound.ok}
              title={
                createRound.ok
                  ? t(
                      "Build the next round's heats from the current leaderboard",
                    )
                  : say(createRound.reason)
              }
            >
              <i className="fa fa-shuffle" aria-hidden="true" />
              {t('Create round {round}', { round: next.round })}
            </button>
          )}
        {/* No heats yet: creating them is the next step. */}
        {!heatsCreated && setup}
        <div className="round-bar-side">
          {heatsCreated && setup}
          {!noHeats && (
            <button
              type="button"
              className="btn-outline"
              onClick={onExport}
              disabled={busy}
            >
              <i className="fa fa-print" aria-hidden="true" />
              {t('Export heats…')}
            </button>
          )}
          {undoRound?.offered && onUndoRedistribution && (
            <button
              type="button"
              className="btn-outline"
              onClick={onUndoRedistribution}
              disabled={busy || !undoRound.ok}
              title={
                undoRound.ok
                  ? t(
                      "Delete the latest round's heats (built from the leaderboard)",
                    )
                  : say(undoRound.reason)
              }
            >
              <i className="fa fa-undo" aria-hidden="true" />
              {t('Undo round')}
            </button>
          )}
          {status?.startFinal.offered && (
            <button
              type="button"
              className="btn-outline"
              onClick={onStartFinalSeries}
              disabled={busy}
              title={t(
                'Split the boats into final fleets (Gold, Silver, …) by the current standings',
              )}
            >
              <i className="fa fa-flag-checkered" aria-hidden="true" />
              {t('Start Final Series')}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
