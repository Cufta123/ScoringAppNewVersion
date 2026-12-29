import { dialog } from 'electron';
import fs from 'fs';
import path from 'path';
import handle from './handle';
import { say } from '../../shared/i18n';
import { refuseInPractice } from '../functions/practiceEvent';
import reportProblem from '../backgroundProblems';
import {
  lastBackupFolder,
  listBackupFiles,
  recordBackupFile,
} from '../functions/backupFiles';
import {
  buildEventSnapshot,
  importEventSnapshot,
  restoreEventSnapshot,
} from '../functions/eventSnapshot';
import newerCopy from '../functions/newerCopy';
import writeWhole from '../functions/writeWhole';
import type { EventSnapshotInput } from '../../shared/eventSnapshot';

interface PickedFile {
  filePath: string;
  snapshot: EventSnapshotInput;
}

/** A backup file, parsed. */
const readBackupFile = (filePath: string): PickedFile => {
  // Outside the try: a stick that cannot be read says nothing about the file
  // (shared/errors/explainError has the words for it).
  const text = fs.readFileSync(filePath, 'utf-8');
  try {
    return { filePath, snapshot: JSON.parse(text) };
  } catch {
    // A SyntaxError would reach the screen as an "unexpected problem".
    throw new Error(
      'This file is not a whole event backup made by this app, so nothing was changed. Choose another copy, if there is one.',
    );
  }
};

/** The folder of the file last opened here, if it is still there. */
let openedFrom: string | null = null;

/** The backup file the user picks, parsed; null when they cancel. */
const pickBackupFile = async (title: string): Promise<PickedFile | null> => {
  // Electron opens the Downloads folder unless told otherwise; the file is
  // more likely where the last one was, on the stick.
  const folder =
    openedFrom && fs.existsSync(openedFrom) ? openedFrom : lastBackupFolder();
  const openResult = await dialog.showOpenDialog({
    title: say(title),
    ...(folder ? { defaultPath: folder } : {}),
    properties: ['openFile'],
    filters: [{ name: say('JSON files'), extensions: ['json'] }],
  });
  if (openResult.canceled || openResult.filePaths.length === 0) return null;
  openedFrom = path.dirname(openResult.filePaths[0]);
  return readBackupFile(openResult.filePaths[0]);
};

handle('exportEventSnapshotToFile', async (_event, event_id) => {
  const snapshot = buildEventSnapshot(Number(event_id));
  const eventNameSafe = String(
    snapshot.tables.Events?.[0]?.event_name || 'event',
  )
    .replace(/[^a-z0-9_-]/gi, '_')
    .slice(0, 60);

  const saveResult = await dialog.showSaveDialog({
    title: say('Save Event Snapshot'),
    defaultPath: `${eventNameSafe}_snapshot.json`,
    filters: [{ name: say('JSON files'), extensions: ['json'] }],
  });

  if (saveResult.canceled || !saveResult.filePath) {
    return { canceled: true };
  }

  // Often over the last backup, on a USB stick: that one stays until this one
  // is whole.
  await writeWhole(saveResult.filePath, JSON.stringify(snapshot, null, 2));
  try {
    recordBackupFile(Number(event_id), saveResult.filePath);
  } catch (error) {
    // The backup is saved; only the list in "Undo and history" misses it
    // (this computer's disk is full, and the backup went to a stick).
    reportProblem({
      where: 'the list of backup files',
      error,
      title: 'The backup is saved, but it is not on the list of backup files',
      meaning: 'The file itself is whole; remember where you saved it.',
    });
  }

  return {
    success: true,
    filePath: saveResult.filePath,
  };
});

handle('restoreEventSnapshotFromFile', async (_event, event_id) => {
  const picked = await pickBackupFile('Load Event Snapshot');
  if (!picked) return { canceled: true };
  restoreEventSnapshot(Number(event_id), picked.snapshot);
  return { success: true, filePath: picked.filePath };
});

/**
 * A backup file as a new event: from another computer, a problem report's
 * event-snapshot.json, or an event deleted after "Back up, then delete". With
 * a newer copy of the event in the same folder it first asks which to open.
 */
let askedAbout: string[] = [];
handle('importEventSnapshotFromFile', async (_event, file) => {
  refuseInPractice();
  // Only a file the user was just asked about: the window names no others.
  const asked = file !== undefined && askedAbout.includes(file);
  askedAbout = [];
  const picked = asked
    ? readBackupFile(file)
    : await pickBackupFile('Import an event from a backup file');
  if (!picked) return { status: 'canceled' };
  const copies = asked ? null : newerCopy(picked.filePath, picked.snapshot);
  if (copies) {
    askedAbout = [copies.chosen.file, copies.newest.file];
    return { status: 'askWhich', ...copies };
  }
  return { status: 'imported', ...importEventSnapshot(picked.snapshot) };
});

/** The backup files saved for an event, newest first. */
handle('readBackupFiles', async (_event, event_id) =>
  listBackupFiles(Number(event_id)),
);
