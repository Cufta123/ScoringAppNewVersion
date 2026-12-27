/** Finish orders typed in but not submitted (functions/finishDrafts.ts). */
import path from 'path';
import handle from './handle';
import { dbPath } from '../database/DBManager';
import createFinishDrafts, {
  type FinishDrafts,
} from '../functions/finishDrafts';

let drafts: FinishDrafts | null = null;
const kept = (): FinishDrafts => {
  drafts ??= createFinishDrafts(
    path.join(path.dirname(dbPath), 'finish-drafts.json'),
  );
  return drafts;
};

handle('readFinishDraft', (_event, eventId, heatId) =>
  kept().read(Number(eventId), Number(heatId)),
);

handle('keepFinishDraft', (_event, eventId, heatId, draft) =>
  kept().keep(Number(eventId), Number(heatId), draft),
);
