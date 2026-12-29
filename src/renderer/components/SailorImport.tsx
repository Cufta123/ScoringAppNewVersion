import React, { useRef, useState } from 'react';
import type { ImportOwnerConflict } from '../../shared/importSailors';
import { sailorDB, type ImportSailorsResult } from '../api/db';
import { describeError, reportError } from '../utils/userFeedback';
import { useWrite } from '../api/writes';
import { decodeCsv, readSailors } from '../utils/sailorCsv';
import {
  isWorkbook,
  readWorkbook,
  sailorsTemplate,
} from '../utils/sailorWorkbook';
import ImportPreview, {
  hiddenRowsNote,
  type PendingImport,
} from './import/ImportPreview';
import ImportResult from './import/ImportResult';
import { t } from '../../shared/i18n';
import T from './shared/T';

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

  const downloadTemplate = async () => {
    try {
      const blob = new Blob([await sailorsTemplate()], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'sailors_template.xlsx';
      a.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      reportError('Could not make the template.', error);
    }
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
    let hiddenRows = 0;
    try {
      const bytes = await readBytes(file);
      if (isWorkbook(bytes)) ({ csv, hiddenRows } = await readWorkbook(bytes));
      else csv = decodeCsv(bytes);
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
      fail(
        hiddenRows > 0
          ? [...read.problems, hiddenRowsNote(hiddenRows)]
          : read.problems,
      );
      return;
    }
    // Stage for the confirm step instead of importing straight away, with the
    // rows whose boat is someone else's, to ask about them. With the event, as
    // the import sends them: which of two boats with one number is meant
    // depends on who is entered in it.
    const { sailors, incomplete } = read;
    const rows = sailors.map(({ row }) => ({ ...row, eventId }));
    let conflicts: ImportOwnerConflict[];
    try {
      conflicts = (await sailorDB.previewSailorImport(rows))?.conflicts ?? [];
    } catch (error) {
      // Not imported unasked: boats of someone else would be left out.
      fail([describeError(error, 'checking the sailors file')]);
      return;
    }
    setPending({
      rows,
      fileName: file.name,
      // The main process counts the rows it was sent (the first is 2).
      conflicts: conflicts.map((conflict) => ({
        ...conflict,
        line: sailors[conflict.line - 2]?.line ?? conflict.line,
      })),
      incomplete,
      hiddenRows,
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
        accept=".xlsx,.xls,.csv,.txt"
        aria-label={t('Choose sailors file')}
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
        >
          <i className="fa fa-upload" aria-hidden="true" />{' '}
          {busy ? t('Importing…') : t('Choose Excel or CSV file')}
        </button>

        {/* Small inline template link */}
        <button type="button" className="btn-ghost" onClick={downloadTemplate}>
          <i className="fa fa-download" aria-hidden="true" />{' '}
          {t('Download template')}
        </button>
      </div>

      <p className="muted-note">
        <T text="A list you already have is fine: the first row must name the columns. Needed: **First name, Surname, Country** (CRO, SLO…) and **Sail number**. If you have them: Club, Subgroup (M, GM, L, U25, U16), Boat model, Birthday." />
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
