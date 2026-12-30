import {
  startTransition,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { practiceDB } from '../api/db';
import queryKeys from '../api/queryKeys';
import eventPath from '../utils/eventPath';
import { dismissReports, reportError } from '../utils/userFeedback';
import LoadingState from '../components/shared/LoadingState';
import type { LessonId } from '../../shared/ipc';
import LessonDialog from './LessonDialog';
import { LESSONS } from './lessons';
import { SCREEN } from './steps';
import TutorialBar from './TutorialBar';
import WelcomeDialog from './WelcomeDialog';
import { onTutorialRequest, rememberOffered, wasOffered } from './request';
import './Tutorial.css';

type Stage =
  | { is: 'off' }
  /** Between the user's own events and the practice: no page is drawn. */
  | { is: 'changing' }
  | { is: 'on'; eventId: number; lesson: LessonId };

/**
 * The tutorial around the app's pages (`children`). While it runs, the main
 * process works on a practice regatta in memory (main/database/practice.ts),
 * so every page shows it, and works on it, as on a real one.
 */
export default function Tutorial({
  mayOffer,
  children,
}: {
  /** Nothing more important is being said at the start (RecoveredNotice). */
  mayOffer: boolean;
  children: React.ReactNode;
}) {
  const [stage, setStage] = useState<Stage>({ is: 'off' });
  const [offered, setOffered] = useState(wasOffered);
  /** The question which lesson, from the Help menu. */
  const [isAsking, setAsking] = useState(false);
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const isChanging = useRef(false);

  /** Change the data under the app with no page open, and forget the old. */
  const change = useCallback(
    async (to: () => Promise<{ stage: Stage; path: string }>) => {
      if (isChanging.current) return;
      isChanging.current = true;
      setStage({ is: 'changing' });
      dismissReports();
      let next: { stage: Stage; path: string } = {
        stage: { is: 'off' },
        path: '/',
      };
      try {
        next = await to();
      } catch (error) {
        reportError('The tutorial could not be opened.', error);
      }
      // The stick is the same, and its watch goes on.
      const [stick] = queryKeys.usbCopy();
      queryClient.removeQueries({
        predicate: ({ queryKey }) => queryKey[0] !== stick,
      });
      // Drawn together. The router changes its page in a transition, which may
      // come later: the page of the practice that is over was then drawn once
      // more, and asked for an event that is not there.
      startTransition(() => {
        navigate(next.path);
        setStage(next.stage);
      });
      isChanging.current = false;
    },
    [navigate, queryClient],
  );

  const offer = useCallback(() => {
    rememberOffered();
    setOffered(true);
  }, []);
  const start = useCallback(
    (lesson: LessonId) => {
      offer();
      setAsking(false);
      change(async () => {
        const { eventId, eventName } = await practiceDB.startPractice(lesson);
        return {
          stage: { is: 'on', eventId, lesson },
          path: eventPath(eventName, SCREEN[LESSONS[lesson].opens]),
        };
      });
    },
    [change, offer],
  );
  const end = useCallback(
    () =>
      change(async () => {
        await practiceDB.endPractice();
        return { stage: { is: 'off' }, path: '/' };
      }),
    [change],
  );

  useEffect(() => onTutorialRequest(() => setAsking(true)), []);

  if (stage.is === 'changing') return <LoadingState label="One moment…" />;
  return (
    <>
      {children}
      {stage.is === 'on' && (
        <TutorialBar
          key={stage.eventId}
          eventId={stage.eventId}
          lesson={stage.lesson}
          onEnd={end}
          onStart={start}
        />
      )}
      {mayOffer &&
        stage.is === 'off' &&
        !offered &&
        !isAsking &&
        pathname === '/' && (
          <WelcomeDialog onStart={() => start('basics')} onLater={offer} />
        )}
      {isAsking && (
        <LessonDialog onStart={start} onClose={() => setAsking(false)} />
      )}
    </>
  );
}
