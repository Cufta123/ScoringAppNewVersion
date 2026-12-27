/**
 * Saving, printing and reporting an exported document: the window's side of
 * the export IPC. The documents themselves are built by the builders in this
 * folder; here they are only handed to the main process and the outcome is
 * told to the user.
 */
import { exportDB } from '../api/db';
import { reportError } from '../utils/userFeedback';
import type { ExportResult } from '../../shared/exportTypes';
import type { BuiltDocument, HtmlTarget } from './types';

export type ExportFormat = 'pdf' | 'xlsx' | 'html' | 'csv' | 'txt' | 'md';

export const FORMAT_LABELS: Record<ExportFormat, string> = {
  pdf: 'PDF',
  xlsx: 'Excel',
  html: 'HTML',
  csv: 'CSV',
  txt: 'Text',
  md: 'Markdown',
};

/** What a document type can produce, ready to be saved or printed. */
export interface ExportJob {
  /** The HTML document (the PDF and print targets differ in page numbers). */
  buildDocument: (target: HtmlTarget) => BuiltDocument;
  /** The Excel file; the quick guide has none. */
  buildWorkbook?: () => Promise<Uint8Array>;
  /** The text formats; only the results sheet has them. */
  buildText?: (format: 'csv' | 'txt' | 'md') => string;
}

/**
 * UTF-8 byte order mark: Excel and older Windows programs only decode
 * diacritics (č, ć, š, ž, đ) correctly in a CSV or HTML file that has it.
 */
const BOM = '﻿';

const NO_SUCH_FORMAT = 'This document cannot be saved in that format.';

const saveFile = (
  data: string | Uint8Array,
  fileBase: string,
  extension: 'xlsx' | 'html' | 'csv' | 'txt' | 'md',
): Promise<ExportResult> =>
  exportDB.exportDocumentFile({
    data,
    defaultFileName: `${fileBase}.${extension}`,
    extension,
  });

/** Produce one format and hand it to the main process to be saved. */
const exportDocumentAs = async (
  format: ExportFormat,
  job: ExportJob,
): Promise<ExportResult> => {
  switch (format) {
    case 'pdf': {
      const document = job.buildDocument('pdf');
      return exportDB.exportDocumentPdf({
        html: document.html,
        landscape: document.orientation === 'landscape',
        defaultFileName: `${document.fileBase}.pdf`,
        footer: document.footer,
      });
    }
    case 'xlsx': {
      if (!job.buildWorkbook) throw new Error(NO_SUCH_FORMAT);
      const document = job.buildDocument('screen');
      return saveFile(await job.buildWorkbook(), document.fileBase, 'xlsx');
    }
    case 'html': {
      const document = job.buildDocument('screen');
      return saveFile(`${BOM}${document.html}`, document.fileBase, 'html');
    }
    default: {
      if (!job.buildText) {
        throw new Error(NO_SUCH_FORMAT);
      }
      const document = job.buildDocument('screen');
      const text = job.buildText(format);
      return saveFile(
        format === 'csv' ? `${BOM}${text}` : text,
        document.fileBase,
        format,
      );
    }
  }
};

/** Open the operating system's print dialog for the document. */
const printDocument = (job: ExportJob): Promise<ExportResult> => {
  const document = job.buildDocument('screen');
  return exportDB.printDocument({
    html: document.html,
    landscape: document.orientation === 'landscape',
  });
};

/** A file an export wrote: its name, its folder, and the whole path. */
export interface SavedExport {
  fileName: string;
  folder: string;
  path: string;
}

/** Split a saved file's path (Windows or POSIX) into folder and name. */
const savedExportOf = (filePath: string): SavedExport => {
  const cut = Math.max(filePath.lastIndexOf('/'), filePath.lastIndexOf('\\'));
  return {
    fileName: cut >= 0 ? filePath.slice(cut + 1) : filePath,
    folder: cut >= 0 ? filePath.slice(0, cut) : '',
    path: filePath,
  };
};

/**
 * A folder path short enough for one line: a long one is cut in the middle,
 * so the drive or home at its start and the last folders stay readable.
 */
export const shortenFolder = (folder: string, max = 56): string => {
  if (folder.length <= max) return folder;
  const head = Math.ceil((max - 1) * 0.4);
  const tail = max - 1 - head;
  return `${folder.slice(0, head)}…${folder.slice(folder.length - tail)}`;
};

/**
 * Export in one format. Returns the file that was written, for the dialog to
 * show beside its Save buttons (a toast used to cover them); null when the
 * save dialog was cancelled or the export failed (a failure is reported).
 * `what` names the document in the error message ("results", "starting list").
 */
export const runExport = async (
  what: string,
  format: ExportFormat,
  createJob: () => ExportJob,
): Promise<SavedExport | null> => {
  try {
    const result = await exportDocumentAs(format, createJob());
    return result.status === 'saved' ? savedExportOf(result.filePath) : null;
  } catch (error) {
    reportError(
      `Could not export the ${what} as ${FORMAT_LABELS[format]}.`,
      error,
    );
    return null;
  }
};

/** Print the document; only a failure is worth a message. */
export const runPrint = async (
  what: string,
  createJob: () => ExportJob,
): Promise<void> => {
  try {
    await printDocument(createJob());
  } catch (error) {
    reportError(`Could not print the ${what}.`, error);
  }
};
