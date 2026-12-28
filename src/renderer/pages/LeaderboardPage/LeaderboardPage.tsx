import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import Navbar from '../../components/Navbar';
import useLeaderboard from '../../hooks/useLeaderboard';
import LeaderboardToolbar from '../../components/leaderboard/LeaderboardToolbar';
import SectionDivider from '../../components/leaderboard/SectionDivider';
import QualifyingTable from '../../components/leaderboard/QualifyingTable';
import FinalFleetTable from '../../components/leaderboard/FinalFleetTable';
import RdgLegend from '../../components/leaderboard/RdgLegend';
import { EditValidityProvider } from '../../components/leaderboard/editValidity';
import ScoreExplanationDialog, {
  type ExplainTarget,
} from '../../components/leaderboard/ScoreExplanationDialog';
import ConversionNotice from '../../components/leaderboard/ConversionNotice';
import ResultsExportDialog from '../../components/export/ResultsExportDialog';
import EventHeader from '../../components/shared/EventHeader';
import EmptyState from '../../components/shared/EmptyState';
import {
  FIND_FROM,
  FindBoatField,
  NoBoatFound,
} from '../../components/shared/FindBoat';
import isLookedFor from '../../utils/findBoat';
import LastStep from '../../components/shared/LastStep';
import LoadingState from '../../components/shared/LoadingState';
import { confirmAction } from '../../utils/userFeedback';
import './LeaderboardPage.css';
import type { EventRow, LeaderboardEntry } from '../../types';
import useRouteEvent from '../../hooks/useRouteEvent';
import useUndoKey from '../../hooks/useUndoKey';
import { sailorFullName } from '../../utils/sailorName';
import { say, t } from '../../../shared/i18n';
import T from '../../components/shared/T';

/** What to do next while comparing, by how many boats are picked. */
const compareInstruction = (picked: number, inFleets: boolean): string => {
  if (picked === 0) {
    return inFleets
      ? t('Click two boats of the same fleet to compare them.')
      : t('Click two boats to compare them.');
  }
  if (picked === 1) {
    return inFleets
      ? t('Now click a second boat of the same fleet.')
      : t('Now click a second boat.');
  }
  return t('Click another boat to change the comparison.');
};

interface LeaderboardContentProps {
  event: EventRow;
  onUnsavedChange?: ((hasUnsaved: boolean) => void) | null;
}

