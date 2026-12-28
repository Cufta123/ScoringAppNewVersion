/**
 * Written by e2e/manual.spec.ts (MANUAL_PICTURES=1), not by hand: the pictures
 * of the manual, and where on each the number of a step goes, in percent.
 */
import events from './pictures/events.webp';
import importBackup from './pictures/import-backup.webp';
import newEvent from './pictures/new-event.webp';
import pages from './pictures/pages.webp';
import addSailor from './pictures/add-sailor.webp';
import boatsOnFile from './pictures/boats-on-file.webp';
import importFile from './pictures/import-file.webp';
import correctEntry from './pictures/correct-entry.webp';
import startingList from './pictures/starting-list.webp';
import makeHeats from './pictures/make-heats.webp';
import moveBoat from './pictures/move-boat.webp';
import printHeats from './pictures/print-heats.webp';
import openRace from './pictures/open-race.webp';
import finishOrder from './pictures/finish-order.webp';
import fixOrder from './pictures/fix-order.webp';
import nextRound from './pictures/next-round.webp';
import finalSeries from './pictures/final-series.webp';
import undoHeat from './pictures/undo-heat.webp';
import bringOrder from './pictures/bring-order.webp';
import netPoints from './pictures/net-points.webp';
import editResults from './pictures/edit-results.webp';
import editCell from './pictures/edit-cell.webp';
import redress from './pictures/redress.webp';
import compare from './pictures/compare.webp';
import printResults from './pictures/print-results.webp';
import undoLast from './pictures/undo-last.webp';
import goBack from './pictures/go-back.webp';
import goBackQuestion from './pictures/go-back-question.webp';
import bringBack from './pictures/bring-back.webp';
import lateBoat from './pictures/late-boat.webp';
import lateQuestion from './pictures/late-question.webp';
import usb from './pictures/usb.webp';
import report from './pictures/report.webp';
import textSize from './pictures/text-size.webp';

export interface ManualPicture {
  src: string;
  width: number;
  height: number;
  marks: {
    step: number;
    left: number;
    top: number;
    width: number;
    height: number;
  }[];
}

const picture = (
  src: string,
  width: number,
  height: number,
  ...marks: [step: number, l: number, t: number, w: number, h: number][]
): ManualPicture => ({
  src,
  width,
  height,
  marks: marks.map(([step, l, t, w, h]) => ({
    step,
    left: l,
    top: t,
    width: w,
    height: h,
  })),
});

