import { useState, useEffect, useMemo, useRef } from 'react';
import { useMutation } from '@tanstack/react-query';
import { holdsPlace, keepsProvidedPoints } from 'regatta-core';
import { heatRaceDB } from '../api/db';
import { useWrite } from '../api/writes';
import {
  confirmAction,
  reportError,
  reportInfo,
  reportWarning,
  reportSuccess,
} from '../utils/userFeedback';
import {
  applyRaceEdit,
  clampFinishingPlace,
  findRaceGroup,
  LEVEL,
  NOT_LEVEL,
  largestHeatFor,
  makeLevel,
  orderSlotOf,
  putBackInOrder,
  resolveEditedCell,
  type UserRaceEdit,
} from '../utils/leaderboardEdit';
import { buildRaceOperations } from '../utils/leaderboardSave';
import { editChanges, NO_CHANGES } from '../utils/editChanges';
import { buildStandings } from '../utils/leaderboardStandings';
import type {
  EditSeries,
  LeaderboardEditSession,
} from './useLeaderboardEditSession';
import useLeaderboardEditSteps, {
  type EditMoment,
} from './useLeaderboardEditSteps';
import { cloneEntries } from '../utils/leaderboardUtils';
import type { LeaderboardEntry } from '../types';

/** The races the message after a save names. */
const MOST_TOLD = 3;

interface EditInputs {
  eventId: number;
  finalSeriesStarted: boolean;
  /** The saved rows being shown (final fleets, or qualifying before that). */
  leaderboard: LeaderboardEntry[];
  eventLeaderboard: LeaderboardEntry[];
  /** Largest heat of each series (SHRS 5.2). */
  maxHeatSizes: { qualifying: number; final: number };
  resetCompare: () => void;
}

/**
 * Editing the leaderboard: cell edits (places, status codes, RDG1/RDG2/RDG3,
 * DPI), the RDG2 race picker, Save, and detecting unsaved changes. The draft
 * re-ranks the edited race with regatta-core (utils/leaderboardEdit); totals,
 * discards and redress averages are the library's, from the preview. The
 * state is in useLeaderboardEditSession.
 *
 * The saved standings come from the query cache, which reads them again after
 * any write to the event. While editing, a change of them that is not our own
 * Save (an undo or a go-back in the history) leaves the draft as it is and
 * marks it stale: Save is refused until the edit is started again.
 */
