import { useEffect, useRef } from 'react';
import T from '../shared/T';
import { formatDay, formatTimeOfDay } from '../../utils/formatDate';
import { say, t } from '../../../shared/i18n';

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
          <span>{say(item.title)}</span>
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
  let title = t('Go back to this point?');
  if (onlyForward)
    title = t('Bring back {n} {n|change|changes}?', { n: broughtBack.length });
  if (takenBack.length === 1 && broughtBack.length === 0) {
    title = t('Undo “{what}”?', { what: say(takenBack[0].title) });
  }
  let confirm = t('Yes, go back');
  if (onlyForward) confirm = t('Yes, bring them back');
  if (takenBack.length === 1 && broughtBack.length === 0) {
    confirm = t('Yes, undo it');
  }
  if (onlyForward && broughtBack.length === 1)
    confirm = t('Yes, bring it back');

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
            t('The event will be as it was at the start of the history.')
          ) : (
            <T
              text={
                point.at
                  ? 'The event will be as it was right after **{what}** ({when}).'
                  : 'The event will be as it was right after **{what}**.'
              }
              values={{
                what: say(point.title),
                when: point.at ? when(point.at) : '',
              }}
            />
          )}
        </p>
        {nothing && (
          <p>{t('Nothing would change: the event is already like that.')}</p>
        )}
        {takenBack.length > 0 && (
          <div className="history-group history-group--gone">
            <h5>
              <i className="fa fa-xmark" aria-hidden="true" />{' '}
              {t('{n} {n|change|changes} will be taken back', {
                n: takenBack.length,
              })}
            </h5>
            <Changes items={takenBack} />
          </div>
        )}
        {broughtBack.length > 0 && (
          <div className="history-group history-group--back">
            <h5>
              <i className="fa fa-check" aria-hidden="true" />{' '}
              {t('{n} {n|change|changes} will count again', {
                n: broughtBack.length,
              })}
            </h5>
            <Changes items={broughtBack} />
          </div>
        )}
      </div>
      <div className="dialog-foot">
        {!nothing && (
          <p className="dialog-hint history-safe">
            <i className="fa fa-shield-halved" aria-hidden="true" />{' '}
            {t('Nothing is lost: you can return to how it is now.')}
          </p>
        )}
        <button
          ref={cancelRef}
          type="button"
          className="btn-outline"
          onClick={onCancel}
          disabled={busy}
        >
          {t('Cancel')}
        </button>
        <button
          type="button"
          className={onlyForward ? 'btn-success' : 'btn-danger'}
          onClick={onConfirm}
          disabled={busy || nothing}
        >
          {busy && <i className="fa fa-spinner fa-spin" aria-hidden="true" />}{' '}
          {busy ? t('Please wait…') : confirm}
        </button>
      </div>
    </section>
  );
}
