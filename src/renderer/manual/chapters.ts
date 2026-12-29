/**
 * The user manual (Help > User manual): what it says, in both languages.
 *
 * One topic is one thing the user wants to do, as numbered steps. A picture
 * shows the steps of its part: the numbers drawn on it are the steps' numbers
 * (e2e/manual.spec.ts takes the pictures from the app and finds the places).
 *
 * A name in [square brackets] is a button of the app, by its English name; it
 * is drawn with the name the screen has now, as is any other name in
 * [[double ones]] (guide/names.ts). manual.test.ts looks each one up.
 */
import type { InBoth } from '../guide/inBoth';
import type { PictureName } from './pictures';

export interface ManualPart {
  steps?: InBoth[];
  picture?: PictureName;
}

export interface ManualTopic {
  id: string;
  title: InBoth;
  intro?: InBoth;
  parts: ManualPart[];
  /** Good to know; read after the steps. */
  notes?: InBoth[];
  /** The list of result codes is drawn under it. */
  hasCodes?: boolean;
}

export type ManualScreen = 'events' | 'entries' | 'scoring' | 'leaderboard';

export interface ManualChapter {
  id: string;
  title: InBoth;
  /** The manual opens here from this screen. */
  screen?: ManualScreen;
  topics: ManualTopic[];
}

const say = (en: string, hr: string): InBoth => ({ en, hr });

const START: ManualChapter = {
  id: 'start',
  title: say('First steps', 'Prvi koraci'),
  screen: 'events',
  topics: [
    {
      id: 'whole-regatta',
      title: say('A regatta from start to end', 'Regata od početka do kraja'),
      intro: say(
        'The three pages at the top are used from left to right.',
        'Tri stranice na vrhu koriste se slijeva nadesno.',
      ),
      parts: [
        {
          steps: [
            say(
              '**[[Entries]]:** enter every boat.',
              '**[[Entries]]:** upiši sve brodove.',
            ),
            say(
              '**[[Scoring]]:** make the heats, and after each race type the finish order.',
              '**[[Scoring]]:** napravi heatove, a nakon svake utrke upiši redoslijed u cilju.',
            ),
            say(
              '**[[Leaderboard]]:** the standings are worked out by themselves. Print them or correct a result here.',
              '**[[Leaderboard]]:** bodovi se računaju sami. Ovdje se poredak ispisuje i rezultat ispravlja.',
            ),
          ],
          picture: 'pages',
        },
      ],
      notes: [
        say(
          'What you add or submit is saved at once. There is no button to save the regatta.',
          'Sve što dodaš ili upišeš odmah je spremljeno. Nema gumba za spremanje regate.',
        ),
        say(
          'To try everything without any harm, press [Help], then [Tutorial].',
          'Želiš li sve isprobati bez štete, pritisni [Help], pa [Tutorial].',
        ),
      ],
    },
    {
      id: 'new-event',
      title: say('Create an event', 'Napravi natjecanje'),
      parts: [
        {
          steps: [
            say(
              'On the first page press [New event]. While there are no events, the form is already open.',
              'Na prvoj stranici pritisni [New event]. Dok nema natjecanja, obrazac je već otvoren.',
            ),
            say(
              'Type the name of the event and the place.',
              'Upiši naziv natjecanja i mjesto.',
            ),
            say(
              'Choose the first and the last day.',
              'Odaberi prvi i zadnji dan.',
            ),
            say(
              'Press [Create event]. It comes up on the list: press [Open] beside it.',
              'Pritisni [Create event]. Natjecanje se pojavi na popisu: pritisni [Open] pokraj njega.',
            ),
          ],
          picture: 'new-event',
        },
      ],
      notes: [
        say(
          'Leave **[[Advanced SHRS options]]** alone, unless the sailing instructions ask for another way of discarding races or making heats.',
          '**[[Advanced SHRS options]]** ne diraj, osim ako upute za jedrenje traže drugačije odbacivanje utrka ili drugačije heatove.',
        ),
      ],
    },
    {
      id: 'events',
      title: say(
        'Open, rename or delete an event',
        'Otvori, preimenuj ili obriši natjecanje',
      ),
      parts: [
        {
          steps: [
            say(
              'To work on an event press [Open] beside it.',
              'Za rad na natjecanju pritisni [Open] pokraj njega.',
            ),
            say(
              'To change its name, place or dates press the pencil, correct it and press [Save].',
              'Za promjenu naziva, mjesta ili datuma pritisni olovku, ispravi i pritisni [Save].',
            ),
            say(
              'To delete it press the bin, then [Delete].',
              'Za brisanje pritisni kantu, pa [Delete].',
            ),
          ],
          picture: 'events',
        },
      ],
      notes: [
        say(
          'A deleted event is not lost. At the bottom of the first page open **[[Deleted events]]** and press [Bring back].',
          'Obrisano natjecanje nije izgubljeno. Na dnu prve stranice otvori **[[Deleted events]]** i pritisni [Bring back].',
        ),
      ],
    },
  ],
};

