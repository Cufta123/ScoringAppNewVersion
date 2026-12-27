import {
  actionTitle,
  type HistoryAction,
  type HistoryChange,
} from '../shared/history/describe';
import { START_OF_HISTORY, timeline } from '../shared/history/restore';

let changeId = 0;
const change = (
  table_name: string,
  op: HistoryChange['op'],
  row: Record<string, unknown>,
  context: Record<string, unknown> = {},
): HistoryChange => {
  changeId += 1;
  return {
    change_id: changeId,
    table_name,
    op,
    row_key: String(changeId),
    old_row: op === 'insert' ? null : row,
    new_row: op === 'delete' ? null : row,
    context,
  };
};

const did = (
  action_id: number,
  extra: Partial<HistoryAction> = {},
): HistoryAction => ({
  action_id,
  channel: 'submitHeatRaceScoresAtomic',
  at: '2026-05-02T12:00:00.000Z',
  changes: [change('Races', 'insert', { race_number: 1 })],
  ...extra,
});
const created = did(1, {
  channel: 'insertEvent',
  changes: [change('Events', 'insert', { event_name: 'Kup' })],
});
const back = (action_id: number, to: number) =>
  did(action_id, {
    channel: 'restoreEventToHistoryPoint',
    restores_to_action_id: to,
  });
/** Oldest first, as told; the history is read newest first. */
const line = (...actions: HistoryAction[]) => timeline(actions.reverse());
const shown = (result: ReturnType<typeof timeline>) =>
  result.rows.map((row) =>
    row.kind === 'wentBack'
      ? `-> ${row.to}`
      : `${row.action.action_id}${row.takenBack ? ' gone' : ''}`,
  );

describe('where the event stands in its history', () => {
  it('is after the newest change, with one before it', () => {
    const result = line(created, did(2), did(3));
    expect(result).toMatchObject({ at: 3, before: 2, cameFrom: null });
    expect(shown(result)).toEqual(['3', '2', '1']);
  });

  it('has nothing to undo once it is only created, or at the start', () => {
    expect(line(created)).toMatchObject({ at: 1, before: null });
    expect(line(did(1))).toMatchObject({ at: 1, before: START_OF_HISTORY });
    expect(line(did(1), back(2, START_OF_HISTORY))).toMatchObject({
      at: START_OF_HISTORY,
      before: null,
      cameFrom: 1,
    });
    expect(line()).toMatchObject({ rows: [], before: null, cameFrom: null });
  });

  it('steps back change by change, and returns in one step', () => {
    const steps = [created, did(2), did(3), did(4), back(5, 3), back(6, 2)];
    const result = line(...steps);
    expect(result).toMatchObject({ at: 2, before: 1, cameFrom: 4 });
    expect(shown(result)).toEqual(['4 gone', '3 gone', '2', '1']);
    expect(line(...steps, back(7, 4))).toMatchObject({
      at: 4,
      before: 3,
      cameFrom: null,
    });
  });

  it('says where it went back, once something was done after it', () => {
    const result = line(created, did(2), did(3), back(4, 2), did(5));
    expect(shown(result)).toEqual(['5', '-> 2', '3 gone', '2', '1']);
    // Undoing 5 is going to where it was done: after 2, not after 3.
    expect(result).toMatchObject({ at: 5, before: 2, cameFrom: null });
    // There and back again is nothing worth a line.
    expect(
      shown(line(created, did(2), did(3), back(4, 2), back(5, 3), did(6))),
    ).toEqual(['6', '3', '2', '1']);
  });

  it('never stops at an action nobody can see', () => {
    const hidden = did(3, {
      changes: [change('RaceAssignmentSnapshots', 'insert', { race_id: 1 })],
    });
    const result = line(created, did(2), hidden);
    expect(result).toMatchObject({ at: 2, before: 1, cameFrom: null });
    expect(shown(result)).toEqual(['2', '1']);
  });

  it('does not offer to undo what the app would do again', () => {
    expect(
      line(created, did(2), did(3, { channel: 'convertEventLog' })),
    ).toMatchObject({ at: 3, before: null });
  });
});

describe('what an action is called', () => {
  const title = (channel: string, ...changes: HistoryChange[]) =>
    actionTitle(did(1, { channel, changes }));
  const inHeat = (heat_name: string, heat_type = 'Qualifying') => ({
    heat_name,
    heat_type,
  });

  it('names the heat, the round or the boat', () => {
    const race = (n: number) => ({ race_number: n });
    expect(
      title(
        'submitHeatRaceScoresAtomic',
        change('Races', 'insert', race(1), inHeat('Heat B4')),
      ),
    ).toBe('Heat B4 scored');
    expect(
      title(
        'submitHeatRaceScoresAtomic',
        change('Races', 'insert', race(1), inHeat('Heat Gold', 'Final')),
      ),
    ).toBe('Heat Gold, race 1 scored');
    expect(
      title(
        'undoLastScoredRaceForHeat',
        change('Races', 'delete', race(1), inHeat('Heat B4')),
      ),
    ).toBe('Heat B4: scores removed');
    expect(
      title(
        'createNewHeatsBasedOnLeaderboard',
        change('Heats', 'insert', { heat_name: 'Heat A3' }),
        change('Heats', 'insert', { heat_name: 'Heat B3' }),
      ),
    ).toBe('Round 3 heats created');
    expect(
      title(
        'transferBoatBetweenHeats',
        change('Heat_Boat', 'delete', {}, { sail: 'CRO 1', heat_name: 'A' }),
        change('Heat_Boat', 'insert', {}, { sail: 'CRO 1', heat_name: 'B' }),
      ),
    ).toBe('CRO 1 moved to B');
    expect(
      title(
        'associateBoatWithEvent',
        ...['CRO 1', 'CRO 2', 'CRO 3', 'CRO 4'].map((sail) =>
          change('Boat_Event', 'insert', {}, { sail }),
        ),
      ),
    ).toBe('CRO 1, CRO 2 and 2 more entered');
    expect(
      title(
        'saveLeaderboardRaceResultsAtomic',
        change(
          'Scores',
          'update',
          {},
          { ...inHeat('Heat A1'), race_number: 1 },
        ),
      ),
    ).toBe('Results corrected: Heat A1');
  });

  it('falls back to the plain label, and names what an undo undid', () => {
    expect(title('updateEvent')).toBe('Event settings changed');
    expect(title('submitHeatRaceScoresAtomic')).toBe('Race scored');
    const target = did(1, {
      channel: 'updateSailor',
      changes: [change('Sailors', 'update', {}, { sail: 'ITA 3' })],
    });
    const undo = did(2, {
      channel: 'revertHistoryAction',
      reverts_action_id: 1,
      reverts_channel: 'updateSailor',
    });
    expect(actionTitle(undo, target)).toBe('Undid “ITA 3: details changed”');
    expect(actionTitle(undo)).toBe('Undid “Sailor or boat details changed”');
  });
});
