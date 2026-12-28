/**
 * Entering a boat after a race has been scored (see shared/lateEntry.ts):
 * the question for the screen, and the decisions its answer makes.
 * regatta-core works both out; here its heats get the app's ids and names.
 */
import {
  hasSailed,
  lateEntryDecisions,
  lateEntryPlan,
  type Boat,
  type Decision,
  type EventState,
} from 'regatta-core';
import type {
  EntryStatus,
  LateEntryChoice,
  LateEntryQuestion,
} from '../../shared/lateEntry';
import { appHeatName, coreHeatId } from './eventLog';
import { heatIdsByName, requireHeat } from './heatQueries';
import { currentEvent } from './libraryWrite';

/**
 * What must be asked before a boat is entered; null while no race is scored.
 * Throws, in words for the race officer, when no boat can be entered.
 */
export function lateEntryQuestion(eventId: number): LateEntryQuestion | null {
  const { state } = currentEvent(eventId);
  const plan = lateEntryPlan(state);
  if (!plan) return null;
  if (plan.refused) throw new Error(plan.refused);
  const ids = heatIdsByName(eventId);
  const named = (id: string) => appHeatName({ id, series: 'qualifying' });
  return {
    heats: plan.heats.map(({ heat, ...rest }) => ({
      heat_id: ids.get(named(heat))!,
      heat_name: named(heat),
      ...rest,
    })),
    suggested: plan.suggested === null ? null : ids.get(named(plan.suggested))!,
    missedRaces: plan.missed.length,
    noPlacePoints: plan.noPlacePoints,
    noRoom: plan.noRoom,
    round:
      state.rounds[state.rounds.length - 1].length > 1
        ? state.rounds.length
        : null,
  };
}

/** The decisions that enter `boat` as the race office chose. */
export function enterLate(
  eventId: number,
  state: EventState,
  boat: Boat,
  choice: LateEntryChoice,
): Decision[] {
  const plan = lateEntryPlan(state);
  // Nothing is scored (any more): she is simply entered.
  if (!plan) return [{ type: 'boatEntered', boat }];
  if (plan.refused) throw new Error(plan.refused);
  let heat: string | null = null;
  if (choice.heatId !== null) {
    const row = requireHeat(choice.heatId);
    heat = coreHeatId(row.heat_name);
    if (
      Number(row.event_id) !== eventId ||
      !plan.heats.some((open) => open.heat === heat)
    ) {
      throw new Error(
        `${row.heat_name} has raced or is full in the meantime, so the boat was not entered. Add her again and choose another heat.`,
      );
    }
  }
  return lateEntryDecisions(state, boat, { heat, missed: choice.missed });
}

/** What the Entries page may offer now. */
export function readEntryStatus(eventId: number): EntryStatus {
  const { state } = currentEvent(eventId);
  const plan = lateEntryPlan(state);
  return {
    racingStarted: plan !== null,
    closed: plan?.refused ?? null,
    sailed: state.boats
      .filter((boat) => hasSailed(state, boat.id))
      .map((boat) => Number(boat.id)),
  };
}
