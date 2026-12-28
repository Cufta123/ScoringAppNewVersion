/** The practice regatta the tutorial is done on (database/practice.ts). */
import { db } from '../database/DBManager';
import { isPractice } from '../database/practice';
import { lastChangeId, tagChanges } from './changeJournal';
import createEvent from './createEvent';
import { enterSailor } from './sailorEntry';
import { t } from '../../shared/i18n';
import type { LessonId } from '../../shared/ipc';

type Entry = [string, string, string, string, string, number];

/**
 * Eight boats, few enough to type. CRO 41 has a spelling mistake to correct
 * (Horvat), and CRO 99 is there to be removed.
 */
const FEW: Entry[] = [
  ['CRO', '7', 'Luka', 'Marić', 'JK Galeb', 3],
  ['CRO', '18', 'Ana', 'Kovač', 'JK Galeb', 4],
  ['ITA', '25', 'Paolo', 'Rossi', 'CV Trieste', 4],
  ['GBR', '33', 'Emma', 'Clark', 'Poole YC', 3],
  ['CRO', '41', 'Ivan', 'Hrovat', 'JK Opatija', 5],
  ['GER', '56', 'Jonas', 'Weber', 'SC Kiel', 4],
  ['SLO', '64', 'Maja', 'Zupan', 'JK Koper', 3],
  ['CRO', '99', 'Petar', 'Novak', 'JK Opatija', 4],
];

/** More than the 20 of one heat (SHRS 2.3): the app divides them in two. */
const MANY: Entry[] = [
  ['CRO', '4', 'Luka', 'Marić', 'JK Galeb', 3],
  ['ITA', '9', 'Paolo', 'Rossi', 'CV Trieste', 4],
  ['GBR', '12', 'Emma', 'Clark', 'Poole YC', 3],
  ['CRO', '18', 'Ana', 'Kovač', 'JK Galeb', 4],
  ['GER', '21', 'Jonas', 'Weber', 'SC Kiel', 4],
  ['SLO', '25', 'Maja', 'Zupan', 'JK Koper', 3],
  ['FRA', '30', 'Louis', 'Martin', 'CN Nice', 4],
  ['CRO', '33', 'Ivan', 'Horvat', 'JK Opatija', 5],
  ['ITA', '38', 'Giulia', 'Bianchi', 'CV Trieste', 3],
  ['ESP', '41', 'Pablo', 'García', 'CN Palma', 4],
  ['GBR', '46', 'Oliver', 'Hughes', 'Poole YC', 5],
  ['CRO', '50', 'Petar', 'Novak', 'JK Opatija', 4],
  ['SWE', '53', 'Elsa', 'Lind', 'KSSS', 3],
  ['GER', '57', 'Karl', 'Braun', 'SC Kiel', 5],
  ['SLO', '62', 'Jan', 'Kos', 'JK Koper', 4],
  ['CRO', '66', 'Nika', 'Babić', 'JK Galeb', 3],
  ['FRA', '70', 'Claire', 'Petit', 'CN Nice', 4],
  ['ITA', '74', 'Marco', 'Conti', 'CV Trieste', 4],
  ['ESP', '79', 'Lucía', 'Torres', 'CN Palma', 3],
  ['CRO', '83', 'Tomislav', 'Jurić', 'JK Opatija', 5],
  ['SWE', '88', 'Nils', 'Berg', 'KSSS', 4],
  ['GBR', '92', 'Harry', 'Moore', 'Poole YC', 4],
  ['SLO', '95', 'Eva', 'Hribar', 'JK Koper', 4],
  ['CRO', '97', 'Filip', 'Vidović', 'JK Galeb', 3],
];

const ENTRIES: Record<LessonId, Entry[]> = { basics: FEW, heats: MANY };

const day = (from: Date, plus: number): string => {
  const date = new Date(from);
  date.setDate(date.getDate() + plus);
  const two = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
};

/** Into the (empty) practice database, as two lines of its history. */
export default function fillPractice(lesson: LessonId, today = new Date()) {
  const eventName = t('Practice regatta');
  const eventId = createEvent({
    name: eventName,
    location: t('Practice Bay'),
    startDate: day(today, 0),
    endDate: day(today, 1),
  });
  tagChanges(0, 'insertEvent');
  const before = lastChangeId();
  db.transaction(() => {
    ENTRIES[lesson].forEach(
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
  return { eventId, eventName };
}

/** What would be lost with the practice is not begun in it. */
export function refuseInPractice(): void {
  if (!isPractice()) return;
  throw new Error(
    'This is the practice regatta, and nothing made in it is kept. Press "End tutorial" at the bottom of the window first, then add your own event.',
  );
}
