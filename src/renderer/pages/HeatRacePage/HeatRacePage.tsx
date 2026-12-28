import { useEffect, useLayoutEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import HeatComponent from '../../components/HeatComponent';
import ScoringInputComponent from '../../components/ScoringInputComponent';
import Navbar from '../../components/Navbar';
import EventHeader from '../../components/shared/EventHeader';
import LoadingState from '../../components/shared/LoadingState';
import './HeatRacePage.css';
import { reportWarning } from '../../utils/userFeedback';
import { nextRaceCode, type HeatWithBoats } from '../../utils/heatView';
import eventPath from '../../utils/eventPath';
import { ignoreSecondClick } from '../../utils/doubleClick';
import useRouteEvent from '../../hooks/useRouteEvent';
import useHeatList from '../../hooks/useHeatList';
import useRoundActions from '../../hooks/useRoundActions';
import useScoringSession from '../../hooks/useScoringSession';
import { t } from '../../../shared/i18n';

function HeatRacePage() {
  const { eventName } = useParams();
  const navigate = useNavigate();
  const event = useRouteEvent(eventName);
  // The same heat list HeatComponent shows (one query): whether the Final
  // Series has started can never disagree with it, also while the scoring
  // view hides it.
  const heatList = useHeatList(event?.event_id);
  const { finalSeriesStarted } = heatList;

  const scoring = useScoringSession({ event, finalSeriesStarted });
  const { selectedHeat, isScoring, isSubmitting, closeScoring } = scoring;
  const rounds = useRoundActions({ event });

  // The heat list is read again after any change to the event — also one made
  // in the history (an undo, going back) while this heat is being scored.
  // If the heat is gone or has been raced since it was opened, leave its
  // scoring view, rather than let a finish order be submitted into a heat
  // that changed. (Our own submit changes it too: not while it runs, and it
  // closes the view itself.)
  const { loadedHeats, loading: heatsLoading } = heatList;
  useEffect(() => {
    if (!isScoring || !selectedHeat || isSubmitting) return;
    if (!loadedHeats || heatsLoading) return;
    const now = loadedHeats.find(
      (heat) => heat.heat_id === selectedHeat.heat_id,
    );
    if (!now || now.raceNumber !== (selectedHeat.raceNumber ?? 0)) {
      closeScoring();
      reportWarning(
        `${selectedHeat.heat_name} changed in the history while you were scoring it, so its scoring was closed. Nothing was submitted. What you typed is kept, and is there again when you score the same race.`,
        'Heat changed',
        { ofPage: true },
      );
    }
  }, [
    loadedHeats,
    heatsLoading,
    isScoring,
    isSubmitting,
    selectedHeat,
    closeScoring,
  ]);

  // The heats and the scoring view each start at their top. "Score this heat"
  // is at the foot of a long card: the view opened halfway down, with the
  // heat's name out of sight. A double click on it must not go on to the boat
  // now under the pointer: she was entered as first.
  useLayoutEffect(() => {
    document.documentElement.scrollTop = 0;
    ignoreSecondClick();
  }, [isScoring]);

  if (!event) {
    return <LoadingState label={t('Loading event…')} />;
  }

  // The race being scored, as the paper names it ("Q4", "F2").
  const raceCode = selectedHeat
    ? nextRaceCode(selectedHeat, {
        final: finalSeriesStarted,
        oneRacePerHeat: heatList.numQualifyingGroups > 1,
      })
    : null;

  // A heat card's or the round bar's Score button: straight to the entry.
  const scoreHeat = (heat: HeatWithBoats) => {
    scoring.selectHeat(heat);
    scoring.startScoring();
  };

  return (
    <div>
      <Navbar
        event={event}
        section="scoring"
        guardNavigation={scoring.guardedNavigate}
      />

      <main id="main-content" className="page-wrapper" tabIndex={-1}>
        {/* The way back to the entries is the navbar's Entries section; the
            scoring view keeps its own "Back to heats". */}
        {!isScoring ? (
          <>
            <EventHeader event={event} />
            <HeatComponent
              event={event}
              onScoreHeat={scoreHeat}
              onGoToEntries={() =>
                navigate(eventPath(event.event_name), { state: { event } })
              }
              onUndoLastRace={rounds.undoLastRace}
              onCreateRound={rounds.createNewHeats}
              onUndoRedistribution={rounds.undoRedistribution}
              rowActionsDisabled={rounds.roundActionBusy}
            />
          </>
        ) : (
          <>
            {/* The only line above the work: the way back, and the persistent context so the
                scorer always knows which series (Qualifying and Final have
                different SHRS scoring rules), which heat and which race, as
                the printed sheet names it. */}
            <div className="scoring-context">
              <button
                type="button"
                className="btn-outline btn-sm"
                onClick={scoring.backToHeats}
                disabled={scoring.isSubmitting}
                aria-busy={scoring.isSubmitting}
              >
                <i className="fa fa-arrow-left" aria-hidden="true" />{' '}
                {t('Back to heats')}
              </button>
              {selectedHeat && (
                <span className="scoring-context-heat" role="status">
                  {selectedHeat.heat_name}
                  {raceCode && (
                    <span className="scoring-context-race">
                      {' '}
                      {t('· race {raceCode}', { raceCode })}
                    </span>
                  )}
                </span>
              )}
              <span className="pill scoring-context-phase">
                {finalSeriesStarted
                  ? t('Final Series')
                  : t('Qualifying Series')}
              </span>
              <h1 className="scoring-context-event" title={event.event_name}>
                {event.event_name}
              </h1>
            </div>
            {selectedHeat && (
              <ScoringInputComponent
                eventId={event.event_id}
                heat={selectedHeat}
                onSubmit={(places) => scoring.submitScores(places, raceCode)}
                onDirtyChange={scoring.setHasUnsavedEntry}
              />
            )}
          </>
        )}
      </main>
    </div>
  );
}

export default HeatRacePage;
