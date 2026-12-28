import { useLayoutEffect, useRef } from 'react';
import { putNewToastBehindDialog } from '../../utils/toastsBehindDialog';
import { say } from '../../../shared/i18n';

interface ToastMessageProps {
  title: string;
  body?: string;
  /** Raised by the page behind: it waits while a dialog is open over it. */
  ofPage?: boolean;
}

/**
 * What a toast shows: the title as a bold first line, the explanation under
 * it. The body keeps its own line breaks (`white-space: pre-line` in App.css)
 * so numbered steps stay on separate lines.
 */
export default function ToastMessage({
  title,
  body = '',
  ofPage = false,
}: ToastMessageProps) {
  const ref = useRef<HTMLDivElement>(null);
  // Once, as it appears and before it is painted.
  useLayoutEffect(() => {
    if (ofPage) putNewToastBehindDialog(ref.current);
  }, [ofPage]);
  return (
    <div ref={ref} className="toast-message">
      <strong className="toast-title">{say(title)}</strong>
      {body ? <div className="toast-text">{say(body)}</div> : null}
    </div>
  );
}
