/** Finish orders typed in but not submitted (functions/finishDrafts.ts). */
import path from 'path';
import handle from './handle';
import { dbPath } from '../database/DBManager';
import createFinishDrafts, {
  type FinishDrafts,
} from '../functions/finishDrafts';

let drafts: FinishDrafts | null = null;

/** Made when first asked for: the database is open by then. */
export default function finishDrafts(): FinishDrafts {
  drafts ??= createFinishDrafts(
    path.join(path.dirname(dbPath), 'finish-drafts.json'),
  );
  return drafts;
}

handle('readFinishDraft', (_event, eventId, heatId) =>
  finishDrafts().read(Number(eventId), Number(heatId)),
);

handle('keepFinishDraft', (_event, eventId, heatId, draft) =>
  finishDrafts().keep(Number(eventId), Number(heatId), draft),
);
