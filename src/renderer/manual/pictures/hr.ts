/**
 * Written by e2e/manual.spec.ts (MANUAL_PICTURES=1), not by hand: the pictures
 * of the manual, and where on each the number of a step goes, in percent.
 */
import picture from './picture';
import events from './hr/events.webp';
import importBackup from './hr/import-backup.webp';
import newEvent from './hr/new-event.webp';
import pages from './hr/pages.webp';
import addSailor from './hr/add-sailor.webp';
import boatsOnFile from './hr/boats-on-file.webp';
import importFile from './hr/import-file.webp';
import correctEntry from './hr/correct-entry.webp';
import startingList from './hr/starting-list.webp';
import makeHeats from './hr/make-heats.webp';
import moveBoat from './hr/move-boat.webp';
import printHeats from './hr/print-heats.webp';
import openRace from './hr/open-race.webp';
import finishOrder from './hr/finish-order.webp';
import fixOrder from './hr/fix-order.webp';
import nextRound from './hr/next-round.webp';
import finalSeries from './hr/final-series.webp';
import undoHeat from './hr/undo-heat.webp';
import bringOrder from './hr/bring-order.webp';
import netPoints from './hr/net-points.webp';
import editResults from './hr/edit-results.webp';
import editCell from './hr/edit-cell.webp';
import redress from './hr/redress.webp';
import compare from './hr/compare.webp';
import printResults from './hr/print-results.webp';
import undoLast from './hr/undo-last.webp';
import goBack from './hr/go-back.webp';
import goBackQuestion from './hr/go-back-question.webp';
import bringBack from './hr/bring-back.webp';
import lateBoat from './hr/late-boat.webp';
import lateQuestion from './hr/late-question.webp';
import usb from './hr/usb.webp';
import report from './hr/report.webp';
import textSize from './hr/text-size.webp';

