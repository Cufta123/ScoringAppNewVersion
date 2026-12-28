/**
 * A boat entered after a race has been scored. The entry is not written
 * until the race office has said where she sails and what she scores in the
 * races she missed: the main process answers with the question (worked out
 * by regatta-core, `lateEntryPlan`), and the screen sends the choice back
 * with the same entry.
 */
import type { MissedRaces } from 'regatta-core';

/** A heat of the round being sailed that she can still join. */
export interface LateEntryHeat {
  heat_id: number;
  heat_name: string;
  /** Boats in it now. */
  boats: number;
  /** The race she would sail first in it. */
  nextRace: number;
  /** What DNF, DNC… score once she is in it (SHRS 5.2). */
  noPlacePoints: number;
}

export interface LateEntryQuestion {
  /** None: she sails from the next round, which puts her in a heat. */
  heats: LateEntryHeat[];
  /** The smallest heat (SHRS 2.2). */
  suggested: number | null;
  /** Races sailed without her: Q1 up to this one. */
  missedRaces: number;
  /** What DNF, DNC… score now. */
  noPlacePoints: number;
  /** The round being sailed, when it has several heats; null: one fleet. */
  round: number | null;
  /** No room in the next round either: she sails in the Final Series only. */
  noRoom: boolean;
}

/** The race office's answer. */
export interface LateEntryChoice {
  /** One of the question's heats; null: none now. */
  heatId: number | null;
  missed: MissedRaces;
}

/** Whether boats can be entered, and which can still be removed. */
export interface EntryStatus {
  /** A race of the event has been scored. */
  racingStarted: boolean;
  /** Why no more boats can be entered; null: they can. */
  closed: string | null;
  /** The boats that have raced: they stay in the results. */
  sailed: number[];
}
