import React, { useEffect, useRef, useState } from 'react';
import { exactPoints } from 'regatta-core';
import type { CompareInfo } from '../../types';
import { sailorFullName } from '../../utils/sailorName';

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

  const renderScoreValue = (
    value: string | number | undefined | null,
    excluded: boolean | undefined,
  ): string | number => {
    if (value === undefined || value === null) return '–';
    if (!excluded) return value;
    return `(${value})`;
  };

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
      sharedIds,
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
              by{' '}
              <strong>
                {lead} pt{lead !== 1 ? 's' : ''}
              </strong>
              . No tie and no tie-break required.
            </p>
          </div>
        )}

        {tied && otherTiedCount > 0 && (
          <div className="notice notice--danger notice--compact compare-status">
            <div>
              <strong>
                {otherTiedCount} other{' '}
                {otherTiedCount !== 1 ? 'boats are' : 'boat is'} also tied at{' '}
                {totalA} pts.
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

                    let comparisonLine = null;
                    if (step.comparison?.mode === 'A8.1') {
                      comparisonLine = (
                        <div className="compare-step-detail">
                          <span
                            className={
                              boatAWins
                                ? 'compare-name-winner'
                                : 'compare-name-loser'
                            }
                          >
                            {boatAName}
                          </span>{' '}
                          {step.comparison.scoreA} vs{' '}
                          <span
                            className={
                              !boatAWins
                                ? 'compare-name-winner'
                                : 'compare-name-loser'
                            }
                          >
                            {boatBName}
                          </span>{' '}
                          {step.comparison.scoreB} at sorted position{' '}
                          {step.comparison.position}.
                        </div>
                      );
                    }

                    if (step.comparison?.mode === 'A8.2') {
                      const breaker = raceGrid.find((race) => race.isBreaker);
                      comparisonLine = (
                        <div className="compare-step-detail">
                          <span
                            className={
                              boatAWins
                                ? 'compare-name-winner'
                                : 'compare-name-loser'
                            }
                          >
                            {boatAName}
                          </span>{' '}
                          {step.comparison.scoreA} vs{' '}
                          <span
                            className={
                              !boatAWins
                                ? 'compare-name-winner'
                                : 'compare-name-loser'
                            }
                          >
                            {boatBName}
                          </span>{' '}
                          {step.comparison.scoreB}
                          {breaker ? ` at ${breaker.label}` : ''}.
                        </div>
                      );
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
                        {comparisonLine || (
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
                          // race.key is optional; fall back to label then
                          // index so cells without a key don't collide on
                          // `h-undefined` (duplicate React keys → misreconciliation).
                          key={`h-${race.key ?? race.label ?? ri}`}
                          className={`compare-grid-header-cell ${
                            race.isBreaker ? 'compare-grid-breaker' : ''
                          }`}
                        >
                          {race.label}
                        </div>
                      ))}

                      <div className="compare-grid-row-label compare-grid-row-a">
                        {boatAName}
                      </div>
                      {raceGrid.map((race, ri) => (
                        <div
                          key={`a-${race.key ?? race.label ?? ri}`}
                          className={`compare-grid-score ${
                            race.isBreaker ? 'compare-grid-breaker' : ''
                          } ${race.excludedA ? 'compare-grid-excluded' : ''}`}
                        >
                          {renderScoreValue(race.scoreA, race.excludedA)}
                        </div>
                      ))}

                      <div className="compare-grid-row-label compare-grid-row-b">
                        {boatBName}
                      </div>
                      {raceGrid.map((race, ri) => (
                        <div
                          key={`b-${race.key ?? race.label ?? ri}`}
                          className={`compare-grid-score ${
                            race.isBreaker ? 'compare-grid-breaker' : ''
                          } ${race.excludedB ? 'compare-grid-excluded' : ''}`}
                        >
                          {renderScoreValue(race.scoreB, race.excludedB)}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {sharedQualRacePairs?.length > 0 || sharedIds.size > 0 ? (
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

  return (
    <div
      style={{
        display: 'grid',
        gridTemplateRows: show ? '1fr' : '0fr',
        transition:
          'grid-template-rows 0.3s cubic-bezier(0.4, 0, 0.2, 1), margin-top 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
        marginTop: show ? '10px' : '0px',
      }}
      role="status"
      aria-live="polite"
      aria-atomic="true"
    >
      <div
        style={{
          overflow: 'hidden',
          opacity: show && !fading ? 1 : 0,
          transform: show && !fading ? 'translateY(0)' : 'translateY(-5px)',
          transition: 'opacity 0.18s ease, transform 0.18s ease',
          minHeight: 0,
        }}
      >
        {inner}
      </div>
    </div>
  );
}

export default ComparePanel;
