/** The practice regatta of the tutorial (functions/practiceEvent.ts). */
import handle from './handle';
import { closePractice, openPractice } from '../database/DBManager';
import fillPractice from '../functions/practiceEvent';

handle('startPractice', (_event, lesson) => {
  openPractice();
  try {
    return fillPractice(lesson);
  } catch (error) {
    closePractice();
    throw error;
  }
});

handle('endPractice', () => closePractice());
