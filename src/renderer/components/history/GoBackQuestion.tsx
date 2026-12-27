import { useEffect, useRef } from 'react';
import { formatDay, formatTimeOfDay } from '../../utils/formatDate';
import plural from '../../../shared/plural';

/** A point of the history in words. The start has no time. */
export interface PointName {
  title: string;
  at?: string;
}

type Listed = PointName & { id: number };

interface GoBackQuestionProps {
  point: PointName;
  isStart: boolean;
  /** Changes that will no longer count, newest first. */
  takenBack: Listed[];
  /** Taken-back changes that will count again, oldest first. */
  broughtBack: Listed[];
  busy: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

const when = (at: string) => `${formatDay(at)}, ${formatTimeOfDay(at)}`;

function Changes({ items }: { items: Listed[] }) {
  return (
    <ul>
      {items.map((item) => (
        <li key={item.id}>
          <span>{item.title}</span>
          {item.at && <time dateTime={item.at}>{when(item.at)}</time>}
        </li>
      ))}
    </ul>
  );
}

/**
 * The question before the event goes back (or forward again), in place of the
 * list so it is the only thing to read: what stays, what goes, by name, and
 * that nothing is lost. Cancel has the focus.
 */
export default function GoBackQuestion({
  point,
  isStart,
  takenBack,
  broughtBack,
  busy,
  onCancel,
  onConfirm,
}: GoBackQuestionProps) {
  const cancelRef = useRef<HTMLButtonElement>(null);
  useEffect(() => cancelRef.current?.focus(), []);

  const onlyForward = takenBack.length === 0 && broughtBack.length > 0;
  const nothing = takenBack.length === 0 && broughtBack.length === 0;
  let title = 'Go back to this point?';
  if (onlyForward)
    title = `Bring back ${plural(broughtBack.length, 'change')}?`;
  if (takenBack.length === 1 && broughtBack.length === 0) {
    title = `Undo “${takenBack[0].title}”?`;
  }
  let confirm = 'Yes, go back';
  if (onlyForward) confirm = 'Yes, bring them back';
  if (takenBack.length === 1 && broughtBack.length === 0) {
    confirm = 'Yes, undo it';
  }
  if (onlyForward && broughtBack.length === 1) confirm = 'Yes, bring it back';

  return (
    <section
      className="history-question"
      role="alertdialog"
      aria-labelledby="history-question-title"
      aria-describedby="history-question-stays"
    >
      <div className="dialog-body">
        <h4 id="history-question-title">{title}</h4>
        <p id="history-question-stays" className="history-question-point">
          {isStart ? (
            'The event will be as it was at the start of the history.'
          ) : (
            <>
              The event will be as it was right after{' '}
              <strong>{point.title}</strong>
              {point.at && ` (${when(point.at)})`}.
            </>
          )}
        </p>
        {nothing && (
          <p>Nothing would change: the event is already like that.</p>
        )}
        {takenBack.length > 0 && (
          <div className="history-group history-group--gone">
            <h5>
              <i className="fa fa-xmark" aria-hidden="true" />{' '}
              {plural(takenBack.length, 'change')} will be taken back
            </h5>
            <Changes items={takenBack} />
          </div>
        )}
        {broughtBack.length > 0 && (
          <div className="history-group history-group--back">
            <h5>
              <i className="fa fa-check" aria-hidden="true" />{' '}
              {plural(broughtBack.length, 'change')} will count again
            </h5>
            <Changes items={broughtBack} />
          </div>
        )}
      </div>
      <div className="dialog-foot">
        {!nothing && (
          <p className="dialog-hint history-safe">
            <i className="fa fa-shield-halved" aria-hidden="true" /> Nothing is
            lost: you can return to how it is now.
          </p>
        )}
        <button
          ref={cancelRef}
          type="button"
          className="btn-outline"
          onClick={onCancel}
          disabled={busy}
        >
          Cancel
        </button>
        <button
          type="button"
          className={onlyForward ? 'btn-success' : 'btn-danger'}
          onClick={onConfirm}
          disabled={busy || nothing}
        >
          {busy && <i className="fa fa-spinner fa-spin" aria-hidden="true" />}{' '}
          {busy ? 'Please wait…' : confirm}
        </button>
      </div>
    </section>
  );
}
