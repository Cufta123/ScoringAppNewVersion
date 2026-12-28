import { applyStep, noSteps } from '../renderer/utils/entrySteps';
import type { EntrySteps } from '../renderer/utils/entrySteps';
import {
  addFinishers,
  emptyFinishEntry,
  moveFinisher,
  removeFinisher,
  setBoatPenalty,
  setPenaltyForRest,
  toggleTie,
} from '../renderer/utils/finishEntry';
import type { FinishEntryState } from '../renderer/utils/finishEntry';

const HEAT = ['11', '12', '13', '14', '15', '16'];

const edit = (
  steps: EntrySteps,
  label: string,
  change: (entry: FinishEntryState) => FinishEntryState,
) => applyStep(steps, { kind: 'edit', label, edit: change });
const add = (steps: EntrySteps, ...sails: string[]) =>
  edit(steps, `${sails} added`, (e) => addFinishers(e, HEAT, sails));

describe('the steps of a finish order being entered', () => {
  it('takes back a boat removed by mistake, with her tie and her penalty', () => {
    let steps = add(noSteps(), '11', '12', '13');
    steps = edit(steps, 'tie', (e) => toggleTie(e, '12', 1));
    steps = edit(steps, 'ZFP', (e) => setBoatPenalty(e, '12', 'ZFP'));
    const before = steps.entry;
    steps = edit(steps, 'sail 12 removed', (e) => removeFinisher(e, 1));
    expect(steps.past.at(-1)?.label).toBe('sail 12 removed');
    steps = applyStep(steps, { kind: 'undo' });
    expect(steps.entry).toEqual(before);
    expect(steps.undone.at(-1)?.label).toBe('sail 12 removed');
  });

  it('has no step for a click that changed nothing', () => {
    const steps = add(noSteps(), '11', '12');
    expect(add(steps, '11').past).toHaveLength(1);
    expect(
      edit(steps, 'moved', (e) => moveFinisher(e, 0, 0)).past,
    ).toHaveLength(1);
    expect(applyStep(noSteps(), { kind: 'undo' })).toEqual(noSteps());
    expect(applyStep(steps, { kind: 'redo' })).toBe(steps);
  });

  it('forgets what was undone once something else is entered', () => {
    let steps = add(add(noSteps(), '11'), '12');
    steps = add(applyStep(steps, { kind: 'undo' }), '13');
    expect(steps.undone).toEqual([]);
    expect(steps.entry.boatNumbers).toEqual(['11', '13']);
  });

  it('an order brought back from before is the start, not a step', () => {
    const { entry } = add(noSteps(), '14', '15');
    const steps = applyStep(add(noSteps(), '11'), { kind: 'open', entry });
    expect(steps).toEqual({ entry, past: [], undone: [] });
  });

  it('goes back to every point and forward again, whatever was entered', () => {
    let seed = 7;
    const random = (below: number) => {
      seed = (seed * 48271) % 2147483647;
      return seed % below;
    };
    const boat = () => HEAT[random(HEAT.length)];
    const code = () => ['', 'DNF', 'ZFP', 'DNS', 'DSQ'][random(5)];
    for (let round = 0; round < 200; round += 1) {
      let steps = noSteps();
      const seen = [steps.entry];
      for (let n = 0; n < 25; n += 1) {
        const [sail, penalty] = [boat(), code()];
        const at = random(Math.max(1, steps.entry.boatNumbers.length));
        const to = random(Math.max(1, steps.entry.boatNumbers.length));
        const changes = [
          (e: FinishEntryState) => addFinishers(e, HEAT, [sail]),
          (e: FinishEntryState) => removeFinisher(e, at),
          (e: FinishEntryState) => moveFinisher(e, at, to),
          (e: FinishEntryState) => setBoatPenalty(e, sail, penalty),
          (e: FinishEntryState) => setPenaltyForRest(e, [sail], 'DNC'),
          (e: FinishEntryState) =>
            at > 0 ? toggleTie(e, e.boatNumbers[at], at) : e,
          () => emptyFinishEntry(),
        ];
        const change = changes[random(20) === 0 ? 6 : random(6)];
        const count = steps.past.length;
        steps = edit(steps, 'step', change);
        // A change nobody can see belongs to the step before it.
        if (steps.past.length === count) seen[seen.length - 1] = steps.entry;
        else seen.push(steps.entry);
      }
      const end = steps;
      for (let n = seen.length - 1; n >= 0; n -= 1) {
        expect(steps.entry).toEqual(seen[n]);
        if (n > 0) steps = applyStep(steps, { kind: 'undo' });
      }
      expect(steps.past).toEqual([]);
      while (steps.undone.length > 0) {
        steps = applyStep(steps, { kind: 'redo' });
      }
      expect(steps.entry).toEqual(end.entry);
    }
  });
});
