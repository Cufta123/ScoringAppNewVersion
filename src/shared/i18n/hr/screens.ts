/**
 * The Croatian for every text of the screens, by its English (`t()`, `<T>`).
 * Plain words, "ti", and nothing that says whether a person is a man or a
 * woman; a boat is "brod" (he). Words used everywhere: natjecanje (event),
 * prijave (entries), bodovanje (scoring), poredak (leaderboard), kolo (round),
 * utrka (race), heat, flota (fleet), oznaka (code), odbačeni rezultat
 * (discard). A heat's name is said after "heat": fill.ts then leaves out its
 * own "Heat" ("u heatu {heat}" gives "u heatu B2").
 */
const SCREENS = {
  // The frame of the app
  'Automatic backups are working again.':
    'Automatske sigurnosne kopije opet rade.',
  'Skip to main content': 'Preskoči na sadržaj',
  'Something went wrong': 'Nešto nije u redu',
  'This screen hit an unexpected error and could not be displayed. Your event data is safe. Reload the screen, or go back to the home page.':
    'Dogodila se neočekivana greška i ovaj se ekran ne može prikazati. Podaci natjecanja su sigurni. Učitaj ekran ponovno ili se vrati na početnu stranicu.',
  Reload: 'Učitaj ponovno',
  'Go home': 'Na početnu stranicu',
  'Report this problem': 'Prijavi ovaj problem',
  'Go to home page': 'Na početnu stranicu',
  'IOM Regatta Manager': 'IOM Regatta Manager',
  'Event sections': 'Stranice natjecanja',
  Entries: 'Prijave',
  Scoring: 'Bodovanje',
  Leaderboard: 'Poredak',
  "Take back a mistake, see every change, and the event's backup file":
    'Poništi pogrešku, pogledaj sve promjene i spremi natjecanje u datoteku',
  'Undo / History': 'Poništi / Povijest',
  'The copy on the USB stick cannot be made now. Press to see why.':
    'Kopija na USB stick sad se ne može napraviti. Pritisni da vidiš zašto.',
  'Last copy on the USB stick: {when}': 'Zadnja kopija na USB sticku: {when}',
  'none yet': 'još nijedna',
  'No USB copy': 'Nema USB kopije',
  'USB copy {when}': 'USB kopija {when}',
  'USB copy…': 'USB kopija…',
  Help: 'Pomoć',
  Tutorial: 'Vježba',
  'Learn the app on a small practice regatta':
    'Nauči aplikaciju na maloj regati za vježbu',
  'User manual': 'Priručnik',
  'How to do each thing, with pictures': 'Kako se što radi, sa slikama',
  'Quick guide to print…': 'Kratke upute za ispis…',
  'One page, in English or Croatian': 'Jedna stranica, hrvatski ili engleski',
  'Copy on a USB stick…': 'Kopija na USB stick…',
  'Keeps your events safe if this computer breaks':
    'Čuva natjecanja ako se ovo računalo pokvari',
  'Report a problem…': 'Prijavi problem…',
  "Sends it to the developer, with this event's data":
    'Šalje se autoru aplikacije, s podacima ovog natjecanja',
  '{list} and {last}': '{list} i {last}',

  // The tutorial and the manual (their own long texts are in both languages
  // where they are written: tutorial/, manual/chapters.ts)
  'Not now': 'Ne sad',
  'Start the tutorial': 'Počni vježbu',
  'First steps': 'Prvi koraci',
  'Two heats and the finals': 'Dva heata i finale',
  'End tutorial': 'Završi vježbu',
  'Go on': 'Nastavi',
  // Names the guides use for a longer text of the screen
  'Scoring sheets': 'Zapisnici za bodovanje',
  'Deleted events': 'Obrisana natjecanja',
  'Level with the boat ahead': 'Izjednačen s brodom ispred',
  'Take me back': 'Vrati me',
  'Finish##tutorial': 'Kraj',
  Next: 'Dalje',
  Back: 'Natrag',
  'Practise two heats': 'Vježbaj dva heata',
  'Do it for me': 'Napravi umjesto mene',
  'Watch…': 'Gledaj…',
  'Print the manual': 'Ispis priručnika',
  Print: 'Ispis',
  'How much': 'Koliko',
  'This page: {title}': 'Ova stranica: {title}',
  'This chapter: {title}': 'Ovo poglavlje: {title}',
  'The whole manual': 'Cijeli priručnik',
  'Language of the manual': 'Jezik priručnika',
  'For one page to keep beside the computer, use Help, then Quick guide to print.':
    'Za jednu stranicu pokraj računala odaberi Pomoć, pa Kratke upute za ispis.',

  'e.g. {example}': 'npr. {example}',
  'place {place}': '{place}. mjesto',
  '{boat} added.': '{boat}: dodano.',
  'M — Masters (Veteran)': 'M — masters (veterani)',
  'GM — Grand Masters (Master)': 'GM — grand masters (stariji veterani)',
  'L — Open (Senior)': 'L — seniori',
  'U25 — Under 25 (Junior)': 'U25 — do 25 godina (juniori)',
  'U16 — Under 16 (Kadet)': 'U16 — do 16 godina (kadeti)',
  Sailors: 'Jedriličari',
  Birthday: 'Datum rođenja',
  '{round} ({n} {n|heat|heats})': '{round} ({n} {n|heat|heata|heatova})',
  deleted: 'obrisano',
  'Practice regatta': 'Regata za vježbu',
  'Practice Bay': 'Rijeka',
  'Fill this in.': 'Ovo treba ispuniti.',
  'Choose one from the list.': 'Odaberi nešto s popisa.',
  'This is not a whole date yet.': 'Datum još nije cijeli.',
  'This must be {date} or later.': 'Najraniji mogući datum je {date}.',
  Language: 'Jezik',
  'Text size': 'Veličina slova',
  Normal: 'Obična',
  Large: 'Velika',
  Largest: 'Najveća',

  // Used in many places
  Cancel: 'Odustani',
  Close: 'Zatvori',
  Save: 'Spremi',
  'Saving…': 'Spremam…',
  'Save changes': 'Spremi promjene',
  Confirm: 'Potvrdi',
  Undo: 'Poništi',
  Open: 'Otvori',
  Today: 'Danas',
  Actions: 'Radnje',
  Add: 'Dodaj',
  Remove: 'Ukloni',
  Retry: 'Pokušaj ponovno',
  'Loading…': 'Učitavam…',
  'Loading data...': 'Učitavam podatke…',
  'Please wait…': 'Pričekaj…',
  '(optional)': '(nije obavezno)',
  Sunday: 'nedjelja',
  Monday: 'ponedjeljak',
  Tuesday: 'utorak',
  Wednesday: 'srijeda',
  Thursday: 'četvrtak',
  Friday: 'petak',
  Saturday: 'subota',
  'today at {time}': 'danas u {time}',
  '{day} at {time}': '{day} u {time}',
  Name: 'Ime',
  'First name': 'Ime',
  Surname: 'Prezime',
  Sailor: 'Jedriličar',
  Country: 'Država',
  Club: 'Klub',
  Model: 'Model',
  'Boat model': 'Model broda',
  Subgroup: 'Podskupina',
  'Sail #': 'Jedro',
  'Sail number': 'Broj jedra',
  Boat: 'Brod',
  Boats: 'Brodovi',
  Rank: 'Rang',
  Type: 'Tip',
  Race: 'Utrka',
  Place: 'Plasman',
  Penalty: 'Kazna',
  Result: 'Rezultat',
  Points: 'Bodovi',
  Total: 'Ukupno',
  Net: 'Neto',

  // The first page
  Events: 'Natjecanja',
  'Your events': 'Tvoja natjecanja',
  'New event': 'Novo natjecanje',
  'Could not load your events': 'Natjecanja se ne mogu učitati',
  'Your events may still be saved — the app just couldn’t read them right now. Please try again.':
    'Natjecanja su vjerojatno i dalje spremljena, samo se sad ne mogu pročitati. Pokušaj ponovno.',
  'Import from backup…': 'Uvezi iz datoteke…',
  'A backup file from this or another computer is added as a new event.':
    'Datoteka natjecanja s ovog ili drugog računala dodaje se kao novo natjecanje.',
  'How it works': 'Kako radi',
  '**Create an event** above with its name, place and dates.':
    '**Napravi natjecanje** gore: naziv, mjesto i datumi.',
  '**Open the event** and add sailors & boats (one by one, or import an Excel or CSV file).':
    '**Otvori natjecanje** i dodaj jedriličare i brodove (jednog po jednog ili iz Excel ili CSV datoteke).',
  '**Create heats** on the Scoring page, then score each race there.':
    '**Napravi heatove** na stranici Bodovanje, pa ondje upisuj svaku utrku.',
  '**Check the leaderboard** at any time — and print the starting list, heats and results in PDF, Excel or HTML.':
    '**Pogledaj poredak** kad god želiš i ispiši startnu listu, heatove i rezultate kao PDF, Excel ili HTML.',
  'Event name': 'Naziv natjecanja',
  'e.g. Spring Regatta 2026': 'npr. Proljetna regata 2026',
  Location: 'Mjesto',
  'e.g. Marina Bay': 'npr. Pula',
  'Start date': 'Prvi dan',
  'End date': 'Zadnji dan',
  'Advanced SHRS options': 'Napredne postavke SHRS-a',
  'Creating…': 'Radim…',
  'Create event': 'Napravi natjecanje',
  'Edit event': 'Uredi natjecanje',
  'Delete event': 'Obriši natjecanje',
  'Deleted events ({length})': 'Obrisana natjecanja ({length})',
  'Bring back {eventName}': 'Vrati natjecanje {eventName}',
  'Bring back': 'Vrati',
  'Delete {eventName} for good': 'Zauvijek obriši {eventName}',
  'Delete for good': 'Obriši zauvijek',

  // SHRS options of an event
  'Standard SHRS 5.4': 'Standardno, SHRS 5.4',
  'Custom thresholds list': 'Vlastiti popis pragova',
  'Never discard': 'Nikad ne odbacuj',
  'Enter comma-separated thresholds': 'Upiši pragove odvojene zarezom',
  'Qualifying assignment mode': 'Raspored u heatove u kvalifikacijama',
  'Progressive Assignment (3.1)': 'Raspored prema poretku (3.1)',
  'Pre-Assignments (3.2)': 'Unaprijed određeni raspored (3.2)',
  'Boats keep the heat they get for the first race for the whole qualifying series. Use the method the Notice of Race states.':
    'Brodovi cijelu kvalifikacijsku seriju ostaju u heatu koji dobiju za prvu utrku. Koristi način koji piše u raspisu regate.',
  'Race 1 is seeded 1, 2, 3 … 3, 2, 1; after that boats move by the Heat Movement Table. Use the method the Notice of Race states.':
    'Za prvu utrku brodovi se slažu 1, 2, 3 … 3, 2, 1, a poslije se sele prema tablici Heat Movement Table. Koristi način koji piše u raspisu regate.',
  'Locked: the qualifying series has started with this method.':
    'Zaključano: kvalifikacijska serija počela je na ovaj način.',
  'Final fleets over 20 boats': 'Finalne flote s više od 20 brodova',
  'Add a fleet (max 20 each)': 'Dodaj flotu (najviše 20 u svakoj)',
  'Ask, allow over 20 if confirmed': 'Pitaj i dopusti više od 20 uz potvrdu',
  'Used only when the Final Series is split (SHRS 2.3: at most 20 boats a fleet). There are as many fleets as qualifying heats (4.1), so a fleet can only pass 20 boats when boats were entered after the heats were made. Qualifying heats are always kept at 20 or fewer.':
    'Vrijedi samo pri podjeli za finale (SHRS 2.3: najviše 20 brodova u floti). Flota ima koliko i kvalifikacijskih heatova (4.1), pa flota može prijeći 20 brodova samo ako su neki prijavljeni nakon izrade heatova. Kvalifikacijski heatovi uvijek imaju najviše 20.',
  'Locked: the Final Series has already been split into fleets.':
    'Zaključano: brodovi su već podijeljeni u finalne flote.',
  'Examples: {list}': 'Primjeri: {list}',
  '{races} {races|race|races} = {n} {n|discard|discards}':
    '{races} {races|utrka|utrke|utrka} = {n} {n|odbačen|odbačena|odbačenih}',
  'Qualifying discards': 'Odbacivanje u kvalifikacijama',
  'Locked after first qualifying race.':
    'Zaključano nakon prve kvalifikacijske utrke.',
  'Finals discards': 'Odbacivanje u finalu',
  'Locked after first final race.': 'Zaključano nakon prve finalne utrke.',

  // The copy on a USB stick, and what came back from a copy
  'Your events are only on this computer.':
    'Natjecanja su samo na ovom računalu.',
  'Copy to a USB stick…': 'Kopiraj na USB stick…',
  'The USB stick has everything again.': 'Na USB sticku je opet sve.',
  'Last copy: **{when}**': 'Zadnja kopija: **{when}**',
  '**This folder is on the computer itself,** so the copy would be lost together with it. Choose a USB stick instead.':
    '**Ova je mapa na samom računalu,** pa bi kopija nestala zajedno s njim. Odaberi USB stick.',
  '**All your events are on the stick.** The app copies every change by itself.':
    '**Sva su natjecanja na sticku.** Aplikacija sama kopira svaku promjenu.',
  'Copy on a USB stick': 'Kopija na USB stick',
  'If this computer breaks or gets lost, the results on it are lost too. With a USB stick in the computer, the app keeps a copy of all your events on it, by itself, after every change.':
    'Ako se ovo računalo pokvari ili izgubi, izgubit će se i rezultati na njemu. Dok je USB stick u računalu, aplikacija nakon svake promjene sama sprema na njega kopiju svih natjecanja.',
  'Put the stick in the computer, then choose it here.':
    'Stavi stick u računalo, pa ga odaberi ovdje.',
  'Copying…': 'Kopiram…',
  'Choose the USB stick…': 'Odaberi USB stick…',
  'The copies are in the folder “{folder}” in':
    'Kopije su u mapi „{folder}”, u',
  'Copy now': 'Kopiraj sad',
  'Choose another stick…': 'Odaberi drugi stick…',
  'The copies already on the stick stay there':
    'Kopije koje su već na sticku ostaju',
  'Stop copying': 'Prestani kopirati',
  'If this computer breaks': 'Ako se ovo računalo pokvari',
  'Open IOM Regatta Manager on another computer.':
    'Otvori IOM Regatta Manager na drugom računalu.',
  'Put the stick in, and on the first screen press **Import from backup…**':
    'Stavi stick i na prvom ekranu pritisni **Uvezi iz datoteke…**',
  'Open the folder “{folder}” on the stick and choose the file with the name of your event.':
    'Otvori mapu „{folder}” na sticku i odaberi datoteku s nazivom natjecanja.',
  'Your data is back from a safety copy':
    'Podaci su vraćeni iz sigurnosne kopije',
  'The file with your results was damaged, for example by a sudden loss of power.':
    'Datoteka s rezultatima bila je oštećena, na primjer zbog nestanka struje.',
  'The file with your results was not on this computer any more.':
    'Datoteke s rezultatima više nije bilo na ovom računalu.',
  'The app opened its last safety copy, made {when}.':
    'Aplikacija je otvorila zadnju sigurnosnu kopiju, od: {when}.',
  '**Open your event and check the last races.** What was entered after that time is missing: enter it again.':
    '**Otvori natjecanje i provjeri zadnje utrke.** Što je upisano nakon tog vremena nedostaje: upiši to ponovno.',
  'Your USB stick has a newer copy, made {when}. To use it, press **Import from backup…** and choose the file with the name of your event, without a number like “(2)”: the numbered one is the older copy.':
    'Na USB sticku je novija kopija, od: {when}. Želiš li nju, pritisni **Uvezi iz datoteke…** i odaberi datoteku s nazivom natjecanja, bez broja kao što je „(2)”: ona s brojem je starija.',
  'OK, I will check': 'U redu, provjerit ću',

  // Entries
  'Loading event…': 'Učitavam natjecanje…',
  'Loading boats…': 'Učitavam brodove…',
  'One sailor': 'Jedan jedriličar',
  'Boats on file': 'Poznati brodovi',
  'Excel or CSV': 'Excel ili CSV',
  'Entries are closed.': 'Prijave su zatvorene.',
  'Racing has started. A boat that has raced stays in the results; if it goes home, score it WTH (withdrawn) in its next race.':
    'Utrke su počele. Brod koji je jedrio ostaje u rezultatima. Ako odlazi kući, u sljedećoj utrci daj mu WTH (povučen).',
  '{sail} - {model} (Sailor: {who})': '{sail} - {model} (Jedri: {who})',
  'Go to Scoring': 'Na bodovanje',
  'Add a late boat': 'Dodaj brod koji kasni',
  'Add a late boat…': 'Dodaj brod koji kasni…',
  'Close late entry': 'Zatvori kasnu prijavu',
  'Add sailors': 'Dodaj jedriličare',
  'When you press Add, the app asks what the boat scores in the races it missed.':
    'Kad pritisneš Dodaj, aplikacija pita koliko bodova brod dobiva za propuštene utrke.',
  'How to add': 'Kako dodati',
  'Boats already on this computer from earlier events.':
    'Brodovi koji su na ovom računalu od ranijih natjecanja.',
  'Search and select boats…': 'Traži i odaberi brodove…',
  'Select at least one boat first': 'Prvo odaberi barem jedan brod',
  'Add boats': 'Dodaj brodove',
  'Add boats to the event first': 'Prvo prijavi brodove',
  'Export starting list…': 'Ispis startne liste…',
  'e.g. JK Opatija': 'npr. JK Opatija',
  'Add sailor': 'Dodaj jedriličara',
  'Edit sailor': 'Uredi jedriličara',
  'Edit {who}': 'Uredi: {who}',
  'Edit sailor and boat': 'Uredi jedriličara i brod',
  'Remove boat {sailNumber} from event':
    'Ukloni brod {sailNumber} iz natjecanja',
  'Remove boat from event': 'Ukloni brod iz natjecanja',
  'Select subgroup…': 'Odaberi podskupinu…',
  'Select country…': 'Odaberi državu…',
  '{country} (not on the list)': '{country} (nije na popisu)',
  saves: 'sprema',
  cancels: 'odustaje',
  'No sailors registered yet. Use **Add sailors** above to add them one by one, or import a whole list from an Excel or CSV file.':
    'Još nema prijavljenih. Pod **Dodaj jedriličare** gore dodaj ih jednog po jednog ili uvezi cijeli popis iz Excel ili CSV datoteke.',
  'All {length} are still entered.': 'Svih {length} i dalje je prijavljeno.',
  'Choose sailors file': 'Odaberi datoteku s jedriličarima',
  'Importing…': 'Uvozim…',
  'Choose Excel or CSV file': 'Odaberi Excel ili CSV datoteku',
  'Download template': 'Spremi predložak',
  'A list you already have is fine: the first row must name the columns. Needed: **First name, Surname, Country** (CRO, SLO…) and **Sail number**. If you have them: Club, Subgroup (M, GM, L, U25, U16), Boat model, Birthday.':
    'Može i popis koji već imaš: u prvom retku moraju biti nazivi stupaca. Potrebno: **Ime, Prezime, Država** (CRO, SLO…) i **Broj jedra**. Ako imaš i to: Klub, Podskupina (M, GM, L, U25, U16), Model broda, Datum rođenja.',
  '{n} {n|row|rows} hidden in Excel (by a filter, for example) {n|is|are} left out. To import {n|it|them} too, show all rows in Excel, save the file and choose it again.':
    '{n} {n|redak skriven je|retka skrivena su|redaka skriveno je} u Excelu (na primjer filtrom) i {n|ne uvozi|ne uvoze|ne uvozi} se. Želiš li i {n|njega|njih|njih}, prikaži u Excelu sve retke, spremi datoteku i odaberi je ponovno.',
  'Import {n} {n|sailor|sailors}':
    'Uvezi {n} {n|jedriličara|jedriličara|jedriličara}',
  'Import {n} {n|sailor|sailors}, leave those out':
    'Uvezi {n} {n|jedriličara|jedriličara|jedriličara}, bez ovih',
  '**{n}** {n|row|rows} found in **{file}**. Check this is the right file, then confirm.':
    'U datoteci **{file}** {n|je|su|je} **{n}** {n|redak|retka|redaka}. Provjeri je li to prava datoteka, pa potvrdi.',
  '…and {n} more {n|row|rows}.': '…i još {n} {n|redak|retka|redaka}.',
  '**{n} {n|row|rows} will be left out, because something is missing.** Correct the file and choose it again, or add {n|this one|them} by hand afterwards.':
    '**{n} {n|redak se ne uvozi|retka se ne uvoze|redaka se ne uvozi} jer nešto nedostaje.** Ispravi datoteku i odaberi je ponovno ili {n|ga|ih|ih} poslije dodaj ručno.',
  '**{n} {n|sail number is|sail numbers are} already registered to another sailor.** Entered anyway, the boat races under the registered sailor, not the name in the file.':
    '**{n} {n|broj jedra već pripada|broja jedra već pripadaju|brojeva jedra već pripada} nekom drugom.** Ako se svejedno prijavi, brod jedri pod već upisanim imenom, a ne pod imenom iz datoteke.',
  'Line {line}: {sail} — the file says **{typed}**, registered to **{owner}**':
    'Redak {line}: {sail} — u datoteci piše **{typed}**, a upisano je **{owner}**',
  '…and {n} more.': '…i još {n}.',
  'Import all, use the registered sailors': 'Uvezi sve, s već upisanim imenima',
  '{n} new {n|boat|boats} created':
    '{n} {n|novi brod dodan|nova broda dodana|novih brodova dodano}',
  '{n} existing {n|boat|boats} added to event':
    '{n} {n|poznati brod prijavljen|poznata broda prijavljena|poznatih brodova prijavljeno}',
  '{n} already in event': '{n} već u natjecanju',
  '{n} invalid {n|row|rows} skipped':
    '{n} {n|neispravan redak preskočen|neispravna retka preskočena|neispravnih redaka preskočeno}',
  '{n} left out (boat registered to another sailor)':
    '{n} izostavljeno (brod je upisan na drugo ime)',
  'all boats were already registered': 'svi su brodovi već bili prijavljeni',
  'No rows were imported.': 'Nijedan redak nije uvezen.',

  // A boat entered after the start of racing
  'Q1 to Q{last}': 'Q1 do Q{last}',
  'Which heat does she sail in?': 'U kojem heatu jedri?',
  '{heat} ({n} {n|boat|boats}, suggested)':
    '{heat} ({n} {n|brod|broda|brodova}, prijedlog)',
  '{heat} ({n} {n|boat|boats})': '{heat} ({n} {n|brod|broda|brodova})',
  'She sails in **{heat}**, from race {race} on.':
    'Jedri u heatu **{heat}**, od {race}. utrke.',
  'She sails in **{heat}**.': 'Jedri u heatu **{heat}**.',
  'Every heat has 20 boats, the most the rules allow (SHRS 2.3). She has **no heat** until the Final Series, and is DNC in every race before it.':
    'Svaki heat ima 20 brodova, najviše što pravila dopuštaju (SHRS 2.3). Ovaj brod **nema heat** do finala i u svakoj utrci prije njega ima DNC.',
  'No heat of round {round} is left for her. She sails **from round {next}**: the app puts her in its smallest heat when you create it. If you start the Final Series instead, she sails in that.':
    'U {round}. kolu više nema heata za ovaj brod. Jedri **od {next}. kola**: kad ga napraviš, aplikacija ga stavlja u najmanji heat. Ako umjesto toga počneš finale, jedri u finalu.',
  '{boat} is entered after the start of racing':
    '{boat} se prijavljuje nakon početka utrka',
  '{who} missed {n} {n|race|races} ({races}). What does {boat} score in {n|it|them}?':
    '{who}: {n|propuštena je|propuštene su|propušteno je} {n} {n|utrka|utrke|utrka} ({races}). Koliko bodova {boat} dobiva za {n|nju|njih|njih}?',
  'DNC: {points} points in each': 'DNC: {points} bodova u svakoj',
  'DNC: {points} points': 'DNC: {points} bodova',
  'The rule for a boat that was not there. Not sure? Choose this.':
    'Pravilo za brod kojeg nije bilo. Nije jasno? Odaberi ovo.',
  'Average points (RDG)': 'Prosjek bodova (RDG)',
  'Of the races she sails. Only if the protest committee decided so.':
    'Od utrka koje će jedriti. Samo ako je tako odlučio odbor za proteste.',
  'Other points (RDG)': 'Drugi bodovi (RDG)',
  'Only if the protest committee decided so. You type them.':
    'Samo ako je tako odlučio odbor za proteste. Bodove upisuješ ti.',
  'Points in each race': 'Bodovi u svakoj utrci',
  'Type points from 0.1 to 99, with at most one decimal.':
    'Upiši bodove od 0.1 do 99, s najviše jednom decimalom.',
  'With her the largest heat has {boats} boats, so DNF, DNS, DNC and the like score **{points}** points instead of {before} for every boat, in the races already sailed too (SHRS 5.2).':
    'S ovim brodom najveći heat ima {boats} brodova, pa DNF, DNS, DNC i slične oznake svakom brodu nose **{points}** bodova umjesto {before}, i u već odjedrenim utrkama (SHRS 5.2).',
  'Did she sail the last race, and was only not on the list? Press Cancel, undo that race on the Scoring page, add her to its heat and score it again. Its finish order can be brought back.':
    'Je li brod jedrio zadnju utrku, a samo nije bio na popisu? Pritisni Odustani, na stranici Bodovanje poništi tu utrku, dodaj brod u njezin heat i upiši je ponovno. Redoslijed ulaska u cilj može se vratiti.',
  'Add {boat}': 'Dodaj {boat}',
  'Press **Recreate heats** to divide the fleet again with {n|her|them} included. If the heats are published already, add {n|her|them} to one of them here instead: the other boats then stay where they are.':
    'Pritisni **Napravi heatove ponovno** da se svi brodovi podijele iznova, zajedno s {n|njim|njima|njima}. Ako su heatovi već objavljeni, radije {n|ga|ih|ih} ovdje dodaj u jedan od njih: ostali brodovi tada ostaju gdje jesu.',
  'Add {n|her|them} to the heat to sail from the next race on. Races missed are scored DNC (RRS A5.1).':
    'Dodaj {n|ga|ih|ih} u heat pa {n|jedri|jedre|jedre} od sljedeće utrke. Propuštene utrke boduju se kao DNC (RRS A5.1).',
  'Add {n|her|them} to a heat of this round that has not raced yet. Races missed are scored DNC (RRS A5.1).':
    'Dodaj {n|ga|ih|ih} u heat ovog kola koji još nije jedrio. Propuštene utrke boduju se kao DNC (RRS A5.1).',
  'The heat has {most} boats, the most the rules allow (SHRS 2.3).':
    'Heat ima {most} brodova, najviše što pravila dopuštaju (SHRS 2.3).',
  'No heat of this round is left for {n|her|them}. When you create the next round, the app puts {n|her|them} in its smallest heat; if you start the Final Series instead, in a fleet of it. Races missed are scored DNC (RRS A5.1).':
    'U ovom kolu više nema heata za {n|njega|njih|njih}. Kad napraviš sljedeće kolo, aplikacija {n|ga|ih|ih} stavlja u najmanji heat, a ako umjesto toga počneš finale, u jednu od flota. Propuštene utrke boduju se kao DNC (RRS A5.1).',
  '{n} entered {n|boat is|boats are} not in any heat of the current round.':
    '{n} {n|prijavljeni brod nije|prijavljena broda nisu|prijavljenih brodova nije} ni u jednom heatu ovog kola.',
  'Heat for sail {sailNumber}': 'Heat za brod {sailNumber}',
  'Add to heat': 'Dodaj u heat',

  // Heats
  Heats: 'Heatovi',
  Round: 'Kolo',
  Qualifying: 'Kvalifikacije',
  'Qualifying Series': 'Kvalifikacijska serija',
  'Final Series': 'Finale',
  'Not made yet. First enter every boat.':
    'Još nisu napravljeni. Prvo prijavi sve brodove.',
  'Final Series · {n} {n|fleet|fleets} · {races} {races|race|races} sailed':
    'Finale · {n} {n|flota|flote|flota} · odjedreno: {races} {races|utrka|utrke|utrka}',
  'Qualifying round {round} · {n} {n|heat|heats} · {scored} of {n} scored':
    '{round}. kolo kvalifikacija · {n} {n|heat|heata|heatova} · upisano {scored} od {n}',
  'Number of heats': 'Broj heatova',
  'Create heats': 'Napravi heatove',
  'Recreate heats': 'Napravi heatove ponovno',
  'No boats are entered yet. Enter them on the **Entries** page first, then come back here to create the heats.':
    'Još nema prijavljenih brodova. Prvo ih prijavi na stranici **Prijave**, pa se vrati ovamo i napravi heatove.',
  'Go to Entries': 'Na prijave',
  'No heats yet. Choose the number of heats above and press **Create heats** — boats will be divided automatically based on country and sail number.':
    'Još nema heatova. Gore odaberi broj heatova i pritisni **Napravi heatove**: brodovi se sami podijele prema državi i broju jedra.',
  'To move a boat to another heat, drag her row onto it, or use **Move…** in her row.':
    'Za premještanje broda u drugi heat povuci njegov redak na taj heat ili upotrijebi **Premjesti…** u njegovom retku.',
  'Could not load the heats for this event. The list below may be incomplete. Close the app and open it again.':
    'Heatovi se ne mogu učitati i popis ispod možda nije potpun. Zatvori aplikaciju i otvori je ponovno.',
  'Not submitted: {boatsInKeptOrder} of {length} boats':
    'Nije spremljeno: {boatsInKeptOrder} od {length} brodova',
  'Race {race} scored': '{race}. utrka upisana',
  'Race {race} not scored yet': '{race}. utrka još nije upisana',
  Scored: 'Upisano',
  '{raceNumber} races scored':
    '{raceNumber} {raceNumber|utrka upisana|utrke upisane|utrka upisano}',
  'Not scored yet': 'Još nije upisano',
  Move: 'Premjesti',
  'Drag this boat onto another heat to move it':
    'Povuci brod na drugi heat da ga premjestiš',
  'Move sail {sailNumber} to another heat':
    'Premjesti brod {sailNumber} u drugi heat',
  'Move…': 'Premjesti…',
  'Score this heat ({heatName})': 'Upiši ovaj heat ({heatName})',
  'Score race {nextRace} in {heatName}':
    'Upiši {nextRace}. utrku u heatu {heatName}',
  'Score this heat': 'Upiši ovaj heat',
  'Score race {nextRace}': 'Upiši {nextRace}. utrku',
  'Delete the result of {heatName}': 'Obriši rezultat heata {heatName}',
  'Delete Race {raceNumber} in {heatName}':
    'Obriši {raceNumber}. utrku u heatu {heatName}',
  'Undo this heat': 'Poništi ovaj heat',
  'Undo race {raceNumber}': 'Poništi {raceNumber}. utrku',
  'Round {round} · {done} of {all} heats scored':
    '{round}. kolo · upisano {done} od {all} heatova',
  'Race {race} next': 'Sljedeća je {race}. utrka',
  'Race {race} · {done} of {all} fleets scored':
    '{race}. utrka · upisano {done} od {all} flota',
  'Race {race} · {done} of {all} heats scored':
    '{race}. utrka · upisano {done} od {all} heatova',
  'Show earlier rounds': 'Prikaži ranija kola',
  'Show this round only': 'Prikaži samo ovo kolo',
  'Score {heat} · race {race}': 'Upiši {heat} · {race}. utrka',
  'Score {heat}': 'Upiši {heat}',
  "Build the next round's heats from the current leaderboard":
    'Složi heatove sljedećeg kola prema sadašnjem poretku',
  'Create round {round}': 'Napravi {round}. kolo',
  'Export heats…': 'Ispis heatova…',
  "Delete the latest round's heats (built from the leaderboard)":
    'Obriši heatove zadnjeg kola (složene prema poretku)',
  'Undo round': 'Poništi kolo',
  'Split the boats into final fleets (Gold, Silver, …) by the current standings':
    'Podijeli brodove u finalne flote (Gold, Silver…) prema sadašnjem poretku',
  'Start Final Series': 'Počni finale',
  'Start Final Series?': 'Početi finale?',
  'Yes, Start Final Series': 'Da, počni finale',
  'Save backup…': 'Spremi kopiju…',
  'This will create **{fleets}** final {fleets|fleet|fleets} based on current standings. If it was too early, you can take it back in **Undo / History**.':
    'Prema sadašnjem poretku {fleets|napravit će se|napravit će se|napravit će se} **{fleets}** {fleets|finalna flota|finalne flote|finalnih flota}. Ako je bilo prerano, možeš to poništiti pod **Poništi / Povijest**.',
  'SHRS Rule 4.3: **applied**.': 'Pravilo SHRS 4.3: **primjenjuje se**.',
  'SHRS Rule 4.3: **not applied**.': 'Pravilo SHRS 4.3: **ne primjenjuje se**.',

  // Scoring a race
  'Back to heats': 'Natrag na heatove',
  '· race {raceCode}': '· utrka {raceCode}',
  'Could not load boats: {fetchError}':
    'Brodovi se ne mogu učitati: {fetchError}',
  'Click a boat (or Tab to it and press Enter), or pick a penalty, to add her to the finish order.':
    'Klikni brod (ili dođi do njega tipkom Tab i pritisni Enter) ili odaberi kaznu, i dodan je u redoslijed ulaska u cilj.',
  'Click or press Enter to add to finish order':
    'Klikni ili pritisni Enter da dodaš brod u redoslijed',
  'Already added at place {place}': 'Već je dodan, na mjestu {place}',
  'Not scored yet: click or press Enter to add':
    'Još nije upisan: klikni ili pritisni Enter da ga dodaš',
  Missing: 'Nedostaje',
  'Penalty for sail {key}': 'Kazna za brod {key}',
  None: 'Nema',
  'The first boat has no boat above to be level with':
    'Prvi brod nema brod iznad sebe s kojim bi bio izjednačen',
  'Penalised boats are not tied at the finishing line':
    'Brodovi s kaznom ne izjednačuju se u cilju',
  'She gets a place of her own again, after the boat above':
    'Brod opet dobiva svoje mjesto, iza broda iznad',
  'She finished level with the boat above: both get its place and share the points (RRS A7)':
    'Ušao je u cilj zajedno s brodom iznad: oba dobivaju to mjesto i dijele bodove (RRS A7)',
  'Sail #{number}': 'Brod {number}',
  'Not in this heat': 'Nije u ovom heatu',
  'Level with {boats}:': 'Izjednačeno, {boats}:',
  'they share place {place}': 'dijele {place}. mjesto',
  'Move sail {number} up': 'Pomakni brod {number} gore',
  'Boats with {penalty} stay at the end of the finish order (SHRS 5.3)':
    'Brodovi s oznakom {penalty} ostaju na kraju redoslijeda (SHRS 5.3)',
  'Move up': 'Pomakni gore',
  'Move sail {number} down': 'Pomakni brod {number} dolje',
  'Move down': 'Pomakni dolje',
  'Sail {number} tied with the boat above':
    'Brod {number} izjednačen s brodom iznad',
  Untie: 'Razdvoji',
  'Tie with above': 'Isto kao iznad',
  'Remove sail {number} from finish order':
    'Ukloni brod {number} iz redoslijeda',
  'No boats in this heat': 'U ovom heatu nema brodova',
  'All {totalBoats} scored': 'Upisano svih {totalBoats}',
  'ready to submit ✓': 'spremno ✓',
  'boats scored,': 'brodova upisano,',
  '{n} to go': 'još {n}',
  'Finish order': 'Redoslijed u cilju',
  'No boats to score in this heat': 'U ovom heatu nema brodova za upis',
  'Submit the scores ({SUBMIT_SHORTCUT})':
    'Spremi rezultate ({SUBMIT_SHORTCUT})',
  'Score every boat (a place or a penalty) before submitting ({SUBMIT_SHORTCUT})':
    'Prije spremanja svaki brod mora imati mjesto ili kaznu ({SUBMIT_SHORTCUT})',
  'Submit scores': 'Spremi rezultate',
  'Type sail numbers (e.g. 101 205 88), press Enter':
    'Upiši brojeve jedra (npr. 101 205 88), pa Enter',
  'Add sail numbers manually': 'Upiši brojeve jedra',
  'Add sail number to finish order': 'Dodaj broj jedra u redoslijed',
  '{n} invalid {n|sail|sails} in finish order':
    '{n} {n|neispravan brod|neispravna broda|neispravnih brodova} u redoslijedu',
  'Finishing place for sail {sail} (currently {place})':
    'Mjesto broda {sail} u cilju (sad {place})',
  'Type a place from 1 to {max} and press Enter to move this boat there':
    'Upiši mjesto od 1 do {max} i pritisni Enter da premjestiš brod',
  'The {n} {n|boat|boats} not scored yet:':
    '{n} {n|brod još nije upisan|broda još nisu upisana|brodova još nije upisano}:',
  'Every boat is scored.': 'Svi su brodovi upisani.',
  'Same penalty for all…': 'Ista kazna za sve…',
  '**Your finish order is back.** You did not submit it: {n} {n|boat|boats}, last change {when}. Check it, then go on.':
    '**Redoslijed je opet ovdje.** Nije bio spremljen: {n} {n|brod|broda|brodova}, zadnja promjena {when}. Provjeri ga, pa nastavi.',
  'OK, go on': 'U redu, nastavi',
  'Start again': 'Počni ispočetka',
  '**You took this race back.** To correct a mistake, bring its finish order back ({n} {n|boat|boats}), change what was wrong and submit. If it was sailed again, start empty.':
    '**Ova je utrka poništena.** Za ispravak pogreške vrati njezin redoslijed ({n} {n|brod|broda|brodova}), promijeni što je bilo krivo i spremi. Ako se jedrila ponovno, počni s praznim.',
  'Bring the order back': 'Vrati redoslijed',
  'Start empty': 'Počni s praznim',
  '**Withdrawn: {boats}.** {n|She was scored WTH in her last race.|They were scored WTH in their last race.}':
    '**Povučeno: {boats}.** {n|Brod u zadnjoj utrci ima WTH.|Brodovi u zadnjoj utrci imaju WTH.|Brodovi u zadnjoj utrci imaju WTH.}',
  'Score {n|her|them} WTH again': 'Upiši {n|mu|im|im} opet WTH',
  'A wrong click can be undone here.': 'Krivi klik može se ovdje poništiti.',
  'Undone: {step}.': 'Poništeno: {step}.',
  'Last step: {step}.': 'Zadnji korak: {step}.',
  'Bring it back': 'Vrati',
  'Take back: {step} ({keys})': 'Poništi: {step} ({keys})',
  'Sail number, name or club': 'Broj jedra, ime ili klub',
  'Sail number or name': 'Broj jedra ili ime',
  'Find a boat': 'Nađi brod',
  'No boat here matches “{typed}”.': 'Ovdje nema broda za „{typed}”.',
  'Show all boats': 'Prikaži sve brodove',

  // The codes
  Finished: 'Završio',
  '20% penalty (keeps finish place)':
    'Kazna 20% (pravilo 30.2), zadržava plasman',
  'Scoring penalty 20% (keeps finish place)':
    'Kazna bodovanja 20%, zadržava plasman',
  'Post-race penalty, RRS T1 (keeps finish place)':
    'Kazna nakon utrke 30% (pravilo T1), zadržava plasman',
  'Did not start': 'Nije startao',
  'Did not finish': 'Nije završio',
  Retired: 'Odustao',
  'Retired after finishing': 'Odustao nakon cilja',
  'Did not sail the course': 'Nije jedrio zadanu stazu',
  'Over the start line early': 'Prerano na startu',
  'Did not come to the start area': 'Nije došao na start',
  'Withdrawn from series': 'Povučen iz serije',
  'U-flag disqualification': 'Diskvalifikacija prema pravilu 30.3 (U zastava)',
  'Black-flag disqualification':
    'Diskvalifikacija prema pravilu 30.4 (crna zastava)',
  Disqualified: 'Diskvalificiran',
  'Disqualified (cannot be discarded)': 'Diskvalifikacija koja se ne odbacuje',
  'Discretionary penalty (points set by protest committee)':
    'Diskrecijska kazna (bodove određuje žiri)',
  'Redress: average of all races':
    'Dodijeljena zadovoljština: prosjek svih utrka',
  'Redress: average of selected races':
    'Dodijeljena zadovoljština: prosjek odabranih utrka',
  'Redress: manual score': 'Dodijeljena zadovoljština: ručno određeni bodovi',

  // The leaderboard
  'Loading leaderboard data...': 'Učitavam poredak…',
  'No leaderboard data yet': 'Još nema poretka',
  'No race results are available for this event. Start scoring races to see standings here.':
    'Ovo natjecanje još nema rezultata. Upiši prvu utrku i poredak će biti ovdje.',
  'All {length} are still in the results.':
    'Svih {length} i dalje je u rezultatima.',
  '{group} Fleet': 'Flota {group}',
  '{fleet} fleet': 'Flota {fleet}',
  'Show totals': 'Prikaži zbrojeve',
  'Q-Tot': 'Q ukupno',
  'F-Tot': 'F ukupno',
  'Net: qualifying plus final series points after excluded scores (SHRS 5.4, 5.5). This decides the ranking.':
    'Neto: bodovi kvalifikacija i finala nakon odbacivanja (SHRS 5.4, 5.5). Oni određuju poredak.',
  'Net: points after excluding the worst score(s) (SHRS 5.4). This decides the ranking.':
    'Neto: bodovi nakon odbacivanja najlošijih rezultata (SHRS 5.4). Oni određuju poredak.',
  'Total: all race points added up, before any score is excluded (SHRS 5.4).':
    'Ukupno: zbroj bodova svih utrka, prije odbacivanja (SHRS 5.4).',
  'In progress: not every heat has sailed this race yet, so it is not counted (SHRS 1.1).':
    'U tijeku: nisu još svi heatovi jedrili ovu utrku, pa se ne računa (SHRS 1.1).',
  '* Round in progress: not every heat has sailed it yet. Its results are shown greyed and are not counted until the round is complete (SHRS 1.1).':
    '* Kolo je u tijeku: nisu još svi heatovi jedrili. Rezultati su prikazani sivo i ne računaju se dok kolo nije gotovo (SHRS 1.1).',
  'Q{raceCount} in progress, not counted':
    'Q{raceCount} u tijeku, ne računa se',
  '{heatName}: in progress, not counted yet':
    '{heatName}: u tijeku, još se ne računa',
  'Not sailed yet in this round': 'U ovom kolu još nije jedrio',
  'No final race is scored yet. Until then the places are those of the qualifying series (SHRS 1.5). Which boat is in which fleet is on the **Scoring** page.':
    'Još nije upisana nijedna finalna utrka. Do tada vrijedi poredak kvalifikacija (SHRS 1.5). Koji je brod u kojoj floti piše na stranici **Bodovanje**.',
  'Edit results': 'Ispravi rezultate',
  'Edit final': 'Ispravi finale',
  'Edit qualifying': 'Ispravi kvalifikacije',
  'Correct a qualifying race, for example after a protest. The fleets stay as they are.':
    'Ispravi kvalifikacijsku utrku, na primjer nakon protesta. Flote ostaju kakve jesu.',
  'Final results can be edited after the first final race is scored.':
    'Finale se može ispravljati kad je upisana prva finalna utrka.',
  'Cancel editing': 'Odustani od ispravka',
  Compare: 'Usporedi',
  'Exit compare': 'Zatvori usporedbu',
  'Export…': 'Ispis…',
  '**Editing:** type a place or pick a code. Nothing is saved until you press **Save changes**.':
    '**Ispravak:** upiši mjesto ili odaberi oznaku. Ništa se ne sprema dok ne pritisneš **Spremi promjene**.',
  'How editing works': 'Kako ispravak radi',
  'Type a new place to move the boat there: the other boats in that race move up or down to make room. Pick a code such as DNF or DSQ beside it: the boats behind move up one place. Two boats that finished together: pick “Level with the boat ahead” for the second one. Redress (RDG) changes no other boat. What you see is what is saved. **Undo** takes back the last edit only; **Cancel editing** throws all of them away.':
    'Upiši novo mjesto i brod se seli onamo, a ostali se u toj utrci pomiču gore ili dolje. Pored mjesta odaberi oznaku kao što je DNF ili DSQ: brodovi iza pomiču se za jedno mjesto naprijed. Dva broda koja su ušla u cilj zajedno: za drugi odaberi „Izjednačen s brodom ispred”. Zadovoljština (RDG) ne mijenja druge brodove. Sprema se točno ono što vidiš. **Poništi** poništava samo zadnji ispravak, a **Odustani od ispravka** odbacuje sve.',
  'Nothing is changed yet.': 'Još ništa nije promijenjeno.',
  'These are the **qualifying** races. A change here changes the overall points; no boat moves to another fleet (SHRS 4.1).':
    'Ovo su utrke **kvalifikacija**. Promjena ovdje mijenja ukupne bodove, ali nijedan brod ne prelazi u drugu flotu (SHRS 4.1).',
  '1 result is marked in red and must be fixed before saving.':
    '1 rezultat označen je crveno i treba ga ispraviti prije spremanja.',
  '{invalidCount} results are marked in red and must be fixed before saving.':
    '{invalidCount} {invalidCount|rezultat označen je|rezultata označena su|rezultata označeno je} crveno i treba ih ispraviti prije spremanja.',
  'Shared race cell: {cellText}': 'Zajednička utrka: {cellText}',
  'Race cell: {cellText}': 'Utrka: {cellText}',
  Finish: 'Cilj',
  Level: 'Izjednačen',
  'Level with the boat ahead (dead heat)': 'Izjednačen s brodom ispred',
  'RDG – Redress': 'RDG – Zadovoljština',
  'Points set by the protest committee (more than 0, up to 99)':
    'Bodovi koje je odredio odbor za proteste (više od 0, najviše 99)',
  'Finishing place': 'Mjesto u cilju',
  'Sail {sail}, {race}': 'Brod {sail}, {race}',
  'Pick Finish to put her behind the other boat.':
    'Odaberi Cilj da brod bude iza drugog.',
  'Finished: pick a code here if the boat has one':
    'Ušao u cilj: ovdje odaberi oznaku ako je ima',
  'Shared race editable cell': 'Zajednička utrka, može se ispraviti',
  'Editable race cell': 'Utrka, može se ispraviti',
  'Race {raceIndex} value': '{raceIndex}. utrka, mjesto ili bodovi',
  'Race {raceIndex} status': '{raceIndex}. utrka, oznaka',
  Shared: 'Zajednička',
  '{label} shared race': '{label}, zajednička utrka',
  'Shared race with compared competitor':
    'Utrka koju su uspoređeni brodovi jedrili zajedno',
  'this boat': 'ovaj brod',
  'RDG2 for {boat} in {race}: average of which races?':
    'RDG2 za {boat} u {race}: prosjek kojih utrka?',
  'No other race of this series has been sailed, so there is nothing to average yet. Choose RDG1 or RDG3 instead.':
    'U ovoj seriji nije odjedrena nijedna druga utrka, pa još nema prosjeka. Odaberi RDG1 ili RDG3.',
  'Tick at least one race.': 'Označi barem jednu utrku.',
  'Tick at least one race to average': 'Označi barem jednu utrku za prosjek',
  'Use these races': 'Uzmi ove utrke',
  'RDG – Redress Legend': 'RDG – dodijeljena zadovoljština',
  'Average of all series races': 'Prosjek svih utrka serije',
  'Average of selected races: {races}': 'Prosjek odabranih utrka: {races}',
  'Average of selected races': 'Prosjek odabranih utrka',
  'Manual entry': 'Ručno upisano',
  'How {value} points was calculated for sail {boatNumber}':
    'Kako je izračunato {value} bodova za brod {boatNumber}',
  'How was this calculated?': 'Kako je ovo izračunato?',
  "How {sail}'s score was calculated": 'Kako su izračunati bodovi broda {sail}',
  '{title}: {total} points': '{title}: {total} bodova',
  Why: 'Zašto',
  excluded: 'odbačeno',
  'All races {gross} − excluded {excludedPoints} = {total} points.':
    'Sve utrke {gross} − odbačeno {excludedPoints} = {total} bodova.',
  'All races added up: {total} points.': 'Zbroj svih utrka: {total} bodova.',
  'Tied on points': 'Isti broj bodova',
  '{a} and {b} could not be separated, so they share the place.':
    '{a} i {b} ne mogu se razdvojiti, pa dijele mjesto.',
  '{a} is ranked ahead of {b}.': '{a} je u poretku ispred {b}.',
  'Could not explain this score: {error}':
    'Ovi se bodovi ne mogu objasniti: {error}',
  'Overall: {points} points': 'Ukupno: {points} bodova',
  'Final series ({fleet})': 'Finale ({fleet})',
  'Qualifying series': 'Kvalifikacije',
  'No races have been scored for this boat yet.':
    'Ovaj brod još nema upisanih utrka.',

  // Comparing two boats
  'separates them': 'razdvaja ih',
  'still level': 'i dalje isto',
  'Click two boats in the table.': 'Klikni dva broda u tablici.',
  'Click one more boat in the table.': 'Klikni još jedan brod u tablici.',
  'There is no comparison of these two to show.':
    'Ova se dva broda ne mogu usporediti.',
  vs: 'i',
  'Both have **{n} {n|pt|pts}**.': 'Oba imaju **{n} {n|bod|boda|bodova}**.',
  '**{who}** is ahead on the tie-break.':
    '**{who}** je ispred po pravilu za isti broj bodova.',
  'No rule separates them, so they share the place.':
    'Nijedno ih pravilo ne razdvaja, pa dijele mjesto.',
  '**{who}** is ahead by **{n} {n|pt|pts}**.':
    '**{who}** je ispred za **{n} {n|bod|boda|bodova}**.',
  'How the tie is broken': 'Kako se razdvajaju',
  'at {race}': 'u {race}',
  'in score no. {place}, counted from the best':
    'u {place}. rezultatu, brojeći od najboljeg',
  'Hide race-by-race detail': 'Sakrij utrke',
  'Show race-by-race detail': 'Prikaži utrku po utrku',
  '**{n} other {n|boat also has|boats also have} {points} {points|pt|pts}.** They are put in order together: the best of them first, then the rest again (SHRS 5.7(ii)(3)).':
    '**Još {n} {n|brod ima|broda imaju|brodova ima} {points} {points|bod|boda|bodova}.** Slažu se svi zajedno: prvo najbolji među njima, pa ostali ponovno (SHRS 5.7(ii)(3)).',
  'Races in the same heat:': 'Utrke u istom heatu:',
  'They never sailed in the same heat.': 'Nikad nisu jedrili u istom heatu.',
  'Click two boats of the same fleet to compare them.':
    'Klikni dva broda iste flote da ih usporediš.',
  'Click two boats to compare them.': 'Klikni dva broda da ih usporediš.',
  'Now click a second boat of the same fleet.':
    'Sad klikni drugi brod iste flote.',
  'Now click a second boat.': 'Sad klikni drugi brod.',
  'Click another boat to change the comparison.':
    'Klikni drugi brod za drugu usporedbu.',
  'Press **Exit compare** when you are done.':
    'Kad završiš, pritisni **Zatvori usporedbu**.',
  'Leaderboard loaded.': 'Poredak je učitan.',
  'Edit mode enabled. You can now modify race results.':
    'Ispravak je uključen. Rezultati se mogu mijenjati.',
  'Edit mode disabled. Leaderboard is read-only.':
    'Ispravak je isključen. Poredak se samo čita.',
  'Compare mode disabled.': 'Usporedba je isključena.',
  'Compare mode enabled. Select two competitors to compare.':
    'Usporedba je uključena. Odaberi dva broda.',
  'One competitor selected. Select one more competitor.':
    'Odabran je jedan brod. Odaberi još jedan.',
  'Tie detected. Winner by tie-break: {who}.':
    'Isti broj bodova. Ispred je: {who}.',
  'Comparison updated. {who} leads.': 'Nova usporedba. Ispred je: {who}.',
  'You have unsaved leaderboard changes.': 'Promjene poretka nisu spremljene.',

  // An event from an older version
  'This event was moved to the new scoring on {when}.':
    'Ovo je natjecanje prebačeno na novo bodovanje, {when}.',
  'Its stored results could not be read by the rules; nothing was changed.':
    'Spremljeni rezultati ne mogu se pročitati po pravilima, pa ništa nije mijenjano.',
  '{n} {n|result is|results are} now scored by the rules differently from what was stored before.':
    '{n} {n|rezultat sad se po pravilima boduje|rezultata sad se po pravilima boduju|rezultata sad se po pravilima boduje} drukčije nego što je bilo spremljeno.',
  'Every stored result scores the same.':
    'Svi spremljeni rezultati boduju se isto kao prije.',
  '{n} {n|thing|things} in the old records could not be kept exactly.':
    '{n} {n|stvar iz starih zapisa nije se mogla|stvari iz starih zapisa nisu se mogle|stvari iz starih zapisa nije se moglo} točno prenijeti.',
  'Hide the details': 'Sakrij pojedinosti',
  'Show what changed': 'Prikaži što se promijenilo',
  'I have checked this': 'Provjereno',
  'Points before': 'Bodovi prije',
  'Points now': 'Bodovi sad',
  finished: 'u cilju',
  '{boats} put in it (she has results there)':
    '{boats} dodano (ondje ima rezultate)',
  '{boats} no longer in it': '{boats} više nije ondje',

  // Undo / History
  'Undo and history': 'Poništavanje i povijest',
  'Could not load the history: {error}': 'Povijest se ne može učitati: {error}',
  'No changes recorded yet. The history starts from the version of the app that introduced it; earlier changes were not kept.':
    'Još nema zapisanih promjena. Povijest se vodi od verzije aplikacije koja ju je uvela, a ranije promjene nisu sačuvane.',
  'Nothing found for “{typed}”.': 'Ništa nije nađeno za „{typed}”.',
  'Went back to the start of the history': 'Vraćeno na početak povijesti',
  'Went back to right after “{title}”': 'Vraćeno na stanje nakon: „{title}”',
  'Start of the history': 'Početak povijesti',
  'Show older changes ({more} more)': 'Prikaži starije promjene (još {more})',
  'Find a boat or heat': 'Nađi brod ili heat',
  'e.g. CRO 12 or Heat B2': 'npr. CRO 12 ili Heat B2',
  'Where the event is now': 'Gdje je natjecanje sad',
  'Last change: **{what}**{when}.': 'Zadnja promjena: **{what}**{when}.',
  'You went back. The event is now as it was **at the start of the history**.':
    'Vraćeno je. Natjecanje je sad kakvo je bilo **na početku povijesti**.',
  'You went back. The event is now as it was right after **{what}**{when}.':
    'Vraćeno je. Natjecanje je sad kakvo je bilo odmah nakon: **{what}**{when}.',
  'Undo one more': 'Poništi još jednu',
  'Undo last change': 'Poništi zadnju promjenu',
  'Bring everything back': 'Vrati sve',
  'Backup file': 'Datoteka natjecanja',
  ', moved or deleted since': ', u međuvremenu premještena ili obrisana',
  'Save backup file…': 'Spremi u datoteku…',
  'Restore from file…': 'Vrati iz datoteke…',
  "A file of the whole event, for you to keep. Restoring one replaces this event's heats, races and scores.":
    'Datoteka s cijelim natjecanjem, za čuvanje. Vraćanje iz nje zamjenjuje heatove, utrke i bodove ovog natjecanja.',
  'Saved recently: {recent}': 'Nedavno spremljeno: {recent}',
  'Go back to this point?': 'Vratiti na ovo mjesto?',
  'Bring back {n} {n|change|changes}?':
    'Vratiti {n} {n|promjenu|promjene|promjena}?',
  'Undo “{what}”?': 'Poništiti „{what}”?',
  'Yes, go back': 'Da, vrati',
  'Yes, bring them back': 'Da, vrati ih',
  'Yes, undo it': 'Da, poništi',
  'Yes, bring it back': 'Da, vrati je',
  'The event will be as it was at the start of the history.':
    'Natjecanje će biti kakvo je bilo na početku povijesti.',
  'The event will be as it was right after **{what}** ({when}).':
    'Natjecanje će biti kakvo je bilo odmah nakon: **{what}** ({when}).',
  'The event will be as it was right after **{what}**.':
    'Natjecanje će biti kakvo je bilo odmah nakon: **{what}**.',
  'Nothing would change: the event is already like that.':
    'Ništa se ne bi promijenilo: natjecanje je već takvo.',
  '{n} {n|change|changes} will be taken back':
    '{n} {n|promjena bit će poništena|promjene bit će poništene|promjena bit će poništeno}',
  '{n} {n|change|changes} will count again':
    '{n} {n|promjena opet će vrijediti|promjene opet će vrijediti|promjena opet će vrijediti}',
  'Nothing is lost: you can return to how it is now.':
    'Ništa se ne gubi: uvijek se možeš vratiti na sadašnje stanje.',
  'Return to here': 'Vrati se ovamo',
  'Go back to here': 'Vrati ovamo',
  'Taken back': 'Poništeno',
  Details: 'Pojedinosti',
  'Details: {named}': 'Pojedinosti: {named}',
  'The event is here now': 'Natjecanje je sad ovdje',
  'Undo only this change: {named}': 'Poništi samo ovu promjenu: {named}',
  'Undo only this change': 'Poništi samo ovu promjenu',
  'Everything done after it stays.': 'Sve što je napravljeno poslije ostaje.',

  // Printing and saving documents
  Document: 'Dokument',
  'Document preview': 'Pregled dokumenta',
  'Language of the document': 'Jezik dokumenta',
  Title: 'Naslov',
  Status: 'Status',
  Provisional: 'Privremeno',
  Official: 'Službeno',
  Final: 'Konačno',
  'Page orientation': 'Položaj stranice',
  Automatic: 'Automatski',
  Portrait: 'Okomito',
  Landscape: 'Vodoravno',
  Logo: 'Logotip',
  'Event logo': 'Logotip natjecanja',
  'No logo': 'Nema',
  'Logo picture file': 'Slika logotipa',
  'Replace logo…': 'Zamijeni logotip…',
  'Choose logo…': 'Odaberi logotip…',
  'Remove logo': 'Ukloni logotip',
  'A PNG or JPEG picture, saved with the event and shown in the header of every document.':
    'PNG ili JPEG slika. Sprema se s natjecanjem i stoji u zaglavlju svakog dokumenta.',
  Signatures: 'Potpisi',
  'Include signature lines': 'Dodaj crte za potpis',
  'Left line': 'Lijeva crta',
  'Right line': 'Desna crta',
  'Saved {file}': 'Spremljeno: {file}',
  'in {folder}': 'u {folder}',
  'Save as': 'Spremi kao',
  'Save as {format}': 'Spremi kao {format}',
  'Fewer formats': 'Manje oblika',
  'More formats': 'Više oblika',
  'Print…': 'Ispiši…',
  'Working…': 'Radim…',
  'Export heats': 'Ispis heatova',
  'There are no heats to export yet.': 'Još nema heatova za ispis.',
  'One heat per page': 'Svaki heat na svojoj stranici',
  'Scoring sheets always have one heat per page.':
    'U zapisnicima je svaki heat uvijek na svojoj stranici.',
  'Scoring sheets (blank Place/Notes columns)':
    'Zapisnici za bodovanje (prazni stupci Plasman i Bilješke)',
  Columns: 'Stupci',
  'Scoring sheets have Place and Notes columns instead.':
    'Zapisnici umjesto toga imaju stupce Plasman i Bilješke.',
  'Quick guide to print': 'Kratke upute za ispis',
  'Language of the guide': 'Jezik uputa',
  'One page to keep beside the computer: how to start, score a race, take back a mistake, and what to do when something is stuck. At the bottom there is a line for the name and phone of who to call.':
    'Jedna stranica za pored računala: kako početi, upisati utrku, poništiti pogrešku i što napraviti kad nešto zapne. Na dnu je crta za ime i telefon osobe koju treba nazvati.',
  'Unsaved edits are not included: the documents show the saved results.':
    'Nespremljeni ispravci nisu uključeni: dokumenti prikazuju spremljene rezultate.',
  'The results have changed since they were marked Final, so the status is Provisional again.':
    'Rezultati su se promijenili otkad su označeni kao Konačno, pa je status opet Privremeno.',
  'The results have changed since they were marked Official, so the status is Provisional again.':
    'Rezultati su se promijenili otkad su označeni kao Službeno, pa je status opet Privremeno.',
  'Export results': 'Ispis rezultata',
  Results: 'Rezultati',
  Series: 'Serija',
  'Overall (qualifying and final)': 'Ukupno (kvalifikacije i finale)',
  'Qualifying series only': 'Samo kvalifikacije',
  'Final series only': 'Samo finale',
  Fleets: 'Flote',
  'Race columns': 'Stupci utrka',
  'Show discards in brackets': 'Odbačene rezultate stavi u zagrade',
  'Legend of the codes used': 'Objašnjenje korištenih oznaka',
  'Races sailed and discards line': 'Redak s brojem utrka i odbacivanja',
  'Start each fleet on a new page': 'Svaka flota na novoj stranici',
  'Export starting list': 'Ispis startne liste',
  'The entries have changed since the list was marked Official, so the status is Provisional again.':
    'Prijave su se promijenile otkad je lista označena kao Službeno, pa je status opet Privremeno.',
  'Starting list': 'Startna lista',
  'Sort by': 'Poredaj prema',
  'Group by country, with entry counts': 'Po državama, s brojem prijava',
  'Total entries line': 'Redak s ukupnim brojem prijava',

  // Reporting a problem
  'Report a problem': 'Prijava problema',
  "Goes straight to the app's developer. No e-mail needed.":
    'Ide ravno autoru aplikacije. Ne treba e-mail.',
  'Report sent. Thank you.': 'Prijava je poslana. Hvala.',
  'The developer has it with everything needed to look into it.':
    'Stigla je sa svime što treba da se problem pogleda.',
  'Report saved, it will be sent later.':
    'Prijava je spremljena, poslat će se kasnije.',
  '{reason} The report is kept on this computer and goes out by itself once the app can reach the internet. You do not need to do anything else.':
    '{reason} Prijava ostaje na ovom računalu i šalje se sama čim aplikacija dobije internet. Ne trebaš ništa više raditi.',
  'Reference: **{code}** (quote it if you talk to the developer about this problem).':
    'Oznaka: **{code}** (reci je ako s autorom razgovaraš o ovom problemu).',
  'The problem': 'Problem',
  'What kind of problem?': 'Kakav je problem?',
  'Choose…': 'Odaberi…',
  'Where in the app?': 'Gdje u aplikaciji?',
  'When did it happen?': 'Kad se dogodilo?',
  'What went wrong?': 'Što nije bilo u redu?',
  'For example: after I saved a DSQ for CRO 12 in Q3, the boats behind her did not move up.':
    'Na primjer: kad je spremljen DSQ za CRO 12 u Q3, brodovi iza nisu se pomaknuli naprijed.',
  'What were you doing just before?': 'Što se radilo neposredno prije?',
  'The steps, in order: which screen, which buttons, which boats.':
    'Koraci redom: koji ekran, koji gumbi, koji brodovi.',
  'What did you expect instead?': 'Što se trebalo dogoditi?',
  'Who to reply to': 'Kome odgovoriti',
  'Your name': 'Tvoje ime',
  'Phone or e-mail': 'Telefon ili e-mail',
  'Sent with the report': 'Šalje se s prijavom',
  "This event's data": 'Podaci ovog natjecanja',
  'Open the event first to include it.':
    'Za slanje podataka prvo otvori natjecanje.',
  'Entries (sailor names, clubs, sail numbers), heats, races, scores and standings.':
    'Prijave (imena, klubovi, brojevi jedra), heatovi, utrke, bodovi i poredak.',
  "This event's history": 'Povijest ovog natjecanja',
  'Every change made to the event, in order, as in the History window.':
    'Sve promjene natjecanja, redom, kao u prozoru Povijest.',
  'The error log': 'Zapis grešaka',
  'The technical details behind any error message the app showed.':
    'Tehnički podaci iza svake poruke o grešci.',
  "A picture of the screen and this computer's details":
    'Slika ekrana i podaci o računalu',
  'No picture of the screen could be taken.':
    'Slika ekrana nije se mogla napraviti.',
  'The window as it was when you opened this form, the app version, the operating system and the screen size.':
    'Prozor kakav je bio kad je otvoren ovaj obrazac, verzija aplikacije, operacijski sustav i veličina ekrana.',
  'The screen that will be sent': 'Ekran koji će se poslati',
  'Without internet the report is kept and sent later.':
    'Bez interneta se prijava sačuva i pošalje kasnije.',
  'Sending…': 'Šaljem…',
  'Send report': 'Pošalji prijavu',
} as const satisfies Record<string, string>;

export default SCREENS;