const PICTURES = {
  events: picture(
    events,
    792,
    271,
    [1, 69.53, 38.1, 11.28, 17.71],
    [2, 82.45, 36.62, 7.07, 20.66],
    [3, 89.52, 36.62, 7.07, 20.66],
  ),
  'import-backup': picture(
    importBackup,
    792,
    186,
    [2, 50.71, 5.38, 25.16, 30.11],
  ),
  'new-event': picture(
    newEvent,
    792,
    422,
    [2, 5.43, 33.89, 44.32, 19.31],
    [2, 50.25, 33.89, 44.32, 19.31],
    [3, 5.43, 54.15, 44.32, 19.31],
    [3, 50.25, 54.15, 44.32, 19.31],
    [4, 5.43, 84.24, 25.53, 13.27],
  ),
  pages: picture(
    pages,
    1024,
    125,
    [1, 8.3, 1.6, 11.68, 44.8],
    [2, 19.2, 1.6, 13.84, 44.8],
    [3, 32.27, 1.6, 12.35, 44.8],
  ),
  'add-sailor': picture(
    addSailor,
    1024,
    604,
    [1, 8.3, 0.33, 11.68, 9.27],
    [2, 4.2, 52.25, 91.6, 27.47],
    [3, 4.2, 80.38, 17.95, 9.27],
  ),
  'boats-on-file': picture(
    boatsOnFile,
    1008,
    284,
    [1, 20.73, 34.72, 18.06, 16.9],
    [2, 3.47, 67.64, 56.75, 19.72],
    [3, 60.22, 67.64, 16.86, 19.72],
  ),
  'import-file': picture(
    importFile,
    1008,
    533,
    [1, 37.6, 18.5, 18.06, 9.01],
    [2, 3.47, 29, 27.94, 10.51],
    [3, 5.56, 80.48, 19.27, 10.51],
  ),
  'correct-entry': picture(
    correctEntry,
    956,
    258,
    [1, 83.85, 40.5, 5.86, 18.6],
    [2, 89.71, 40.5, 5.86, 18.6],
  ),
  'starting-list': picture(
    startingList,
    1024,
    792,
    [2, 3.42, 9.92, 38.28, 78.46],
    [3, 35.85, 90.03, 11.9, 7.07],
    [3, 13.03, 90.03, 7.34, 7.07],
    [3, 19.98, 90.03, 8.21, 7.07],
  ),
  'make-heats': picture(
    makeHeats,
    1024,
    192,
    [1, 19.2, 1.04, 13.84, 29.17],
    [2, 11.24, 65.63, 8.59, 29.17],
    [3, 19.83, 65.63, 18.04, 29.17],
  ),
  'move-boat': picture(moveBoat, 1008, 546, [1, 35.52, 18.69, 12.1, 7.69]),
  'print-heats': picture(
    printHeats,
    1024,
    792,
    [2, 3.42, 64.48, 37.5, 7.95],
    [3, 35.85, 90.03, 11.9, 7.07],
    [3, 13.03, 90.03, 7.34, 7.07],
  ),
  'open-race': picture(openRace, 1008, 404, [1, 0.99, 13.37, 16.23, 13.86]),
  'finish-order': picture(
    finishOrder,
    1007,
    684,
    [2, 50.55, 10.41, 40.21, 8.19],
    [3, 37.09, 84.72, 11.37, 7.02],
    [4, 81.38, 1.55, 17.62, 8.19],
  ),
  'fix-order': picture(
    fixOrder,
    508,
    388,
    [1, 76.34, 16.65, 21.69, 12.37],
    [2, 3.74, 35.4, 13.39, 12.37],
    [2, 49.8, 35.4, 10.24, 12.37],
    [3, 59.25, 51.06, 27.56, 12.37],
    [4, 86.02, 66.71, 10.24, 12.37],
  ),
  'next-round': picture(nextRound, 1008, 325, [1, 39.36, 3.08, 17.41, 17.23]),
  'final-series': picture(
    finalSeries,
    1008,
    325,
    [1, 84.1, 3.08, 14.91, 17.23],
  ),
  'undo-heat': picture(undoHeat, 1008, 647, [1, 51.49, 87.73, 46.23, 8.66]),
  'bring-order': picture(
    bringOrder,
    1008,
    346,
    [2, 54.99, 85.73, 14.47, 13.87],
    [3, 81.4, 16.76, 17.6, 16.18],
  ),
  'net-points': picture(netPoints, 1007, 390, [1, 57.04, 62.76, 3, 9.62]),
  'edit-results': picture(
    editResults,
    1007,
    390,
    [1, 33.71, 14.1, 18.52, 14.36],
  ),
  'edit-cell': picture(
    editCell,
    1008,
    583,
    [2, 61.25, 73.73, 6.15, 8.23],
    [3, 66.61, 81.45, 8.93, 8.23],
    [4, 80.22, 1.72, 18.79, 9.61],
  ),
  redress: picture(
    redress,
    1008,
    583,
    [2, 66.61, 73.73, 8.93, 8.23],
    [3, 61.25, 73.73, 6.15, 8.23],
    [4, 80.22, 1.72, 18.79, 9.61],
  ),
  compare: picture(
    compare,
    1008,
    740,
    [2, 1.09, 33.1, 97.82, 7.57],
    [2, 1.09, 39.05, 97.82, 7.57],
    [3, 52.18, 7.43, 19.39, 7.57],
  ),
  'print-results': picture(
    printResults,
    1024,
    792,
    [2, 3.42, 9.92, 38.28, 78.46],
    [3, 47.51, 90.03, 11.9, 7.07],
    [3, 13.03, 90.03, 7.34, 7.07],
    [3, 27.8, 90.03, 8.43, 7.07],
  ),
  'undo-last': picture(undoLast, 890, 457, [2, 69.09, 18.56, 27.09, 12.25]),
  'go-back': picture(goBack, 890, 457, [2, 81.52, 64.54, 13.76, 10.5]),
  'go-back-question': picture(
    goBackQuestion,
    892,
    388,
    [3, 84.23, 79.58, 11.85, 14.43],
  ),
  'bring-back': picture(
    bringBack,
    890,
    481,
    [1, 81.51, 20.1, 14.67, 11.64],
    [2, 79.3, 45.89, 15.98, 9.98],
  ),
  'late-boat': picture(lateBoat, 1024, 457, [1, 35.99, 52.21, 22.9, 12.25]),
  'late-question': picture(
    lateQuestion,
    712,
    602,
    [2, 4.92, 13.81, 90.17, 45.6],
    [3, 70.65, 86.78, 24.43, 9.3],
  ),
  usb: picture(usb, 712, 540, [2, 4.92, 39.28, 29.27, 10.37]),
  report: picture(
    report,
    712,
    784,
    [2, 4.92, 17.91, 44.8, 10.68],
    [2, 4.92, 39.78, 90.17, 18.58],
    [3, 71.05, 89.92, 24.03, 7.14],
  ),
  'text-size': picture(
    textSize,
    362,
    602,
    [1, 62.05, 0.33, 35.19, 9.3],
    [2, 4.14, 78.41, 91.71, 19.02],
  ),
};

export default PICTURES;
