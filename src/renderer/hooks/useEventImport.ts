import { heatRaceDB } from '../api/db';
import { useWrite } from '../api/writes';
import { formatDayAndTime } from '../utils/formatDate';
import {
  confirmChoice,
  reportError,
  reportSuccess,
} from '../utils/userFeedback';
import useExclusiveAction from './useExclusiveAction';
import type { BackupCopy } from '../../shared/rows';

const saved = ({ fileName, savedAt }: BackupCopy) =>
  `“${fileName}”, saved ${formatDayAndTime(savedAt)}`;

/** Which of two copies of an event to open; null: neither. */
async function askWhich(
  chosen: BackupCopy,
  newest: BackupCopy,
): Promise<BackupCopy | null> {
  const choice = await confirmChoice(
    `You chose ${saved(chosen)}.\n\nThe same folder has a newer copy of this event: ${saved(newest)}.`,
    'There is a newer copy of this event',
    {
      confirmLabel: 'Open the newer copy',
      extraLabel: 'Open the one I chose',
      extraClassName: 'btn-outline',
    },
  );
  if (choice === 'cancel') return null;
  return choice === 'confirm' ? newest : chosen;
}

/**
 * "Import from backup…": a backup file as a new event, from another computer
 * or of an event that was deleted for good after "Back up, then delete".
 */
export default function useEventImport() {
  // It brings its own sailors and boats too, so everything is read again.
  const importFromFile = useWrite(
    (file?: string) => heatRaceDB.importEventSnapshotFromFile(file),
    'everything',
  );
  const { busy, runExclusive } = useExclusiveAction();
  const importEvent = () =>
    runExclusive(async () => {
      try {
        let result = await importFromFile();
        if (result?.status === 'askWhich') {
          const copy = await askWhich(result.chosen, result.newest);
          if (!copy) return;
          result = await importFromFile(copy.file);
        }
        if (result?.status !== 'imported') return;
        reportSuccess(
          'Event imported',
          `"${result.eventName}" was added from the backup file, with its sailors, heats and results. ${
            // Back on the first computer: easy to go on in the wrong one.
            result.nameTaken
              ? `This computer already had "${result.nameTaken}". That one was not changed, and they are two separate events now: open the right one before you score. `
              : ''
          }${
            result.withHistory
              ? 'Its history came too: Undo / History works as before.'
              : 'The file has no history, so what was done before cannot be undone here.'
          }`,
        );
      } catch (error) {
        reportError('Could not import the event.', error);
      }
    });
  return { importEvent, importing: busy };
}
