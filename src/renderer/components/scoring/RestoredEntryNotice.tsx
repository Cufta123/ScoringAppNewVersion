import { useState } from 'react';
import { formatDayAndTime } from '../../utils/formatDate';
import { t } from '../../../shared/i18n';
import T from '../shared/T';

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
        <T
          text="**Your finish order is back.** You did not submit it: {n} {n|boat|boats}, last change {when}. Check it, then go on."
          values={{ n: count, when: formatDayAndTime(savedAt) }}
        />
        <div className="notice-actions">
          <button type="button" className="btn-outline btn-sm" onClick={onOk}>
            {t('OK, go on')}
          </button>
          <button
            type="button"
            className="btn-outline btn-sm"
            onClick={onStartAgain}
          >
            {t('Start again')}
          </button>
        </div>
      </div>
    </div>
  );
}
