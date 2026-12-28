import { useEffect, useRef, useState } from 'react';
import { exactPoints } from 'regatta-core';
import type { CompareInfo } from '../../types';
import { sailorFullName } from '../../utils/sailorName';
import plural from '../../../shared/plural';

function getStepStatusClass(resolved: boolean | undefined): string {
  if (resolved === true) return 'compare-step-resolved';
  if (resolved === false) return 'compare-step-unresolved';
  return 'compare-step-neutral';
}

function getStepStatusText(resolved: boolean | undefined): string {
  if (resolved === true) return 'resolved';
  if (resolved === false) return 'unresolved';
  return 'info';
}

/** `key` is optional: without it the label, then the place in the row. */
const gridKey = (race: CompareInfo['raceGrid'][number], index: number) =>
  race.key ?? race.label ?? index;

const scoreText = (
  value: string | number | undefined | null,
  excluded: boolean | undefined,
): string | number => {
  if (value === undefined || value === null) return '–';
  return excluded ? `(${value})` : value;
};

const nameClass = (winner: boolean) =>
  winner ? 'compare-name-winner' : 'compare-name-loser';

/** One boat's line of the race-by-race grid. */
function GridRow({
  side,
  name,
  raceGrid,
}: {
  side: 'A' | 'B';
  name: string;
  raceGrid: CompareInfo['raceGrid'];
}) {
  return (
    <>
      <div
        className={`compare-grid-row-label compare-grid-row-${side.toLowerCase()}`}
      >
        {name}
      </div>
      {raceGrid.map((race, ri) => (
        <div
          key={gridKey(race, ri)}
          className={`compare-grid-score ${
            race.isBreaker ? 'compare-grid-breaker' : ''
          } ${race[`excluded${side}`] ? 'compare-grid-excluded' : ''}`}
        >
          {scoreText(race[`score${side}`], race[`excluded${side}`])}
        </div>
      ))}
    </>
  );
}

interface ComparePanelProps {
  show: boolean;
  compareInfo?: CompareInfo | null;
  selectedBoatIds: number[];
}

