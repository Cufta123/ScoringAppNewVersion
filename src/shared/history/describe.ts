/**
 * Turns change-journal rows into sentences a race officer can read
 * ("CRO 12, Heat A1 race 1: 4 → DNF (16 points)"). Pure, so a future viewer
 * can show the same history.
 */
import { scoringAbbreviation } from 'regatta-core';
import { toDiscardProfile } from '../discardProfile';
import plural from '../plural';

export type JournalRow = Record<string, unknown>;

export interface HistoryChange {
  change_id: number;
  table_name: string;
  op: 'insert' | 'update' | 'delete';
  row_key: string;
  old_row: JournalRow | null;
  new_row: JournalRow | null;
  /** Labels as they were when the change was made (sail, heat, race). */
  context: Record<string, unknown>;
}

export interface HistoryAction {
  /** null for changes made outside a user action. */
  action_id: number | null;
  channel: string | null;
  /** ISO time (UTC) the action finished. */
  at: string;
  changes: HistoryChange[];
  /** Set when this action undid an earlier one from the history. */
  reverts_action_id?: number | null;
  /** What the undone action was. */
  reverts_channel?: string | null;
  /** Set when this action took the event back to right after another one. */
  restores_to_action_id?: number | null;
}

/**
 * What a user action was, by the IPC channel that made it. Some channels below
 * (insertHeat, deleteHeatsByEvent, insertRace, insertScore, updateScore,
 * updateRaceResult, deleteScore, undoLastScoredRace, updateEventLeaderboard,
 * updateFinalLeaderboard) no longer exist, but existing databases hold
 * ChangeActions rows recorded under them, so they stay described.
 */
const ACTION_LABELS: Record<string, string> = {
  insertEvent: 'Event created',
  convertEventLog: 'Moved to the new scoring',
  unfinishedCall: 'Change saved just before the app last stopped',
  updateEvent: 'Event settings changed',
  associateBoatWithEvent: 'Boat entered',
  enterSailorInEvent: 'Boat entered',
  importSailors: 'Boats imported from a file',
  updateSailor: 'Sailor or boat details changed',
  restoreDeletedEvent: 'Event brought back after it was deleted',
  importEventSnapshotFromFile: 'Event imported from a backup file',
  removeBoatFromEvent: 'Boat removed from the event',
  createInitialHeatsAtomic: 'Heats created',
  recreateInitialHeatsAtomic: 'Heats recreated',
  insertHeat: 'Heat added',
  insertHeatBoat: 'Boat added to a heat',
  deleteHeatsByEvent: 'Heats deleted',
  insertRace: 'Race added',
  submitHeatRaceScoresAtomic: 'Race scored',
  insertScore: 'Score added',
  updateScore: 'Score changed',
  updateRaceResult: 'Result changed',
  saveLeaderboardRaceResultsAtomic: 'Results edited on the leaderboard',
  transferBoatBetweenHeats: 'Boat moved to another heat',
  startFinalSeriesAtomic: 'Final Series started',
  deleteScore: 'Score deleted',
  createNewHeatsBasedOnLeaderboard: 'Next round heats created',
  undoLastScoredRaceForHeat: 'Last race of a heat undone',
  undoLastScoredRace: 'Last race undone',
  undoLatestHeatRedistribution: 'Heat assignment undone',
  readLeaderboard: 'Missed races scored automatically',
  readFinalLeaderboard: 'Missed races scored automatically',
  updateEventLeaderboard: 'Standings recalculated',
  updateFinalLeaderboard: 'Standings recalculated',
  restoreEventSnapshotFromFile: 'Event restored from a backup file',
  revertHistoryAction: 'Undone from the history',
  restoreEventToHistoryPoint: 'Went back to an earlier point',
};

/** Rows kept for exact undo but not worth a line in the history. */
const HIDDEN_TABLES = ['RaceAssignmentSnapshots'];

/** Whether a change is worth a line in the history. */
export const isShown = (change: HistoryChange): boolean =>
  !HIDDEN_TABLES.includes(change.table_name);

export function actionLabel(channel: string | null): string {
  if (channel == null) return 'Automatic change';
  return ACTION_LABELS[channel] ?? channel;
}

const SCORED_PENALTIES = ['ZFP', 'SCP', 'T1'];

