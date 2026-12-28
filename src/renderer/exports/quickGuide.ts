/**
 * The quick guide: one A4 page to print and keep beside the computer. How to
 * start, score a race, take back a mistake, and what to do when something is
 * stuck. It must stay ONE page (e2e/quick-guide.spec.ts).
 *
 * A name in [square brackets] is a button of the app, drawn as one. It stays
 * in English in the Croatian text too, as it is on the screen, and must be
 * the button's real name (quickGuide.test.ts looks it up in the screens).
 */
import escapeHtml from '../utils/escapeHtml';
import { USB_COPY_FOLDER } from '../../shared/usbCopy';
import { safeFileName, wrapDocument } from './documentShell';
import { stringsFor } from './i18n';
import type { BuiltDocument, ExportLanguage, HtmlTarget } from './types';

const APP = 'IOM Regatta Manager';

interface Guide {
  title: string;
  /** Under the title: how to read the page. */
  note: string;
  sections: { title: string; steps: string[]; numbered: boolean }[];
  /** A line to write on by hand. */
  help: string;
}

export const QUICK_GUIDE: Record<ExportLanguage, Guide> = {
  en: {
    title: 'Quick guide',
    note: 'Names in boxes are buttons in the app. What you submit is saved at once.',
    sections: [
      {
        title: 'Before the first race',
        numbered: true,
        steps: [
          'Press [New event], type the name, place and dates, then [Create event].',
          'Press [Open] beside the event. On [Entries] add the sailors: one by one with [Add sailor], or all at once with [Excel or CSV file].',
          'On [Scoring] choose the number of heats and press [Create heats].',
          'Print the heat lists and the scoring sheets with [Export heats…].',
          'Put a USB stick in. Press [Help], then [Copy on a USB stick…], and choose the stick. From then on the app copies every change to it.',
        ],
      },
      {
        title: 'After each race',
        numbered: true,
        steps: [
          'On [Scoring] press [Score this heat] (or “Score race 2”, 3…) on the card of the heat.',
          'Type the sail numbers in the order they finished, for example 101 205 88, and press Enter.',
          'For a boat that did not finish or did not start, choose the code (DNF, DNS…) beside her name, under Penalty.',
          'When every boat is in, press [Submit scores].',
          'When all heats are scored, press the green button for the next round.',
          'The standings are on [Leaderboard]. Print them with [Export…].',
        ],
      },
      {
        title: 'Taking back a mistake',
        numbered: false,
        steps: [
          '**A wrong place or code:** [Leaderboard], then [Edit results]. Correct it and press [Save changes]. In the Final Series the button is [Edit final] or [Edit qualifying].',
          '**A whole race is wrong:** on [Scoring] press [Undo this heat] (or “Undo race 2”, 3…) on its card, then score it again. Press [Bring the order back] to correct only what was wrong.',
          '**Anything else:** press [Undo / History] at the top, then [Undo last change].',
          '**Further back:** in [Undo / History] find the last line that was still right and press [Go back to here]. The app first shows what will be taken back.',
          '**You want it back after all:** press [Bring everything back]. Nothing is lost.',
        ],
      },
      {
        title: 'When something is stuck',
        numbered: false,
        steps: [
          '**A red or yellow message:** read it to the end. It says what did not happen and what to do. What the app refused has changed nothing.',
          '**The app does not respond:** close it and open it again. Submitted results are saved. Check the last race.',
          `**“No USB copy” at the top:** put the stick back in. The copy is made by itself.`,
          `**The computer broke:** open the app on another computer, put the stick in and press [Import from backup…]. In the folder “${USB_COPY_FOLDER}” choose the file with the name of your event.`,
          '**Nothing helps:** write the finishing order on paper and carry on. You can enter it later. Press [Help], then [Report a problem…].',
        ],
      },
    ],
    help: 'Who to call for help:',
  },
  hr: {
    title: 'Kratke upute',
    note: 'Nazivi u okvirima su gumbi u aplikaciji. Sve što potvrdiš odmah je spremljeno.',
    sections: [
      {
        title: 'Prije prve utrke',
        numbered: true,
        steps: [
          'Pritisni [New event], upiši naziv, mjesto i datume, pa [Create event].',
          'Pritisni [Open] uz natjecanje. Na [Entries] dodaj jedriličare: jednog po jednog s [Add sailor] ili sve odjednom s [Excel or CSV file].',
          'Na [Scoring] odaberi broj heatova i pritisni [Create heats].',
          'Popise heatova i zapisnike za bodovanje ispiši s [Export heats…].',
          'Stavi USB stick. Pritisni [Help], pa [Copy on a USB stick…] i odaberi stick. Otad aplikacija na njega kopira svaku promjenu.',
        ],
      },
      {
        title: 'Nakon svake utrke (plova)',
        numbered: true,
        steps: [
          'Na [Scoring] pritisni [Score this heat] (ili „Score race 2”, 3…) na kartici heata.',
          'Upiši brojeve jedara redom kojim su ušli u cilj, na primjer 101 205 88, i pritisni Enter.',
          'Brodu koji nije završio ili nije startao odaberi oznaku (DNF, DNS…) uz ime, u stupcu Penalty.',
          'Kad su svi brodovi upisani, pritisni [Submit scores].',
          'Kad su svi heatovi upisani, pritisni zeleni gumb za sljedeće kolo.',
          'Poredak je na [Leaderboard]. Ispiši ga s [Export…].',
        ],
      },
      {
        title: 'Kako vratiti pogrešku',
        numbered: false,
        steps: [
          '**Krivo mjesto ili oznaka:** [Leaderboard], pa [Edit results]. Ispravi i pritisni [Save changes]. U finalnoj seriji gumb je [Edit final] ili [Edit qualifying].',
          '**Cijela utrka je kriva:** na [Scoring] pritisni [Undo this heat] (ili „Undo race 2”, 3…) na kartici heata, pa je upiši ponovno. [Bring the order back] vrati stari redoslijed, pa ispravi samo ono što je krivo.',
          '**Bilo što drugo:** pritisni [Undo / History] na vrhu, pa [Undo last change].',
          '**Još dalje unatrag:** u [Undo / History] nađi zadnji redak koji je još bio točan i pritisni [Go back to here]. Aplikacija prvo pokaže što će vratiti.',
          '**Ipak želiš sve natrag:** pritisni [Bring everything back]. Ništa se ne gubi.',
        ],
      },
      {
        title: 'Kad nešto zapne',
        numbered: false,
        steps: [
          '**Crvena ili žuta poruka:** pročitaj je do kraja. Piše što nije uspjelo i što treba napraviti. Ono što je aplikacija odbila nije ništa promijenilo.',
          '**Aplikacija ne reagira:** zatvori je i ponovno otvori. Potvrđeni rezultati su spremljeni. Provjeri zadnju utrku.',
          '**Na vrhu piše „No USB copy”:** vrati stick u računalo. Kopija se napravi sama.',
          `**Računalo se pokvarilo:** otvori aplikaciju na drugom računalu, stavi stick i pritisni [Import from backup…]. U mapi „${USB_COPY_FOLDER}” odaberi datoteku s imenom natjecanja.`,
          '**Ništa ne pomaže:** zapiši redoslijed ulaska u cilj na papir i nastavi. Upisati ga možeš kasnije. Pritisni [Help], pa [Report a problem…].',
        ],
      },
    ],
    help: 'Koga zvati za pomoć:',
  },
};

