import React, { useRef } from 'react';
import useDialogFocus from '../../hooks/useDialogFocus';
import PreviewFrame from './PreviewFrame';
import {
  FORMAT_LABELS,
  shortenFolder,
  type ExportFormat,
  type SavedExport,
} from '../../exports/exportActions';
import type { Orientation } from '../../exports/types';
import './ExportDialog.css';

interface ExportDialogProps {
  open: boolean;
  /** "Export results": names the dialog for screen readers and sighted users. */
  title: string;
  onClose: () => void;
  /** The option controls (left pane). */
  children: React.ReactNode;
  /** The exact HTML document the formats are made from. */
  previewHtml: string;
  orientation: Orientation;
  formats: ExportFormat[];
  /** An export or print is running: every button waits. */
  busy: boolean;
  onExport: (format: ExportFormat) => void;
  onPrint: () => void;
  /** One line above the buttons (for example a warning about unsaved edits). */
  notice?: string | null;
  /** The file the last export wrote, shown above the buttons. */
  saved?: SavedExport | null;
}

/**
 * The frame of every export dialog, in the one dialog layout: the title bar,
 * the options on the left and the live preview of the document on the right,
 * and in the footer the format buttons, Print, what was saved last, and Close.
 * What the options are, and how the document is built, is the caller's.
 */
export default function ExportDialog({
  open,
  title,
  onClose,
  children,
  previewHtml,
  orientation,
  formats,
  busy,
  onExport,
  onPrint,
  notice = null,
  saved = null,
}: ExportDialogProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  // Focus in, Tab trapped, Escape closes, focus handed back on close.
  useDialogFocus(dialogRef, open, onClose);

  if (!open) return null;

  return (
    <div
      className="feedback-modal-overlay"
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget && !busy) onClose();
      }}
    >
      <div
        ref={dialogRef}
        className="dialog dialog--full export-dialog"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
      >
        <header className="dialog-head">
          <h3 className="dialog-title">{title}</h3>
        </header>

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
                <i className="fa fa-check" aria-hidden="true" /> Saved{' '}
                {saved.fileName}
              </span>
              {saved.folder && (
                <span className="export-dialog-saved-folder" title={saved.path}>
                  in {shortenFolder(saved.folder)}
                </span>
              )}
            </p>
          )}
          <div className="export-dialog-buttons">
            <span className="export-dialog-save-label">Save as</span>
            {formats.map((format) => (
              <button
                key={format}
                type="button"
                className={format === 'pdf' ? 'btn-success' : 'btn-outline'}
                disabled={busy}
                aria-label={`Save as ${FORMAT_LABELS[format]}`}
                onClick={() => onExport(format)}
              >
                {FORMAT_LABELS[format]}
              </button>
            ))}
            <button
              type="button"
              className="btn-outline"
              disabled={busy}
              onClick={onPrint}
            >
              <i className="fa fa-print" aria-hidden="true" /> Print…
            </button>
            <span className="export-dialog-spacer" />
            {busy && (
              <span className="export-dialog-busy" role="status">
                <i className="fa fa-spinner fa-spin" aria-hidden="true" />{' '}
                Working…
              </span>
            )}
            <button type="button" className="btn-outline" onClick={onClose}>
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
