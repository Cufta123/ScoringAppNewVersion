/**
 * The backup files saved for an event (migration 13): recorded when the
 * main process writes one, read for the "Undo and history" dialog.
 */
import fs from 'fs';
import path from 'path';
import { db } from '../database/DBManager';
import type { BackupFileEntry } from '../../shared/backupFiles';

/** The newest few are shown; older rows stay but are not listed. */
const SHOWN_BACKUP_FILES = 5;

export function recordBackupFile(eventId: number, filePath: string) {
  db.prepare('INSERT INTO BackupFiles (event_id, file_path) VALUES (?, ?)').run(
    eventId,
    filePath,
  );
}

export function listBackupFiles(eventId: number): BackupFileEntry[] {
  const rows = db
    .prepare(
      `SELECT file_path, saved_at FROM BackupFiles
       WHERE event_id = ? ORDER BY backup_id DESC LIMIT ?`,
    )
    .all(eventId, SHOWN_BACKUP_FILES) as {
    file_path: string;
    saved_at: string;
  }[];
  return rows.map((row) => ({
    fileName: path.basename(row.file_path),
    filePath: row.file_path,
    savedAt: row.saved_at,
    exists: fs.existsSync(row.file_path),
  }));
}

/** Where the last backup was saved, if that folder is there now. */
export function lastBackupFolder(): string | null {
  const last = db
    .prepare(
      'SELECT file_path FROM BackupFiles ORDER BY backup_id DESC LIMIT 1',
    )
    .get() as { file_path: string } | undefined;
  const folder = last ? path.dirname(last.file_path) : null;
  return folder && fs.existsSync(folder) ? folder : null;
}

/** An event's list goes with it (foreign keys, no cascade). */
export function deleteBackupFiles(eventId: number) {
  db.prepare('DELETE FROM BackupFiles WHERE event_id = ?').run(eventId);
}
