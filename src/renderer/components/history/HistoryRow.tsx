import { memo, useState } from 'react';
import useLanguage from '../../hooks/useLanguage';
import { formatDateTime, formatTimeOfDay } from '../../utils/formatDate';
import {
  HistoryAction,
  summarizeAction,
} from '../../../shared/history/describe';
import { START_OF_HISTORY } from '../../../shared/history/restore';
import { say, t } from '../../../shared/i18n';

interface HistoryRowProps {
  /** None for the start of the history. */
  action?: HistoryAction;
  title: string;
  /** While searching: the details that match, shown without being asked. */
  matches?: string[];
  takenBack?: boolean;
  /** The event is now as it was right after this. */
  here: boolean;
  busy: boolean;
  onGoBack: (actionId: number) => void;
  /** Present when this one change can be undone on its own. */
  onUndoOnly?: (actionId: number, title: string) => void;
}

/**
 * One thing done in the event, on one line: when, what, and "Go back to
 * here". What it changed is worked out and drawn only when asked for: a race
 * is a dozen lines, a regatta hundreds of races.
 */
function HistoryRow({
  action = undefined,
  title,
  matches = undefined,
  takenBack = false,
  here,
  busy,
  onGoBack,
  onUndoOnly = undefined,
}: HistoryRowProps) {
  const [open, setOpen] = useState(false);
  useLanguage();
  const id = action ? action.action_id : START_OF_HISTORY;
  const named = action
    ? `${say(title)}, ${formatDateTime(action.at)}`
    : say(title);
  // To a change that was taken back it is a return: it will count again.
  const goLabel = takenBack ? t('Return to here') : t('Go back to here');
  let lines: string[] = matches ?? [];
  if (open && action) lines = summarizeAction(action).lines;

  return (
    <li
      className={`history-row${here ? ' history-row--here' : ''}${
        takenBack ? ' history-row--gone' : ''
      }`}
    >
      <div className="history-row-line">
        <time dateTime={action?.at}>
          {action ? formatTimeOfDay(action.at) : ''}
        </time>
        <span className="history-row-title">
          <strong>{say(title)}</strong>
          {takenBack && (
            <span className="pill pill--tag">{t('Taken back')}</span>
          )}
        </span>
        {action && (
          <button
            type="button"
            className="btn-ghost btn-sm"
            aria-expanded={open}
            aria-label={t('Details: {named}', { named })}
            onClick={() => setOpen((value) => !value)}
          >
            {t('Details')}{' '}
            <i
              className={`fa ${open ? 'fa-chevron-up' : 'fa-chevron-down'}`}
              aria-hidden="true"
            />
          </button>
        )}
        {here && (
          <span className="pill pill--ok history-here">
            <i className="fa fa-location-dot" aria-hidden="true" />{' '}
            {t('The event is here now')}
          </span>
        )}
        {!here && id != null && (
          <button
            type="button"
            className="btn-outline btn-sm history-go-back"
            onClick={() => onGoBack(id)}
            disabled={busy}
            aria-label={`${goLabel}: ${named}`}
          >
            {goLabel}
          </button>
        )}
      </div>
      {(lines.length > 0 || open) && (
        <div className="history-details">
          <ul className="history-lines">
            {lines.map((line, index) => (
              // Lines can repeat word for word; their position is their
              // identity.
              // eslint-disable-next-line react/no-array-index-key
              <li key={index}>{say(line)}</li>
            ))}
          </ul>
          {open && onUndoOnly && id != null && (
            <p className="history-only">
              <button
                type="button"
                className="btn-outline btn-sm"
                onClick={() => onUndoOnly(id, title)}
                disabled={busy}
                aria-label={t('Undo only this change: {named}', { named })}
              >
                <i className="fa fa-rotate-left" aria-hidden="true" />{' '}
                {t('Undo only this change')}
              </button>{' '}
              {t('Everything done after it stays.')}
            </p>
          )}
        </div>
      )}
    </li>
  );
}

export default memo(HistoryRow);