const ENTRIES: ManualChapter = {
  id: 'entries',
  title: say('Entries', 'Prijave'),
  screen: 'entries',
  topics: [
    {
      id: 'add-sailor',
      title: say('Add a sailor', 'Dodaj jedriličara'),
      parts: [
        {
          steps: [
            say('Open the page [Entries].', 'Otvori stranicu [Entries].'),
            say(
              'Fill in the name, club, sail number, country and subgroup (age group).',
              'Upiši ime, prezime, klub, broj jedra, državu i podskupinu (dobnu skupinu).',
            ),
            say(
              'Press [Add sailor]. The boat comes up on the list, and the form is ready for the next one.',
              'Pritisni [Add sailor]. Brod se pojavi na popisu, a obrazac je spreman za sljedećeg.',
            ),
          ],
          picture: 'add-sailor',
        },
      ],
    },
    {
      id: 'boats-on-file',
      title: say(
        'Add boats from earlier events',
        'Dodaj brodove s prijašnjih natjecanja',
      ),
      intro: say(
        'Every boat you have entered once is remembered on this computer.',
        'Svaki brod koji je jednom upisan ostaje zapamćen na ovom računalu.',
      ),
      parts: [
        {
          steps: [
            say(
              'On [Entries] press [Boats on file].',
              'Na stranici [Entries] pritisni [Boats on file].',
            ),
            say(
              'Click the box and pick the boats, as many as you want. Typing a name or a sail number shortens the list.',
              'Klikni u okvir i odaberi brodove, koliko god želiš. Popis se skrati kad upišeš ime ili broj jedra.',
            ),
            say('Press [Add boats].', 'Pritisni [Add boats].'),
          ],
          picture: 'boats-on-file',
        },
      ],
    },
    {
      id: 'import',
      title: say('Take the entries from Excel', 'Uvezi prijave iz Excela'),
      parts: [
        {
          steps: [
            say(
              'On [Entries] press [Excel or CSV].',
              'Na stranici [Entries] pritisni [Excel or CSV].',
            ),
            say(
              'Press [Choose Excel or CSV file] and choose your list. Its first row must name the columns: at least first name, surname, country and sail number.',
              'Pritisni [Choose Excel or CSV file] i odaberi svoj popis. U prvom retku moraju biti nazivi stupaca: barem ime, prezime, država i broj jedra.',
            ),
            say(
              'Look at the rows the app has read, then press the green button, for example [Import 24 sailors].',
              'Pogledaj retke koje je aplikacija pročitala, pa pritisni zeleni gumb, na primjer [Import 24 sailors].',
            ),
          ],
          picture: 'import-file',
        },
      ],
      notes: [
        say(
          'No list yet? [Download template] gives you an empty one to fill in.',
          'Još nemaš popis? [Download template] daje prazan, koji samo ispuniš.',
        ),
      ],
    },
    {
      id: 'correct-entry',
      title: say('Correct or remove a boat', 'Ispravi ili makni brod'),
      parts: [
        {
          steps: [
            say(
              'A wrong name, club or sail number: press the pencil in that row, correct it and press [Save changes]. This works at any time, also when racing has started.',
              'Krivo ime, klub ili broj jedra: pritisni olovku u tom retku, ispravi i pritisni [Save changes]. To možeš u svako doba, i kad su utrke počele.',
            ),
            say(
              'A boat that is not coming: press the bin in that row, then [Remove boat].',
              'Brod koji ne dolazi: pritisni kantu u tom retku, pa [Remove boat].',
            ),
          ],
          picture: 'correct-entry',
        },
      ],
      notes: [
        say(
          'Once racing has started the bin is gone: a boat that has raced stays in the results. If she goes home, give her **WTH** (withdrawn) in her next race.',
          'Kad utrke počnu, kante više nema: brod koji je jedrio ostaje u rezultatima. Ako ode kući, u sljedećoj utrci daj mu **WTH** (povučen).',
        ),
      ],
    },
    {
      id: 'late-boat',
      title: say(
        'A boat comes after the start',
        'Brod stigne nakon početka utrka',
      ),
      parts: [
        {
          steps: [
            say(
              'On [Entries] press [Add a late boat…], fill in the form and press [Add sailor].',
              'Na stranici [Entries] pritisni [Add a late boat…], ispuni obrazac i pritisni [Add sailor].',
            ),
          ],
          picture: 'late-boat',
        },
        {
          steps: [
            say(
              'Choose what she scores in the races she missed. If you are not sure, leave **DNC**: that is the rule.',
              'Odaberi što dobiva za propuštene utrke. Ako ne znaš, ostavi **DNC**: tako kaže pravilo.',
            ),
            say(
              'Press the green button, for example [Add CRO 12].',
              'Pritisni zeleni gumb, na primjer [Add CRO 12].',
            ),
          ],
          picture: 'late-question',
        },
      ],
    },
    {
      id: 'starting-list',
      title: say('Print the starting list', 'Ispiši startnu listu'),
      parts: [
        {
          steps: [
            say(
              'On [Entries] press [Export starting list…] above the list.',
              'Na stranici [Entries] pritisni [Export starting list…] iznad popisa.',
            ),
          ],
        },
        {
          steps: [
            say(
              'On the left choose the language and what the sheet shows.',
              'Lijevo odaberi jezik i što će pisati na listi.',
            ),
            say(
              'Press [Print…], or save it as [PDF] or [Excel].',
              'Pritisni [Print…] ili spremi kao [PDF] ili [Excel].',
            ),
          ],
          picture: 'starting-list',
        },
      ],
    },
  ],
};

