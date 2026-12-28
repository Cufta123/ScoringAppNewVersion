import { emptyFinishEntry } from './finishEntry';
import type { FinishEntryState } from './finishEntry';

/** An entry as it was on one side of a step, and what the step did. */
interface Step {
  entry: FinishEntryState;
  /** "sail 12 removed". */
  label: string;
}

/**
 * The finish order being entered, with every step that led to it: a wrong
 * click is taken back without knowing how it is put right by hand. (A race
 * that was submitted is taken back in the event's history.)
 */
export interface EntrySteps {
  entry: FinishEntryState;
  /** The steps to take back, the latest last. */
  past: Step[];
  /** The steps taken back, the latest last. */
  undone: Step[];
}

export type StepAction =
  | {
      kind: 'edit';
      edit: (entry: FinishEntryState) => FinishEntryState;
      label: string | ((entry: FinishEntryState) => string);
    }
  | { kind: 'undo' }
  | { kind: 'redo' }
  /** Another order on the screen, which nothing here led to. */
  | { kind: 'open'; entry: FinishEntryState };

export const noSteps = (): EntrySteps => ({
  entry: emptyFinishEntry(),
  past: [],
  undone: [],
});

/** All the scorer sees of an entry. */
const shown = ({ boatNumbers, penalties, ties }: FinishEntryState): string =>
  JSON.stringify([
    boatNumbers.map(String),
    Object.entries(penalties).sort(([a], [b]) => a.localeCompare(b)),
    [...ties].sort(),
  ]);

export function applyStep(steps: EntrySteps, action: StepAction): EntrySteps {
  const { entry, past, undone } = steps;
  if (action.kind === 'open') return { ...noSteps(), entry: action.entry };
  if (action.kind === 'undo') {
    const last = past.at(-1);
    if (!last) return steps;
    return {
      entry: last.entry,
      past: past.slice(0, -1),
      undone: [...undone, { entry, label: last.label }],
    };
  }
  if (action.kind === 'redo') {
    const next = undone.at(-1);
    if (!next) return steps;
    return {
      entry: next.entry,
      past: [...past, { entry, label: next.label }],
      undone: undone.slice(0, -1),
    };
  }
  const after = action.edit(entry);
  if (after === entry) return steps;
  // Nothing to see, so nothing to take back: a step that did nothing would
  // make the undo button seem broken.
  if (shown(after) === shown(entry)) return { ...steps, entry: after };
  const { label } = action;
  return {
    entry: after,
    past: [
      ...past,
      { entry, label: typeof label === 'string' ? label : label(entry) },
    ],
    undone: [],
  };
}
