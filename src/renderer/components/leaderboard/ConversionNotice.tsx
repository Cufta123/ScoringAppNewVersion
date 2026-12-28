import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { eventDB } from '../../api/db';
import { queries } from '../../api/queries';
import { useWrite } from '../../api/writes';
import { formatDateTimeShort } from '../../utils/formatDate';
import { reportError } from '../../utils/userFeedback';
import { say, t } from '../../../shared/i18n';

/** SQLite's CURRENT_TIMESTAMP is UTC without a zone: say so. */
const utc = (at: string) =>
  /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(at)
    ? `${at.replace(' ', 'T')}Z`
    : at;

/**
 * Shown on the leaderboard of an event made before the app scored with
 * regatta-core, until the race officer confirms it: when the event was
 * moved, and every result the rules now score differently from what the
 * old app had stored (with the reason the records could not be kept
 * exactly, where there is one).
 */
export default function ConversionNotice({ eventId }: { eventId: number }) {
  // An older main process, or no report: nothing to show (a failed read too).
  const report = useQuery(queries.conversionReport(eventId)).data ?? null;
  const [open, setOpen] = useState(false);
  // The report is read again, and is then marked seen.
  const markSeen = useWrite(
    (id: number) => eventDB.markConversionReportSeen(id),
    (_result, [id]) => ({ eventId: id }),
  );

  if (!report || report.seen) return null;

  const confirm = async () => {
    try {
      await markSeen(eventId);
    } catch (error) {
      reportError('Could not note that you have read this.', error);
    }
  };

  const changed = report.points.length;
  const notKept = report.notes.length + report.heats.length;
  return (
    <div className="notice notice--warn conversion-notice" role="status">
      <i className="fa fa-circle-info" aria-hidden="true" />
      <div>
        <strong>
          {t('This event was moved to the new scoring on {when}.', {
            when: formatDateTimeShort(utc(report.convertedAt)),
          })}
        </strong>{' '}
        {[
          report.refused &&
            t(
              'Its stored results could not be read by the rules; nothing was changed.',
            ),
          changed > 0
            ? t(
                '{n} {n|result is|results are} now scored by the rules differently from what was stored before.',
                { n: changed },
              )
            : t('Every stored result scores the same.'),
          notKept > 0 &&
            t(
              '{n} {n|thing|things} in the old records could not be kept exactly.',
              { n: notKept },
            ),
        ]
          .filter(Boolean)
          .join(' ')}
        <div className="notice-actions">
          <button
            type="button"
            className="btn-outline btn-sm"
            aria-expanded={open}
            onClick={() => setOpen((o) => !o)}
          >
            {open ? t('Hide the details') : t('Show what changed')}
          </button>
          <button
            type="button"
            className="btn-success btn-sm"
            onClick={confirm}
          >
            {t('I have checked this')}
          </button>
        </div>
        {open && (
          <div className="conversion-notice-details">
            {report.refused && <p>{say(report.refused)}</p>}
            {changed > 0 && (
              <table className="data-table data-table--compact conversion-notice-table">
                <thead>
                  <tr>
                    <th scope="col">{t('Race')}</th>
                    <th scope="col">{t('Boat')}</th>
                    <th scope="col">{t('Result')}</th>
                    <th scope="col">{t('Points before')}</th>
                    <th scope="col">{t('Points now')}</th>
                  </tr>
                </thead>
                <tbody>
                  {report.points.map((point) => (
                    <tr key={`${point.race}|${point.boat}`}>
                      <td>{point.race}</td>
                      <td>{point.boat}</td>
                      <td>
                        {point.status === 'FINISHED'
                          ? t('finished')
                          : point.status}
                      </td>
                      <td>{point.before}</td>
                      <td>{point.after}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            {(report.heats.length > 0 || report.notes.length > 0) && (
              <ul>
                {report.heats.map((heat) => (
                  <li key={heat.heat}>
                    {heat.heat}:{' '}
                    {heat.added.length > 0 &&
                      t('{boats} put in it (she has results there)', {
                        boats: heat.added.join(', '),
                      })}
                    {heat.added.length > 0 && heat.removed.length > 0 && '; '}
                    {heat.removed.length > 0 &&
                      t('{boats} no longer in it', {
                        boats: heat.removed.join(', '),
                      })}
                    .
                  </li>
                ))}
                {report.notes.map((note) => (
                  <li key={note}>{say(note)}</li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
