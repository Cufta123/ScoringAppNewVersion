import { useEffect, useRef, useState } from 'react';
import { exactPoints } from 'regatta-core';
import type { CompareInfo } from '../../types';
import { sailorFullName } from '../../utils/sailorName';
import { say, t } from '../../../shared/i18n';
import T from '../shared/T';

function getStepStatusClass(resolved: boolean | undefined): string {
  if (resolved === true) return 'compare-step-resolved';
  if (resolved === false) return 'compare-step-unresolved';
  return 'compare-step-neutral';
}

function getStepStatusText(resolved: boolean | undefined): string {
  if (resolved === true) return t('separates them');
  if (resolved === false) return t('still level');
  return '';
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

  // In a narrow window the panel lies over the lower part of the table: the
  // boat just clicked is moved above it (`scroll-padding` of the page).
  const shownPair =
    show && displayed
      ? `${displayed.boatA.boat_id}/${displayed.boatB.boat_id}`
      : null;
  const panelRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!shownPair) return;
    const picked = panelRef.current
      ?.closest('.lb-section')
      ?.querySelectorAll('tr[aria-selected="true"]');
    picked?.forEach((row) => row.scrollIntoView?.({ block: 'nearest' }));
  }, [shownPair]);

  const inner = (() => {
    if (!displayed) {
      let hint = t('Click two boats in the table.');
      if (selectedBoatIds.length === 1) {
        hint = t('Click one more boat in the table.');
      } else if (selectedBoatIds.length > 1) {
        hint = t('There is no comparison of these two to show.');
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
      tieBreak?.steps?.filter(
        // Without a rule it only says that no rule is left: the verdict does.
        (step) => step !== routeFallback && step.rule,
      ) || [];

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
          <span className="compare-vs">{t('vs')}</span>
          <span className="compare-boat-name">{boatBName}</span>
          <span className="pill">{totalB}</span>
        </div>

        {/* The answer first, in one sentence; how it was found under it. */}
        <p className="compare-verdict">
          {tied ? (
            <>
              <T text="Both have **{n} {n|pt|pts}**." values={{ n: totalA }} />{' '}
              {tieBreak?.winner && (
                <T
                  text="**{who}** is ahead on the tie-break."
                  values={{ who: sailorFullName(tieBreak.winner) }}
                />
              )}
              {tieBreak &&
                !tieBreak.winner &&
                t('No rule separates them, so they share the place.')}
            </>
          ) : (
            <T
              text="**{who}** is ahead by **{n} {n|pt|pts}**."
              values={{ who: totalA < totalB ? boatAName : boatBName, n: lead }}
            />
          )}
        </p>

        {tied && tieBreak && (
          <div className="compare-status">
            {route && (
              <div className="compare-route-banner">
                <span className="pill pill--tag">{say(route.rule)}</span>
                <span>{say(route.note)}</span>
              </div>
            )}
            {visibleSteps.length > 0 && (
              <div className="compare-steps-wrap">
                <div className="compare-steps-title">
                  {t('How the tie is broken')}
                </div>
                {visibleSteps.map((step) => {
                  const statusClass = getStepStatusClass(step.resolved);
                  const statusText = getStepStatusText(step.resolved);

                  const { comparison } = step;
                  const breaker = raceGrid.find((race) => race.isBreaker);
                  let where = breaker
                    ? ` ${t('at {race}', { race: breaker.label })}`
                    : '';
                  if (comparison?.mode === 'A8.1') {
                    where = ` ${t('in score no. {place}, counted from the best', { place: comparison.position ?? 0 })}`;
                  }

                  return (
                    <div
                      key={`${step.rule}-${String(step.resolved)}`}
                      className={`compare-step-card ${statusClass}`}
                    >
                      <div className="compare-step-head">
                        <span className="compare-step-rule">
                          {say(step.rule)}
                        </span>
                        <span className="compare-step-state">{statusText}</span>
                      </div>
                      {step.subtitle &&
                        !step.note?.startsWith(step.subtitle) && (
                          <div className="compare-step-subtitle">
                            {say(step.subtitle)}
                          </div>
                        )}
                      {comparison ? (
                        <div className="compare-step-detail">
                          <span className={nameClass(boatAWins)}>
                            {boatAName}
                          </span>{' '}
                          {comparison.scoreA} {t('vs')}{' '}
                          <span className={nameClass(!boatAWins)}>
                            {boatBName}
                          </span>{' '}
                          {comparison.scoreB}
                          {where}.
                        </div>
                      ) : (
                        <div className="compare-step-note">
                          {step.note && say(step.note)}
                        </div>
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
                    ? t('Hide race-by-race detail')
                    : t('Show race-by-race detail')}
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
        )}

        {tied && otherTiedCount > 0 && (
          <div className="compare-tied-group-wrap">
            <T
              text="**{n} other {n|boat also has|boats also have} {points} {points|pt|pts}.** They are put in order together: the best of them first, then the rest again (SHRS 5.7(ii)(3))."
              values={{ n: otherTiedCount, points: totalA }}
            />
            {tiedGroupEntries.length > 2 && (
              <ul className="compare-tied-group-list">
                {tiedGroupEntries.map((entry) => (
                  <li key={`tg-${entry.boat_id}`}>
                    {entry.overall_rank ?? entry.place ?? '–'}.{' '}
                    {sailorFullName(entry)}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {sharedQualRacePairs?.length > 0 || sharedRacePairs.length > 0 ? (
          <div className="compare-badges-wrap">
            <span className="compare-badges-label">
              {t('Races in the same heat:')}
            </span>
            {sharedQualRacePairs?.map((pair) => (
              <span key={`q-${pair.raceId}`} className="pill">
                Q{pair.raceNumber}: {pair.displayA}{' '}
                <span className="compare-vs">{t('vs')}</span> {pair.displayB}
              </span>
            ))}
            {sharedRacePairs.map((pair) => (
              <span key={`f-${pair.raceId}`} className="pill pill--warn">
                F{pair.raceNumber}: {pair.displayA}{' '}
                <span className="compare-vs">{t('vs')}</span> {pair.displayB}
              </span>
            ))}
          </div>
        ) : (
          <div className="compare-muted compare-no-shared">
            {t('They never sailed in the same heat.')}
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
      className={`compare-panel${show ? ' is-shown' : ''}`}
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
