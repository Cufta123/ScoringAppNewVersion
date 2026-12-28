import type {
  ImportOwnerConflict,
  ImportSailorRow,
} from '../../../shared/importSailors';
import { say, t } from '../../../shared/i18n';
import T from '../shared/T';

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
  t(
    '{n} {n|row|rows} hidden in Excel (by a filter, for example) {n|is|are} left out. To import {n|it|them} too, show all rows in Excel, save the file and choose it again.',
    { n: count },
  );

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
  const sailors = { n: rows.length - conflicts.length };
  let importLabel = t('Import {n} {n|sailor|sailors}', sailors);
  if (conflicts.length > 0) {
    importLabel = t('Import {n} {n|sailor|sailors}, leave those out', sailors);
  }
  if (busy) importLabel = t('Importing…');
  return (
    <div className="notice import-preview">
      <div>
        <p>
          <T
            text="**{n}** {n|row|rows} found in **{file}**. Check this is the right file, then confirm."
            values={{ n: rows.length, file: fileName }}
          />
        </p>
        <div className="import-preview-table">
          <table className="data-table data-table--compact">
            <thead>
              <tr>
                <th scope="col">{t('Name')}</th>
                <th scope="col">{t('Surname')}</th>
                <th scope="col">{t('Sail #')}</th>
                <th scope="col">{t('Country')}</th>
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
            {t('…and {n} more {n|row|rows}.', { n: rows.length - 5 })}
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
                <T
                  text="**{n} {n|row|rows} will be left out, because something is missing.** Correct the file and choose it again, or add {n|this one|them} by hand afterwards."
                  values={{ n: incomplete.length }}
                />
              </p>
              <ul>
                {incomplete.map((line) => (
                  <li key={line}>{say(line)}</li>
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
                <T
                  text="**{n} {n|sail number is|sail numbers are} already registered to another sailor.** Entered anyway, the boat races under the registered sailor, not the name in the file."
                  values={{ n: conflicts.length }}
                />
              </p>
              <ul>
                {conflicts.slice(0, 8).map((conflict) => (
                  <li key={`${conflict.line}-${conflict.sail}`}>
                    <T
                      text="Line {line}: {sail} — the file says **{typed}**, registered to **{owner}**"
                      values={{
                        line: conflict.line,
                        sail: conflict.sail,
                        typed: conflict.fileName,
                        owner: conflict.ownerName,
                      }}
                    />
                  </li>
                ))}
              </ul>
              {conflicts.length > 8 && (
                <p>{t('…and {n} more.', { n: conflicts.length - 8 })}</p>
              )}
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
              {t('Import all, use the registered sailors')}
            </button>
          )}
          <button
            type="button"
            className="btn-outline"
            onClick={onCancel}
            disabled={busy}
          >
            {t('Cancel')}
          </button>
        </div>
      </div>
    </div>
  );
}