const SCORING: ManualChapter = {
  id: 'scoring',
  title: say('Heats and races', 'Heatovi i utrke'),
  screen: 'scoring',
  topics: [
    {
      id: 'make-heats',
      title: say('Make the heats', 'Napravi heatove'),
      intro: say(
        'Enter every boat first. At most 20 boats sail in one heat.',
        'Prvo upiši sve brodove. U jednom heatu jedri najviše 20 brodova.',
      ),
      parts: [
        {
          steps: [
            say('Open the page [Scoring].', 'Otvori stranicu [Scoring].'),
            say(
              'Choose the number of heats. With up to 20 boats leave 1.',
              'Odaberi broj heatova. Do 20 brodova ostavi 1.',
            ),
            say(
              'Press [Create heats]. The app divides the boats.',
              'Pritisni [Create heats]. Aplikacija sama podijeli brodove.',
            ),
          ],
          picture: 'make-heats',
        },
      ],
      notes: [
        say(
          'Another number of heats after all? Until the first race is scored, change the number and press [Recreate heats].',
          'Ipak treba drugi broj heatova? Dok prva utrka nije upisana, promijeni broj i pritisni [Recreate heats].',
        ),
      ],
    },
    {
      id: 'move-boat',
      title: say('Move a boat to another heat', 'Premjesti brod u drugi heat'),
      intro: say(
        'Possible with two or more heats, until the first race is scored.',
        'Može kad su barem dva heata, dok prva utrka nije upisana.',
      ),
      parts: [
        {
          steps: [
            say(
              'In the row of the boat open [Move…] and choose the heat.',
              'U retku broda otvori [Move…] i odaberi heat.',
            ),
            say('Press [Move boat].', 'Pritisni [Move boat].'),
          ],
          picture: 'move-boat',
        },
      ],
    },
    {
      id: 'print-heats',
      title: say(
        'Print the heats and the scoring sheets',
        'Ispiši heatove i zapisnike',
      ),
      parts: [
        {
          steps: [
            say(
              'On [Scoring] press [Export heats…].',
              'Na stranici [Scoring] pritisni [Export heats…].',
            ),
          ],
        },
        {
          steps: [
            say(
              'For sheets to write the finish order on, tick **[[Scoring sheets]]**. Without it you get the list for the notice board.',
              'Za papire na koje se piše redoslijed u cilju označi **[[Scoring sheets]]**. Bez toga dobiješ popis za oglasnu ploču.',
            ),
            say(
              'Press [Print…], or save it as [PDF].',
              'Pritisni [Print…] ili spremi kao [PDF].',
            ),
          ],
          picture: 'print-heats',
        },
      ],
    },
    {
      id: 'score-race',
      title: say('Enter a race', 'Upiši utrku'),
      parts: [
        {
          steps: [
            say(
              'On [Scoring] press the green button, for example [Score Heat A1], or [Score this heat] on the card of the heat.',
              'Na stranici [Scoring] pritisni zeleni gumb, na primjer [Score Heat A1], ili [Score this heat] na kartici heata.',
            ),
          ],
          picture: 'open-race',
        },
        {
          steps: [
            say(
              'Type the sail numbers in the order they finished, with a space between them, and press Enter. You can also click the boats one by one.',
              'Upiši brojeve jedara redom kojim su ušli u cilj, s razmakom između njih, i pritisni Enter. Možeš i klikati brod po brod.',
            ),
            say(
              'A boat without a place: choose the code in her row, under **[[Penalty]]**. **DNF** is for one that did not finish, **DNS** for one that did not start.',
              'Brod bez mjesta: odaberi oznaku u njegovu retku, pod **[[Penalty]]**. **DNF** znači da nije završio, a **DNS** da nije startao.',
            ),
            say(
              'When every boat is in, press [Submit scores].',
              'Kad su svi brodovi upisani, pritisni [Submit scores].',
            ),
          ],
          picture: 'finish-order',
        },
      ],
      notes: [
        say(
          'Must you stop halfway? The order you have typed is kept, also if the computer goes off. Open the same heat again and go on.',
          'Moraš prekinuti na pola? Upisani redoslijed ostaje, i kad se računalo ugasi. Otvori isti heat i nastavi.',
        ),
      ],
    },
    {
      id: 'fix-while-typing',
      title: say(
        'A mistake while typing the order',
        'Pogreška pri upisu redoslijeda',
      ),
      parts: [
        {
          steps: [
            say(
              'Take back the last step with [Undo], as many times as needed.',
              'Zadnji korak vraća [Undo], koliko puta treba.',
            ),
            say(
              'A boat in the wrong place: move her with the arrows, or type the right place over the number at the left.',
              'Brod na krivom mjestu: pomakni ga strelicama ili upiši pravo mjesto preko broja lijevo.',
            ),
            say(
              'Two boats crossed the line together: press [Tie with above] on the second one.',
              'Dva broda ušla su u cilj zajedno: pritisni [Tie with above] kod drugoga.',
            ),
            say(
              'A boat that should not be there: press the red cross.',
              'Brod koji tu ne treba biti: pritisni crveni križić.',
            ),
          ],
          picture: 'fix-order',
        },
      ],
    },
    {
      id: 'next-round',
      title: say('The next round', 'Sljedeće kolo'),
      intro: say(
        'Only with two or more heats. With one heat just score the next race.',
        'Samo kad su barem dva heata. S jednim heatom samo upiši sljedeću utrku.',
      ),
      parts: [
        {
          steps: [
            say(
              'When every heat of the round is scored, press the green button, for example [Create round 2], then [Create heats]. The app makes the new heats from the standings.',
              'Kad su svi heatovi kola upisani, pritisni zeleni gumb, na primjer [Create round 2], pa [Create heats]. Aplikacija složi nove heatove prema poretku.',
            ),
          ],
          picture: 'next-round',
        },
      ],
      notes: [
        say(
          'Made too early? Press [Undo round], as long as none of its heats is scored.',
          'Prerano napravljeno? Pritisni [Undo round], dok nijedan heat tog kola nije upisan.',
        ),
      ],
    },
    {
      id: 'final-series',
      title: say('Start the Final Series', 'Počni finale'),
      intro: say(
        'With two or more heats the boats are divided at the end by the standings: the best sail in Gold, the next in Silver, and so on.',
        'Kad su barem dva heata, brodovi se na kraju podijele prema poretku: najbolji jedre u floti Gold, sljedeći u Silver i tako dalje.',
      ),
      parts: [
        {
          steps: [
            say(
              'When the last qualifying round is scored, press [Start Final Series].',
              'Kad je zadnje kvalifikacijsko kolo upisano, pritisni [Start Final Series].',
            ),
            say(
              'Read the question and press [Yes, Start Final Series].',
              'Pročitaj pitanje i pritisni [Yes, Start Final Series].',
            ),
          ],
          picture: 'final-series',
        },
      ],
      notes: [
        say(
          'From then on each fleet is scored as a heat was. If it was too early, take it back in [Undo / History].',
          'Otad se svaka flota upisuje kao dosad heat. Ako je bilo prerano, vrati to u [Undo / History].',
        ),
      ],
    },
  ],
};