/** "place 4", "place 4 ZFP" or "DNF", then the points: "DNF (9 points)". */
function resultOf(row: JournalRow): string {
  const status = String(row.status ?? 'FINISHED');
  const { position, points } = row;
  // The code as RRS A10 records it (T1: SCP; DGM of older records: DNE).
  const code = scoringAbbreviation(status);
  let result = code;
  if (status === 'FINISHED') result = `place ${position}`;
  else if (SCORED_PENALTIES.includes(status))
    result = `place ${position} ${code}`;
  return `${result} (${plural(Number(points), 'point')})`;
}

const raceLabel = (context: Record<string, unknown>) => {
  const heat = context.heat_name ?? 'a heat that no longer exists';
  return context.race_number != null
    ? `${heat} race ${context.race_number}`
    : String(heat);
};

const sail = (context: Record<string, unknown>, row: JournalRow | null) =>
  String(context.sail ?? `boat ${row?.boat_id ?? '?'}`);

/** Event settings shown by name; anything else by its column name. */
const EVENT_FIELDS: Record<string, string> = {
  event_name: 'Name',
  event_location: 'Location',
  start_date: 'Start date',
  end_date: 'End date',
  shrs_version: 'SHRS version',
  shrs_qualifying_assignment_mode: 'Qualifying heat assignment',
  shrs_discard_profile_qualifying: 'Discards (qualifying)',
  shrs_discard_profile_final: 'Discards (final)',
  shrs_discard_locked_qualifying: 'Qualifying discards locked',
  shrs_discard_locked_final: 'Final discards locked',
  shrs_heat_overflow_policy: 'Final fleets over 20 boats',
};

/** What the choices of the event form are called there. */
const EVENT_CHOICES: Record<string, string> = {
  progressive: 'progressive assignment',
  'pre-assigned': 'pre-assignments',
  'auto-increase': 'add a fleet',
  'confirm-allow-oversize': 'allowed if confirmed',
};

/** SHRS 5.4 as this event has it: "after 4, 10 races", not the stored JSON. */
function discardWords(stored: unknown): string {
  let profile;
  try {
    profile = toDiscardProfile(stored);
  } catch {
    return String(stored); // a list no version of the form allows
  }
  if (profile.kind === 'standard') return 'standard';
  if (profile.kind === 'none') return 'never';
  if (profile.kind === 'thresholds') {
    return `one more after ${profile.at.join(', ')} races`;
  }
  return `after ${profile.first} and ${profile.second} races, then every ${profile.every}`;
}

/** An event setting as the event form shows it. */
function eventValue(key: string, value: unknown): string {
  if (key.startsWith('shrs_discard_locked_'))
    return Number(value) ? 'yes' : 'no';
  if (key.startsWith('shrs_discard_profile_')) return discardWords(value);
  const text = String(value ?? '');
  const day = /_date$/.test(key) && /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  if (day) return `${day[3]}.${day[2]}.${day[1]}`;
  return EVENT_CHOICES[text] ?? (text || '(none)');
}

/** Sailor and boat details by name; the ids behind them are not shown. */
const DETAIL_FIELDS: Record<string, Record<string, string>> = {
  Boats: {
    country: 'Country',
    sail_number: 'Sail number',
    model: 'Boat model',
    sailor: 'Sailor',
  },
  Sailors: {
    name: 'First name',
    surname: 'Surname',
    birthday: 'Birthday',
    club: 'Club',
    category: 'Subgroup',
  },
};

function changedFields(change: HistoryChange): string[] {
  const before = change.old_row ?? {};
  const after = change.new_row ?? {};
  return Object.keys(after).filter(
    (key) => JSON.stringify(before[key]) !== JSON.stringify(after[key]),
  );
}

