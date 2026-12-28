/** The practice regatta the tutorial is done on (database/practice.ts). */
import { db } from '../database/DBManager';
import { isPractice } from '../database/practice';
import { lastChangeId, tagChanges } from './changeJournal';
import createEvent from './createEvent';
import { enterSailor } from './sailorEntry';

const NAME = 'Practice regatta';

/**
 * Eight boats, few enough to type. CRO 41 has a spelling mistake to correct
 * (Horvat), and CRO 99 is there to be removed.
 */
const ENTRIES: [string, string, string, string, string, number][] = [
  ['CRO', '7', 'Luka', 'Marić', 'JK Galeb', 3],
  ['CRO', '18', 'Ana', 'Kovač', 'JK Galeb', 4],
  ['ITA', '25', 'Paolo', 'Rossi', 'CV Trieste', 4],
  ['GBR', '33', 'Emma', 'Clark', 'Poole YC', 3],
  ['CRO', '41', 'Ivan', 'Hrovat', 'JK Opatija', 5],
  ['GER', '56', 'Jonas', 'Weber', 'SC Kiel', 4],
  ['SLO', '64', 'Maja', 'Zupan', 'JK Koper', 3],
  ['CRO', '99', 'Petar', 'Novak', 'JK Opatija', 4],
];

const day = (from: Date, plus: number): string => {
  const date = new Date(from);
  date.setDate(date.getDate() + plus);
  const two = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
};

/** Into the (empty) practice database, as two lines of its history. */
export default function fillPractice(today = new Date()) {
  const eventId = createEvent({
    name: NAME,
    location: 'Practice Bay',
    startDate: day(today, 0),
    endDate: day(today, 1),
  });
  tagChanges(0, 'insertEvent');
  const before = lastChangeId();
  db.transaction(() => {
    ENTRIES.forEach(
      ([country, sailNumber, name, surname, clubName, categoryId]) =>
        enterSailor(
          {
            name,
            surname,
            clubName,
            country,
            sailNumber,
            model: 'IOM',
            categoryId,
          },
          eventId,
        ),
    );
  })();
  tagChanges(before, 'importSailors');
  return { eventId, eventName: NAME };
}

/** What would be lost with the practice is not begun in it. */
export function refuseInPractice(): void {
  if (!isPractice()) return;
  throw new Error(
    'This is the practice regatta, and nothing made in it is kept. Press "End tutorial" at the bottom of the window first, then add your own event.',
  );
}
