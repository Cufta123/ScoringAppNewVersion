import React, { useRef, useState } from 'react';
import Papa from 'papaparse';
import { sailorDB, type ImportSailorsResult } from '../api/db';
import type {
  ImportOwnerConflict,
  ImportSailorRow,
} from '../../shared/importSailors';
import { describeError } from '../utils/userFeedback';
import { useWrite } from '../api/writes';
import {
  csvRowProblems,
  dataLines,
  decodeCsv,
  filledRows,
  missingInRow,
  repeatedBoats,
  REQUIRED_COLUMNS,
} from '../utils/sailorCsv';

const TEMPLATE_CSV =
  'name,surname,birthday,sail_number,country,model,club_name,category_name\nJohn,Doe,,45,CRO,IOM,JK Zagreb,M\nJane,Smith,,67,SLO,IOM,JK Piran,U16';

/** The file's bytes (FileReader: jsdom's File has no arrayBuffer). */
const readBytes = (file: File): Promise<Uint8Array> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(new Uint8Array(reader.result as ArrayBuffer));
    reader.onerror = () =>
      reject(new Error('The file could not be read. Choose it again.'));
    reader.readAsArrayBuffer(file);
  });

interface SailorImportProps {
  eventId: number;
}

function SailorImport({ eventId }: SailorImportProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  // A known sailor's club or subgroup can change with an import, and she is
  // shown in every event she sailed: everything is read again.
  const importSailors = useWrite(
    (...args: Parameters<typeof sailorDB.importSailors>) =>
      sailorDB.importSailors(...args),
    'everything',
  );
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<ImportSailorsResult | null>(null);
  // Parsed-but-not-yet-imported rows, held for a preview/confirm step so a
  // wrong file (e.g. last year's roster) isn't committed with one click.
  const [pending, setPending] = useState<{
    rows: ImportSailorRow[];
    fileName: string;
    /** Rows whose boat is registered to someone else (asked about). */
    conflicts: ImportOwnerConflict[];
    /** Rows that will not be entered, and what each lacks. */
    incomplete: string[];
  } | null>(null);

  const downloadTemplate = () => {
    const blob = new Blob([TEMPLATE_CSV], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'sailors_template.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const fail = (errors: string[]) =>
    setResult({ imported: 0, skipped: 0, errors });

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.target;
    const file = input.files?.[0];
    if (!file) return;
    setBusy(true);
    setResult(null);
    setPending(null);

    let csv: string;
    try {
      csv = decodeCsv(await readBytes(file));
    } catch (error) {
      setBusy(false);
      fail([describeError(error, 'reading the sailors file')]);
      return;
    } finally {
      // The same file, corrected, can be chosen again: with the old choice
      // still in the field the browser reports no change.
      input.value = '';
    }

    Papa.parse<Record<string, string>>(csv, {
      header: true,
      skipEmptyLines: true,
      transformHeader: (h) => h.trim().toLowerCase(),
      complete: ({ data, errors: parseErrors }) => {
        setBusy(false);
        const lines = dataLines(csv);
        if (parseErrors.length > 0) {
          setResult({
            imported: 0,
            skipped: 0,
            errors: parseErrors.map((err) =>
              typeof err.row === 'number'
                ? `Line ${lines[err.row] ?? err.row + 2} of the file: ${err.message}`
                : `The file could not be read: ${err.message}`,
            ),
          });
          return;
        }
        const cols = Object.keys(data[0] || {});
        const missing = REQUIRED_COLUMNS.filter((c) => !cols.includes(c));
        if (missing.length > 0) {
          setResult({
            imported: 0,
            skipped: 0,
            errors: [`Missing columns: ${missing.join(', ')}`],
          });
          return;
        }
        const filled = filledRows(data, lines);
        if (filled.length === 0) {
          fail(['There are no sailors in this file.']);
          return;
        }
        const problems = [...csvRowProblems(filled), ...repeatedBoats(filled)];
        if (problems.length > 0) {
          fail(problems);
          return;
        }
        // Stage for the confirm step instead of importing straight away,
        // with the rows whose boat is someone else's, to ask about them.
        const complete = filled.filter(
          ({ row }) => missingInRow(row).length === 0,
        );
        const incomplete = filled.flatMap(({ row, line }) => {
          const lacks = missingInRow(row);
          if (lacks.length === 0) return [];
          const who = [row.name, row.surname, row.country, row.sail_number]
            .map((value) => String(value ?? '').trim())
            .filter(Boolean)
            .join(' ');
          return [`Line ${line}: ${who || 'no name'} — no ${lacks.join(', ')}`];
        });
        if (complete.length === 0) {
          fail(['No row of this file can be entered.', ...incomplete]);
          return;
        }
        // With the event, as the import sends them: which of two boats with one
        // number is meant depends on who is entered in it.
        const rows = complete.map(({ row }) => ({ ...row, eventId }));
        const stage = (conflicts: ImportOwnerConflict[]) =>
          setPending({
            rows,
            fileName: file.name,
            // The main process counts the rows it was sent (the first is 2).
            conflicts: conflicts.map((conflict) => ({
              ...conflict,
              line: complete[conflict.line - 2]?.line ?? conflict.line,
            })),
            incomplete,
          });
        sailorDB
          .previewSailorImport(rows)
          .then((preview) => stage(preview?.conflicts ?? []))
          .catch(() => stage([]));
      },
    });
  };

  const confirmImport = async (
    ownerConflicts: 'skip' | 'use-registered' = 'skip',
  ) => {
    if (!pending) return;
    setBusy(true);
    try {
      const res = await importSailors(pending.rows, { ownerConflicts });
      setResult(res);
    } catch (error) {
      setResult({
        imported: 0,
        skipped: 0,
        errors: [describeError(error, 'importing sailors')],
      });
    } finally {
      setBusy(false);
      setPending(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const cancelImport = () => {
    setPending(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  return (
    <div>
      <input
        ref={fileInputRef}
        type="file"
        accept=".csv"
        aria-label="Choose sailors CSV file"
        style={{ display: 'none' }}
        onChange={handleFileChange}
      />

      {/* Action row */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          className="btn-success"
          onClick={() => {
            setResult(null);
            fileInputRef.current?.click();
          }}
          disabled={busy}
          aria-label="Choose CSV file for sailor import"
        >
          <i className="fa fa-upload" aria-hidden="true" />
          {busy ? ' Importing…' : ' Choose CSV File'}
        </button>

        {/* Small inline template link */}
        <button
          type="button"
          className="btn-ghost"
          onClick={downloadTemplate}
          aria-label="Download CSV template"
        >
          <i className="fa fa-download" aria-hidden="true" /> Download CSV
          template
        </button>
      </div>

      {/* Column format hint */}
      <p className="muted-note">
        Required: <code>name, surname, sail_number, country (IOC code)</code>.
        Optional:{' '}
        <code>birthday (YYYY-MM-DD), model, club_name, category_name</code> —
        category accepts a subgroup code (M, GM, L, U25, U16) or a full name.
      </p>

      {/* Preview / confirm — commit only after the user reviews the file */}
      {pending && (
        <div className="notice import-preview">
          <div>
            <p>
              <strong>{pending.rows.length}</strong> row
              {pending.rows.length !== 1 ? 's' : ''} found in{' '}
              <strong>{pending.fileName}</strong>. Check this is the right file,
              then confirm.
            </p>
            <div className="import-preview-table">
              <table className="data-table data-table--compact">
                <thead>
                  <tr>
                    <th scope="col">Name</th>
                    <th scope="col">Surname</th>
                    <th scope="col">Sail №</th>
                    <th scope="col">Country</th>
                  </tr>
                </thead>
                <tbody>
                  {pending.rows.slice(0, 5).map((r, i) => (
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
            {pending.rows.length > 5 && (
              <p className="muted-note">
                …and {pending.rows.length - 5} more row
                {pending.rows.length - 5 !== 1 ? 's' : ''}.
              </p>
            )}
            {pending.incomplete.length > 0 && (
              <div
                className="notice notice--warn notice--compact import-incomplete"
                role="alert"
              >
                <i className="fa fa-triangle-exclamation" aria-hidden="true" />
                <div>
                  <p>
                    <strong>
                      {pending.incomplete.length} row
                      {pending.incomplete.length !== 1 ? 's' : ''} will be left
                      out, because something is missing.
                    </strong>{' '}
                    Correct the file and choose it again, or add{' '}
                    {pending.incomplete.length !== 1 ? 'them' : 'this one'} by
                    hand afterwards.
                  </p>
                  <ul>
                    {pending.incomplete.map((line) => (
                      <li key={line}>{line}</li>
                    ))}
                  </ul>
                </div>
              </div>
            )}
            {pending.conflicts.length > 0 && (
              <div
                className="notice notice--warn notice--compact import-owner-conflicts"
                role="alert"
              >
                <i className="fa fa-triangle-exclamation" aria-hidden="true" />
                <div>
                  <p>
                    <strong>
                      {pending.conflicts.length} sail number
                      {pending.conflicts.length !== 1 ? 's are' : ' is'} already
                      registered to another sailor.
                    </strong>{' '}
                    Entered anyway, the boat races under the registered sailor,
                    not the name in the file.
                  </p>
                  <ul>
                    {pending.conflicts.slice(0, 8).map((conflict) => (
                      <li key={`${conflict.line}-${conflict.sail}`}>
                        Line {conflict.line}: {conflict.sail} — the file says{' '}
                        <strong>{conflict.fileName}</strong>, registered to{' '}
                        <strong>{conflict.ownerName}</strong>
                      </li>
                    ))}
                  </ul>
                  {pending.conflicts.length > 8 && (
                    <p>…and {pending.conflicts.length - 8} more.</p>
                  )}
                </div>
              </div>
            )}
            <div className="notice-actions">
              <button
                type="button"
                className="btn-success"
                onClick={() => confirmImport('skip')}
                disabled={busy}
              >
                <i className="fa fa-check" aria-hidden="true" />{' '}
                {(() => {
                  if (busy) return 'Importing…';
                  const count = pending.rows.length - pending.conflicts.length;
                  const what = `${count} sailor${count !== 1 ? 's' : ''}`;
                  return pending.conflicts.length > 0
                    ? `Import ${what}, leave those out`
                    : `Import ${what}`;
                })()}
              </button>
              {pending.conflicts.length > 0 && (
                <button
                  type="button"
                  className="btn-outline"
                  onClick={() => confirmImport('use-registered')}
                  disabled={busy}
                >
                  Import all, use the registered sailors
                </button>
              )}
              <button
                type="button"
                className="btn-outline"
                onClick={cancelImport}
                disabled={busy}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Result */}
      {result && (
        <div className="notice import-result" role="status">
          <div>
            {(result.errors?.length ?? 0) > 0 && (
              <ul>
                {result.errors?.map((err) => (
                  <li key={err}>{err}</li>
                ))}
              </ul>
            )}
            {/* Only show the import summary for an actual import result (the parse
              and missing-column failures above carry no counts). */}
            {'created' in result && (
              <p>
                <i
                  className={`fa import-result-icon ${
                    result.created > 0 || (result.associated ?? 0) > 0
                      ? 'fa-check-circle'
                      : 'fa-info-circle'
                  }`}
                  aria-hidden="true"
                />{' '}
                {result.created > 0 && (
                  <>
                    <strong>{result.created}</strong> new boat
                    {result.created !== 1 ? 's' : ''} created
                    &nbsp;&bull;&nbsp;{' '}
                  </>
                )}
                {(result.associated ?? 0) > 0 && (
                  <>
                    <strong>{result.associated}</strong> existing boat
                    {result.associated !== 1 ? 's' : ''} added to event
                    &nbsp;&bull;&nbsp;{' '}
                  </>
                )}
                {(result.alreadyInEvent ?? 0) > 0 && (
                  <>
                    <strong>{result.alreadyInEvent}</strong> already in event
                    &nbsp;&bull;&nbsp;{' '}
                  </>
                )}
                {(result.invalid ?? 0) > 0 && (
                  <>
                    <strong>{result.invalid}</strong> invalid row
                    {result.invalid !== 1 ? 's' : ''} skipped
                    &nbsp;&bull;&nbsp;{' '}
                  </>
                )}
                {(result.ownerConflicts ?? 0) > 0 && (
                  <>
                    <strong>{result.ownerConflicts}</strong> left out (boat
                    registered to another sailor)
                  </>
                )}
                {result.created === 0 &&
                  (result.associated ?? 0) === 0 &&
                  (result.invalid ?? 0) === 0 &&
                  (result.alreadyInEvent ?? 0) > 0 &&
                  ' — all boats were already registered'}
                {result.created === 0 &&
                  (result.associated ?? 0) === 0 &&
                  (result.invalid ?? 0) === 0 &&
                  !result.alreadyInEvent &&
                  'No rows were imported.'}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default SailorImport;
