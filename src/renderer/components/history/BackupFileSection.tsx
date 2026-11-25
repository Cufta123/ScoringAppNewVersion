import React from 'react';
import useHeatSnapshots from '../../hooks/useHeatSnapshots';
import useExclusiveAction from '../../hooks/useExclusiveAction';
import { formatDateTime } from '../../utils/formatDate';

interface BackupFileSectionProps {
  eventId: number;
  /** A going-back or undo in the dialog is running: wait for it. */
  disabled?: boolean;
}

/**
 * The event's backup file, in the history dialog: everything that takes the
 * event back is in one place (the change history above, a file here). One
 * row, so the history list keeps the dialog's height: the title, the two
 * buttons, and one line saying what they do.
 */
export default function BackupFileSection({
  eventId,
  disabled = false,
}: BackupFileSectionProps) {
  // A restore reads every screen's data again (heats, entries, standings).
  const { history, saveBackup, restoreBackup } = useHeatSnapshots(eventId);
  const { busy, runExclusive } = useExclusiveAction();
  const off = busy || disabled;
  const recent = history
    .map(
      (item) =>
        `${item.fileName} (${formatDateTime(`${item.savedAt.replace(' ', 'T')}Z`)}${item.exists ? '' : ', moved or deleted since'})`,
    )
    .join(', ');

  return (
    <section className="backup-file" aria-labelledby="backup-file-title">
      <h4 id="backup-file-title">
        <i className="fa fa-floppy-disk" aria-hidden="true" /> Backup file
      </h4>
      <button
        type="button"
        className="btn-outline btn-sm"
        onClick={() => runExclusive(saveBackup)}
        disabled={off}
      >
        <i className="fa fa-download" aria-hidden="true" /> Save backup file…
      </button>
      <button
        type="button"
        className="btn-outline btn-sm"
        onClick={() => runExclusive(restoreBackup)}
        disabled={off}
      >
        <i className="fa fa-upload" aria-hidden="true" /> Restore from file…
      </button>
      <p className="backup-file-hint">
        A file of the whole event, for you to keep. Restoring one replaces this
        event&apos;s heats, races and scores.
      </p>
      {history.length > 0 && (
        <p className="backup-file-recent" title={`Saved recently: ${recent}`}>
          Saved recently: {recent}
        </p>
      )}
    </section>
  );
}
