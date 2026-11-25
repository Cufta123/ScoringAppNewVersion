import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { eventDB } from '../api/db';
import { queries } from '../api/queries';
import { useWrite } from '../api/writes';
import useDialogFocus, { refocusIfLost } from '../hooks/useDialogFocus';
import { formatDateTime } from '../utils/formatDate';
import { HistoryAction, summarizeAction } from '../../shared/history/describe';
import { whyNotRevertable } from '../../shared/history/revert';
import {
  countByLabel,
  restorePreview,
  undoneActions,
} from '../../shared/history/restore';
import BackupFileSection from './history/BackupFileSection';
import { plainReason, describeError } from '../utils/userFeedback';

interface EventHistoryDialogProps {
  eventId: number;
  open: boolean;
  onClose: () => void;
}

/** The entry "Go back to here" was pressed on, awaiting confirmation. */
interface GoBackTarget {
  actionId: number;
  label: string;
  at: string;
}

/** Changes listed per action before "Show all" is needed. */
const PREVIEW_LINES = 6;

const formatTime = (iso: string) => formatDateTime(iso);

function HistoryEntry({
  label,
  at,
  lines,
  undone,
  onUndo = undefined,
  onGoBack = undefined,
  undoLabel = 'Undo',
  isTarget = false,
  busy,
}: {
  label: string;
  at: string;
  lines: string[];
  undone: boolean;
  /** Present when this action can be undone from here. */
  onUndo?: () => void;
  /** Present when the event can be taken back to right after this entry. */
  onGoBack?: () => void;
  undoLabel?: string;
  /** The entry a pending "go back" would return to. */
  isTarget?: boolean;
  busy: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  const shown = expanded ? lines : lines.slice(0, PREVIEW_LINES);
  return (
    <li
      className={`history-entry${undone ? ' history-undone' : ''}${
        isTarget ? ' history-target' : ''
      }`}
    >
      <div className="history-entry-head">
        <strong>
          {label}
          {undone && (
            <span className="pill pill--tag history-undone-tag">Undone</span>
          )}
        </strong>
        <span className="history-entry-side">
          <time dateTime={at}>{formatTime(at)}</time>
          {onUndo && !undone && (
            <button
              type="button"
              className="btn-ghost btn-sm history-undo"
              onClick={onUndo}
              disabled={busy}
              aria-label={`${undoLabel}: ${label}, ${formatTime(at)}`}
            >
              <i className="fa fa-rotate-left" aria-hidden="true" /> {undoLabel}
            </button>
          )}
          {onGoBack && (
            <button
              type="button"
              className="btn-ghost btn-sm history-go-back"
              onClick={onGoBack}
              disabled={busy}
              title="Take the event back to how it was right after this"
              aria-label={`Go back to here: ${label}, ${formatTime(at)}`}
            >
              <i className="fa fa-clock-rotate-left" aria-hidden="true" /> Go
              back to here
            </button>
          )}
        </span>
      </div>
      <ul className="history-lines">
        {shown.map((line, index) => (
          // Lines can repeat word for word; their position is their identity.
          // eslint-disable-next-line react/no-array-index-key
          <li key={index}>{line}</li>
        ))}
      </ul>
      {lines.length > PREVIEW_LINES && (
        <button
          type="button"
          className="btn-ghost btn-sm history-more"
          onClick={() => setExpanded((value) => !value)}
        >
          {expanded ? 'Show fewer' : `Show all ${lines.length} changes`}
        </button>
      )}
    </li>
  );
}

/**
 * Everything that changed in an event, newest first, as the app recorded it
 * (scores, protest decisions, heats, undo, settings). A result change can be
 * undone from here; the main process refuses it if a later change touched the
 * same results (src/shared/history/revert.ts).
 */
function EventHistoryDialog({
  eventId,
  open,
  onClose,
}: EventHistoryDialogProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const [filter, setFilter] = useState('');

  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [undoError, setUndoError] = useState<string | null>(null);
  const [goBackTarget, setGoBackTarget] = useState<GoBackTarget | null>(null);
  const confirmCancelRef = useRef<HTMLButtonElement>(null);

  // The history is read through the query cache like everything else about
  // the event: any write to the event (an undo here included) reads it again.
  const history = useQuery({
    ...queries.history(eventId),
    enabled: open,
  });
  const actions = history.data ?? null;
  const error = history.isError
    ? describeError(history.error, 'loading the history')
    : null;

  useEffect(() => {
    if (!open) return;
    setNotice(null);
    setUndoError(null);
    setGoBackTarget(null);
    setFilter('');
  }, [open]);

  // An undo or a go-back changes the whole event: once it has succeeded every
  // screen showing the event reads it again (api/writes.ts) — the leaderboard
  // keeps an edit in progress and refuses its Save; a scoring view whose heat
  // changed is closed — and so does this list.
  const revert = useWrite(
    (actionId: number) => eventDB.revertHistoryAction(eventId, actionId),
    { eventId },
  );
  const restoreToPoint = useWrite(
    (actionId: number) => eventDB.restoreEventToHistoryPoint(eventId, actionId),
    { eventId },
  );

  // Both changes of the event run the same way: clear the last message, do it
  // (the event, this list included, is read again), say what happened.
  const runChange = async (change: () => Promise<void>, failure: string) => {
    setBusy(true);
    setNotice(null);
    setUndoError(null);
    try {
      await change();
    } catch (err) {
      setUndoError(plainReason(err) ?? failure);
    } finally {
      setBusy(false);
    }
  };

  const undo = (actionId: number, label: string) =>
    runChange(async () => {
      await revert(actionId);
      setNotice(
        `Undone: ${label}. The standings were recalculated. The undo is in the history and can be undone too.`,
      );
    }, 'The change could not be undone.');

  const goBack = (target: GoBackTarget) =>
    runChange(async () => {
      const result = await restoreToPoint(target.actionId);
      setGoBackTarget(null);
      setNotice(
        `The event is back to how it was after “${target.label}” (${formatTime(target.at)}). ` +
          `${result.undoneActions} later ${result.undoneActions === 1 ? 'action was' : 'actions were'} taken back and the standings were recalculated. ` +
          'A backup was saved first. To return, use “Undo going back” on the newest entry.',
      );
    }, 'Could not go back. Nothing was changed; the details are in the log.');

  useEffect(() => {
    if (!goBackTarget) return;
    confirmCancelRef.current?.focus();
    // Show the entry it would go back to, highlighted, below the question.
    const target = document.querySelector('.history-target');
    target?.scrollIntoView?.({ block: 'start' });
  }, [goBackTarget]);

  useDialogFocus(
    dialogRef,
    open,
    () => {
      // A pending "go back" question is closed first, not the history.
      setGoBackTarget((pending) => {
        if (!pending) onClose();
        return null;
      });
    },
    closeRef,
  );

  // After an action the button that had focus (Undo, Go back to here, Go back,
  // Cancel) is gone or disabled, and the browser would leave focus on the page
  // behind. Move it to the dialog's heading instead.
  useEffect(() => {
    if (open && !busy) refocusIfLost(dialogRef.current, headingRef.current);
  }, [open, busy, actions, goBackTarget]);

  const entries = useMemo(() => {
    const needle = filter.trim().toLowerCase();
    const list = actions ?? [];
    const undone = undoneActions(list);
    const ids = list
      .map((action) => action.action_id)
      .filter((id): id is number => id != null);
    const newest = ids.length ? Math.max(...ids) : null;
    // For each action id, the id of the entry just before it (the one "Undo
    // going back" returns to).
    const previousId = new Map<number, number>();
    [...ids]
      .sort((a, b) => a - b)
      .forEach((id, index, sorted) => {
        if (index > 0) previousId.set(id, sorted[index - 1]);
      });
    const byId = new Map(list.map((action) => [action.action_id, action]));
    return list
      .map((action) => {
        const summary = summarizeAction(action);
        const restoresTo =
          action.restores_to_action_id != null
            ? byId.get(action.restores_to_action_id)
            : undefined;
        const label = restoresTo
          ? `Went back to after “${summarizeAction(restoresTo).label}” (${formatTime(restoresTo.at)})`
          : summary.label;
        const before =
          action.action_id != null
            ? (previousId.get(action.action_id) ?? null)
            : null;
        return {
          key: `${action.action_id ?? 'auto'}-${action.changes[0]?.change_id}`,
          at: action.at,
          actionId: action.action_id,
          label,
          lines: summary.lines,
          undoable: action.action_id != null && !whyNotRevertable(action),
          undone: action.action_id != null && undone.has(action.action_id),
          isNewest: action.action_id != null && action.action_id === newest,
          isRestore: restoresTo != null || action.restores_to_action_id != null,
          before,
          beforeAction: before != null ? byId.get(before) : undefined,
        };
      })
      .map((entry) => ({
        ...entry,
        lines: needle
          ? entry.lines.filter((line) => line.toLowerCase().includes(needle))
          : entry.lines,
      }))
      .filter(
        (entry) => entry.lines.length > 0 || (!needle && entry.isRestore),
      );
  }, [actions, filter]);

  const preview = useMemo(() => {
    if (!goBackTarget || !actions) return null;
    const { undo: undoList, redo } = restorePreview(
      actions,
      goBackTarget.actionId,
    );
    const label = (action: HistoryAction) => summarizeAction(action).label;
    return {
      undo: countByLabel(undoList, label),
      redo: countByLabel(redo, label),
    };
  }, [goBackTarget, actions]);

  if (!open) return null;

  const undoHandlerFor = (entry: (typeof entries)[number]) => {
    if (entry.actionId == null) return undefined;
    // Going back is undone by going back to just before it.
    if (entry.isRestore) {
      return entry.isNewest && entry.before != null
        ? () =>
            setGoBackTarget({
              actionId: entry.before as number,
              label: entry.beforeAction
                ? summarizeAction(entry.beforeAction).label
                : 'the entry before',
              at: entry.beforeAction?.at ?? entry.at,
            })
        : undefined;
    }
    return entry.undoable
      ? () => undo(entry.actionId as number, entry.label)
      : undefined;
  };

  let body: React.ReactNode = <p>Loading…</p>;
  if (error) {
    body = <p role="alert">Could not load the history: {error}</p>;
  } else if (actions && actions.length === 0) {
    body = (
      <p>
        No changes recorded yet. The history starts from the version of the app
        that introduced it; earlier changes were not kept.
      </p>
    );
  } else if (actions) {
    body =
      entries.length === 0 ? (
        <p>No change matches “{filter.trim()}”.</p>
      ) : (
        <ol className="history-list">
          {entries.map((entry) => (
            <HistoryEntry
              key={entry.key}
              label={entry.label}
              at={entry.at}
              lines={entry.lines}
              undone={entry.undone}
              busy={busy || goBackTarget != null}
              undoLabel={entry.isRestore ? 'Undo going back' : 'Undo'}
              isTarget={goBackTarget?.actionId === entry.actionId}
              onUndo={undoHandlerFor(entry)}
              onGoBack={
                entry.actionId != null && !entry.isNewest
                  ? () =>
                      setGoBackTarget({
                        actionId: entry.actionId as number,
                        label: entry.label,
                        at: entry.at,
                      })
                  : undefined
              }
            />
          ))}
        </ol>
      );
  }

  return (
    <div
      className="feedback-modal-overlay"
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        className="dialog dialog--wide history-modal"
        role="dialog"
        aria-modal="true"
        aria-label="History and backups"
        tabIndex={-1}
      >
        {/* Title bar: the title, and the filter of the list beside it. */}
        <header className="dialog-head">
          <h3 ref={headingRef} className="dialog-title" tabIndex={-1}>
            History and backups
          </h3>
          <label className="history-filter" htmlFor="event-history-filter">
            Filter by sail, heat or result
            <input
              id="event-history-filter"
              type="search"
              value={filter}
              onChange={(event) => setFilter(event.target.value)}
              placeholder="e.g. CRO 12 or Heat B2"
            />
          </label>
        </header>
        {(notice || undoError || (goBackTarget && preview)) && (
          <div className="dialog-fixed">
            {notice && (
              <div className="notice notice--ok notice--compact">
                <i className="fa fa-check" aria-hidden="true" />
                <p role="status">{notice}</p>
              </div>
            )}
            {undoError && (
              <div className="notice notice--danger notice--compact">
                <i className="fa fa-circle-exclamation" aria-hidden="true" />
                <p role="alert">{undoError}</p>
              </div>
            )}
            {goBackTarget && preview && (
              <section
                className="notice notice--danger history-confirm"
                role="alertdialog"
                aria-labelledby="history-confirm-title"
              >
                <h4 id="history-confirm-title">
                  Go back to how the event was after “{goBackTarget.label}” (
                  {formatTime(goBackTarget.at)})?
                </h4>
                {preview.undo.length === 0 && preview.redo.length === 0 ? (
                  <p>Nothing would change: the event is already like that.</p>
                ) : (
                  <>
                    {preview.undo.length > 0 && (
                      <>
                        <p>This takes back everything done after it:</p>
                        <ul>
                          {preview.undo.map(({ label, count }) => (
                            <li key={label}>
                              {count} × {label}
                            </li>
                          ))}
                        </ul>
                      </>
                    )}
                    {preview.redo.length > 0 && (
                      <>
                        <p>And brings back what had been undone since:</p>
                        <ul>
                          {preview.redo.map(({ label, count }) => (
                            <li key={label}>
                              {count} × {label}
                            </li>
                          ))}
                        </ul>
                      </>
                    )}
                    <p className="history-confirm-note">
                      A backup of the database is saved first, and this step is
                      added to the history, so it can be undone too. Sailor and
                      boat details are not changed.
                    </p>
                  </>
                )}
                <div className="history-confirm-actions">
                  <button
                    ref={confirmCancelRef}
                    type="button"
                    className="btn-outline"
                    onClick={() => setGoBackTarget(null)}
                    disabled={busy}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    className="btn-danger"
                    onClick={() => goBack(goBackTarget)}
                    disabled={
                      busy ||
                      (preview.undo.length === 0 && preview.redo.length === 0)
                    }
                  >
                    <i
                      className={`fa ${busy ? 'fa-spinner fa-spin' : 'fa-clock-rotate-left'}`}
                      aria-hidden="true"
                    />{' '}
                    {busy ? 'Going back…' : 'Go back'}
                  </button>
                </div>
              </section>
            )}
          </div>
        )}
        <div className="dialog-body">{body}</div>
        <BackupFileSection
          eventId={eventId}
          disabled={busy || goBackTarget != null}
        />
        <div className="dialog-foot">
          <button
            ref={closeRef}
            type="button"
            className="btn-outline"
            onClick={onClose}
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

export default EventHistoryDialog;
