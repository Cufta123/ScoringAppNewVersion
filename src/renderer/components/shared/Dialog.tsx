import React, { useEffect, useRef, useState } from 'react';
import useDialogFocus from '../../hooks/useDialogFocus';

/** A second click this soon was meant for the button that opened the dialog. */
const SAME_PRESS_MS = 600;

/**
 * The other way round: the first click answered the question and closed it, and
 * the second fell on the page behind (a double click on "Delete" deleted one
 * event and opened another).
 */
const ignoreSecondClickAfterClose = () => {
  const ignore = (event: MouseEvent) => {
    if (event.detail < 2) return;
    event.preventDefault();
    event.stopPropagation();
  };
  document.addEventListener('click', ignore, true);
  setTimeout(
    () => document.removeEventListener('click', ignore, true),
    SAME_PRESS_MS,
  );
};

interface DialogProps {
  /** The heading, and the dialog's name for a screen reader. */
  title: string;
  /** Escape, or a press beside the dialog. */
  onClose: () => void;
  /** A press beside the dialog, when it must do something else (or nothing). */
  onBackdrop?: () => void;
  /** Width and look: "dialog--form", "dialog--wide help-modal". */
  className?: string;
  /** The title bar, when it holds more than the title. */
  header?: React.ReactNode;
  /** What has the focus first; the first control unless given. */
  initialFocusRef?: React.RefObject<HTMLElement>;
  /** The dialog's box, for a caller that looks something up in it. */
  dialogRef?: React.RefObject<HTMLDivElement>;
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
      aria-label="Close"
      title="Close"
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
  useEffect(() => ignoreSecondClickAfterClose, []);
  // Many people double-click every button. The second click is not an answer:
  // it closed the question beside it ("the button does nothing"), or pressed
  // what the dialog happened to have at that spot.
  const [openedAt] = useState(() => performance.now());
  const isSamePress = (event: React.MouseEvent) =>
    event.timeStamp - openedAt < SAME_PRESS_MS;
  const ignoreDoubleClick = (event: React.MouseEvent) => {
    if (event.detail < 2 || !isSamePress(event)) return;
    event.preventDefault();
    event.stopPropagation();
  };

  return (
    <div
      className="feedback-modal-overlay"
      role="presentation"
      onMouseDownCapture={ignoreDoubleClick}
      onClickCapture={ignoreDoubleClick}
      onMouseDown={(event) => {
        // Where the press began counts: selecting a text in the dialog and
        // letting go beside it is a click on the overlay, and closes nothing.
        if (event.target !== event.currentTarget || isSamePress(event)) return;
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
    </div>
  );
}