export default function useLeaderboardEdit(
  session: LeaderboardEditSession,
  {
    eventId,
    finalSeriesStarted,
    leaderboard,
    eventLeaderboard,
    maxHeatSizes,
    resetCompare,
  }: EditInputs,
) {
  const {
    editMode,
    editModeRef,
    setEditMode,
    editSeries,
    setEditSeries,
    editableLeaderboard,
    setEditableLeaderboard,
    userEditsRef,
    leftOrderRef,
    setRdgMeta,
    rdg2Picker,
    setRdg2Picker,
    editIsStaleRef,
    invalidCells,
    clearEdits,
  } = session;

  // True while a save (the corrections written to the event's log, then the
  // event read again) is running, so the toolbar can disable the button and
  // show progress instead of looking frozen while it waits.
  const [saving, setSaving] = useState(false);
  // Synchronous re-entrancy guard for handleSave. `saving` state is
  // batched and only set AFTER the confirmChoice dialog, so two rapid clicks
  // both pass `if (saving) return`; a ref set before any await closes that.
  const savingRef = useRef(false);

  // What is typed into one cell is ONE correction, however many keystrokes it
  // takes (the cell applies each valid keystroke): every value typed there
  // is applied to the race as it was before the typing in that cell began,
  // not on top of the keystroke before. Otherwise "4" typed by mistake over
  // a 3 and then "3" again (or "10" typed as "1", "0") takes the boat out of
  // a dead heat and puts her back in front of the boat she was level with:
  // 3 and 4 points instead of 3.5 each, in a cell that looks unchanged.
  // Any other edit (another cell, a code, RDG2) ends the typing.
  const typingBaseRef = useRef<{
    key: string;
    rows: LeaderboardEntry[];
    /** The whole edit then, until the typing is recorded as a step. */
    before: EditMoment | null;
  } | null>(null);

  // The series edited: the qualifying one until the Final Series starts, then
  // the one the user chose (`toggleEditMode`).
  const editsFinal = finalSeriesStarted && editSeries === 'final';
  const savedRows = editsFinal ? leaderboard : eventLeaderboard;
  const maxHeatSize = editsFinal ? maxHeatSizes.final : maxHeatSizes.qualifying;

  const hasUnsavedChanges = useMemo(() => {
    if (!editMode) return false;
    // Something typed but not valid yet is still unsaved work to ask about.
    if (Object.keys(invalidCells).length > 0) return true;
    if (!Array.isArray(savedRows) || savedRows.length === 0) return false;
    return JSON.stringify(editableLeaderboard) !== JSON.stringify(savedRows);
  }, [editMode, invalidCells, editableLeaderboard, savedRows]);

  // What the edit has changed so far: shown before Save, told after it.
  const changes = useMemo(
    () =>
      editMode
        ? editChanges(
            savedRows,
            editableLeaderboard,
            (cell) => userEditsRef.current.has(cell),
            editsFinal ? 'F' : 'Q',
          )
        : NO_CHANGES,
    [editMode, savedRows, editableLeaderboard, userEditsRef, editsFinal],
  );

  useEffect(() => {
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      if (!hasUnsavedChanges) return;
      event.preventDefault();
      event.returnValue = '';
    };

    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [hasUnsavedChanges]);

  // Save: the event is read again before it resolves (api/writes.ts).
  const saveResults = useWrite(
    (...args: Parameters<typeof heatRaceDB.saveLeaderboardRaceResultsAtomic>) =>
      heatRaceDB.saveLeaderboardRaceResultsAtomic(...args),
    (_result, [id]) => ({ eventId: id }),
  );

  // The library's preview of the draft: a write the main process rolls back,
  // so it changes nothing and invalidates nothing. Only the answer to the
  // LATEST edit is applied (TanStack Query calls a mutate's own callbacks for
  // the newest call only), and `resetPreview` drops the one on its way
  // (leaving edit mode, Save, the results changing underneath).
  const { mutate: requestPreview, reset: resetPreview } = useMutation({
    mutationFn: (operations: ReturnType<typeof buildRaceOperations>) =>
      heatRaceDB.previewLeaderboardEdit(eventId, operations),
    // Each answer holds the three standings: none is kept once superseded.
    gcTime: 0,
  });

  // The saved results changed while editing, and not by our own Save: the
  // draft is left as the user made it, but Save is refused (it would put the
  // old results back over the new ones) until the edit is started again.
  const lastSavedRowsRef = useRef(savedRows);
  useEffect(() => {
    if (lastSavedRowsRef.current === savedRows) return;
    lastSavedRowsRef.current = savedRows;
    if (!editModeRef.current || savingRef.current) return;
    if (editIsStaleRef.current) return;
    editIsStaleRef.current = true;
    resetPreview();
    reportWarning(
      'The results were changed in the history while you were editing. Press Cancel editing to see them, then edit again.',
      'Results changed',
      { ofPage: true },
    );
  }, [savedRows, editModeRef, editIsStaleRef, resetPreview]);

  const sayNoPreview = (error: unknown) =>
    reportError(
      'The new totals could not be worked out. They are from before this change.',
      error,
    );

  /**
   * Show what Save would store. The rows just edited (the race re-ranked
   * here at once) are sent as Save sends them; the main process saves them,
   * reads the standings back and rolls back (previewLeaderboardEdit), and
   * those rows replace the draft. Totals, discards, redress averages and
   * places on screen are regatta-core's; nothing here works them out.
   * Without an answer the draft keeps the re-ranked race and the totals
   * from before the edit; Save is the check either way.
   */
  const previewWithLibrary = (rows: LeaderboardEntry[]) => {
    if (editIsStaleRef.current) return;
    let operations: ReturnType<typeof buildRaceOperations>;
    try {
      operations = buildRaceOperations(rows, savedRows, userEditsRef.current);
    } catch (error) {
      sayNoPreview(error);
      return;
    }
    requestPreview(operations, {
      onSuccess: (preview) => {
        if (!preview || !editModeRef.current) return;
        if (editIsStaleRef.current || savingRef.current) return;
        if (!preview.ok) {
          reportWarning(preview.reason, 'This change cannot be saved');
          return;
        }
        const { leaderboard: shown } = buildStandings({
          eventResults: preview.eventResults,
          finalResults: preview.finalResults,
          overallResults: preview.overallResults,
          finalSeriesStarted: editsFinal,
        });
        const byBoat = new Map(shown.map((row) => [row.boat_id, row]));
        setEditableLeaderboard((current) =>
          current.map((row) => byBoat.get(row.boat_id) ?? row),
        );
      },
      // The draft stays as re-ranked here.
      onError: sayNoPreview,
    });
  };

  const steps = useLeaderboardEditSteps(session, ({ rows, userEdits }) => {
    typingBaseRef.current = null;
    resetPreview();
    if (userEdits.size === 0) {
      session.showRows(savedRows);
      return;
    }
    // The moment may be from before the library's answer to it came.
    setEditableLeaderboard(rows);
    previewWithLibrary(rows);
  });

  /**
   * The correction that led from `before` to `after`, as one step; not one
   * that shows nothing (the same place typed again).
   */
  const recordStep = (
    before: EditMoment,
    after: LeaderboardEntry[],
    boatId: number,
    raceIndex: number,
  ): boolean => {
    const shown = (rows: LeaderboardEntry[]) =>
      new Map(
        rows.map((row) => [
          row.boat_id,
          `${row.races[raceIndex]} ${row.race_statuses?.[raceIndex]}`,
        ]),
      );
    const was = shown(before.rows);
    const is = shown(after);
    const boat = after.find((row) => row.boat_id === boatId);
    const isRedress = boat?.race_statuses?.[raceIndex]?.startsWith('RDG');
    if (!isRedress && [...is].every(([id, cell]) => was.get(id) === cell)) {
      return false;
    }
    steps.record(
      before,
      `sail ${boat?.boat_number ?? boatId} in ${editsFinal ? 'F' : 'Q'}${raceIndex + 1}`,
    );
    return true;
  };

  const toggleEditMode = async (series: EditSeries = 'final') => {
    if (editMode && hasUnsavedChanges) {
      const shouldDiscard = await confirmAction(
        'You have unsaved leaderboard changes. Cancel editing and discard them?',
        'Discard changes',
        { confirmLabel: 'Discard', confirmClassName: 'btn-danger' },
      );
      if (!shouldDiscard) return;
    }

    // Late preview answers are for the edit being left (or not started).
    resetPreview();
    typingBaseRef.current = null;
    if (!editMode) {
      const rows =
        series === 'final' && finalSeriesStarted
          ? leaderboard
          : eventLeaderboard;
      setEditSeries(series);
      session.showRows(rows);
      // Another series' rows are not a change of the results.
      lastSavedRowsRef.current = rows;
    }
    // Leaving a stale edit: the saved standings (read again already) show.
    if (editMode) editIsStaleRef.current = false;
    clearEdits();
    steps.forget();
    // Editing and comparing don't mix: row clicks (bubbling up from the edit
    // inputs) would toggle compare selection, and the compare panel reads
    // saved backend data that contradicts the on-screen draft.
    if (!editMode) resetCompare();
    setEditMode(!editMode);
  };

  /**
   * The rows a new status is applied to. A code with no finishing place takes
   * a boat out of the order and the boats behind move up (RRS A6.1); where she
   * stood is remembered. When the code turns out to be the wrong one and is
   * changed to a finish, a penalty that keeps the place, or redress, she is
   * first put back there: the result is then the one the last choice alone
   * would have given.
   */
  const rowsBeforeStatus = (
    rows: LeaderboardEntry[],
    boatId: number,
    raceIndex: number,
    newStatus: string,
  ) => {
    const cellKey = `${boatId}-${raceIndex}`;
    const group = findRaceGroup(rows, boatId, raceIndex);
    const staysInOrder =
      holdsPlace(newStatus) || keepsProvidedPoints(newStatus);
    const slot = orderSlotOf(rows, group, boatId, raceIndex);
    if (slot) {
      if (!staysInOrder) leftOrderRef.current.set(cellKey, slot);
      return rows;
    }
    // Taken out in this edit, or by a disqualification saved before it.
    const left =
      leftOrderRef.current.get(cellKey) ??
      rows.find((row) => row.boat_id === boatId)?.race_left_slots?.[raceIndex];
    if (!left || !staysInOrder) return rows;
    leftOrderRef.current.delete(cellKey);
    return putBackInOrder(rows, group, {
      boatId,
      raceIndex,
      slot: left,
      maxBoats: largestHeatFor(maxHeatSize, rows.length),
    });
  };

  /**
   * One edited cell: remembered as typed for the save, applied to the race on
   * screen, and sent for the library's preview. What it does to the race (RRS
   * A6.1, the move of a new place, A6.2, A7) is regatta-core's (applyRaceEdit).
   */
  const applyEdit = (
    rows: LeaderboardEntry[],
    edit: {
      boatId: number;
      raceIndex: number;
      status: string;
      cell: { position: number; points: number };
      rdgSelection?: UserRaceEdit['rdgSelection'];
    },
    before: EditMoment | null,
  ) => {
    const { boatId, raceIndex, status, rdgSelection } = edit;
    const group = findRaceGroup(rows, boatId, raceIndex);
    const cell = clampFinishingPlace(edit.cell, status, group.length || 1);
    userEditsRef.current.set(`${boatId}-${raceIndex}`, {
      boatId,
      raceIndex,
      rawPosition: cell.position,
      status,
      ...(rdgSelection ? { rdgSelection } : {}),
    });
    const updated = applyRaceEdit(rows, group, {
      boatId,
      raceIndex,
      position: cell.position,
      points: cell.points,
      status,
      maxBoats: largestHeatFor(maxHeatSize, rows.length),
    });
    setEditableLeaderboard(updated);
    previewWithLibrary(updated);
    // What is typed into one cell is one step, however many keystrokes.
    const isStep = before && recordStep(before, updated, boatId, raceIndex);
    if (isStep && typingBaseRef.current) typingBaseRef.current.before = null;
  };

  /** A dead heat made or parted from the code menu (RRS A7). */
  const changeLevel = (boatId: number, raceIndex: number, level: boolean) => {
    typingBaseRef.current = null;
    const before = steps.now();
    const rows = cloneEntries(editableLeaderboard);
    const group = findRaceGroup(rows, boatId, raceIndex);
    if (!level) {
      const slot = orderSlotOf(rows, group, boatId, raceIndex);
      if (!slot) return;
      const place = slot.place + slot.levelWith.length;
      applyEdit(
        rows,
        {
          boatId,
          raceIndex,
          status: 'FINISHED',
          cell: { position: place, points: place },
        },
        before,
      );
      return;
    }
    const updated = makeLevel(rows, group, {
      boatId,
      raceIndex,
      maxBoats: largestHeatFor(maxHeatSize, rows.length),
    });
    const place =
      updated && orderSlotOf(updated, group, boatId, raceIndex)?.place;
    if (!updated || place == null) {
      reportInfo(
        'No boat finished ahead of her in this race. Choose it for the boat behind her instead.',
        'She is first',
      );
      return;
    }
    userEditsRef.current.set(`${boatId}-${raceIndex}`, {
      boatId,
      raceIndex,
      rawPosition: place,
      status: 'FINISHED',
    });
    setEditableLeaderboard(updated);
    previewWithLibrary(updated);
    recordStep(before, updated, boatId, raceIndex);
  };

  const handleRaceChange = (
    boatId: number,
    raceIndex: number,
    newRaceValue: string | number | null,
    newStatus = 'FINISHED',
  ) => {
    if (newStatus === LEVEL || newStatus === NOT_LEVEL) {
      changeLevel(boatId, raceIndex, newStatus === LEVEL);
      return;
    }
    // A typed value: the race as it was before the typing in this cell
    // began (see typingBaseRef). A status chosen: the race as it is now.
    const cellKey = `${boatId}-${raceIndex}`;
    let base = editableLeaderboard;
    let before: EditMoment | null = steps.now();
    if (newRaceValue == null || newStatus === 'RDG2') {
      typingBaseRef.current = null;
    } else if (typingBaseRef.current?.key === cellKey) {
      base = typingBaseRef.current.rows;
      before = typingBaseRef.current.before;
    } else {
      typingBaseRef.current = {
        key: cellKey,
        rows: editableLeaderboard,
        before,
      };
    }
    if (newStatus !== 'RDG2') {
      base = rowsBeforeStatus(base, boatId, raceIndex, newStatus);
    }
    const cloned = cloneEntries(base);
    const targetEntry = cloned.find((e) => e.boat_id === boatId);
    if (!targetEntry) return;

    // Choosing any status other than RDG2 for a cell closes its open RDG2
    // picker. Without this, the picker stays open after e.g. DNS/FINISHED and
    // `confirmRdg2` (Apply) would silently revert the user back to RDG2.
    if (
      rdg2Picker &&
      rdg2Picker.boatId === boatId &&
      rdg2Picker.raceIndex === raceIndex &&
      newStatus !== 'RDG2'
    ) {
      setRdg2Picker(null);
    }

    // RDG2 is applied from the race picker (confirmRdg2), not typed.
    if (newStatus === 'RDG2') return;

    const resolved = resolveEditedCell(
      targetEntry,
      raceIndex,
      newRaceValue,
      newStatus,
    );
    if (!resolved) return;
    if (newStatus === 'RDG1' || newStatus === 'RDG3') {
      setRdgMeta((prev) => ({
        ...prev,
        [`${boatId}-${raceIndex}`]: { type: newStatus },
      }));
    }

    applyEdit(
      cloned,
      { boatId, raceIndex, status: newStatus, cell: resolved },
      before,
    );
  };

  const confirmRdg2 = () => {
    if (!rdg2Picker) return;
    const { boatId, raceIndex, selectedIndices } = rdg2Picker;
    typingBaseRef.current = null;
    const before = steps.now();
    const cloned = cloneEntries(
      rowsBeforeStatus(editableLeaderboard, boatId, raceIndex, 'RDG2'),
    );
    const entry = cloned.find((e) => e.boat_id === boatId);
    if (!entry) {
      setRdg2Picker(null);
      return;
    }

    // Only apply RDG2 while the picker is still this cell's intent. The
    // picker is closed the moment a non-RDG2 status is applied to the cell
    // (handleRaceChange + ScoreCell), so the `if (!rdg2Picker) return` above is
    // the guard: a live picker here means the status has not been overridden
    // since it opened, and applying RDG2 is safe.

    // RRS A9(b): the average of her points in the chosen races is
    // regatta-core's, worked out from the races sent with the cell (SHRS
    // 5.6: the races of the edited cell's own series, the rows on screen).
    // Until the library's preview shows it, the cell keeps her current
    // points there, a value Save accepts.
    const seriesIndices = [...(selectedIndices || new Set<number>())];
    const resolved = resolveEditedCell(entry, raceIndex, null, 'RDG2');
    if (!resolved) {
      setRdg2Picker(null);
      return;
    }
    // The selected races are always in the edited cell's own series (SHRS 5.6),
    // so one prefix covers them all.
    const currentSeriesPrefix = editsFinal ? 'F' : 'Q';
    const selectedRaceLabels = [...seriesIndices]
      .sort((a, b) => a - b)
      .map((i) => `${currentSeriesPrefix}${i + 1}`);
    setRdgMeta((prev) => ({
      ...prev,
      [`${boatId}-${raceIndex}`]: { type: 'RDG2', selectedRaceLabels },
    }));
    setRdg2Picker(null);
    // RRS A6.2: redress moves no other boat; she keeps her place.
    applyEdit(
      cloned,
      {
        boatId,
        raceIndex,
        status: 'RDG2',
        cell: resolved,
        rdgSelection: { seriesIndices },
      },
      before,
    );
  };

  const handleSave = async () => {
    // Synchronous re-entrancy guard (see savingRef declaration). `saving`
    // state is set only after the confirm dialog, so it cannot block a second
    // click that arrives while that dialog is open.
    if (savingRef.current) return;
    if (editIsStaleRef.current) {
      reportWarning(
        'Nothing was saved: the results were changed in the history while you were editing. Press Cancel editing to see them, then edit again.',
        'Results changed',
      );
      return;
    }
    const invalidMessages = Object.values(invalidCells);
    if (invalidMessages.length > 0) {
      reportWarning(
        `Nothing was saved. Fix the results marked in red first:\n${invalidMessages.join('\n')}`,
        'Some results are not valid',
        // The red cells and the count in the edit banner stay.
        { inline: true },
      );
      return;
    }
    savingRef.current = true;
    resetPreview();
    typingBaseRef.current = null;
    try {
      if (!editableLeaderboard || !leaderboard) {
        throw new Error('Leaderboard data is not initialized');
      }

      const updateOperations = buildRaceOperations(
        editableLeaderboard,
        savedRows,
        userEditsRef.current,
      );

      if (updateOperations.length === 0) {
        clearEdits();
        steps.forget();
        setEditMode(false);
        session.showRows(savedRows);
        reportInfo('No result was changed.', 'Nothing to save');
        return;
      }

      setSaving(true);
      try {
        // Resolves once the standings are read again (a read that fails is
        // reported by the standings themselves; the save has persisted).
        await saveResults(eventId, updateOperations);

        // The save has persisted, so the queued edits are done with
        // whatever the read after it gave: a retry must never re-send stale
        // pre-save edits on top of the already-persisted data. Leaving edit
        // mode shows the saved standings.
        clearEdits();
        steps.forget();
        setEditMode(false);
        const more = changes.lines.length - MOST_TOLD;
        reportSuccess(
          'Leaderboard saved',
          [
            ...changes.lines.slice(0, MOST_TOLD),
            ...(more > 0 ? [`And ${more} more, see the history.`] : []),
            'To take it back, open Undo / History.',
          ].join('\n'),
        );
      } finally {
        setSaving(false);
      }
    } catch (error) {
      // Keep the draft, the queued edits, and edit mode intact so the user can
      // fix the problem and retry. Resetting only the visible state here would
      // leave the queued edits invisible but still pending — a later save
      // would silently resend work the user could no longer see.
      reportError('Could not save leaderboard changes.', error);
    } finally {
      savingRef.current = false;
    }
  };

  return {
    saving,
    hasUnsavedChanges,
    changes,
    steps,
    toggleEditMode,
    handleRaceChange,
    confirmRdg2,
    handleSave,
  };
}
