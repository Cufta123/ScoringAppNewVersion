/**
 * The tutorial's second lesson: more boats than one heat takes. Two heats, the
 * next round, the Final Series and its standings, on a practice regatta whose
 * entries are ready. The rules of a step are in `steps.ts`.
 */
import { boxWithout, openDialog, see } from './screen';
import {
  mixed,
  press,
  section,
  type Act,
  type PracticeNow,
  type TutorialStep,
} from './steps';

/** The boats of the heat being scored, or those of them without a place. */
const sailsOnScreen = (which = 'tr'): string[] =>
  [
    ...document.querySelectorAll<HTMLTableRowElement>(
      `.scoring-table tbody ${which}`,
    ),
  ].map((row) => row.cells[0]?.firstChild?.textContent?.trim() ?? '');

/** Open, and its boats are there: on a slow computer they come a bit later. */
const isHeatOpen = () => sailsOnScreen().length > 0;

const orderOf = () => mixed(sailsOnScreen());
/** What is still to be typed of it. */
const orderLeft = () => {
  const left = new Set(sailsOnScreen('tr:not(.is-added)'));
  return orderOf()
    .filter((sail) => left.has(sail))
    .join(' ');
};

/** "Heat A1": what the green button scores next. */
const nextHeat = ({ status }: PracticeNow) =>
  status?.next.kind === 'score' ? status.next.heat_name : 'Heat A1';

/** Score the next heat, from its button to the last one pressed. */
const SCORE: Act[] = [
  {
    find: () => {
      const order = orderLeft();
      return order ? boxWithout(order, '.finish-add-row input') : null;
    },
    value: orderLeft,
  },
  {
    find: (now) =>
      orderLeft() ? press('Add sail number to finish order').find(now) : null,
  },
  {
    find: (now) => (isHeatOpen() ? press('Submit scores').find(now) : null),
  },
  { find: (now) => press(`Score ${nextHeat(now)}`).find(now) },
];
const typingRow = () => (orderLeft() ? see('.finish-add-row') : null);

/** While a heat is open: its order, to be typed. */
const typing = {
  en: () =>
    `They finished like this: **${orderOf().join(' ')}**. Type the numbers with a space between them, press Enter, then [Submit scores].`,
  hr: () =>
    `U cilj su ušli ovako: **${orderOf().join(' ')}**. Upiši brojeve s razmakom između njih, pritisni Enter, pa [Submit scores].`,
};

const isRoundSailed = ({ status }: PracticeNow, round: number) =>
  status?.next.kind === 'createRound' && (status.round ?? 0) >= round;

