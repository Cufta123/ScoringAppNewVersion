import { useEffect, useState } from 'react';
import Dialog from './shared/Dialog';
import { recoveredDB } from '../api/db';
import { reportError } from '../utils/userFeedback';
import { formatDay, formatTimeOfDay } from '../utils/formatDate';
import type { RecoveredData } from '../../shared/recoveredData';

const when = (moment: string) => (
  <strong>
    {formatDay(moment)} {formatTimeOfDay(moment)}
  </strong>
);

/**
 * Said once at the start, when the data file was damaged or gone and the app
 * opened the newest safety copy instead: from when it is, and what to check.
 */
export default function RecoveredNotice() {
  const [data, setData] = useState<RecoveredData | null>(null);
  useEffect(() => {
    const ask = async () => {
      try {
        setData(await recoveredDB.takeRecoveredData());
      } catch (error) {
        reportError(undefined, error);
      }
    };
    ask();
  }, []);
  if (!data) return null;

  const close = () => setData(null);
  return (
    <Dialog title="Your data is back from a safety copy" onClose={close}>
      <div className="dialog-body dialog-body--message">
        <p>
          {data.why === 'damaged'
            ? 'The file with your results was damaged, for example by a sudden loss of power.'
            : 'The file with your results was not on this computer any more.'}{' '}
          The app opened its last safety copy, made {when(data.copyFrom)}.
        </p>
        <p>
          <strong>Open your event and check the last races.</strong> What was
          entered after that time is missing: enter it again.
        </p>
        {data.newerOnUsb && (
          <p>
            Your USB stick has a newer copy, made {when(data.newerOnUsb)}. To
            use it, press <strong>Import from backup…</strong> and choose the
            file with the name of your event, without a number like “(2)”: the
            numbered one is the older copy.
          </p>
        )}
      </div>
      <div className="dialog-foot">
        <button type="button" className="btn-success" onClick={close}>
          OK, I will check
        </button>
      </div>
    </Dialog>
  );
}