export const PICTURES = {
  events: picture(
    events,
    792,
    271,
    [1, 70.25, 38.1, 10.56, 17.71],
    [2, 82.45, 36.62, 7.07, 20.66],
    [3, 89.52, 36.62, 7.07, 20.66],
  ),
  'import-backup': picture(
    importBackup,
    792,
    186,
    [2, 52.83, 5.38, 27.91, 30.11],
  ),
  'new-event': picture(
    newEvent,
    792,
    422,
    [2, 5.43, 33.89, 44.32, 19.31],
    [2, 50.25, 33.89, 44.32, 19.31],
    [3, 5.43, 54.15, 44.32, 19.31],
    [3, 50.25, 54.15, 44.32, 19.31],
    [4, 5.43, 84.24, 20.13, 13.27],
  ),
  pages: picture(
    pages,
    1024,
    125,
    [1, 8.3, 1.6, 11.83, 44.8],
    [2, 19.35, 1.6, 11.53, 44.8],
    [3, 30.1, 1.6, 15.73, 44.8],
  ),
  'add-sailor': picture(
    addSailor,
    1024,
    604,
    [1, 8.3, 0.33, 11.83, 9.27],
    [2, 4.2, 52.25, 91.6, 27.47],
    [3, 4.2, 80.38, 13.59, 9.27],
  ),
  'boats-on-file': picture(
    boatsOnFile,
    1008,
    284,
    [1, 20.73, 34.72, 18.06, 16.9],
    [2, 3.47, 67.64, 56.75, 19.72],
    [3, 60.22, 67.64, 13.82, 19.72],
  ),
  'import-file': picture(
    importFile,
    1008,
    533,
    [1, 37.6, 18.5, 18.06, 9.01],
    [2, 3.47, 29, 23.62, 10.51],
    [3, 5.56, 80.48, 17.91, 10.51],
  ),
  'correct-entry': picture(
    correctEntry,
    956,
    258,
    [1, 83.64, 40.5, 5.86, 18.6],
    [2, 89.5, 40.5, 5.86, 18.6],
  ),
  'starting-list': picture(
    startingList,
    1024,
    792,
    [2, 3.42, 9.92, 38.28, 78.46],
    [3, 32.97, 90.03, 11.45, 7.07],
    [3, 10.15, 90.03, 7.34, 7.07],
    [3, 17.1, 90.03, 8.21, 7.07],
  ),
  'make-heats': picture(
    makeHeats,
    1024,
    192,
    [1, 19.35, 1.04, 11.53, 29.17],
    [2, 14.04, 65.63, 8.59, 29.17],
    [3, 22.63, 65.63, 15.55, 29.17],
  ),
  'move-boat': picture(moveBoat, 1008, 546, [1, 37.9, 18.69, 9.72, 7.69]),
  'print-heats': picture(
    printHeats,
    1024,
    792,
    [2, 3.42, 66.88, 37.5, 5.56],
    [3, 32.97, 90.03, 11.45, 7.07],
    [3, 10.15, 90.03, 7.34, 7.07],
  ),
  'open-race': picture(openRace, 1008, 404, [1, 0.99, 13.37, 16.67, 13.86]),
  'finish-order': picture(
    finishOrder,
    1007,
    684,
    [2, 50.55, 10.41, 41.45, 8.19],
    [3, 37.09, 84.72, 11.37, 7.02],
    [4, 83.32, 1.55, 15.69, 8.19],
  ),
  'fix-order': picture(
    fixOrder,
    508,
    388,
    [1, 78.62, 16.65, 19.42, 12.37],
    [2, 3.74, 35.4, 13.39, 12.37],
    [2, 49.8, 35.4, 10.24, 12.37],
    [3, 59.25, 51.06, 27.56, 12.37],
    [4, 86.02, 66.71, 10.24, 12.37],
  ),
  'next-round': picture(nextRound, 1008, 325, [1, 35.89, 3.08, 17.3, 17.23]),
  'final-series': picture(
    finalSeries,
    1008,
    325,
    [1, 80.22, 3.08, 18.78, 17.23],
  ),
  'undo-heat': picture(undoHeat, 1008, 647, [1, 51.49, 87.73, 46.23, 8.66]),
  'bring-order': picture(
    bringOrder,
    1008,
    346,
    [2, 54.99, 85.73, 18.08, 13.87],
    [3, 83.34, 16.76, 15.67, 16.18],
  ),
  'net-points': picture(netPoints, 1007, 390, [1, 55.02, 62.76, 3, 9.62]),
  'edit-results': picture(
    editResults,
    1007,
    390,
    [1, 34.66, 14.1, 14.89, 14.36],
  ),
  'edit-cell': picture(
    editCell,
    1008,
    583,
    [2, 58.46, 73.73, 6.15, 8.23],
    [3, 63.81, 81.45, 8.93, 8.23],
    [4, 82.74, 1.72, 16.27, 9.61],
  ),
  redress: picture(
    redress,
    1008,
    583,
    [2, 64.25, 73.73, 8.93, 8.23],
    [3, 58.9, 73.73, 6.15, 8.23],
    [4, 82.74, 1.72, 16.27, 9.61],
  ),
  compare: picture(
    compare,
    1008,
    740,
    [2, 1.09, 33.1, 97.82, 7.57],
    [2, 1.09, 39.05, 97.82, 7.57],
    [3, 49.49, 7.43, 15.74, 7.57],
  ),
  'print-results': picture(
    printResults,
    1024,
    792,
    [2, 3.42, 9.92, 38.28, 78.46],
    [3, 46.3, 90.03, 11.45, 7.07],
    [3, 10.15, 90.03, 7.34, 7.07],
    [3, 24.92, 90.03, 8.43, 7.07],
  ),
  'undo-last': picture(undoLast, 890, 454, [2, 74.69, 18.28, 21.49, 12.33]),
  'go-back': picture(goBack, 890, 454, [2, 78.56, 64.17, 16.72, 10.57]),
  'go-back-question': picture(
    goBackQuestion,
    892,
    388,
    [3, 81.09, 79.58, 14.99, 14.43],
  ),
  'bring-back': picture(
    bringBack,
    890,
    481,
    [1, 71.05, 20.1, 25.13, 11.64],
    [2, 79.59, 45.89, 15.7, 9.98],
  ),
  'late-boat': picture(lateBoat, 1024, 492, [1, 36.91, 55.6, 18.91, 11.38]),
  'late-question': picture(
    lateQuestion,
    712,
    604,
    [2, 4.92, 13.71, 90.17, 45.44],
    [3, 72.4, 86.88, 22.69, 9.27],
  ),
  usb: picture(usb, 712, 540, [2, 4.92, 39.28, 32.43, 10.37]),
  report: picture(
    report,
    712,
    784,
    [2, 4.92, 17.91, 44.8, 10.68],
    [2, 4.92, 39.78, 90.17, 18.58],
    [3, 73.32, 89.92, 21.76, 7.14],
  ),
  'text-size': picture(
    textSize,
    362,
    549,
    [1, 66.18, 0.36, 31.06, 10.2],
    [2, 4.14, 76.32, 91.71, 20.86],
  ),
};

export type PictureName = keyof typeof PICTURES;
