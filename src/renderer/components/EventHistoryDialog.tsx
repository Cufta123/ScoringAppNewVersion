import React, {
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useQuery } from '@tanstack/react-query';
import useLanguage from '../hooks/useLanguage';
import T from './shared/T';
import { eventDB } from '../api/db';
import { queries } from '../api/queries';
import { useWrite } from '../api/writes';
import { refocusIfLost } from '../hooks/useDialogFocus';
import Dialog, { DialogHead } from './shared/Dialog';
import { mentions } from '../utils/findBoat';
import { formatDay, formatTimeOfDay } from '../utils/formatDate';
import {
  HistoryAction,
  actionTitle,
  summarizeAction,
} from '../../shared/history/describe';
import { whyNotRevertable } from '../../shared/history/revert';
import {
  START_OF_HISTORY,
  restorePreview,
  startsBeforeHistory,
  timeline,
} from '../../shared/history/restore';
import BackupFileSection from './history/BackupFileSection';
import GoBackQuestion, { PointName } from './history/GoBackQuestion';
import HistoryRow from './history/HistoryRow';
import { plainReason, describeError } from '../utils/userFeedback';
import { say, t, type ScreenText } from '../../shared/i18n';

interface EventHistoryDialogProps {
  eventId: number;
  onClose: () => void;
}

/** Rows drawn before "Show older changes": a long list is slow to draw. */
const PAGE = 40;

/**
 * A change shows as running for at least this long: on a fast computer it
 * would be over between the two clicks of a double click, and the second one
 * would land on whatever is there next.
 */
const SHORTEST_WAIT_MS = 500;

const wait = (ms: number) =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

/**
 * "Undo and history": everything done in an event, newest first, one line
 * each, and where the event stands in it. Three ways to take something back,
 * the plainest first: "Undo last change", "Go back to here" on a line, and
 * under a line's Details "Undo only this change" (results and details only;
 * the main process refuses it if a later change touched the same,
 * src/shared/history/revert.ts). The first two ask with GoBackQuestion.
 */