const HEATS: TutorialStep[] = [
  {
    id: 'divide',
    page: 'scoring',
    title: { en: '24 boats, two heats', hr: '24 broda, dva heata' },
    text: {
      en: 'This practice regatta has its entries already. At most 20 boats sail together, so the app has chosen **2** heats (groups). Press [Create heats].',
      hr: 'U ovoj regati za vježbu prijave su već gotove. Zajedno jedri najviše 20 brodova, pa je aplikacija odabrala **2** heata (grupe). Pritisni [Create heats].',
    },
    done: { en: 'The heats are made.', hr: 'Heatovi su napravljeni.' },
    light: () => see('.heat-toolbar'),
    acts: [press('Create heats')],
    isDone: ({ hasHeats }) => hasHeats,
  },
  {
    id: 'divided',
    page: 'scoring',
    title: { en: 'Who sails in which heat', hr: 'Tko jedri u kojem heatu' },
    text: {
      en: 'The heats sail one after the other, and together they are round 1. [Export heats…] prints this list for the notice board.',
      hr: 'Heatovi jedre jedan za drugim i zajedno čine 1. kolo. [Export heats…] ispisuje ovaj popis za oglasnu ploču.',
    },
    light: () => see('.heats-container'),
  },
  {
    id: 'first-heat',
    page: 'scoring',
    title: { en: 'Score the first heat', hr: 'Upiši prvi heat' },
    text: {
      en: (now) =>
        isHeatOpen()
          ? typing.en()
          : `The first heat has finished. Press [Score ${nextHeat(now)}].`,
      hr: (now) =>
        isHeatOpen()
          ? typing.hr()
          : `Prvi heat je završio. Pritisni [Score ${nextHeat(now)}].`,
    },
    done: { en: 'The first heat is saved.', hr: 'Prvi heat je spremljen.' },
    light: typingRow,
    acts: SCORE,
    deeds: ['submitHeatRaceScoresAtomic'],
  },
  {
    id: 'second-heat',
    page: 'scoring',
    title: { en: 'Now the other heat', hr: 'Sad drugi heat' },
    text: {
      en: (now) =>
        isHeatOpen()
          ? typing.en()
          : `A round counts once all its heats are scored. Press [Score ${nextHeat(now)}] and do the same. Enough typing? [Do it for me] enters it.`,
      hr: (now) =>
        isHeatOpen()
          ? typing.hr()
          : `Kolo se računa tek kad su upisani svi njegovi heatovi. Pritisni [Score ${nextHeat(now)}] i napravi isto. Ako ti je dosta tipkanja, [Do it for me] upisuje umjesto tebe.`,
    },
    done: { en: 'Round 1 is complete.', hr: '1. kolo je gotovo.' },
    light: typingRow,
    acts: SCORE,
    isDone: (now) => isRoundSailed(now, 1),
  },
  {
    id: 'next-round',
    page: 'scoring',
    title: { en: 'Make the next round', hr: 'Napravi sljedeće kolo' },
    text: {
      en: 'The app mixes the boats again, by the standings. Press [Create round 2], then [Create heats].',
      hr: 'Aplikacija ponovno izmiješa brodove, prema poretku. Pritisni [Create round 2], pa [Create heats].',
    },
    done: {
      en: 'Round 2 has its heats.',
      hr: '2. kolo ima svoje heatove.',
    },
    acts: [
      press('Create heats', () => openDialog('Create next round')),
      press('Create round 2'),
    ],
    deeds: ['createNewHeatsBasedOnLeaderboard'],
  },
  {
    id: 'second-round',
    page: 'scoring',
    title: { en: 'Score round 2', hr: 'Upiši 2. kolo' },
    text: {
      en: (now) =>
        isHeatOpen()
          ? typing.en()
          : `Both heats are scored as before. Press [Do it for me] and watch, or start with [Score ${nextHeat(now)}].`,
      hr: (now) =>
        isHeatOpen()
          ? typing.hr()
          : `Oba heata upisuju se kao i prije. Pritisni [Do it for me] i gledaj, ili kreni s [Score ${nextHeat(now)}].`,
    },
    done: { en: 'Round 2 is complete.', hr: '2. kolo je gotovo.' },
    light: typingRow,
    acts: SCORE,
    isDone: (now) => isRoundSailed(now, 2),
  },
  {
    id: 'start-final',
    page: 'scoring',
    title: { en: 'Start the Final Series', hr: 'Počni finale' },
    text: {
      en: 'A real regatta sails more rounds. When the last one is scored, press [Start Final Series], then [Yes, Start Final Series].',
      hr: 'Na pravoj regati jedri se više kola. Kad je zadnje upisano, pritisni [Start Final Series], pa [Yes, Start Final Series].',
    },
    done: { en: 'The Final Series has started.', hr: 'Finale je počelo.' },
    acts: [
      press('Yes, Start Final Series', () => openDialog()),
      press('Start Final Series'),
    ],
    isDone: ({ status }) => status?.series === 'final',
  },
  {
    id: 'fleets',
    page: 'scoring',
    title: { en: 'Gold and Silver', hr: 'Gold i Silver' },
    text: {
      en: 'The better half of the standings sails in **Gold**, the rest in **Silver**. The boats are not mixed any more: each stays in its fleet to the end.',
      hr: 'Bolja polovica poretka jedri u floti **Gold**, ostali u floti **Silver**. Brodovi se više ne miješaju: svaki do kraja ostaje u svojoj floti.',
    },
    light: () => see('.heats-container'),
  },
  {
    id: 'final-race',
    page: 'scoring',
    title: { en: 'A race of the finals', hr: 'Utrka u finalu' },
    text: {
      en: (now) =>
        isHeatOpen()
          ? typing.en()
          : `It is scored like any other, first one fleet and then the other. Press [Do it for me] and watch, or start with [Score ${nextHeat(now)}].`,
      hr: (now) =>
        isHeatOpen()
          ? typing.hr()
          : `Upisuje se kao i svaka druga, prvo jedna flota, pa druga. Pritisni [Do it for me] i gledaj, ili kreni s [Score ${nextHeat(now)}].`,
    },
    done: { en: 'Both fleets have sailed.', hr: 'Obje flote su odjedrile.' },
    light: typingRow,
    acts: SCORE,
    isDone: ({ status }) =>
      status?.series === 'final' &&
      status.heats.every((heat) => heat.races > 0),
  },
  {
    id: 'to-final-standings',
    title: { en: 'See who won', hr: 'Pogledaj tko je pobijedio' },
    text: {
      en: 'Press [Leaderboard] at the top.',
      hr: 'Pritisni [Leaderboard] na vrhu.',
    },
    acts: [section('Leaderboard')],
    isDone: ({ page }) => page === 'leaderboard',
  },
  {
    id: 'heats-end',
    page: 'leaderboard',
    title: { en: 'Gold comes first', hr: 'Gold je ispred' },
    text: {
      en: 'Every boat of Gold is placed before every boat of Silver. Anything done too early, a round or the finals too, is taken back in [Undo / History]. Press [Finish##tutorial]: this regatta is thrown away.',
      hr: 'Svaki brod iz flote Gold je u poretku ispred svih iz flote Silver. Sve što je napravljeno prerano, pa i kolo ili finale, poništava se u [Undo / History]. Pritisni [Finish##tutorial]: ova regata se briše.',
    },
    light: () => see('.lb-frame'),
  },
];

export default HEATS;