const RESULTS: ManualChapter = {
  id: 'leaderboard',
  title: say('Results', 'Rezultati'),
  screen: 'leaderboard',
  topics: [
    {
      id: 'read-standings',
      title: say('Where do these points come from?', 'Odakle ovi bodovi?'),
      parts: [
        {
          steps: [
            say(
              'On [Leaderboard] click the number in the column **[[Net]]**. The app shows every race of that boat and the rule for it.',
              'Na stranici [Leaderboard] klikni broj u stupcu **[[Net]]**. Aplikacija pokaže svaku utrku tog broda i pravilo za nju.',
            ),
          ],
          picture: 'net-points',
        },
      ],
      notes: [
        say(
          'A result in brackets is discarded: it does not count in **[[Net]]**. After 4 races one is discarded, after 8 two, then one more for every 8.',
          'Rezultat u zagradi je odbačen: ne ulazi u **[[Net]]**. Nakon 4 utrke odbacuje se jedna, nakon 8 dvije, pa još jedna na svakih 8.',
        ),
        say(
          'A star and grey numbers: the round is not finished yet, so it does not count yet.',
          'Zvjezdica i sivi brojevi: kolo još nije gotovo, pa se još ne računa.',
        ),
      ],
    },
    {
      id: 'correct-result',
      title: say('Correct a result', 'Ispravi rezultat'),
      parts: [
        {
          steps: [
            say(
              'On [Leaderboard] press [Edit results]. During the Final Series the buttons are [Edit final] and [Edit qualifying].',
              'Na stranici [Leaderboard] pritisni [Edit results]. Za vrijeme finala gumbi su [Edit final] i [Edit qualifying].',
            ),
          ],
          picture: 'edit-results',
        },
        {
          steps: [
            say(
              'Type the right place over the wrong one. The other boats of that race make room by themselves.',
              'Upiši pravo mjesto preko krivoga. Ostali brodovi u toj utrci sami se pomaknu.',
            ),
            say(
              'For a boat without a place choose the code in the menu beside it, for example **DSQ** (disqualified) or **DNF** (did not finish).',
              'Za brod bez mjesta odaberi oznaku u izborniku pokraj, na primjer **DSQ** (diskvalificiran) ili **DNF** (nije završio).',
            ),
            say(
              'Read what will change, then press [Save changes].',
              'Pročitaj što će se promijeniti, pa pritisni [Save changes].',
            ),
          ],
          picture: 'edit-cell',
        },
      ],
      notes: [
        say(
          'Two boats finished together: choose **[[Level with the boat ahead]]** for the second one.',
          'Dva broda ušla su zajedno: kod drugoga odaberi **[[Level with the boat ahead]]**.',
        ),
        say(
          'Nothing is saved before [Save changes]. [Cancel editing] throws the corrections away.',
          'Ništa se ne sprema prije [Save changes]. [Cancel editing] odbacuje ispravke.',
        ),
      ],
    },
    {
      id: 'redress',
      title: say('Give redress (RDG)', 'Dodijeli zadovoljštinu (RDG)'),
      intro: say(
        'When the protest committee gives a boat other points for a race.',
        'Kad žiri brodu dodijeli druge bodove za utrku.',
      ),
      parts: [
        {
          steps: [
            say(
              'On [Leaderboard] press [Edit results].',
              'Na stranici [Leaderboard] pritisni [Edit results].',
            ),
            say(
              'In the menu of that race choose **RDG1** (average of all her races), **RDG2** (average of the races you choose) or **RDG3** (points you type).',
              'U izborniku te utrke odaberi **RDG1** (prosjek svih njegovih utrka), **RDG2** (prosjek utrka koje odabereš) ili **RDG3** (bodove upišeš).',
            ),
            say(
              'RDG2: tick the races and press [Use these races]. RDG3: type the points beside it.',
              'RDG2: označi utrke i pritisni [Use these races]. RDG3: upiši bodove pokraj oznake.',
            ),
            say('Press [Save changes].', 'Pritisni [Save changes].'),
          ],
          picture: 'redress',
        },
      ],
      notes: [
        say(
          'Redress changes the points of no other boat.',
          'Zadovoljština ne mijenja bodove drugih brodova.',
        ),
      ],
    },
    {
      id: 'compare',
      title: say(
        'Why is one boat ahead of the other?',
        'Zašto je jedan brod ispred drugoga?',
      ),
      parts: [
        {
          steps: [
            say(
              'On [Leaderboard] press [Compare].',
              'Na stranici [Leaderboard] pritisni [Compare].',
            ),
            say(
              'Click the two boats in the table. The app shows their races side by side and how a tie is broken.',
              'Klikni dva broda u tablici. Aplikacija pokaže njihove utrke jednu uz drugu i kako se rješava izjednačenje.',
            ),
            say(
              'When you are done press [Exit compare].',
              'Kad završiš, pritisni [Exit compare].',
            ),
          ],
          picture: 'compare',
        },
      ],
    },
    {
      id: 'print-results',
      title: say('Print or send the results', 'Ispiši ili pošalji rezultate'),
      parts: [
        {
          steps: [
            say(
              'On [Leaderboard] press [Export…].',
              'Na stranici [Leaderboard] pritisni [Export…].',
            ),
          ],
        },
        {
          steps: [
            say(
              'On the left choose the language, the status (provisional or final), the logo and what is shown. On the right you see the sheet.',
              'Lijevo odaberi jezik, status (privremeno ili konačno), logotip i što se prikazuje. Desno vidiš kako izgleda.',
            ),
            say(
              'For paper press [Print…]. To send it by e-mail save it as [PDF]. For the club’s web page save it as [HTML].',
              'Za papir pritisni [Print…]. Za slanje e-poštom spremi kao [PDF]. Za web-stranicu kluba spremi kao [HTML].',
            ),
          ],
          picture: 'print-results',
        },
      ],
    },
  ],
};

