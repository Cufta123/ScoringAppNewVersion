import { useState } from 'react';
import { formatDayAndTime } from '../../utils/formatDate';

interface RestoredEntryNoticeProps {
  /** Boats scored in it. */
  boats: number;
  /** When it was last changed (ISO). */
  savedAt: string;
  onOk: () => void;
  onStartAgain: () => void;
}

/** The app stopped before this finish order was submitted, and it is back. */
export default function RestoredEntryNotice({
  boats,
  savedAt,
  onOk,
  onStartAgain,
}: RestoredEntryNoticeProps) {
  // As many as came back, not as many as there are after the next one.
  const [count] = useState(boats);
  return (
    <div className="notice notice--compact finish-entry-problem" role="status">
      <i className="fa fa-clock-rotate-left" aria-hidden="true" />
      <div>
        <strong>Your finish order is back.</strong> You did not submit it:{' '}
        {count} {count === 1 ? 'boat' : 'boats'}, last change{' '}
        {formatDayAndTime(savedAt)}. Check it, then go on.
        <div className="notice-actions">
          <button type="button" className="btn-outline btn-sm" onClick={onOk}>
            OK, go on
          </button>
          <button
            type="button"
            className="btn-outline btn-sm"
            onClick={onStartAgain}
          >
            Start again
          </button>
        </div>
      </div>
    </div>
  );
}