function ComparePanel({
  show,
  compareInfo = null,
  selectedBoatIds,
}: ComparePanelProps) {
  const [displayed, setDisplayed] = useState<CompareInfo | null>(compareInfo);
  const [fading, setFading] = useState(false);
  const [showDetail, setShowDetail] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!show) {
      setDisplayed(compareInfo);
      setFading(false);
      return undefined;
    }

    if (compareInfo === displayed) return undefined;

    if (!displayed && compareInfo) {
      setDisplayed(compareInfo);
      return undefined;
    }

    if (timerRef.current) clearTimeout(timerRef.current);
    setFading(true);
    timerRef.current = setTimeout(() => {
      setDisplayed(compareInfo);
      setFading(false);
    }, 160);

    // Clear any pending fade timer when the effect re-runs or the
    // panel unmounts. Without this, a timer scheduled here could fire after a
    // dep change (or after unmount) and overwrite `displayed` with a stale
    // compareInfo — or setState on an unmounted component.
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [compareInfo, displayed, show]);

  useEffect(() => {
    setShowDetail(false);
  }, [compareInfo]);

  // The panel is under the table, so below the screen in a full fleet: brought
  // into sight for each new pair (not when the same two are read again). It
  // opens at once, not slowly, so its whole height is known here.
  const panelRef = useRef<HTMLDivElement>(null);
  const shownPair =
    show && displayed
      ? `${displayed.boatA.boat_id}/${displayed.boatB.boat_id}`
      : null;
  useEffect(() => {
    if (shownPair) panelRef.current?.scrollIntoView?.({ block: 'nearest' });
  }, [shownPair]);

  const inner = (() => {
    if (!displayed) {
      let hint = 'Click two rows to compare (SHRS 5.7 tie-breaking).';
      if (selectedBoatIds.length === 1) {
        hint = 'Select one more competitor to compare.';
      } else if (selectedBoatIds.length > 1) {
        hint = 'There is no comparison of these two to show.';
      }
      return <div className="compare-hint">{hint}</div>;
    }

    const {
      boatA,
      boatB,
      totalA,
      totalB,
      tied,
      tieBreak,
      routeStep,
      raceGrid = [],
      sharedRacePairs,
      sharedQualRacePairs,
      otherTiedCount = 0,
      tiedGroupEntries = [],
    } = displayed;

    const boatAName = sailorFullName(boatA);
    const boatBName = sailorFullName(boatB);

    // The main process sends the route (which rules apply) on its own; only
    // an answer without one has it as its first SHRS step. Every other step
    // is shown, SHRS ones included: SHRS 5.7(ii)(3) is why one boat of a
    // group tie is ahead of another.
    const routeFallback = routeStep
      ? null
      : tieBreak?.steps?.find((step) =>
          String(step.rule || '').startsWith('SHRS'),
        ) || null;

    const visibleSteps =
      tieBreak?.steps?.filter((step) => step !== routeFallback) || [];

    const route =
      routeStep ||
      (routeFallback
        ? {
            rule: routeFallback.rule,
            note: routeFallback.note,
          }
        : null);

    // Totals are tenths: 12.3 - 10.1 is 2.200000000000001 in binary.
    const lead = exactPoints(Math.abs(totalA - totalB));

    const boatAWins = tieBreak?.winner?.boat_id === boatA.boat_id;

    return (
      <div className="compare-panel-card">
        <div className="compare-header">
          <span className="compare-boat-name">{boatAName}</span>
          <span className="pill">{totalA}</span>
          <span className="compare-vs">vs</span>
          <span className="compare-boat-name">{boatBName}</span>
          <span className="pill">{totalB}</span>
        </div>

        {!tied && (
          <div className="notice notice--ok notice--compact compare-status">
            <p>
              <strong>Status: NOT TIED.</strong>{' '}
              <strong>{totalA < totalB ? boatAName : boatBName}</strong> leads
              by <strong>{plural(lead, 'pt')}</strong>. No tie and no tie-break
              required.
            </p>
          </div>
        )}

        {tied && otherTiedCount > 0 && (
          <div className="notice notice--danger notice--compact compare-status">
            <div>
              <strong>
                {plural(otherTiedCount, 'other boat is', 'other boats are')}{' '}
                also tied at {totalA} pts.
              </strong>{' '}
              Pairwise detail is shown below, while final ordering for this tie
              group is resolved winner-first and then recalculated for remaining
              tied boats (SHRS 5.7(ii)(3)).
              {tiedGroupEntries.length > 2 && (
                <div className="compare-tied-group-wrap">
                  <div className="compare-tied-group-title">
                    Current order of this tied group:
                  </div>
                  <div className="compare-tied-group-list">
                    {tiedGroupEntries.map((entry) => {
                      const rank = entry.overall_rank ?? entry.place ?? '–';
                      return (
                        <span
                          key={`tg-${entry.boat_id}`}
                          className="pill pill--danger"
                        >
                          #{rank} {sailorFullName(entry)}
                        </span>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {tied && tieBreak && (
          <div className="notice notice--warn notice--compact compare-status">
            <div>
              <span className="compare-status-title">Status: TIED</span>{' '}
              {tieBreak.winner ? (
                <span>
                  Tie broken in favour of{' '}
                  <strong>{sailorFullName(tieBreak.winner)}</strong>.
                </span>
              ) : (
                <span className="compare-muted">Tie could not be broken.</span>
              )}
              {route && (
                <div className="compare-route-banner">
                  <span className="pill pill--tag">{route.rule}</span>
                  <span>{route.note}</span>
                </div>
              )}
              {visibleSteps.length > 0 && (
                <div className="compare-steps-wrap">
                  <div className="compare-steps-title">Rule resolution</div>
                  {visibleSteps.map((step) => {
                    const statusClass = getStepStatusClass(step.resolved);
                    const statusText = getStepStatusText(step.resolved);

                    const { comparison } = step;
                    const breaker = raceGrid.find((race) => race.isBreaker);
                    let where = breaker ? ` at ${breaker.label}` : '';
                    if (comparison?.mode === 'A8.1') {
                      where = ` at sorted position ${comparison.position}`;
                    }

                    return (
                      <div
                        key={`${step.rule}-${String(step.resolved)}`}
                        className={`compare-step-card ${statusClass}`}
                      >
                        <div className="compare-step-head">
                          <span className="compare-step-rule">{step.rule}</span>
                          <span className="compare-step-state">
                            {statusText}
                          </span>
                        </div>
                        {step.subtitle && (
                          <div className="compare-step-subtitle">
                            {step.subtitle}
                          </div>
                        )}
                        {comparison ? (
                          <div className="compare-step-detail">
                            <span className={nameClass(boatAWins)}>
                              {boatAName}
                            </span>{' '}
                            {comparison.scoreA} vs{' '}
                            <span className={nameClass(!boatAWins)}>
                              {boatBName}
                            </span>{' '}
                            {comparison.scoreB}
                            {where}.
                          </div>
                        ) : (
                          <div className="compare-step-note">{step.note}</div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
              {raceGrid.length > 0 && (
                <div className="compare-detail-section">
                  <button
                    type="button"
                    className="btn-ghost btn-sm"
                    onClick={() => setShowDetail((prev) => !prev)}
                    aria-expanded={showDetail}
                  >
                    {showDetail
                      ? 'Hide race-by-race detail'
                      : 'Show race-by-race detail'}
                  </button>

                  <div
                    className={`compare-grid-shell ${showDetail ? 'open' : ''}`}
                  >
                    <div
                      className="compare-grid-inner"
                      style={{
                        gridTemplateColumns: `120px repeat(${raceGrid.length}, minmax(52px, auto))`,
                      }}
                    >
                      <div className="compare-grid-header-cell compare-grid-row-label" />
                      {raceGrid.map((race, ri) => (
                        <div
                          key={gridKey(race, ri)}
                          className={`compare-grid-header-cell ${
                            race.isBreaker ? 'compare-grid-breaker' : ''
                          }`}
                        >
                          {race.label}
                        </div>
                      ))}

                      <GridRow side="A" name={boatAName} raceGrid={raceGrid} />
                      <GridRow side="B" name={boatBName} raceGrid={raceGrid} />
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {sharedQualRacePairs?.length > 0 || sharedRacePairs.length > 0 ? (
          <div className="compare-badges-wrap">
            <span className="compare-badges-label">Shared heat races:</span>
            {sharedQualRacePairs?.map((pair) => (
              <span key={`q-${pair.raceId}`} className="pill">
                Q{pair.raceNumber}: {pair.displayA}{' '}
                <span className="compare-vs">vs</span> {pair.displayB}
              </span>
            ))}
            {sharedRacePairs.map((pair) => (
              <span key={`f-${pair.raceId}`} className="pill pill--warn">
                F{pair.raceNumber}: {pair.displayA}{' '}
                <span className="compare-vs">vs</span> {pair.displayB}
              </span>
            ))}
          </div>
        ) : (
          <div className="compare-muted compare-no-shared">
            No shared heats found.
            {tied
              ? ' SHRS 5.7(ii)(4): full RRS A8.1 and A8.2 apply without modification.'
              : ''}
          </div>
        )}
      </div>
    );
  })();

  // The region stays, so that what comes into it is read out; a fleet the two
  // boats are not in has nothing in it.
  return (
    <div
      ref={panelRef}
      style={{ marginTop: show ? '10px' : '0px' }}
      role="status"
      aria-live="polite"
      aria-atomic="true"
    >
      {show && (
        <div
          style={{
            opacity: fading ? 0 : 1,
            transform: fading ? 'translateY(-5px)' : 'translateY(0)',
            transition: 'opacity 0.18s ease, transform 0.18s ease',
          }}
        >
          {inner}
        </div>
      )}
    </div>
  );
}

export default ComparePanel;
