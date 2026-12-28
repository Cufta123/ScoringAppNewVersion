import { say, t } from '../../../shared/i18n';

const UNDO_SHORTCUT =
  typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)
    ? 'Cmd+Z'
    : 'Ctrl+Z';

interface LastStepProps {
  /** What the last step did ("sail 12 removed"), or null before the first. */
  last: string | null;
  /** The step just taken back, while it can be brought back. */
  undone: string | null;
  onUndo: () => void;
  onRedo: () => void;
  /** In a part of the page that is read out as a whole already. */
  inStatus?: boolean;
}

/**
 * The last step of what is being entered (a finish order, an edit of the
 * results), in words, and the way back from it. Always there, so the rows never move under the pointer.
 */
export default function LastStep({
  last,
  undone,
  onUndo,
  onRedo,
  inStatus = false,
}: LastStepProps) {
  let text = t('A wrong click can be undone here.');
  if (undone) text = t('Undone: {step}.', { step: say(undone) });
  else if (last) text = t('Last step: {step}.', { step: say(last) });
  return (
    <div className="last-step">
      <p role={inStatus ? undefined : 'status'} title={text}>
        {text}
      </p>
      {undone && (
        <button type="button" className="btn-ghost btn-sm" onClick={onRedo}>
          {t('Bring it back')}
        </button>
      )}
      <button
        type="button"
        className="btn-outline btn-sm"
        onClick={onUndo}
        disabled={!last}
        title={
          last
            ? t('Take back: {step} ({keys})', {
                step: say(last),
                keys: UNDO_SHORTCUT,
              })
            : undefined
        }
      >
        <i className="fa fa-undo" aria-hidden="true" /> {t('Undo')}
      </button>
    </div>
  );
}
