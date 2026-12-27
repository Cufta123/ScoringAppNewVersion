import { Fragment } from 'react';
import type { ImportSailorsResult } from '../../api/db';
import plural from '../../../shared/plural';

type Summary = Extract<ImportSailorsResult, { created: number }>;

/** What was done with the rows, in one line. */
function SummaryLine({ summary }: { summary: Summary }) {
  const { created, associated, alreadyInEvent, invalid, ownerConflicts } =
    summary;
  const parts = [
    { n: created, text: `${plural(created, 'new boat')} created` },
    {
      n: associated,
      text: `${plural(associated, 'existing boat')} added to event`,
    },
    { n: alreadyInEvent, text: `${alreadyInEvent} already in event` },
    { n: invalid, text: `${plural(invalid, 'invalid row')} skipped` },
    {
      n: ownerConflicts,
      text: `${ownerConflicts} left out (boat registered to another sailor)`,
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
          {index > 0 && <>&nbsp;&bull;&nbsp; </>}
          <strong>{n}</strong>
          {text.slice(String(n).length)}
        </Fragment>
      ))}
      {onlyKnown && ' — all boats were already registered'}
      {parts.length === 0 && 'No rows were imported.'}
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
              <li key={err}>{err}</li>
            ))}
          </ul>
        )}
        {/* A file that was refused carries no counts. */}
        {'created' in result && <SummaryLine summary={result} />}
      </div>
    </div>
  );
}