function EventHistoryDialog({ eventId, onClose }: EventHistoryDialogProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const language = useLanguage();
  const [filter, setFilter] = useState('');
  const needle = useDeferredValue(filter.trim());
  const [limit, setLimit] = useState(PAGE);

  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  /** The point asked about: the question stands in place of the list. */
  const [target, setTarget] = useState<number | null>(null);
  const [backupOpen, setBackupOpen] = useState(false);

  // The history is read through the query cache like everything else about
  // the event: any write to the event (an undo here included) reads it again.
  const history = useQuery(queries.history(eventId));
  const actions = history.data ?? null;
  const error = history.isError
    ? describeError(history.error, 'loading the history')
    : null;

  // An undo or a go-back changes the whole event: once it has succeeded every
  // screen showing the event reads it again (api/writes.ts) — the leaderboard
  // keeps an edit in progress and refuses its Save; a scoring view whose heat
  // changed is closed — and so does this list. Everything, not only the event:
  // sailor and boat details go back too, and other screens show them.
  const revert = useWrite(
    (actionId: number) => eventDB.revertHistoryAction(eventId, actionId),
    'everything',
  );
  const restoreToPoint = useWrite(
    (actionId: number) => eventDB.restoreEventToHistoryPoint(eventId, actionId),
    'everything',
  );

  // Both changes of the event run the same way: clear the last message, do it
  // (the event, this list included, is read again), say what happened.
  const runChange = async (
    change: () => Promise<unknown>,
    done: string,
    failed: string,
  ) => {
    if (busy) return;
    setBusy(true);
    setNotice(null);
    setFailure(null);
    const shown = wait(SHORTEST_WAIT_MS);
    try {
      await change();
      await shown;
      setTarget(null);
      setNotice(done);
    } catch (err) {
      setFailure(plainReason(err) ?? failed);
    } finally {
      setBusy(false);
    }
  };

  const view = useMemo(() => {
    if (!actions) return null;
    const line = timeline(actions);
    const byId = new Map(actions.map((action) => [action.action_id, action]));
    const titles = new Map<HistoryAction, string>();
    const titleOf = (action: HistoryAction) => {
      let title = titles.get(action);
      if (title == null) {
        title = actionTitle(action, byId.get(action.reverts_action_id ?? null));
        titles.set(action, title);
      }
      return title;
    };
    const point = (id: number): PointName => {
      const action = byId.get(id);
      return action
        ? { title: titleOf(action), at: action.at }
        : { title: 'Start of the history' };
    };
    return { ...line, titleOf, point };
  }, [actions]);

  const rows = useMemo(() => {
    if (!view) return [];
    if (!needle) return view.rows.map((row) => ({ row, matches: undefined }));
    return view.rows.flatMap((row) => {
      if (row.kind !== 'change') return [];
      // Looked for as it is read on the screen.
      const matches = summarizeAction(row.action).lines.filter((text) =>
        mentions(say(text), needle),
      );
      const inTitle = mentions(say(view.titleOf(row.action)), needle);
      return matches.length > 0 || inTitle ? [{ row, matches }] : [];
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- say() speaks it
  }, [view, needle, language]);

  const askGoBack = useCallback((id: number) => {
    setNotice(null);
    setFailure(null);
    setBackupOpen(false);
    setTarget(id);
  }, []);

  const undoOnly = (actionId: number, title: string) =>
    runChange(
      () => revert(actionId),
      `“${title}” was undone. Everything else stayed as it was.`,
      'The change could not be undone.',
    );
  // One function for the life of the dialog, so typing in the search box does
  // not draw every line again.
  const latestUndoOnly = useRef(undoOnly);
  latestUndoOnly.current = undoOnly;
  const onUndoOnly = useCallback(
    (actionId: number, title: string) =>
      latestUndoOnly.current(actionId, title),
    [],
  );

  const goBack = (to: number) =>
    runChange(
      () => restoreToPoint(to),
      'Done. The results were worked out again.',
      'Could not go back. Nothing was changed; the details are in the log.',
    );

  const closeOrGoBack = () => {
    if (busy) return;
    // A pending question is closed first, not the dialog.
    if (target != null) setTarget(null);
    else onClose();
  };

  // After an action the button that had focus is gone or disabled, and the
  // browser would leave focus on the page behind. Move it to the dialog's
  // heading instead.
  useEffect(() => {
    if (!busy) refocusIfLost(dialogRef.current, headingRef.current);
  }, [busy, actions, target]);

  // The place the event went to can be far down a long list: draw as far as
  // it, and bring it into view.
  const at = view?.at;
  const wentBack = view?.cameFrom != null;
  const asking = target != null;
  useEffect(() => {
    if (!wentBack || asking) return undefined;
    const index = rows.findIndex((entry) => entry.row.action.action_id === at);
    if (index >= 0) setLimit((now) => Math.max(now, index + 10));
    else setLimit((now) => (at === START_OF_HISTORY ? rows.length : now));
    const frame = requestAnimationFrame(() =>
      dialogRef.current
        ?.querySelector('.history-row--here')
        ?.scrollIntoView?.({ block: 'center' }),
    );
    return () => cancelAnimationFrame(frame);
    // Only when the event moved, not while typing in the filter.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wentBack, asking, at]);

  const name = (id: number) => (view as NonNullable<typeof view>).point(id);
  const preview =
    target != null && actions ? restorePreview(actions, target) : null;

  let list: React.ReactNode = <p>{t('Loading…')}</p>;
  if (error) {
    list = (
      <p role="alert">
        {t('Could not load the history: {error}', { error: say(error) })}
      </p>
    );
  } else if (view && view.rows.length === 0) {
    list = (
      <p>
        {t(
          'No changes recorded yet. The history starts from the version of the app that introduced it; earlier changes were not kept.',
        )}
      </p>
    );
  } else if (view && actions) {
    let day = '';
    const showStart = !needle && startsBeforeHistory(actions);
    list =
      rows.length === 0 ? (
        <p>{t('Nothing found for “{typed}”.', { typed: filter.trim() })}</p>
      ) : (
        <>
          <ol className="history-list">
            {rows.slice(0, limit).map(({ row, matches }) => {
              const { action } = row;
              const rowDay = formatDay(action.at);
              const heading = rowDay !== day ? rowDay : null;
              day = rowDay;
              const key = `${action.action_id ?? 'auto'}-${action.changes[0]?.change_id}`;
              return (
                <React.Fragment key={key}>
                  {heading && <li className="history-day">{heading}</li>}
                  {row.kind === 'wentBack' ? (
                    <li className="history-went-back">
                      <time dateTime={action.at}>
                        {formatTimeOfDay(action.at)}
                      </time>
                      <span>
                        {row.to === START_OF_HISTORY
                          ? t('Went back to the start of the history')
                          : t('Went back to right after “{title}”', {
                              title: say(name(row.to as number).title),
                            })}
                      </span>
                    </li>
                  ) : (
                    <HistoryRow
                      action={action}
                      title={view.titleOf(action)}
                      matches={matches}
                      takenBack={row.takenBack}
                      here={action.action_id === view.at}
                      busy={busy}
                      onGoBack={askGoBack}
                      onUndoOnly={
                        action.action_id !== view.at &&
                        !row.takenBack &&
                        !whyNotRevertable(action)
                          ? onUndoOnly
                          : undefined
                      }
                    />
                  )}
                </React.Fragment>
              );
            })}
            {showStart && rows.length <= limit && (
              <HistoryRow
                title={t('Start of the history')}
                here={view.at === START_OF_HISTORY}
                busy={busy}
                onGoBack={askGoBack}
              />
            )}
          </ol>
          {rows.length > limit && (
            <button
              type="button"
              className="btn-outline history-older"
              onClick={() => setLimit((now) => now + 100)}
            >
              {t('Show older changes ({more} more)', {
                more: rows.length - limit,
              })}
            </button>
          )}
        </>
      );
  }

  const now = view && view.rows.length > 0 ? name(view.at) : null;
  let whereItIs: ScreenText = 'Last change: **{what}**{when}.';
  if (view?.at === START_OF_HISTORY) {
    whereItIs =
      'You went back. The event is now as it was **at the start of the history**.';
  } else if (wentBack) {
    whereItIs =
      'You went back. The event is now as it was right after **{what}**{when}.';
  }

  return (
    <Dialog
      title={t('Undo and history')}
      className="dialog--wide history-modal"
      onClose={closeOrGoBack}
      onBackdrop={() => {
        // A click beside the dialog does not throw away an open question.
        if (!busy && !asking) onClose();
      }}
      dialogRef={dialogRef}
      initialFocusRef={closeRef}
      // Title bar: the title, and the filter of the list beside it.
      header={
        <DialogHead>
          <h3 ref={headingRef} className="dialog-title" tabIndex={-1}>
            {t('Undo and history')}
          </h3>
          {!asking && (
            <label className="history-filter" htmlFor="event-history-filter">
              {t('Find a boat or heat')}
              <input
                id="event-history-filter"
                type="search"
                value={filter}
                onChange={(event) => setFilter(event.target.value)}
                placeholder={t('e.g. CRO 12 or Heat B2')}
              />
            </label>
          )}
        </DialogHead>
      }
    >
      {failure && (
        <div className="dialog-fixed">
          <div className="notice notice--danger">
            <i className="fa fa-circle-exclamation" aria-hidden="true" />
            <p role="alert">{say(failure)}</p>
          </div>
        </div>
      )}

      {target != null && preview ? (
        <GoBackQuestion
          point={name(target)}
          isStart={target === START_OF_HISTORY}
          takenBack={preview.undo.map((action) => ({
            id: action.action_id as number,
            ...name(action.action_id as number),
          }))}
          broughtBack={preview.redo.map((action) => ({
            id: action.action_id as number,
            ...name(action.action_id as number),
          }))}
          busy={busy}
          onCancel={() => {
            setFailure(null);
            setTarget(null);
          }}
          onConfirm={() => goBack(target)}
        />
      ) : (
        <>
          {view && now && (
            <section
              className={`history-now${wentBack ? ' history-now--back' : ''}`}
              aria-label={t('Where the event is now')}
            >
              <div className="history-now-text">
                {notice && (
                  <p role="status" className="history-now-done">
                    <i className="fa fa-check" aria-hidden="true" />{' '}
                    {say(notice)}
                  </p>
                )}
                <p>
                  <T
                    text={whereItIs}
                    values={{
                      what: say(now.title),
                      when: now.at
                        ? ` (${formatDay(now.at)}, ${formatTimeOfDay(now.at)})`
                        : '',
                    }}
                  />
                </p>
              </div>
              <div className="history-now-actions">
                {view.before != null && (
                  <button
                    type="button"
                    className="btn-outline"
                    onClick={() => askGoBack(view.before as number)}
                    disabled={busy}
                  >
                    <i className="fa fa-rotate-left" aria-hidden="true" />{' '}
                    {wentBack ? t('Undo one more') : t('Undo last change')}
                  </button>
                )}
                {view.cameFrom != null && (
                  <button
                    type="button"
                    className="btn-success"
                    onClick={() => askGoBack(view.cameFrom as number)}
                    disabled={busy}
                  >
                    <i className="fa fa-rotate-right" aria-hidden="true" />{' '}
                    {t('Bring everything back')}
                  </button>
                )}
              </div>
            </section>
          )}
          <div className="dialog-body">{list}</div>
          {backupOpen && (
            <BackupFileSection eventId={eventId} disabled={busy} />
          )}
          <div className="dialog-foot history-foot">
            <button
              type="button"
              className="btn-ghost"
              aria-expanded={backupOpen}
              onClick={() => setBackupOpen((value) => !value)}
            >
              <i className="fa fa-floppy-disk" aria-hidden="true" />{' '}
              {t('Backup file')}
            </button>
            <button
              ref={closeRef}
              type="button"
              className="btn-outline"
              onClick={onClose}
              disabled={busy}
            >
              {t('Close')}
            </button>
          </div>
        </>
      )}
    </Dialog>
  );
}

export default EventHistoryDialog;
