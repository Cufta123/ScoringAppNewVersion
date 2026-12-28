import type {
  ImportOwnerConflict,
  ImportSailorRow,
} from '../../../shared/importSailors';
import plural from '../../../shared/plural';

/** A file that was read and is not imported yet. */
export interface PendingImport {
  rows: ImportSailorRow[];
  fileName: string;
  /** Rows whose boat is registered to someone else (asked about). */
  conflicts: ImportOwnerConflict[];
  /** Rows that will not be entered, and what each lacks. */
  incomplete: string[];
  /** Rows Excel does not show (a filter), left out. */
  hiddenRows: number;
}

export const hiddenRowsNote = (count: number) =>
  `${plural(count, 'row')} hidden in Excel (by a filter, for example) ${
    count === 1 ? 'is' : 'are'
  } left out. To import ${
    count === 1 ? 'it' : 'them'
  } too, show all rows in Excel, save the file and choose it again.`;

interface ImportPreviewProps {
  pending: PendingImport;
  busy: boolean;
  onConfirm: (ownerConflicts: 'skip' | 'use-registered') => void;
  onCancel: () => void;
}

/**
 * What is in the file and what will be left out, to be confirmed: a wrong
 * file (last year's roster) is not imported with one click.
 */
export default function ImportPreview({
  pending: { rows, fileName, conflicts, incomplete, hiddenRows },
  busy,
  onConfirm,
  onCancel,
}: ImportPreviewProps) {
  let importLabel = `Import ${plural(rows.length - conflicts.length, 'sailor')}`;
  if (conflicts.length > 0) importLabel += ', leave those out';
  if (busy) importLabel = 'Importing…';
  return (
    <div className="notice import-preview">
      <div>
        <p>
          <strong>{rows.length}</strong> {rows.length === 1 ? 'row' : 'rows'}{' '}
          found in <strong>{fileName}</strong>. Check this is the right file,
          then confirm.
        </p>
        <div className="import-preview-table">
          <table className="data-table data-table--compact">
            <thead>
              <tr>
                <th scope="col">Name</th>
                <th scope="col">Surname</th>
                <th scope="col">Sail #</th>
                <th scope="col">Country</th>
              </tr>
            </thead>
            <tbody>
              {rows.slice(0, 5).map((r, i) => (
                // Static preview slice that never reorders — index key is fine.
                // eslint-disable-next-line react/no-array-index-key
                <tr key={`preview-${i}`}>
                  <td>{r.name}</td>
                  <td>{r.surname}</td>
                  <td>{r.sail_number}</td>
                  <td>{r.country}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {rows.length > 5 && (
          <p className="muted-note">
            …and {plural(rows.length - 5, 'more row')}.
          </p>
        )}
        {hiddenRows > 0 && (
          <div className="notice notice--compact" role="status">
            <i className="fa fa-circle-info" aria-hidden="true" />
            <p>{hiddenRowsNote(hiddenRows)}</p>
          </div>
        )}
        {incomplete.length > 0 && (
          <div
            className="notice notice--warn notice--compact import-incomplete"
            role="alert"
          >
            <i className="fa fa-triangle-exclamation" aria-hidden="true" />
            <div>
              <p>
                <strong>
                  {plural(incomplete.length, 'row')} will be left out, because
                  something is missing.
                </strong>{' '}
                Correct the file and choose it again, or add{' '}
                {incomplete.length === 1 ? 'this one' : 'them'} by hand
                afterwards.
              </p>
              <ul>
                {incomplete.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            </div>
          </div>
        )}
        {conflicts.length > 0 && (
          <div
            className="notice notice--warn notice--compact import-owner-conflicts"
            role="alert"
          >
            <i className="fa fa-triangle-exclamation" aria-hidden="true" />
            <div>
              <p>
                <strong>
                  {plural(
                    conflicts.length,
                    'sail number is',
                    'sail numbers are',
                  )}{' '}
                  already registered to another sailor.
                </strong>{' '}
                Entered anyway, the boat races under the registered sailor, not
                the name in the file.
              </p>
              <ul>
                {conflicts.slice(0, 8).map((conflict) => (
                  <li key={`${conflict.line}-${conflict.sail}`}>
                    Line {conflict.line}: {conflict.sail} — the file says{' '}
                    <strong>{conflict.fileName}</strong>, registered to{' '}
                    <strong>{conflict.ownerName}</strong>
                  </li>
                ))}
              </ul>
              {conflicts.length > 8 && <p>…and {conflicts.length - 8} more.</p>}
            </div>
          </div>
        )}
        <div className="notice-actions">
          <button
            type="button"
            className="btn-success"
            onClick={() => onConfirm('skip')}
            disabled={busy}
          >
            <i className="fa fa-check" aria-hidden="true" /> {importLabel}
          </button>
          {conflicts.length > 0 && (
            <button
              type="button"
              className="btn-outline"
              onClick={() => onConfirm('use-registered')}
              disabled={busy}
            >
              Import all, use the registered sailors
            </button>
          )}
          <button
            type="button"
            className="btn-outline"
            onClick={onCancel}
            disabled={busy}
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
