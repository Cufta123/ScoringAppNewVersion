import { useEffect, useState } from 'react';
import Dialog from './shared/Dialog';
import { recoveredDB } from '../api/db';
import { reportError } from '../utils/userFeedback';
import { formatDayAndTime } from '../utils/formatDate';
import type { RecoveredData } from '../../shared/recoveredData';
import { t } from '../../shared/i18n';
import T from './shared/T';

const when = formatDayAndTime;

/**
 * Said once at the start, when the data file was damaged or gone and the app
 * opened the newest safety copy instead: from when it is, and what to check.
 */
export default function RecoveredNotice({
  onDone,
}: {
  /** There was nothing to say, or it has been read. */
  onDone: () => void;
}) {
  const [data, setData] = useState<RecoveredData | null>(null);
  useEffect(() => {
    const ask = async () => {
      try {
        const recovered = await recoveredDB.takeRecoveredData();
        if (recovered) setData(recovered);
        else onDone();
      } catch (error) {
        reportError(undefined, error);
        onDone();
      }
    };
    ask();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- asked once, at the start
  }, []);
  if (!data) return null;

  const close = () => {
    setData(null);
    onDone();
  };
  return (
    <Dialog title={t('Your data is back from a safety copy')} onClose={close}>
      <div className="dialog-body dialog-body--message">
        <p>
          {data.why === 'damaged'
            ? t(
                'The file with your results was damaged, for example by a sudden loss of power.',
              )
            : t(
                'The file with your results was not on this computer any more.',
              )}{' '}
          {t('The app opened its last safety copy, made {when}.', {
            when: when(data.copyFrom),
          })}
        </p>
        <p>
          <T text="**Open your event and check the last races.** What was entered after that time is missing: enter it again." />
        </p>
        {data.newerOnUsb && (
          <p>
            <T
              text="Your USB stick has a newer copy, made {when}. To use it, press **Import from backup…** and choose the file with the name of your event, without a number like “(2)”: the numbered one is the older copy."
              values={{ when: when(data.newerOnUsb) }}
            />
          </p>
        )}
      </div>
      <div className="dialog-foot">
        <button type="button" className="btn-success" onClick={close}>
          {t('OK, I will check')}
        </button>
      </div>
    </Dialog>
  );
}