/** One sentence for one journal row. */
export function describeChange(change: HistoryChange): string {
  const { op, context } = change;
  const row = change.new_row ?? change.old_row ?? {};

  switch (change.table_name) {
    case 'Scores': {
      const where = `${sail(context, row)}, ${raceLabel(context)}`;
      if (op === 'insert') return `${where}: ${resultOf(row)}`;
      if (op === 'delete')
        return `${where}: score removed (was ${resultOf(row)})`;
      return `${where}: ${resultOf(change.old_row ?? {})} → ${resultOf(
        change.new_row ?? {},
      )}`;
    }
    case 'Races': {
      const label = `${context.heat_name ?? 'Heat'} race ${row.race_number}`;
      if (op === 'insert') return `${label} added`;
      if (op === 'delete') return `${label} removed`;
      return `${label} changed`;
    }
    case 'Heats': {
      const label = `${row.heat_name} (${row.heat_type})`;
      if (op === 'insert') return `${label} created`;
      if (op === 'delete') return `${label} deleted`;
      return `${change.old_row?.heat_name} renamed to ${change.new_row?.heat_name}`;
    }
    case 'Heat_Boat': {
      const heat = context.heat_name ?? 'a heat';
      return op === 'delete'
        ? `${sail(context, row)} taken out of ${heat}`
        : `${sail(context, row)} put in ${heat}`;
    }
    case 'Boat_Event':
      return op === 'delete'
        ? `${sail(context, row)} removed from the entry list`
        : `${sail(context, row)} entered`;
    case 'Boats':
    case 'Sailors': {
      const names = DETAIL_FIELDS[change.table_name];
      const show = (value: unknown) =>
        value == null || value === '' ? '(none)' : String(value);
      const fields = changedFields(change)
        .filter((key) => key in names)
        .map(
          (key) =>
            `${names[key]}: ${show(change.old_row?.[key])} → ${show(
              change.new_row?.[key],
            )}`,
        );
      return `${sail(context, row)}: ${fields.join('; ') || 'details changed'}`;
    }
    case 'Events': {
      if (op === 'insert') return `Event "${row.event_name}" created`;
      const fields = changedFields(change)
        .map((key) => ({
          name: EVENT_FIELDS[key] ?? key,
          before: eventValue(key, change.old_row?.[key]),
          after: eventValue(key, change.new_row?.[key]),
        }))
        // The same setting stored in another spelling is no change to tell.
        .filter(({ before, after }) => before !== after)
        .map(({ name, before, after }) => `${name}: ${before} → ${after}`);
      return fields.length > 0 ? fields.join('; ') : 'Event changed';
    }
    default:
      return `${change.table_name} ${op} (${change.row_key})`;
  }
}

const sameRow = (a: JournalRow | null, b: JournalRow | null) =>
  JSON.stringify(a) === JSON.stringify(b);

/**
 * The net effect of an action on each row: a row written several times in one
 * action (scoring a race first enters every boat as DNS, then her finish)
 * shows once, from how it was before the action to how it was after. A row
 * the action created and removed again, or changed and changed back, is left
 * out. Rows keep the order in which the action first touched them.
 */
export function netChanges(changes: HistoryChange[]): HistoryChange[] {
  const byRow = new Map<string, HistoryChange>();
  changes.forEach((change) => {
    const id = `${change.table_name}:${change.row_key}`;
    const seen = byRow.get(id);
    if (!seen) {
      byRow.set(id, { ...change });
      return;
    }
    seen.new_row = change.new_row;
    seen.context = { ...seen.context, ...change.context };
    if (seen.old_row == null && seen.new_row == null) {
      byRow.delete(id);
    } else if (seen.old_row == null) {
      seen.op = 'insert';
    } else {
      seen.op = seen.new_row == null ? 'delete' : 'update';
    }
  });
  return [...byRow.values()].filter(
    (change) =>
      change.op !== 'update' || !sameRow(change.old_row, change.new_row),
  );
}

/** An action as a title and one sentence per row it changed. */
export function summarizeAction(action: HistoryAction): {
  label: string;
  lines: string[];
} {
  const label =
    action.reverts_action_id != null
      ? `Undid “${actionLabel(action.reverts_channel ?? null)}”`
      : actionLabel(action.channel);
  return {
    label,
    lines: netChanges(action.changes).filter(isShown).map(describeChange),
  };
}

const several = (names: string[]) =>
  names.length <= 3
    ? names.join(', ')
    : `${names.slice(0, 2).join(', ')} and ${names.length - 2} more`;

/**
 * What one action did, in a few words that tell it from the next one of its
 * kind: "Heat B4 scored", "CRO 12 entered", "Round 4 heats created". The
 * history is a list of these; `summarizeAction` has the details. `target` is
 * the action an undo took back.
 */
