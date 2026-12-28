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
}

/**
 * The last step of the finish order being entered, in words, and the way back
 * from it. Always there, so the rows never move under the pointer.
 */
export default function LastStep({
  last,
  undone,
  onUndo,
  onRedo,
}: LastStepProps) {
  let text = 'A wrong click can be undone here.';
  if (undone) text = `Undone: ${undone}.`;
  else if (last) text = `Last step: ${last}.`;
  return (
    <div className="finish-last-step">
      <p role="status" title={text}>
        {text}
      </p>
      {undone && (
        <button type="button" className="btn-ghost btn-sm" onClick={onRedo}>
          Bring it back
        </button>
      )}
      <button
        type="button"
        className="btn-outline btn-sm"
        onClick={onUndo}
        disabled={!last}
        title={last ? `Take back: ${last} (${UNDO_SHORTCUT})` : undefined}
      >
        <i className="fa fa-undo" aria-hidden="true" /> Undo
      </button>
    </div>
  );
}
