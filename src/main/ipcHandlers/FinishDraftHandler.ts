/** Finish orders typed in but not submitted (functions/finishDrafts.ts). */
import path from 'path';
import handle from './handle';
import { dbPath } from '../database/DBManager';
import { isPractice } from '../database/practice';
import createFinishDrafts, {
  type FinishDrafts,
} from '../functions/finishDrafts';

let drafts: FinishDrafts | null = null;
const practiceDrafts = createFinishDrafts(null);

/** Made when first asked for: the database is open by then. */
export default function finishDrafts(): FinishDrafts {
  if (isPractice()) return practiceDrafts;
  drafts ??= createFinishDrafts(
    path.join(path.dirname(dbPath), 'finish-drafts.json'),
  );
  return drafts;
}

handle('readFinishDraft', (_event, eventId, race) =>
  finishDrafts().read(Number(eventId), race),
);

handle('keepFinishDraft', (_event, eventId, race, draft) =>
  finishDrafts().keep(Number(eventId), race, draft),
);