const CSS = `
body { font-size: 10.5pt; line-height: 1.42; }
.guide-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  padding-bottom: 2.5mm;
  border-bottom: 0.9mm solid var(--navy);
}
.guide-head h1 { font-size: 21pt; line-height: 1.15; color: var(--navy); }
.guide-head p { font-weight: 700; color: var(--muted); }
.guide-note { margin: 2.5mm 0 4mm; color: var(--muted); }
.guide-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 5mm; padding: 0 0.4mm; }
.guide-part {
  padding: 3.5mm 4mm 4mm;
  border: 0.3mm solid var(--rule);
  border-top: 1.2mm solid var(--navy);
  border-radius: 1mm;
}
.guide-part h2 { margin-bottom: 2mm; font-size: 13.5pt; color: var(--navy); }
.guide-part ol, .guide-part ul { margin: 0; padding: 0 0 0 5.5mm; }
.guide-part ul { padding-left: 0; list-style: none; }
.guide-part li { margin-bottom: 1.8mm; }
.guide-part li:last-child { margin-bottom: 0; }
.guide-part ol > li::marker { font-weight: 700; color: var(--navy); }
.btn {
  padding: 0 1.2mm;
  border: 0.25mm solid #7f8da3;
  border-radius: 0.9mm;
  background: var(--zebra);
  font-size: 9.5pt;
  font-weight: 700;
  white-space: nowrap;
}
.guide-help { display: flex; align-items: flex-end; gap: 3mm; margin-top: 7mm; font-weight: 700; }
.guide-help span { flex: 1 1 auto; border-bottom: 0.3mm solid var(--ink); }
`;

/** A step as HTML: **bold** and [buttons]. */
const stepHtml = (step: string): string =>
  escapeHtml(step)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\[(.+?)\]/g, '<span class="btn">$1</span>');

/** The page in one language, for the preview, the PDF and the printer. */
export const buildQuickGuide = (
  language: ExportLanguage,
  target: HtmlTarget,
): BuiltDocument => {
  const guide = QUICK_GUIDE[language];
  const strings = stringsFor(language);
  const footer = {
    left: guide.title,
    center: APP,
    page: strings.page,
    of: strings.of,
  };
  const sections = guide.sections.map(({ title, steps, numbered }) => {
    const list = numbered ? 'ol' : 'ul';
    const items = steps.map((step) => `<li>${stepHtml(step)}</li>`).join('\n');
    return `<section class="guide-part">
<h2>${escapeHtml(title)}</h2>
<${list}>
${items}
</${list}>
</section>`;
  });
  return {
    html: wrapDocument({
      common: { language },
      context: { target },
      title: `${APP} – ${guide.title}`,
      orientation: 'portrait',
      footer,
      body: `<header class="guide-head"><h1>${escapeHtml(guide.title)}</h1><p>${APP}</p></header>
<p class="guide-note">${escapeHtml(guide.note)}</p>
<div class="guide-grid">
${sections.join('\n')}
</div>
<p class="guide-help">${escapeHtml(guide.help)}<span></span></p>`,
      extraCss: CSS,
    }),
    orientation: 'portrait',
    fileBase: safeFileName(`${APP} ${guide.title}`),
    footer,
  };
};