const UNDO: ManualChapter = {
  id: 'undo',
  title: say('Taking back a mistake', 'Vraćanje pogreške'),
  topics: [
    {
      id: 'undo-last',
      title: say('Take back the last change', 'Vrati zadnju promjenu'),
      intro: say(
        'Everything can be taken back: a race, a correction, a removed boat, the heats.',
        'Sve se može vratiti: utrka, ispravak, maknut brod, heatovi.',
      ),
      parts: [
        {
          steps: [
            say(
              'Press [Undo / History] at the top. It is there on every page of the event.',
              'Pritisni [Undo / History] na vrhu. Nalazi se na svakoj stranici natjecanja.',
            ),
          ],
        },
        {
          steps: [
            say(
              'Read what the last change was, and press [Undo last change].',
              'Pročitaj koja je bila zadnja promjena i pritisni [Undo last change].',
            ),
            say(
              'The app says what will be taken back. Press [Yes, undo it].',
              'Aplikacija kaže što će vratiti. Pritisni [Yes, undo it].',
            ),
          ],
          picture: 'undo-last',
        },
      ],
    },
    {
      id: 'go-back',
      title: say('Go back further', 'Vrati se dalje unatrag'),
      parts: [
        {
          steps: [
            say(
              'Press [Undo / History]. The newest change is at the top.',
              'Pritisni [Undo / History]. Najnovija promjena je na vrhu.',
            ),
            say(
              'Find the last line that was still right, and press [Go back to here] in it.',
              'Nađi zadnji redak koji je još bio točan i u njemu pritisni [Go back to here].',
            ),
          ],
          picture: 'go-back',
        },
        {
          steps: [
            say(
              'The app lists every change it will take back. If that is right, press [Yes, go back].',
              'Aplikacija nabroji sve promjene koje će vratiti. Ako je to u redu, pritisni [Yes, go back].',
            ),
          ],
          picture: 'go-back-question',
        },
      ],
    },
    {
      id: 'bring-back',
      title: say('Too much was taken back', 'Vraćeno je previše'),
      intro: say(
        'Nothing is lost: what was taken back stays on the list.',
        'Ništa nije izgubljeno: ono što je vraćeno ostaje na popisu.',
      ),
      parts: [
        {
          steps: [
            say(
              'In [Undo / History] press [Bring everything back].',
              'U [Undo / History] pritisni [Bring everything back].',
            ),
            say(
              'Or bring back only a part: press [Return to here] in the last line you want.',
              'Ili vrati samo dio: pritisni [Return to here] u zadnjem retku koji želiš.',
            ),
          ],
          picture: 'bring-back',
        },
      ],
      notes: [
        say(
          'Also when you have changed something else since: what was taken back stays on the list, and [Return to here] leads back to it.',
          'I kad je poslije toga nešto drugo promijenjeno: sve vraćeno ostaje na popisu, a [Return to here] vodi natrag na to.',
        ),
      ],
    },
    {
      id: 'race-again',
      title: say(
        'A whole race was entered wrongly',
        'Cijela utrka je krivo upisana',
      ),
      parts: [
        {
          steps: [
            say(
              'On [Scoring] press [Undo this heat] on the card of the heat (or [Undo race 2]), then [Undo race].',
              'Na stranici [Scoring] pritisni [Undo this heat] na kartici heata (ili [Undo race 2]), pa [Undo race].',
            ),
          ],
          picture: 'undo-heat',
        },
        {
          steps: [
            say(
              'Open the heat again and press [Bring the order back]. The old finish order is there, so you correct only what was wrong.',
              'Ponovno otvori heat i pritisni [Bring the order back]. Vrati se stari redoslijed, pa ispraviš samo ono što je krivo.',
            ),
            say('Press [Submit scores].', 'Pritisni [Submit scores].'),
          ],
          picture: 'bring-order',
        },
      ],
    },
  ],
};

