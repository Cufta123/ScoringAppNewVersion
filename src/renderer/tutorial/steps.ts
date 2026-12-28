/**
 * The tutorial's first lesson, step by step: one small regatta from the entries
 * to the printed results, done by the user on the real screens with the
 * practice regatta (main/functions/practiceEvent.ts). The second, with two
 * heats, is `heatsLesson.ts`; `lessons.ts` lists them.
 *
 * A step is over when it is done, not when "Next" is pressed: the history of
 * the practice says what was done (`deeds`), the screen what is open
 * (`isDone`). A step with neither is only read.
 */
import type { EventBoatRow } from '../types';
import type { EventStatusView } from '../../shared/eventStatus';
import type { InBoth } from '../guide/language';
import { sailorFullName } from '../utils/sailorName';
import { boxWithout, button, openDialog, see } from './screen';

export type TutorialPage = 'entries' | 'scoring' | 'leaderboard';

/** The end of the page's address (`eventPath`). */
export const SCREEN = {
  entries: undefined,
  scoring: 'heat-race',
  leaderboard: 'leaderboard',
} as const satisfies Record<TutorialPage, string | undefined>;

/** What the texts and the lights of a step are worked out from. */
export interface PracticeNow {
  page: TutorialPage | null;
  entries: EventBoatRow[];
  hasHeats: boolean;
  /** Where the event stands (readEventStatus); null until it is read. */
  status: EventStatusView | null;
  /** The boats that were there at the start; the user adds another. */
  startedWith: ReadonlySet<number>;
}

/** Something to press, or to fill in with `value`. */
export interface Act {
  find: (now: PracticeNow) => HTMLElement | null;
  value?: (now: PracticeNow) => string;
}

export interface TutorialStep {
  id: string;
  /** Where it is done; left out: anywhere. */
  page?: TutorialPage;
  title: InBoth;
  text: InBoth<string | ((now: PracticeNow) => string)>;
  /** Said with a tick on the next step. */
  done?: InBoth;
  /**
   * The way through the step: the first one that is on the screen now is lit,
   * and is what "Do it for me" does next.
   */
  acts?: Act[];
  /** Lit instead: a whole form, not one box of it after the other. */
  light?: () => HTMLElement | null;
  /** The IPC channels, one of which being called ends the step. */
  deeds?: string[];
  isDone?: (now: PracticeNow) => boolean;
}

export const press = (
  name: string | RegExp,
  within: () => ParentNode | null = () => document,
): Act => ({ find: () => button(name, within()) });

const put = (selector: string, value: string): Act => ({
  find: () => boxWithout(value, selector),
  value: () => value,
});

export const section = (name: string) =>
  press(name, () => see('.app-navbar-sections'));

const sailOf = (boat: EventBoatRow) => String(boat.sail_number);

/** The boat the user added; without one, any other. */
const ownBoat = ({ entries, startedWith }: PracticeNow) =>
  entries.find((boat) => !startedWith.has(boat.boat_id)) ??
  entries[entries.length - 1];

/** Boats across the line, in no order of numbers or names. */
export const mixed = (sails: string[]): string[] => {
  const sorted = [...sails].sort((a, b) => Number(a) - Number(b));
  const half = Math.ceil(sorted.length / 2);
  return sorted
    .slice(0, half)
    .flatMap((sail, i) => [sorted[half + i], sail])
    .filter(Boolean);
};

/** Everyone finished but the user's own boat. */
export const finishOrder = (now: PracticeNow): string => {
  const own = ownBoat(now);
  return mixed(now.entries.filter((boat) => boat !== own).map(sailOf)).join(
    ' ',
  );
};

const ownName = (now: PracticeNow) => {
  const own = ownBoat(now);
  return own
    ? { sail: sailOf(own), name: sailorFullName(own) }
    : { sail: '', name: '' };
};

