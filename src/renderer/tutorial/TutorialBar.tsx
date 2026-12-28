import { useLayoutEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import LanguageChoice from '../components/shared/LanguageChoice';
import GuideText from '../guide/GuideText';
import type { InBoth } from '../guide/inBoth';
import useLanguage from '../hooks/useLanguage';
import { leavePage } from '../utils/backButton';
import eventPath from '../utils/eventPath';
import { confirmAction } from '../utils/userFeedback';
import type { LessonId } from '../../shared/ipc';
import Spotlight from './Spotlight';
import { LESSONS } from './lessons';
import { SCREEN } from './steps';
import usePractice from './usePractice';
import { t } from '../../shared/i18n';

const WORDS: InBoth<{
  name: string;
  step: (n: number, of: number) => string;
  away: string;
  deleted: string;
  endTitle: string;
  endText: string;
}> = {
  en: {
    name: 'Practice',
    step: (n, of) => `Step ${n} of ${of}`,
    away: 'This is another page. [Take me back] opens the one the step is about.',
    deleted: 'The practice regatta was deleted. Start again with a new one?',
    endTitle: 'End the tutorial?',
    endText:
      'The practice regatta is thrown away. Your own events are as they were.\n\nYou can start the tutorial again at any time: Help, then Tutorial.',
  },
  hr: {
    name: 'Vježba',
    step: (n, of) => `Korak ${n} od ${of}`,
    away: 'Ovo je druga stranica. [Take me back] otvara onu na kojoj je korak.',
    deleted: 'Regata za vježbu je obrisana. Želiš li početi ispočetka?',
    endTitle: 'Završiti vježbu?',
    endText:
      'Regata za vježbu se briše. Tvoja natjecanja ostaju kakva jesu.\n\nVježbu možeš ponoviti kad god želiš: Pomoć, pa Vježba.',
  },
};

/** The app above it is that much lower (Tutorial.css, App.css). */
const HEIGHT = '--tutorial-height';

interface TutorialBarProps {
  eventId: number;
  lesson: LessonId;
  onEnd: () => void;
  /** A lesson from its start: this one again, or the next. */
  onStart: (lesson: LessonId) => void;
}

/**
 * The tutorial's own strip along the bottom of the window: what to do now, and
 * a frame around it in the app above. It is always in the same place and never
 * over what it talks about, dialogs included.
 */
export default function TutorialBar({
  eventId,
  lesson,
  onEnd,
  onStart,
}: TutorialBarProps) {
  const language = useLanguage();
  const words = WORDS[language];
  const navigate = useNavigate();
  const barRef = useRef<HTMLElement>(null);
  const { steps } = LESSONS[lesson];
  const practice = usePractice(eventId, steps);
  const { step, isOld, isAway, wasDeleted, helping, justDone } = practice;

  useLayoutEffect(() => {
    const bar = barRef.current;
    if (!bar) return undefined;
    const { style } = document.documentElement;
    const measure = () => style.setProperty(HEIGHT, `${bar.offsetHeight}px`);
    measure();
    // Not in the unit tests' window.
    const watcher =
      typeof ResizeObserver === 'undefined'
        ? null
        : new ResizeObserver(measure);
    watcher?.observe(bar);
    return () => {
      watcher?.disconnect();
      style.removeProperty(HEIGHT);
    };
  }, []);

  const isLast = practice.number === steps.length;
  const isRead = isOld || (!step.deeds && !step.isDone);

  const goBackToStep = () => {
    if (!practice.eventName || !step.page) return;
    const path = eventPath(practice.eventName, SCREEN[step.page]);
    leavePage(() => navigate(path));
  };
  const askToEnd = async () => {
    const agreed = await confirmAction(words.endText, words.endTitle, {
      confirmLabel: 'End tutorial',
      cancelLabel: 'Go on',
    });
    if (agreed) onEnd();
  };

  const body = step.text[language];
  let text = typeof body === 'string' ? body : body(practice.now);
  if (isAway) text = words.away;
  if (wasDeleted) text = words.deleted;

  return (
    <>
      {practice.lit && !isAway && !wasDeleted && (
        <Spotlight on={practice.lit} />
      )}
      <section ref={barRef} className="tutorial-bar" aria-label={t('Tutorial')}>
        <div className="tutorial-place">
          <span className="tutorial-name">{words.name}</span>
          <span>{words.step(practice.number, steps.length)}</span>
          <progress value={practice.number} max={steps.length} />
          <LanguageChoice />
        </div>
        <div className="tutorial-step" aria-live="polite" lang={language}>
          {justDone && !isAway && !wasDeleted && (
            <p className="tutorial-done">
              <i className="fa fa-check" aria-hidden="true" />{' '}
              {justDone[language]}
            </p>
          )}
          <h2>{step.title[language]}</h2>
          <p>
            <GuideText text={text} />
          </p>
        </div>
        <div className="tutorial-actions">
          {wasDeleted && (
            <button
              type="button"
              className="btn-success"
              onClick={() => onStart(lesson)}
            >
              {t('Start again')}
            </button>
          )}
          {isAway && !wasDeleted && (
            <button
              type="button"
              className="btn-success"
              onClick={goBackToStep}
            >
              {t('Take me back')}
            </button>
          )}
          {!isAway && !wasDeleted && isRead && (
            <button
              type="button"
              className="btn-success"
              onClick={isLast ? onEnd : practice.next}
            >
              {isLast ? t('Finish##tutorial') : t('Next')}
            </button>
          )}
          {isLast && lesson === 'basics' && !wasDeleted && (
            <button
              type="button"
              className="btn-outline"
              onClick={() => onStart('heats')}
            >
              {t('Practise two heats')}
            </button>
          )}
          {!isAway && !wasDeleted && !isRead && (
            <button
              type="button"
              className="btn-outline"
              onClick={practice.doItForMe}
              disabled={helping}
            >
              {helping ? t('Watch…') : t('Do it for me')}
            </button>
          )}
          <div className="tutorial-quiet">
            {practice.number > 1 && !wasDeleted && (
              <button type="button" onClick={practice.back} disabled={helping}>
                {t('Back')}
              </button>
            )}
            {!isLast && (
              <button type="button" onClick={askToEnd}>
                {t('End tutorial')}
              </button>
            )}
          </div>
        </div>
      </section>
    </>
  );
}
