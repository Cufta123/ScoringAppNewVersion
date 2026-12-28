import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import useDialogFocus from '../../hooks/useDialogFocus';
import { SAME_PRESS_MS, ignoreSecondClick } from '../../utils/doubleClick';
import { t } from '../../../shared/i18n';

interface DialogProps {
  /** The heading, and the dialog's name for a screen reader. */
  title: string;
  /** Escape, or a press beside the dialog. */
  onClose: () => void;
  /** A press beside the dialog, when it must do something else (or nothing). */
  onBackdrop?: () => void;
  /** Width and look: "dialog--form", "dialog--full manual". */
  className?: string;
  /** The title bar, when it holds more than the title. */
  header?: React.ReactNode;
  /** What has the focus first; the first control unless given. */
  initialFocusRef?: React.RefObject<HTMLElement | null>;
  /** The dialog's box, for a caller that looks something up in it. */
  dialogRef?: React.RefObject<HTMLDivElement | null>;
  /** The `dialog-body` and the `dialog-foot`. */
  children: React.ReactNode;
}

/** The title bar: a heading and, right of it, what the dialog has there. */
export function DialogHead({ children }: { children: React.ReactNode }) {
  return <header className="dialog-head">{children}</header>;
}

/** The X in the title bar of a dialog with a form. */
export function DialogCloseButton({
  onClose,
  disabled,
}: {
  onClose: () => void;
  disabled: boolean;
}) {
  return (
    <button
      type="button"
      className="icon-action-btn"
      aria-label={t('Close')}
      title={t('Close')}
      onClick={onClose}
      disabled={disabled}
    >
      <i className="fa fa-xmark" aria-hidden="true" />
    </button>
  );
}

/**
 * The frame of every dialog: the dimmed page, the box with its title bar, and
 * one keyboard behaviour (`useDialogFocus`: focus in and back, Tab stays
 * inside, Escape closes the newest). Mount it only while the dialog is open.
 * It is drawn at the end of the page, not where it is asked for: from inside a
 * sticky part of a screen it would lie under the parts after it.
 */
export default function Dialog({
  title,
  onClose,
  onBackdrop = onClose,
  className = '',
  header = undefined,
  initialFocusRef = undefined,
  dialogRef = undefined,
  children,
}: DialogProps) {
  const ownRef = useRef<HTMLDivElement>(null);
  const ref = dialogRef ?? ownRef;
  useDialogFocus(ref, onClose, initialFocusRef);
  // The second click of the double click that opened the dialog, or answered
  // and closed it, presses nothing in it or on the page behind.
  useEffect(() => {
    ignoreSecondClick();
    return ignoreSecondClick;
  }, []);
  const [openedAt] = useState(() => performance.now());

  return createPortal(
    <div
      className="feedback-modal-overlay"
      role="presentation"
      onMouseDown={(event) => {
        // Where the press began counts: selecting a text in the dialog and
        // letting go beside it is a click on the overlay, and closes nothing.
        if (event.target !== event.currentTarget) return;
        // The left button only, not the back button of the mouse.
        if (event.button !== 0) return;
        // Nor does a slow second click on the button that opened the dialog
        // ("the button does nothing").
        if (event.timeStamp - openedAt < SAME_PRESS_MS) return;
        onBackdrop();
      }}
    >
      <div
        ref={ref}
        className={`dialog ${className}`.trimEnd()}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
      >
        {header ?? (
          <DialogHead>
            <h3 className="dialog-title">{title}</h3>
          </DialogHead>
        )}
        {children}
      </div>
    </div>,
    document.body,
  );
}