function LeaderboardContent({
  event,
  onUnsavedChange = null,
}: LeaderboardContentProps) {
  const eventId = event.event_id;
  const {
    leaderboard,
    eventLeaderboard,
    loading,
    finalSeriesStarted,
    editMode,
    editingQualifying,
    saving,
    editableLeaderboard,
    compareMode,
    selectedBoatIds,
    rdgMeta,
    rdg2Picker,
    hasUnsavedChanges,
    changes,
    editSteps,
    hasEventData,
    hasFinalData,
    groupedLeaderboard,
    sortedGroups,
    compareInfo,
    setCompareMode,
    setSelectedBoatIds,
    setRdg2Picker,
    toggleEditMode,
    handleSave,
    handleRaceChange,
    confirmRdg2,
    handleCompareRowClick,
    reportInvalidCell,
    invalidCells,
    getFlagCode,
  } = useLeaderboard(eventId);
  useUndoKey(editSteps.undo, editMode && !saving);
  const invalidCount = Object.keys(invalidCells).length;
  const [exportOpen, setExportOpen] = useState(false);
  // "Find a boat". Never while editing: a place given to one boat moves the
  // others, which must be in sight.
  const [typed, setTyped] = useState('');
  const canFind = !editMode && eventLeaderboard.length >= FIND_FROM;
  const isShown = (entry: LeaderboardEntry) =>
    !canFind ||
    selectedBoatIds.includes(entry.boat_id) ||
    isLookedFor({ ...entry, sail_number: entry.boat_number }, typed);
  const [liveMessage, setLiveMessage] = useState(t('Leaderboard loaded.'));
  const [explainTarget, setExplainTarget] = useState<ExplainTarget | null>(
    null,
  );
  const closeExplanation = React.useCallback(() => setExplainTarget(null), []);
  // A boat's total explains itself on click, except while editing (the
  // numbers are unsaved) or comparing (a row click selects the boat).
  const onExplain =
    editMode || compareMode
      ? undefined
      : (entry: LeaderboardEntry) =>
          setExplainTarget({
            boatId: entry.boat_id,
            sail: `${entry.country ?? ''} ${entry.boat_number ?? ''}`.trim(),
            name: sailorFullName(entry),
            place: hasFinalData
              ? (entry.overall_rank ?? null)
              : (entry.place ?? null),
          });

  // A fleet without the boat looked for is not drawn as an empty table.
  const shownGroups = sortedGroups.filter(
    (group) => !canFind || groupedLeaderboard[group].some(isShown),
  );

  useEffect(() => {
    if (onUnsavedChange) {
      onUnsavedChange(hasUnsavedChanges);
    }
  }, [hasUnsavedChanges, onUnsavedChange]);

  useEffect(() => {
    if (editMode) {
      setLiveMessage(t('Edit mode enabled. You can now modify race results.'));
    } else {
      setLiveMessage(t('Edit mode disabled. Leaderboard is read-only.'));
    }
  }, [editMode]);

  useEffect(() => {
    if (!compareMode) {
      setLiveMessage(t('Compare mode disabled.'));
      return;
    }

    if (selectedBoatIds.length === 0) {
      setLiveMessage(
        t('Compare mode enabled. Select two competitors to compare.'),
      );
      return;
    }

    if (selectedBoatIds.length === 1) {
      setLiveMessage(t('One competitor selected. Select one more competitor.'));
      return;
    }

    if (compareInfo && compareInfo.tied && compareInfo.tieBreak?.winner) {
      setLiveMessage(
        t('Tie detected. Winner by tie-break: {who}.', {
          who: sailorFullName(compareInfo.tieBreak.winner),
        }),
      );
      return;
    }

    if (compareInfo && !compareInfo.tied) {
      const leader =
        compareInfo.totalA < compareInfo.totalB
          ? compareInfo.boatA
          : compareInfo.boatB;
      setLiveMessage(
        t('Comparison updated. {who} leads.', { who: sailorFullName(leader) }),
      );
    }
  }, [compareMode, selectedBoatIds, compareInfo]);

  useEffect(() => {
    if (hasUnsavedChanges) {
      setLiveMessage(t('You have unsaved leaderboard changes.'));
    }
  }, [hasUnsavedChanges]);

  if (loading) {
    return (
      <>
        <EventHeader event={event} />
        <LoadingState label={t('Loading leaderboard data...')} />
      </>
    );
  }

  if (!hasEventData && !hasFinalData) {
    return (
      <>
        <EventHeader event={event} />
        {/* Also here: an event whose old records the rules cannot read has
            no standings, and this says why. */}
        <ConversionNotice eventId={eventId} />
        <EmptyState
          title={t('No leaderboard data yet')}
          description={t(
            'No race results are available for this event. Start scoring races to see standings here.',
          )}
        />
      </>
    );
  }

  return (
    <EditValidityProvider value={reportInvalidCell}>
      <div className="leaderboard">
        <div className="sr-only" aria-live="polite" aria-atomic="true">
          {liveMessage}
        </div>

        <EventHeader
          event={event}
          actions={
            <LeaderboardToolbar
              finalSeriesStarted={finalSeriesStarted}
              editMode={editMode}
              saving={saving}
              compareMode={compareMode}
              editDisabled={finalSeriesStarted && !hasFinalData}
              onToggleEdit={() => {
                setTyped('');
                toggleEditMode();
              }}
              onEditQualifying={() => {
                setTyped('');
                toggleEditMode('qualifying');
              }}
              find={
                canFind && (
                  <FindBoatField
                    value={typed}
                    onChange={setTyped}
                    placeholder={t('Sail number or name')}
                  />
                )
              }
              onSave={handleSave}
              onToggleCompare={() => {
                setCompareMode((m) => !m);
                setSelectedBoatIds([]);
              }}
              onExport={() => setExportOpen(true)}
            />
          }
        />

        {/* Exports read the SAVED results (leaderboard, eventLeaderboard), never
            the edit draft (editableLeaderboard): a mid-edit export must not
            carry unsaved values. Mounted only while open, so each opening
            starts from the options remembered for this event. */}
        {exportOpen && (
          <ResultsExportDialog
            onClose={() => setExportOpen(false)}
            event={event}
            finalSeriesStarted={finalSeriesStarted}
            leaderboard={leaderboard}
            eventLeaderboard={eventLeaderboard}
            hasUnsavedEdits={hasUnsavedChanges}
          />
        )}

        <ConversionNotice eventId={eventId} />

        {/* Said as soon as Compare is on (on a narrow screen the panel comes
            with the first two boats). */}
        {compareMode && (
          <div
            className="notice notice--compact compare-instruction"
            role="note"
          >
            <i className="fa fa-right-left" aria-hidden="true" />
            <p>
              {compareInstruction(selectedBoatIds.length, hasFinalData)}{' '}
              <T text="Press **Exit compare** when you are done." />
            </p>
          </div>
        )}

        {/* One line while editing; the longer explanation is read once, so it
            sits behind "How editing works" and does not push the table down. */}
        {editMode && (
          <div
            className="notice notice--compact edit-mode-banner"
            role="status"
          >
            <i className="fa fa-pen-to-square" aria-hidden="true" />
            <div className="edit-mode-body">
              {/* At the right end, under Save changes: the button never moves
                  while the words on the left grow. */}
              <LastStep
                last={editSteps.lastStep}
                undone={editSteps.undoneStep}
                onUndo={editSteps.undo}
                onRedo={editSteps.redo}
                inStatus
              />
              <div className="edit-mode-text">
                <T text="**Editing:** type a place or pick a code. Nothing is saved until you press **Save changes**." />{' '}
                <details>
                  <summary>{t('How editing works')}</summary>
                  <T text="Type a new place to move the boat there: the other boats in that race move up or down to make room. Pick a code such as DNF or DSQ beside it: the boats behind move up one place. Two boats that finished together: pick “Level with the boat ahead” for the second one. Redress (RDG) changes no other boat. What you see is what is saved. **Undo** takes back the last edit only; **Cancel editing** throws all of them away." />
                </details>
              </div>
              {/* Always one line at least, so the first change does not move
                  the table under the pointer. */}
              <ul className="edit-mode-changes">
                {changes.lines.length === 0 && (
                  <li>{t('Nothing is changed yet.')}</li>
                )}
                {changes.lines.map((line) => (
                  <li key={line}>{say(line)}</li>
                ))}
              </ul>
              {editingQualifying && (
                <div>
                  <T text="These are the **qualifying** races. A change here changes the overall points; no boat moves to another fleet (SHRS 4.1)." />
                </div>
              )}
              {invalidCount > 0 && (
                <div className="edit-mode-banner-error">
                  {invalidCount === 1
                    ? t(
                        '1 result is marked in red and must be fixed before saving.',
                      )
                    : t(
                        '{invalidCount} results are marked in red and must be fixed before saving.',
                        { invalidCount },
                      )}
                </div>
              )}
            </div>
          </div>
        )}

        {canFind && !eventLeaderboard.some(isShown) && (
          <NoBoatFound
            typed={typed}
            others={t('All {length} are still in the results.', {
              length: eventLeaderboard.length,
            })}
            onShowAll={() => setTyped('')}
          />
        )}

        {hasEventData && (!finalSeriesStarted || editingQualifying) && (
          <QualifyingTable
            leaderboard={editMode ? editableLeaderboard : eventLeaderboard}
            editMode={editMode}
            compareMode={compareMode}
            selectedBoatIds={selectedBoatIds}
            compareInfo={compareInfo}
            rdg2Picker={rdg2Picker}
            changedCells={changes.cells}
            setRdg2Picker={setRdg2Picker}
            onCompareRowClick={handleCompareRowClick}
            onRaceChange={handleRaceChange}
            confirmRdg2={confirmRdg2}
            getFlagCode={getFlagCode}
            onExplain={onExplain}
            isShown={isShown}
          />
        )}

        {finalSeriesStarted && !editingQualifying && (
          <>
            <SectionDivider label={t('Final Series')} />

            {!hasFinalData ? (
              <>
                {/* Keep qualifying standings visible until first final race exists. */}
                <div className="notice notice--compact" role="note">
                  <i className="fa fa-circle-info" aria-hidden="true" />
                  <p>
                    <T text="No final race is scored yet. Until then the places are those of the qualifying series (SHRS 1.5). Which boat is in which fleet is on the **Scoring** page." />
                  </p>
                </div>
                <QualifyingTable
                  leaderboard={eventLeaderboard}
                  editMode={false}
                  compareMode={compareMode}
                  selectedBoatIds={selectedBoatIds}
                  compareInfo={compareInfo}
                  rdg2Picker={null}
                  setRdg2Picker={setRdg2Picker}
                  onCompareRowClick={handleCompareRowClick}
                  onRaceChange={handleRaceChange}
                  confirmRdg2={confirmRdg2}
                  getFlagCode={getFlagCode}
                  onExplain={onExplain}
                  isShown={isShown}
                />
              </>
            ) : (
              shownGroups.map((group) => (
                <FinalFleetTable
                  key={group}
                  group={group}
                  entries={groupedLeaderboard[group]}
                  editMode={editMode}
                  compareMode={compareMode}
                  selectedBoatIds={selectedBoatIds}
                  eventLeaderboard={eventLeaderboard}
                  compareInfo={compareInfo}
                  rdg2Picker={rdg2Picker}
                  changedCells={changes.cells}
                  setRdg2Picker={setRdg2Picker}
                  onCompareRowClick={handleCompareRowClick}
                  onRaceChange={handleRaceChange}
                  confirmRdg2={confirmRdg2}
                  getFlagCode={getFlagCode}
                  onExplain={onExplain}
                  isShown={isShown}
                />
              ))
            )}
          </>
        )}

        {/* The RDG legend explains what RDG(x.x) cells mean. It must be visible in
          read mode too — that's the view most people (officials posting
          results, sailors checking standings) actually use, and a bare
          "RDG (3.4)" cell is otherwise only explained on hover. In read mode
          the RDG2 "selected races" labels aren't available (that detail is
          edit-only state), so it degrades to the general description. */}
        {(() => {
          const showingFinalData =
            finalSeriesStarted && hasFinalData && !editingQualifying;
          let legendSource = eventLeaderboard;
          if (editMode) {
            legendSource = editableLeaderboard;
          } else if (showingFinalData) {
            legendSource = sortedGroups.flatMap(
              (group) => groupedLeaderboard[group] || [],
            );
          }
          return (
            <RdgLegend
              editableLeaderboard={legendSource}
              rdgMeta={rdgMeta}
              racePrefix={showingFinalData ? 'F' : 'Q'}
            />
          );
        })()}

        <ScoreExplanationDialog
          eventId={eventId}
          target={explainTarget}
          onClose={closeExplanation}
        />
      </div>
    </EditValidityProvider>
  );
}

function LeaderboardPage() {
  const { eventName } = useParams();
  const event = useRouteEvent(eventName);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);

  if (!event) {
    return <LoadingState label={t('Loading event…')} />;
  }

  const leaveWithUnsavedCheck = async (go: () => void) => {
    if (hasUnsavedChanges) {
      const confirmed = await confirmAction(
        'You have unsaved leaderboard changes. Leave this page and discard them?',
        'Unsaved changes',
        { confirmLabel: 'Leave and discard', confirmClassName: 'btn-danger' },
      );
      if (!confirmed) return;
    }
    go();
  };

  return (
    <div>
      <Navbar
        event={event}
        section="leaderboard"
        guardNavigation={leaveWithUnsavedCheck}
      />
      <main id="main-content" className="page-wrapper" tabIndex={-1}>
        <LeaderboardContent
          event={event}
          onUnsavedChange={setHasUnsavedChanges}
        />
      </main>
    </div>
  );
}

export default LeaderboardPage;
