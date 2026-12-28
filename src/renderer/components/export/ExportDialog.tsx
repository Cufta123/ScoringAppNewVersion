import React, { useState } from 'react';
import Dialog from '../shared/Dialog';
import PreviewFrame from './PreviewFrame';
import {
  FORMAT_LABELS,
  shortenFolder,
  type ExportFormat,
  type SavedExport,
} from '../../exports/exportActions';
import type { Orientation } from '../../exports/types';
import './ExportDialog.css';
import { t } from '../../../shared/i18n';

/** For other programs, not for people: behind "More formats". */
const RARE_FORMATS: ReadonlySet<ExportFormat> = new Set(['csv', 'txt', 'md']);

/** The document as it is now and what can be done with it. */
interface DocumentOutput {
  /** The exact HTML document the formats are made from. */
  previewHtml: string;
  orientation: Orientation;
  /** An export or print is running: every button waits. */
  busy: boolean;
  /** The file the last export wrote, shown above the buttons. */
  saved: SavedExport | null;
  onExport: (format: ExportFormat) => void;
  onPrint: () => void;
}

interface ExportDialogProps {
  /** "Export results": names the dialog for screen readers and sighted users. */
  title: string;
  onClose: () => void;
  /** The option controls (left pane). */
  children: React.ReactNode;
  formats: ExportFormat[];
  output: DocumentOutput;
  /** One line above the buttons (for example a warning about unsaved edits). */
  notice?: string | null;
}

/**
 * The frame of every export dialog, in the one dialog layout: the title bar,
 * the options on the left and the live preview of the document on the right,
 * and in the footer the format buttons, Print, what was saved last, and Close.
 * It is mounted only while it is open. What the options are, and how the document is built, is the caller's.
 */
export default function ExportDialog({
  title,
  onClose,
  children,
  formats,
  output,
  notice = null,
}: ExportDialogProps) {
  const { previewHtml, orientation, busy, saved, onExport, onPrint } = output;
  const [allFormats, setAllFormats] = useState(false);
  const shown = formats.filter(
    (format) => allFormats || !RARE_FORMATS.has(format),
  );

  return (
    <Dialog
      title={title}
      className="dialog--full export-dialog"
      onClose={onClose}
      onBackdrop={() => {
        if (!busy) onClose();
      }}
    >
      <div className="export-dialog-main">
        <div className="export-dialog-options">{children}</div>

        <div className="export-dialog-preview">
          <PreviewFrame html={previewHtml} orientation={orientation} />
        </div>
      </div>

      <div className="dialog-foot export-dialog-bar">
        {notice && (
          <p className="export-dialog-notice" role="status">
            {notice}
          </p>
        )}
        {/* The outcome of a save is told here, not in a toast: a toast sat
              on the Save buttons, which are what is pressed next. */}
        {saved && !busy && (
          <p className="export-dialog-saved" role="status">
            <span>
              <i className="fa fa-check" aria-hidden="true" />{' '}
              {t('Saved {file}', { file: saved.fileName })}
            </span>
            {saved.folder && (
              <span className="export-dialog-saved-folder" title={saved.path}>
                {t('in {folder}', { folder: shortenFolder(saved.folder) })}
              </span>
            )}
          </p>
        )}
        <div className="export-dialog-buttons">
          <span className="export-dialog-save-label">{t('Save as')}</span>
          {shown.map((format) => (
            <button
              key={format}
              type="button"
              className={format === 'pdf' ? 'btn-success' : 'btn-outline'}
              disabled={busy}
              aria-label={t('Save as {format}', {
                format: FORMAT_LABELS[format],
              })}
              onClick={() => onExport(format)}
            >
              {FORMAT_LABELS[format]}
            </button>
          ))}
          {formats.some((format) => RARE_FORMATS.has(format)) && (
            <button
              type="button"
              className="btn-ghost"
              aria-expanded={allFormats}
              onClick={() => setAllFormats((all) => !all)}
            >
              {allFormats ? t('Fewer formats') : t('More formats')}
            </button>
          )}
          <button
            type="button"
            className="btn-outline"
            disabled={busy}
            onClick={onPrint}
          >
            <i className="fa fa-print" aria-hidden="true" /> {t('Print…')}
          </button>
          <span className="export-dialog-spacer" />
          {busy && (
            <span className="export-dialog-busy" role="status">
              <i className="fa fa-spinner fa-spin" aria-hidden="true" />{' '}
              {t('Working…')}
            </span>
          )}
          <button type="button" className="btn-outline" onClick={onClose}>
            {t('Close')}
          </button>
        </div>
      </div>
    </Dialog>
  );
}