const SAFETY: ManualChapter = {
  id: 'safety',
  title: say('Copies and trouble', 'Kopije i problemi'),
  topics: [
    {
      id: 'usb',
      title: say('Keep a copy on a USB stick', 'Kopija na USB sticku'),
      intro: say(
        'If the computer breaks, the results are on the stick. Do this before the first race.',
        'Ako se računalo pokvari, rezultati su na sticku. Napravi to prije prve utrke.',
      ),
      parts: [
        {
          steps: [
            say(
              'Put a stick in the computer. Press [Help], then [Copy on a USB stick…].',
              'Stavi stick u računalo. Pritisni [Help], pa [Copy on a USB stick…].',
            ),
            say(
              'Press [Choose the USB stick…] and choose the stick. From then on the app copies every change by itself.',
              'Pritisni [Choose the USB stick…] i odaberi stick. Otad aplikacija sama kopira svaku promjenu.',
            ),
          ],
          picture: 'usb',
        },
      ],
      notes: [
        say(
          'The time of the last copy is at the top of the window. “[[No USB copy]]” there means that the stick is out: put it back.',
          'Vrijeme zadnje kopije piše na vrhu prozora. Ako tamo piše „[[No USB copy]]”, stick nije u računalu: vrati ga.',
        ),
      ],
    },
    {
      id: 'other-computer',
      title: say('Go on at another computer', 'Nastavi na drugom računalu'),
      parts: [
        {
          steps: [
            say(
              'Open the app on the other computer and put the stick in.',
              'Otvori aplikaciju na drugom računalu i stavi stick.',
            ),
            say(
              'On the first page press [Import from backup…].',
              'Na prvoj stranici pritisni [Import from backup…].',
            ),
            say(
              'On the stick open the folder “IOM Regatta Manager” and choose the file with the name of your event.',
              'Na sticku otvori mapu „IOM Regatta Manager” i odaberi datoteku s imenom natjecanja.',
            ),
          ],
          picture: 'import-backup',
        },
      ],
      notes: [
        say(
          'The history comes with it, so everything can be undone there too.',
          'S natjecanjem dolazi i povijest, pa se i tamo sve može vratiti.',
        ),
        say(
          'Without a stick: in [Undo / History] press [Backup file] and save the event to a file.',
          'Bez sticka: u [Undo / History] pritisni [Backup file] i spremi natjecanje u datoteku.',
        ),
      ],
    },
    {
      id: 'messages',
      title: say('A message comes up', 'Pojavi se poruka'),
      parts: [],
      notes: [
        say(
          '**Red or yellow:** the first line says what did not happen, the next one why and what to do. What the app refused has changed nothing.',
          '**Crvena ili žuta:** prvi redak kaže što nije uspjelo, sljedeći zašto i što napraviti. Ono što je aplikacija odbila nije ništa promijenilo.',
        ),
        say(
          '**An unexpected problem with a code:** check the last thing you did before going on. If it comes again, report it.',
          '**Neočekivana greška s oznakom:** prije nastavka provjeri zadnje što je napravljeno. Ako se ponovi, prijavi problem.',
        ),
        say(
          '**“[[Automatic backup failed]]”:** the results are still saved, but the disk is full. Free some space.',
          '**„[[Automatic backup failed]]”:** rezultati se i dalje spremaju, ali disk je pun. Oslobodi malo mjesta.',
        ),
        say(
          '**The app does not respond:** close it and open it again. What was submitted is saved, and so is a half-typed finish order.',
          '**Aplikacija ne reagira:** zatvori je i ponovno otvori. Upisane utrke su spremljene, a i dopola upisan redoslijed.',
        ),
        say(
          '**The app or its window closed by itself:** it says so when it opens again, with the reason if it knows it. What was submitted is saved.',
          '**Aplikacija ili njezin prozor se sam zatvorio:** kad se ponovno otvori, to i kaže, zajedno s razlogom ako ga zna. Predane utrke su spremljene.',
        ),
      ],
    },
    {
      id: 'report',
      title: say('Report a problem', 'Prijavi problem'),
      parts: [
        {
          steps: [
            say(
              'Press [Help], then [Report a problem…].',
              'Pritisni [Help], pa [Report a problem…].',
            ),
            say(
              'Choose what kind of problem it is and write what went wrong. Croatian is fine.',
              'Odaberi vrstu problema i napiši što nije u redu. Može na hrvatskom.',
            ),
            say(
              'Press [Send report]. Without internet it is kept, and sent later by itself.',
              'Pritisni [Send report]. Bez interneta prijava ostaje spremljena i pošalje se sama kasnije.',
            ),
          ],
          picture: 'report',
        },
      ],
    },
    {
      id: 'text-size',
      title: say('Make the text larger', 'Povećaj slova'),
      parts: [
        {
          steps: [
            say('Press [Help] at the top.', 'Pritisni [Help] na vrhu.'),
            say(
              'At the bottom of the menu choose [Large] or [Largest].',
              'Na dnu izbornika odaberi [Large] ili [Largest].',
            ),
          ],
          picture: 'text-size',
        },
      ],
    },
  ],
};

