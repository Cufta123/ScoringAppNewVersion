import { Fragment } from 'react';
import type { ImportSailorsResult } from '../../api/db';
import { say, t } from '../../../shared/i18n';

type Summary = Extract<ImportSailorsResult, { created: number }>;

/** What was done with the rows, in one line. */
function SummaryLine({ summary }: { summary: Summary }) {
  const { created, associated, alreadyInEvent, invalid, ownerConflicts } =
    summary;
  const parts = [
    { n: created, text: t('{n} new {n|boat|boats} created', { n: created }) },
    {
      n: associated,
      text: t('{n} existing {n|boat|boats} added to event', { n: associated }),
    },
    {
      n: alreadyInEvent,
      text: t('{n} already in event', { n: alreadyInEvent }),
    },
    { n: invalid, text: t('{n} invalid {n|row|rows} skipped', { n: invalid }) },
    {
      n: ownerConflicts,
      text: t('{n} left out (boat registered to another sailor)', {
        n: ownerConflicts,
      }),
    },
  ].filter(({ n }) => n > 0);
  const onlyKnown = parts.length === 1 && alreadyInEvent > 0;
  return (
    <p>
      <i
        className={`fa import-result-icon ${
          created > 0 || associated > 0 ? 'fa-check-circle' : 'fa-info-circle'
        }`}
        aria-hidden="true"
      />{' '}
      {parts.map(({ n, text }, index) => (
        <Fragment key={text}>
          {index > 0 && ' • '}
          <strong>{n}</strong>
          {text.slice(String(n).length)}
        </Fragment>
      ))}
      {onlyKnown && ` — ${t('all boats were already registered')}`}
      {parts.length === 0 && t('No rows were imported.')}
    </p>
  );
}

/** What came of the import, or why the file cannot be imported. */
export default function ImportResult({
  result,
}: {
  result: ImportSailorsResult;
}) {
  return (
    <div className="notice import-result" role="status">
      <div>
        {result.errors.length > 0 && (
          <ul>
            {result.errors.map((err) => (
              <li key={err}>{say(err)}</li>
            ))}
          </ul>
        )}
        {/* A file that was refused carries no counts. */}
        {'created' in result && <SummaryLine summary={result} />}
      </div>
    </div>
  );
}