export function actionTitle(
  action: HistoryAction,
  target?: HistoryAction | null,
): string {
  if (action.reverts_action_id != null) {
    return `Undid “${target ? actionTitle(target) : actionLabel(action.reverts_channel ?? null)}”`;
  }
  const { channel, changes } = action;
  const label = actionLabel(channel);
  const of = (table: string, op?: HistoryChange['op']) =>
    changes.filter(
      (change) =>
        change.table_name === table && (op === undefined || change.op === op),
    );
  const sails = (table: string, op?: HistoryChange['op']) => [
    ...new Set(
      of(table, op)
        .map((change) => change.context.sail)
        .filter((name) => name != null)
        .map(String),
    ),
  ];
  const raceName = (change: HistoryChange) => {
    const row = change.new_row ?? change.old_row ?? {};
    const number = Number(row.race_number ?? change.context.race_number);
    const heat = change.context.heat_name;
    if (heat == null) return null;
    // A qualifying heat sails one race; a number would only puzzle.
    return number > 1 || change.context.heat_type === 'Final'
      ? `${heat}, race ${number}`
      : String(heat);
  };
  const heatNames = (op: HistoryChange['op']) =>
    of('Heats', op).map((change) =>
      String((change.new_row ?? change.old_row)?.heat_name ?? ''),
    );
  const roundOf = (names: string[]) => names[0]?.match(/(\d+)$/)?.[1];

  switch (channel) {
    case 'submitHeatRaceScoresAtomic': {
      const race = of('Races', 'insert').map(raceName)[0];
      return race ? `${race} scored` : label;
    }
    case 'undoLastScoredRaceForHeat': {
      const race = of('Races', 'delete').map(raceName)[0];
      return race ? `${race}: scores removed` : label;
    }
    case 'saveLeaderboardRaceResultsAtomic': {
      const races = [
        ...new Set(of('Scores').map(raceName).filter(Boolean)),
      ] as string[];
      return races.length > 0 ? `Results corrected: ${several(races)}` : label;
    }
    case 'createNewHeatsBasedOnLeaderboard': {
      const round = roundOf(heatNames('insert'));
      return round ? `Round ${round} heats created` : label;
    }
    case 'undoLatestHeatRedistribution': {
      const round = roundOf(heatNames('delete'));
      return round ? `Round ${round} heats removed` : label;
    }
    case 'createInitialHeatsAtomic':
    case 'recreateInitialHeatsAtomic': {
      const count = heatNames('insert').length;
      if (count === 0) return label;
      return `${label}: ${plural(count, 'heat')}`;
    }
    case 'transferBoatBetweenHeats': {
      const [moved] = of('Heat_Boat', 'insert');
      return moved?.context.sail && moved.context.heat_name
        ? `${moved.context.sail} moved to ${moved.context.heat_name}`
        : label;
    }
    case 'insertHeatBoat': {
      const [added] = of('Heat_Boat', 'insert');
      return added?.context.sail && added.context.heat_name
        ? `${added.context.sail} added to ${added.context.heat_name}`
        : label;
    }
    case 'associateBoatWithEvent':
    case 'enterSailorInEvent': {
      const names = sails('Boat_Event', 'insert');
      if (names.length === 0) return label;
      // Entered after a race: straight into a heat, or DNC so far.
      const heat = of('Heat_Boat', 'insert')[0]?.context.heat_name;
      if (heat != null) return `${several(names)} entered late, in ${heat}`;
      const late = of('Scores', 'insert').length > 0;
      return `${several(names)} entered${late ? ' late' : ''}`;
    }
    case 'importSailors': {
      const count = of('Boat_Event', 'insert').length;
      if (count === 0) return label;
      return `${plural(count, 'boat')} imported from a file`;
    }
    case 'removeBoatFromEvent': {
      const names = sails('Boat_Event', 'delete');
      return names.length > 0
        ? `${several(names)} removed from the event`
        : label;
    }
    case 'updateSailor': {
      const names = [...new Set([...sails('Boats'), ...sails('Sailors')])];
      return names.length > 0 ? `${names[0]}: details changed` : label;
    }
    default:
      return label;
  }
}
