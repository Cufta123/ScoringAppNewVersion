import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { queries } from '../api/queries';
import type { HistoryAction } from '../../shared/history/describe';
import type { EventBoatRow } from '../types';
import { fill, openDialog } from './screen';
import {
  type PracticeNow,
  type TutorialPage,
  type TutorialStep,
} from './steps';

const NO_ENTRIES: EventBoatRow[] = [];
const NO_HISTORY: HistoryAction[] = [];
const LOOK_EVERY_MS = 200;
/** Slow enough to be seen: a box being filled, and a button being pressed. */
const FILL_MS = 350;
const PRESS_MS = 900;
/** "Do it for me" gives up after so many presses, and goes on. */
const MOST_ACTS = 16;

const wait = (ms: number) =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

const pageOf = (pathname: string): TutorialPage | null => {
  const [, first, , screen] = pathname.split('/');
  if (first !== 'event') return null;
  if (screen === 'heat-race') return 'scoring';
  return screen === 'leaderboard' ? 'leaderboard' : 'entries';
};

/** What is to be pressed or filled in next. */
const nextAct = (step: TutorialStep, now: PracticeNow) => {
  // eslint-disable-next-line no-restricted-syntax -- the first one is enough
  for (const act of step.acts ?? []) {
    const element = act.find(now);
    if (element) return { element, value: act.value?.(now) };
  }
  return null;
};

const litBy = (step: TutorialStep, now: PracticeNow): HTMLElement | null => {
  const dialog = openDialog();
  // Nothing is lit that an open dialog covers: it cannot be pressed.
  const inReach = (element?: HTMLElement | null) =>
    element && (!dialog || dialog.contains(element)) ? element : null;
  return inReach(step.light?.()) ?? inReach(nextAct(step, now)?.element);
};

/**
 * Where the tutorial is: the step on show, what it lights, and whether it has
 * been done. The practice says what was done (its history) and the screen what
 * is open; both are looked at a few times a second, because a dialog opens and
 * a box is filled without telling anyone.
 */
export default function usePractice(eventId: number, steps: TutorialStep[]) {
  const { pathname } = useLocation();
  const page = pageOf(pathname);
  const events = useQuery(queries.events()).data;
  const entries = useQuery(queries.entries(eventId)).data;
  const heats = useQuery(queries.heats(eventId)).data;
  const status = useQuery(queries.eventStatus(eventId)).data ?? null;
  const history = useQuery(queries.history(eventId)).data ?? NO_HISTORY;

  const [startedWith, setStartedWith] = useState<ReadonlySet<number> | null>(
    null,
  );
  if (!startedWith && entries) {
    setStartedWith(new Set(entries.map((boat) => boat.boat_id)));
  }

  const now: PracticeNow = {
    page,
    entries: entries ?? NO_ENTRIES,
    hasHeats: (heats?.length ?? 0) > 0,
    status,
    startedWith: startedWith ?? new Set(),
  };

  /** The step on show, and the one the user has got to. */
  const [at, setAt] = useState({ shown: 0, reached: 0 });
  const step = steps[at.shown];
  const isOld = at.shown < at.reached;
  const [lit, setLit] = useState<HTMLElement | null>(null);

  const newest = Math.max(0, ...history.map((one) => one.action_id ?? 0));
  /** The history as it was when the step came up. */
  const since = useRef({ step: -1, action: 0 });
  if (since.current.step !== at.reached) {
    since.current = { step: at.reached, action: newest };
  }

  /**
   * On from this step, once: on a slow computer it is seen to be done more than
   * once before the next step is drawn, and steps were left out.
   */
  const next = () =>
    setAt((was) => {
      if (was.shown !== at.shown) return was;
      const to = Math.min(was.shown + 1, steps.length - 1);
      return { shown: to, reached: Math.max(was.reached, to) };
    });
  const back = () =>
    setAt(({ shown, reached }) => ({ shown: Math.max(0, shown - 1), reached }));

  const isDone =
    !isOld &&
    history.some(
      ({ action_id, channel }) =>
        (action_id ?? 0) > since.current.action &&
        step.deeds?.includes(channel ?? ''),
    );

  // The interval always sees what was drawn last.
  const look = () => {
    if (isOld) {
      setLit(null);
    } else if (isDone || step.isDone?.(now)) {
      next();
    } else {
      setLit(litBy(step, now));
    }
  };
  const latest = useRef({ look, next, step, now, shown: at.shown });
  latest.current = { look, next, step, now, shown: at.shown };
  useEffect(() => {
    latest.current.look();
    const timer = setInterval(() => latest.current.look(), LOOK_EVERY_MS);
    return () => clearInterval(timer);
  }, [at.shown, isDone, page]);

  const [helping, setHelping] = useState(false);
  const gone = useRef(false);
  useEffect(() => {
    gone.current = false;
    return () => {
      gone.current = true;
    };
  }, []);

  /** Do the step for the user, at a pace that can be followed. */
  const doItForMe = async () => {
    if (helping) return;
    setHelping(true);
    const { shown } = latest.current;
    const isOver = () => gone.current || latest.current.shown !== shown;
    for (let i = 0; i < MOST_ACTS && !isOver(); i += 1) {
      const act = nextAct(latest.current.step, latest.current.now);
      if (act?.value !== undefined) fill(act.element, act.value);
      else act?.element.click();
      await wait(act?.value !== undefined ? FILL_MS : PRESS_MS);
    }
    if (gone.current) return;
    // Nobody is left standing in a step that cannot be done any more.
    if (!isOver()) latest.current.next();
    setHelping(false);
  };

  const event = events?.find((one) => one.event_id === eventId);
  return {
    now,
    step,
    number: at.shown + 1,
    /** What was just done, until the next thing is. */
    justDone: isOld ? undefined : steps[at.shown - 1]?.done,
    isOld,
    lit,
    helping,
    doItForMe,
    next,
    back,
    eventName: event?.event_name,
    wasDeleted: events !== undefined && !event,
    /** The step is done on another page than the one that is open. */
    isAway: !isOld && step.page !== undefined && step.page !== page,
  };
}
