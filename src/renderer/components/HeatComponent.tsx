import { useMemo, useState } from 'react';
import useExclusiveAction from '../hooks/useExclusiveAction';
import useHeatList from '../hooks/useHeatList';
import useHeatManagement from '../hooks/useHeatManagement';
import useHeatSnapshots from '../hooks/useHeatSnapshots';
import useFinalSeriesStart from '../hooks/useFinalSeriesStart';
import useEventStatus from '../hooks/useEventStatus';
import useKeptOrders from '../hooks/useKeptOrders';
import type { HeatWithBoats } from '../utils/heatView';
import AppModal from './shared/AppModal';
import UnassignedEntriesNotice from './UnassignedEntriesNotice';
import HeatColumn from './heats/HeatColumn';
import HeatSetupBar from './heats/HeatSetupBar';
import RoundBar from './heats/RoundBar';
import HeatsExportDialog from './export/HeatsExportDialog';
import type { EventRow } from '../types';
import { say, t } from '../../shared/i18n';
import T from './shared/T';

export type { HeatWithBoats };

interface HeatComponentProps {
  event: EventRow;
  /** Open the scoring of this heat's next race. */
  onScoreHeat: (heat: HeatWithBoats) => void;
  /** Open the Entries page (offered when no boat is entered yet). */
  onGoToEntries?: (() => void) | null;
  onUndoLastRace?: ((heat: HeatWithBoats) => void) | null;
  /** Build the next qualifying round from the leaderboard (SHRS 3). */
  onCreateRound?: (() => void) | null;
  /** Delete the latest round built from the leaderboard. */
  onUndoRedistribution?: (() => void) | null;
  // Set while the PARENT is running one of its own round-level actions, so
  // the per-heat buttons can't start a second one underneath it.
  rowActionsDisabled?: boolean;
}

