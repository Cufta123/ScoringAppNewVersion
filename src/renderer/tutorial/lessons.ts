/** The tutorial's lessons, each on a practice regatta of its own. */
import type { LessonId } from '../../shared/ipc';
import type { ScreenText } from '../../shared/i18n';
import type { InBoth } from '../guide/inBoth';
import HEATS from './heatsLesson';
import { BASICS, type TutorialPage, type TutorialStep } from './steps';

export interface Lesson {
  id: LessonId;
  /** The button that starts it. */
  button: ScreenText;
  about: InBoth;
  steps: TutorialStep[];
  /** The page it begins on. */
  opens: TutorialPage;
}

export const LESSONS: Record<LessonId, Lesson> = {
  basics: {
    id: 'basics',
    button: 'First steps',
    about: {
      en: 'One heat, up to 20 boats: entries, a race, the standings, a correction, undo and printing.',
      hr: 'Jedan heat, do 20 brodova: prijave, utrka, poredak, ispravak, vraćanje i ispis.',
    },
    steps: BASICS,
    opens: 'entries',
  },
  heats: {
    id: 'heats',
    button: 'Two heats and the finals',
    about: {
      en: 'More than 20 boats: heats, the next round, and the Final Series in Gold and Silver.',
      hr: 'Više od 20 brodova: heatovi, sljedeće kolo i finale u flotama Gold i Silver.',
    },
    steps: HEATS,
    opens: 'scoring',
  },
};
