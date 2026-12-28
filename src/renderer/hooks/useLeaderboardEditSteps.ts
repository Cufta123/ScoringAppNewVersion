import { useCallback, useState } from 'react';
import type { LeaderboardEditSession } from './useLeaderboardEditSession';
import type { UserRaceEdit } from '../utils/leaderboardEdit';
import type { OrderSlot } from '../../shared/rows';
import type { LeaderboardEntry, RdgMetaEntry } from '../types';

/** Everything a correction changes, as it was at one moment. */
export interface EditMoment {
  rows: LeaderboardEntry[];
  userEdits: Map<string, UserRaceEdit>;
  leftOrder: Map<string, OrderSlot>;
  rdgMeta: Record<string, RdgMetaEntry>;
}

interface Step {
  moment: EditMoment;
  /** "sail 12 in Q1". */
  label: string;
}

const NONE: { past: Step[]; undone: Step[] } = { past: [], undone: [] };

/**
 * The corrections made since the edit began, so that a wrong one is taken back
 * alone, without Cancel Editing and all the others with it. `onShow` is told
 * the rows to show once a moment is back.
 */
export default function useLeaderboardEditSteps(
  session: LeaderboardEditSession,
  onShow: (moment: EditMoment) => void,
) {
  const {
    editableLeaderboard,
    userEditsRef,
    leftOrderRef,
    rdgMeta,
    setRdgMeta,
    setRdg2Picker,
  } = session;
  const [steps, setSteps] = useState(NONE);

  /** The edit as it is now (the rows are never changed in place). */
  const now = (): EditMoment => ({
    rows: editableLeaderboard,
    userEdits: new Map(userEditsRef.current),
    leftOrder: new Map(leftOrderRef.current),
    rdgMeta,
  });

  const show = (moment: EditMoment) => {
    userEditsRef.current = new Map(moment.userEdits);
    leftOrderRef.current = new Map(moment.leftOrder);
    setRdgMeta(moment.rdgMeta);
    setRdg2Picker(null);
    onShow(moment);
  };

  const undo = () => {
    const last = steps.past.at(-1);
    if (!last) return;
    setSteps({
      past: steps.past.slice(0, -1),
      undone: [...steps.undone, { moment: now(), label: last.label }],
    });
    show(last.moment);
  };

  const redo = () => {
    const next = steps.undone.at(-1);
    if (!next) return;
    setSteps({
      past: [...steps.past, { moment: now(), label: next.label }],
      undone: steps.undone.slice(0, -1),
    });
    show(next.moment);
  };

  /** A correction was made; `moment` is the edit just before it. */
  const record = (moment: EditMoment, label: string) =>
    setSteps(({ past }) => ({
      past: [...past, { moment, label }],
      undone: [],
    }));

  return {
    now,
    record,
    undo,
    redo,
    forget: useCallback(() => setSteps(NONE), []),
    lastStep: steps.past.at(-1)?.label ?? null,
    undoneStep: steps.undone.at(-1)?.label ?? null,
  };
}
