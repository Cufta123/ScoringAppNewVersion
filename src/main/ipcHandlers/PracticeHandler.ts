/** The practice regatta of the tutorial (functions/practiceEvent.ts). */
import handle from './handle';
import { closePractice, openPractice } from '../database/DBManager';
import fillPractice from '../functions/practiceEvent';

handle('startPractice', () => {
  openPractice();
  try {
    return fillPractice();
  } catch (error) {
    closePractice();
    throw error;
  }
});

handle('endPractice', () => closePractice());