const WORDS: ManualChapter = {
  id: 'words',
  title: say('Words and codes', 'Pojmovi i oznake'),
  topics: [
    {
      id: 'terms',
      title: say('Words used in the app', 'Pojmovi u aplikaciji'),
      parts: [],
      notes: [
        say(
          '**Heat:** the boats that sail together. Up to 20.',
          '**Heat:** brodovi koji jedre zajedno. Najviše 20.',
        ),
        say(
          '**Round:** every heat has sailed once.',
          '**Kolo:** svaki je heat jedrio jednom.',
        ),
        say(
          '**Qualifying Series:** the first part, in which the heats are mixed after each round. **Q1** is its first race.',
          '**Kvalifikacije:** prvi dio, u kojem se heatovi miješaju nakon svakog kola. **Q1** je prva utrka.',
        ),
        say(
          '**Final Series:** the second part, in fleets by the standings (Gold, Silver…). **F1** is its first race.',
          '**Finale:** drugi dio, u flotama prema poretku (Gold, Silver…). **F1** je prva utrka.',
        ),
        say(
          '**[[Total]] and [[Net]]:** all points, and the points without the discarded races. [[Net]] decides.',
          '**[[Total]] i [[Net]]:** svi bodovi, i bodovi bez odbačenih utrka. Odlučuje [[Net]].',
        ),
        say(
          '**Discard:** the worst race of a boat, which does not count.',
          '**Odbačena utrka:** najlošija utrka broda, koja se ne računa.',
        ),
        say(
          '**Tie:** two boats with equal points. Their races decide who is ahead; [Compare] shows how.',
          '**Izjednačenje:** dva broda s jednakim bodovima. O redoslijedu odlučuju njihove utrke, a [Compare] pokaže kako.',
        ),
        say(
          '**Redress:** points given by the protest committee.',
          '**Zadovoljština:** bodovi koje dodijeli žiri.',
        ),
        say(
          '**SHRS and RRS:** the rules the app scores by, the Simple Heat Racing System and the Racing Rules of Sailing.',
          '**SHRS i RRS:** pravila po kojima aplikacija boduje, Simple Heat Racing System i Regatna pravila jedrenja.',
        ),
      ],
    },
    {
      id: 'codes',
      title: say('Codes: DNF, OCS, DSQ…', 'Oznake: DNF, OCS, DSQ…'),
      intro: say(
        'Choose a code while entering a race under **[[Penalty]]**, or later with [Edit results].',
        'Oznaku odaberi pri upisu utrke pod **[[Penalty]]** ili kasnije s [Edit results].',
      ),
      parts: [],
      hasCodes: true,
    },
  ],
};

export const MANUAL: ManualChapter[] = [
  START,
  ENTRIES,
  SCORING,
  RESULTS,
  UNDO,
  SAFETY,
  WORDS,
];