function HeatComponent({
  event,
  onScoreHeat,
  onGoToEntries = null,
  onUndoLastRace = null,
  onCreateRound = null,
  onUndoRedistribution = null,
  rowActionsDisabled = false,
}: HeatComponentProps) {
  const eventId = event.event_id;
  const [displayLastHeats, setDisplayLastHeats] = useState(true);
  const [exportOpen, setExportOpen] = useState(false);

  // Every heat-mutating action here (create/recreate/transfer/start-final/
  // restore) chains one or more DB round-trips, and Start Final Series chains
  // up to four confirm dialogs. ConfirmDialogHost rejects a second confirm
  // while one is open (it silently resolves to 'cancel'), so a double-click
  // would launch a second chain that self-aborts with no explanation. Gate all
  // of them through one exclusive runner: a ref gives a synchronous guard (two
  // clicks in the same tick both see busy=false otherwise), and `busy` drives
  // the disabled state on the trigger buttons.
  const { busy, runExclusive } = useExclusiveAction();

  // The host page reads the same list (one query, useHeatList), so what it
  // knows about the series can never disagree with what is shown here.
  const {
    heats,
    loadFailed,
    heatsCreated,
    raceHappened,
    numQualifyingGroups,
    finalSeriesStarted,
  } = useHeatList(eventId);

  const snapshots = useHeatSnapshots(eventId);
  const finalSeries = useFinalSeriesStart({
    eventId,
    finalSeriesStarted,
  });
  const management = useHeatManagement({
    eventId,
    heats,
    numQualifyingGroups,
    heatsLocked: raceHappened || finalSeriesStarted,
    runExclusive,
  });

  // Where the event stands and what may be done now: regatta-core's
  // eventStatus. The round being sailed, the next step and every button's
  // verdict come from it; this screen decides nothing about rounds.
  const { status, loadFailed: statusFailed } = useEventStatus(eventId);
  const current = useMemo(
    () => new Map((status?.heats ?? []).map((heat) => [heat.heat_id, heat])),
    [status],
  );
  // Without a status (its read failed, and was reported) every heat is
  // shown, with no buttons: the list is still there to read.
  const lastHeats = useMemo(
    () =>
      statusFailed ? heats : heats.filter((heat) => current.has(heat.heat_id)),
    [heats, current, statusFailed],
  );
  // Only these can still be scored: the orders of older heats are done.
  const keptOrders = useKeptOrders(eventId, lastHeats);
  const heatsToDisplay = displayLastHeats ? lastHeats : heats;
  const hasMultipleRounds = heats.length > lastHeats.length;

  const canSetUp = !raceHappened && !finalSeriesStarted;
  // Without entries the next step is on the Entries page, not here.
  const needsEntries = canSetUp && management.noEntries;

  // A qualifying round of several heats: each heat sails once ("Score this
  // heat"). Otherwise the fleets, or the one fleet, sail race after race,
  // and the cards speak about the race being sailed now, as the bar does.
  const oneRacePerHeat =
    status?.series === 'qualifying' && status.heats.length > 1;
  const raceBeingSailed =
    status && !oneRacePerHeat && status.next.kind === 'score'
      ? status.next.race
      : null;
  // Where a boat can be moved to from her row's "Move…" menu.
  const moveTargets = useMemo(
    () =>
      heatsToDisplay.map(({ heat_id, heat_name }) => ({ heat_id, heat_name })),
    [heatsToDisplay],
  );

  return (
    <div className="heats-section">
      <AppModal
        open={finalSeries.confirmOpen}
        title={t('Start Final Series?')}
        confirmLabel={t('Yes, Start Final Series')}
        cancelLabel={t('Cancel')}
        // Offered here, not asked before: the question stays while it saves.
        extraLabel={t('Save backup…')}
        extraClassName="btn-outline"
        extraApart
        onExtra={snapshots.saveBackup}
        onCancel={finalSeries.cancelFinalSeries}
        onConfirm={() => runExclusive(finalSeries.confirmFinalSeries)}
      >
        <T
          text="This will create **{fleets}** final {fleets|fleet|fleets} based on current standings. If it was too early, you can take it back in **Undo / History**."
          values={{ fleets: finalSeries.pendingFinalHeats }}
        />
        {finalSeries.pendingRule43 !== null && (
          <>
            <br />
            <T
              text={
                finalSeries.pendingRule43
                  ? 'SHRS Rule 4.3: **applied**.'
                  : 'SHRS Rule 4.3: **not applied**.'
              }
            />
          </>
        )}
      </AppModal>

      <RoundBar
        status={status}
        heats={heats}
        busy={busy || rowActionsDisabled}
        noHeats={heatsToDisplay.length === 0}
        onScore={onScoreHeat}
        onCreateRound={onCreateRound}
        onUndoRedistribution={onUndoRedistribution}
        onStartFinalSeries={() => runExclusive(finalSeries.startFinalSeries)}
        onExport={() => setExportOpen(true)}
        hasMultipleRounds={hasMultipleRounds}
        displayLastHeats={displayLastHeats}
        onToggleDisplayMode={() => setDisplayLastHeats((last) => !last)}
        heatsCreated={heatsCreated}
        setup={
          canSetUp && !needsEntries ? (
            <HeatSetupBar
              heatsCreated={heatsCreated}
              numHeats={management.numHeats}
              mostHeats={management.mostHeats}
              onNumHeatsChange={management.chooseHeatCount}
              onCreateOrRecreate={() =>
                runExclusive(
                  heatsCreated
                    ? management.recreateHeats
                    : management.createHeats,
                )
              }
              busy={busy}
            />
          ) : null
        }
      />

      {canSetUp && management.extraHeatsNote && (
        <div
          className="notice notice--warn notice--compact heat-count-warning"
          role="status"
        >
          <i className="fa fa-triangle-exclamation" aria-hidden="true" />
          <p>{say(management.extraHeatsNote)}</p>
        </div>
      )}

      {/* Every heat of the event, so any round can be chosen in the dialog.
          Mounted only while open: it starts from the latest round and the
          options remembered for this event. */}
      {exportOpen && (
        <HeatsExportDialog
          onClose={() => setExportOpen(false)}
          event={event}
          heats={heats}
        />
      )}

      {loadFailed && (
        <div className="notice notice--danger" role="alert">
          <i className="fa fa-triangle-exclamation" aria-hidden="true" />
          <p>
            {t(
              'Could not load the heats for this event. The list below may be incomplete. Close the app and open it again.',
            )}
          </p>
        </div>
      )}

      {heatsCreated && !loadFailed && (
        <UnassignedEntriesNotice
          eventId={eventId}
          heats={heats}
          raceHappened={raceHappened}
          finalSeriesStarted={finalSeriesStarted}
          busy={busy || rowActionsDisabled}
          runExclusive={runExclusive}
        />
      )}

      {needsEntries && (
        <div className="notice">
          <i className="fa fa-circle-info" aria-hidden="true" />
          <div>
            <p>
              <T text="No boats are entered yet. Enter them on the **Entries** page first, then come back here to create the heats." />
            </p>
            {onGoToEntries && (
              <div className="notice-actions">
                <button
                  type="button"
                  className="btn-success"
                  onClick={onGoToEntries}
                >
                  <i className="fa fa-users" aria-hidden="true" />
                  {t('Go to Entries')}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {heatsToDisplay.length === 0 &&
        !heatsCreated &&
        !loadFailed &&
        !needsEntries && (
          <div className="notice">
            <i className="fa fa-circle-info" aria-hidden="true" />
            <p>
              <T text="No heats yet. Choose the number of heats above and press **Create heats** — boats will be divided automatically based on country and sail number." />
            </p>
          </div>
        )}

      {/* While the heats can still be changed: how to move a boat. Dragging
          is the hardest gesture on a touchpad, so each row has a menu too. */}
      {canSetUp && heatsToDisplay.length > 1 && (
        <p className="heat-move-hint">
          <i className="fa fa-up-down-left-right" aria-hidden="true" />{' '}
          <T text="To move a boat to another heat, drag her row onto it, or use **Move…** in her row." />
        </p>
      )}

      {heatsToDisplay.length > 0 && (
        <div className="heats-container">
          {heatsToDisplay.map((heat) => {
            // The status offers a heat's buttons (a heat of the round being
            // sailed, or a fleet) and says why one is refused.
            const shown = current.get(heat.heat_id);
            const score = shown?.score;
            const undo = shown?.undoRace;
            return (
              <HeatColumn
                key={heat.heat_id}
                heat={heat}
                boatsInKeptOrder={keptOrders.get(heat.heat_id) ?? 0}
                boatsDraggable={canSetUp}
                onBoatDrop={management.dropBoat}
                moveTargets={moveTargets}
                onMoveBoat={management.moveBoat}
                oneRacePerHeat={oneRacePerHeat}
                raceBeingSailed={
                  current.has(heat.heat_id) ? raceBeingSailed : null
                }
                onScore={score?.offered ? onScoreHeat : null}
                scoreRefused={score && !score.ok ? score.reason : null}
                onUndoLastRace={undo?.offered ? onUndoLastRace : null}
                undoRefused={undo && !undo.ok ? say(undo.reason) : null}
                actionsDisabled={busy || rowActionsDisabled}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}

export default HeatComponent;