/** The boat still without a place, on the scoring screen. */
const stillOut = (now: PracticeNow) => {
  const cells = see('.scoring-table tbody tr:not(.is-added)')?.querySelectorAll(
    'td',
  );
  if (!cells) return ownName(now);
  const text = (cell: Element) => cell.firstChild?.textContent?.trim() ?? '';
  return { sail: text(cells[0]), name: text(cells[1]) };
};

const isScoring = () => see('.scoring-layout') !== null;
const row = (table: string, sail: string): HTMLElement | null =>
  [...document.querySelectorAll<HTMLTableRowElement>(`${table} tbody tr`)].find(
    (tr) => [...tr.cells].some((cell) => cell.textContent?.trim() === sail),
  ) ?? null;
const notPlaced = () =>
  document.querySelectorAll('.scoring-table tbody tr:not(.is-added)').length;

/** From wherever the page is, back into the scoring of the heat. */
const openScoring = press(/^Score Heat /);

/** The boat the jury talks about: the first in the list. */
const PROTESTED = '7';

export const BASICS: TutorialStep[] = [
  {
    id: 'pages',
    page: 'entries',
    title: { en: 'This is a practice regatta', hr: 'Ovo je regata za vježbu' },
    text: {
      en: 'Nothing here touches your own events, so press anything you like. Every event has three pages, used from left to right: [Entries], [Scoring] and [Leaderboard].',
      hr: 'Ništa ovdje ne dira tvoja natjecanja, pa slobodno pritišći što god želiš. Svako natjecanje ima tri stranice, kojima se ide slijeva nadesno: [Entries] (prijave), [Scoring] (bodovanje) i [Leaderboard] (poredak).',
    },
    light: () => see('.app-navbar-sections'),
  },
  {
    id: 'add',
    page: 'entries',
    title: { en: 'Add a sailor', hr: 'Dodaj jedriličara' },
    text: {
      en: 'Fill in the form with your own name and any sail number, then press [Add sailor].',
      hr: 'Ispuni obrazac svojim imenom i bilo kojim brojem jedra, pa pritisni [Add sailor].',
    },
    done: { en: 'The boat is on the list.', hr: 'Brod je na popisu.' },
    light: () => see('.entries-add'),
    acts: [
      {
        find: () => button('Cancel', openDialog('Sail number already in use')),
      },
      put('#sf-name', 'Marko'),
      put('#sf-surname', 'Perić'),
      put('#sf-club', 'JK Galeb'),
      put('#sf-sail', '72'),
      put('#sf-country', 'CRO'),
      put('#sf-subgroup', 'L'),
      put('#sf-model', 'IOM'),
      press('Add sailor'),
    ],
    deeds: ['enterSailorInEvent'],
  },
  {
    id: 'correct',
    page: 'entries',
    title: { en: 'Correct a spelling mistake', hr: 'Ispravi pogrešku u imenu' },
    text: {
      en: 'Ivan **Hrovat** should be **Horvat**. Press the pencil in that row, correct the surname and press [Save changes].',
      hr: 'Ivan **Hrovat** treba biti **Horvat**. Pritisni olovku u tom retku, ispravi prezime i pritisni [Save changes].',
    },
    done: { en: 'The name is corrected.', hr: 'Ime je ispravljeno.' },
    acts: [
      {
        find: () =>
          boxWithout('Horvat', '#se-surname', openDialog('Edit sailor')),
        value: () => 'Horvat',
      },
      press('Save changes', () => openDialog('Edit sailor')),
      press('Edit Ivan Hrovat'),
    ],
    deeds: ['updateSailor'],
  },
  {
    id: 'remove',
    page: 'entries',
    title: { en: 'Remove a boat', hr: 'Makni brod' },
    text: {
      en: 'Sail **99** is not coming. Press the bin in that row, then [Remove boat].',
      hr: 'Jedro **99** ne dolazi. Pritisni kantu za smeće u tom retku, pa [Remove boat].',
    },
    done: { en: 'The boat is off the list.', hr: 'Broda više nema na popisu.' },
    acts: [
      press('Remove boat', () => openDialog('Remove boat')),
      press('Remove boat 99 from event'),
    ],
    deeds: ['removeBoatFromEvent'],
  },
  {
    id: 'to-scoring',
    title: { en: 'The entries are ready', hr: 'Prijave su gotove' },
    text: {
      en: 'Press [Go to Scoring]. The heats are made there, and the races entered.',
      hr: 'Pritisni [Go to Scoring]. Tamo se rade heatovi (grupe) i upisuju utrke.',
    },
    acts: [press('Go to Scoring'), section('Scoring')],
    isDone: ({ page }) => page === 'scoring',
  },
  {
    id: 'heats',
    page: 'scoring',
    title: { en: 'Make the heats', hr: 'Napravi heatove' },
    text: {
      en: 'Few boats sail together, so leave the number at 1 and press [Create heats]. With many boats, choose more and the app divides them.',
      hr: 'Malo brodova jedri zajedno, pa ostavi broj 1 i pritisni [Create heats]. Kad ih je puno, odaberi više heatova i aplikacija ih sama podijeli.',
    },
    done: { en: 'The heat is made.', hr: 'Heat je napravljen.' },
    acts: [press('Create heats')],
    isDone: ({ hasHeats }) => hasHeats,
  },
  {
    id: 'open',
    page: 'scoring',
    title: { en: 'The first race is over', hr: 'Prva utrka je gotova' },
    text: {
      en: 'The boats have finished. Press [Score Heat A1] to enter how.',
      hr: 'Brodovi su ušli u cilj. Pritisni [Score Heat A1] da upišeš kako.',
    },
    acts: [openScoring],
    isDone: isScoring,
  },
  {
    id: 'order',
    page: 'scoring',
    title: { en: 'Type the finish order', hr: 'Upiši redoslijed u cilju' },
    text: {
      en: (now) =>
        `They finished like this: **${finishOrder(now)}**. Type the numbers with a space between them and press Enter. A wrong one? [Undo] under the box takes it back.`,
      hr: (now) =>
        `U cilj su ušli ovako: **${finishOrder(now)}**. Upiši brojeve s razmakom između njih i pritisni Enter. Pogriješiš li, [Undo] ispod okvira vraća korak.`,
    },
    done: { en: 'The order is in.', hr: 'Redoslijed je upisan.' },
    acts: [
      {
        find: (now) =>
          boxWithout(
            finishOrder(now),
            '[aria-label="Add sail numbers manually"]',
          ),
        value: finishOrder,
      },
      press('Add sail number to finish order'),
      openScoring,
    ],
    light: () => see('.finish-add-row'),
    isDone: () => isScoring() && notPlaced() <= 1,
  },
  {
    id: 'code',
    page: 'scoring',
    title: { en: 'One boat did not finish', hr: 'Jedan brod nije završio' },
    text: {
      en: (now) =>
        `Sail **${stillOut(now).sail}** (${stillOut(now).name}) gave up. In that row, under Penalty, choose **DNF**: did not finish.`,
      hr: (now) =>
        `Jedro **${stillOut(now).sail}** (${stillOut(now).name}) je odustalo. U tom retku, u stupcu Penalty, odaberi **DNF**: nije završio.`,
    },
    done: { en: 'Every boat has a result.', hr: 'Svaki brod ima rezultat.' },
    acts: [
      {
        find: () =>
          see('.scoring-table tbody tr:not(.is-added) .penalty-select'),
        value: () => 'DNF',
      },
      openScoring,
    ],
    isDone: () => isScoring() && notPlaced() === 0,
  },
  {
    id: 'submit',
    page: 'scoring',
    title: { en: 'Submit the race', hr: 'Potvrdi utrku' },
    text: {
      en: 'Press [Submit scores]. From then on the race counts, and it is saved.',
      hr: 'Pritisni [Submit scores]. Od tada se utrka računa i spremljena je.',
    },
    done: { en: 'The race is saved.', hr: 'Utrka je spremljena.' },
    acts: [press('Submit scores'), openScoring],
    deeds: ['submitHeatRaceScoresAtomic'],
  },
  {
    id: 'to-leaderboard',
    title: { en: 'See the standings', hr: 'Pogledaj poredak' },
    text: {
      en: 'Press [Leaderboard] at the top. The points are already worked out.',
      hr: 'Pritisni [Leaderboard] na vrhu. Bodovi su već izračunati.',
    },
    acts: [section('Leaderboard')],
    isDone: ({ page }) => page === 'leaderboard',
  },
  {
    id: 'correct-result',
    page: 'leaderboard',
    title: { en: 'Correct a result', hr: 'Ispravi rezultat' },
    text: {
      en: `The jury says sail **${PROTESTED}** started too early. Press [Edit results], choose **OCS** in that row, and press [Save changes].`,
      hr: `Žiri kaže da je jedro **${PROTESTED}** startalo prerano. Pritisni [Edit results], u tom retku odaberi **OCS** i pritisni [Save changes].`,
    },
    done: {
      en: 'The result is corrected, and the standings with it.',
      hr: 'Rezultat je ispravljen, a s njim i poredak.',
    },
    acts: [
      {
        find: () =>
          boxWithout('OCS', '.race-cell-status', row('.lb-table', PROTESTED)),
        value: () => 'OCS',
      },
      press('Save changes'),
      press('Edit results'),
    ],
    deeds: ['saveLeaderboardRaceResultsAtomic'],
  },
  {
    id: 'undo',
    title: { en: 'Take it back', hr: 'Vrati kako je bilo' },
    text: {
      en: 'The jury was wrong. Press [Undo / History] at the top, then [Undo last change], then [Yes, undo it]. This works for everything, however far back.',
      hr: 'Žiri se predomislio. Pritisni [Undo / History] na vrhu, pa [Undo last change], pa [Yes, undo it]. Tako se može vratiti sve, koliko god unatrag.',
    },
    done: {
      en: 'The result is as it was before.',
      hr: 'Rezultat je opet kakav je bio.',
    },
    acts: [
      press('Yes, undo it'),
      press('Undo last change', () => openDialog('Undo and history')),
      press('Undo / History'),
    ],
    deeds: ['restoreEventToHistoryPoint', 'revertHistoryAction'],
  },
  {
    id: 'export',
    title: { en: 'Print the results', hr: 'Ispiši rezultate' },
    text: {
      en: 'Close this window with [Close], then press [Export…] above the table.',
      hr: 'Zatvori ovaj prozor s [Close], pa pritisni [Export…] iznad tablice.',
    },
    acts: [
      press('Close', () => openDialog('Undo and history')),
      press('Export…'),
      section('Leaderboard'),
    ],
    isDone: () => openDialog('Export results') !== null,
  },
  {
    id: 'sheet',
    title: { en: 'This is the printed sheet', hr: 'Ovako izgleda ispis' },
    text: {
      en: 'Choose on the left what is on it, and see it on the right. The buttons at the bottom save it or print it. When you have seen it, press [Close].',
      hr: 'Lijevo biraš što će na njemu pisati, a desno ga odmah vidiš. Gumbima na dnu spremiš ga ili ispišeš. Kad ga pogledaš, pritisni [Close].',
    },
    acts: [press('Close', () => openDialog('Export results'))],
    light: () => see('.dialog-foot', openDialog('Export results')),
    isDone: () => openDialog() === null,
  },
  {
    id: 'end',
    title: { en: 'You can run a regatta now', hr: 'Sad znaš voditi regatu' },
    text: {
      en: 'Expecting more than 20 boats? Then they sail in heats: go on with [Practise two heats]. If not, press [Finish] and add your own event with [New event]. The tutorial and the manual stay in [Help].',
      hr: 'Očekuješ više od 20 brodova? Tada se jedri u heatovima: nastavi s [Practise two heats]. Ako ne, pritisni [Finish] i dodaj svoje natjecanje s [New event]. Vježba i priručnik ostaju u izborniku [Help].',
    },
    light: () => see('.help-menu'),
  },
];
