import React, { useRef, useState } from 'react';
import { sailorDB, type ImportSailorsResult } from '../api/db';
import { describeError } from '../utils/userFeedback';
import { useWrite } from '../api/writes';
import { decodeCsv, readSailors } from '../utils/sailorCsv';
import ImportPreview, { type PendingImport } from './import/ImportPreview';
import ImportResult from './import/ImportResult';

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
  const [pending, setPending] = useState<PendingImport | null>(null);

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

    const read = readSailors(csv);
    setBusy(false);
    if (!read.ok) {
      fail(read.problems);
      return;
    }
    // Stage for the confirm step instead of importing straight away, with the
    // rows whose boat is someone else's, to ask about them. With the event, as
    // the import sends them: which of two boats with one number is meant
    // depends on who is entered in it.
    const { sailors, incomplete } = read;
    const rows = sailors.map(({ row }) => ({ ...row, eventId }));
    const conflicts = await sailorDB
      .previewSailorImport(rows)
      .then((preview) => preview?.conflicts ?? [])
      .catch(() => []);
    setPending({
      rows,
      fileName: file.name,
      // The main process counts the rows it was sent (the first is 2).
      conflicts: conflicts.map((conflict) => ({
        ...conflict,
        line: sailors[conflict.line - 2]?.line ?? conflict.line,
      })),
      incomplete,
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
      fail([describeError(error, 'importing sailors')]);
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
        <ImportPreview
          pending={pending}
          busy={busy}
          onConfirm={confirmImport}
          onCancel={cancelImport}
        />
      )}

      {result && <ImportResult result={result} />}
    </div>
  );
}

export default SailorImport;
