/**
 * The Croatian for the messages the app makes itself: refusals, questions,
 * toasts, the history, the explanations of a score (`say()`). The key is the
 * English with its places. A name in a place is what may stand there:
 * messages.ts (HOLDS) keeps a number for {n}, {race}, {place}…, a heat for
 * {heat}, a boat for {boat}; anything else takes any text. What stands in a
 * place is itself said in Croatian when it is known here.
 */
import EXPLANATIONS from './explanations';
import HISTORY from './history';

const MESSAGES: Record<string, string> = {
  ...HISTORY,
  ...EXPLANATIONS,

  // Pieces that stand inside other messages
  '{n} {n|boat|boats}': '{n} {n|brod|broda|brodova}',
  '{n} {n|heat|heats}': '{n} {n|heat|heata|heatova}',
  '{n} {n|race|races}': '{n} {n|utrka|utrke|utrka}',
  '{list} and {n} more': '{list} i još {n}',
  '{heat}, race {race}': '{heat}, {race}. utrka',
  '{heat} race {race}': '{heat}, {race}. utrka',
  '{heat}, race {racecode}': '{heat}, utrka {racecode}',
  'this race': 'ova utrka',
  'this heat': 'ovaj heat',
  'the other heat': 'drugi heat',
  'A boat': 'Brod',

  // Toasts and questions: general
  'That did not work.': 'To nije uspjelo.',
  'Something went wrong. Please try again.':
    'Nešto nije uspjelo. Pokušaj ponovno.',
  'Unexpected error. Please try again.': 'Neočekivana greška. Pokušaj ponovno.',
  Notice: 'Obavijest',
  'Done.': 'Gotovo.',
  'Please check': 'Provjeri',
  'Please review your input.': 'Provjeri što je upisano.',
  'Please confirm': 'Potvrdi',
  'Are you sure you want to continue?': 'Želiš li zaista nastaviti?',
  Confirm: 'Potvrdi',
  Cancel: 'Odustani',
  'Discard unsaved changes': 'Odbaciti nespremljene promjene?',
  'Discard changes': 'Odbaci promjene',
  Discard: 'Odbaci',
  'Keep editing': 'Nastavi uređivati',
  'Action blocked': 'Sad nije moguće',
  'Undo / History': 'Poništi / Povijest',
  'Automatic backup failed': 'Automatska sigurnosna kopija nije uspjela',
  '{reason} Results are still saved, but no safety copies are being made until this is fixed.':
    '{reason} Rezultati se i dalje spremaju, ali dok se to ne riješi nema sigurnosnih kopija.',
  'The disk is full. Free some space on this computer.':
    'Disk je pun. Oslobodi malo mjesta na ovom računalu.',
  'The backups folder cannot be written to. Check that the drive is connected and not read-only.':
    'U mapu sa sigurnosnim kopijama ne može se pisati. Provjeri je li disk spojen i nije li samo za čitanje.',
  'Check the free disk space. Details are in the error log (Help menu > Open Error Log).':
    'Provjeri ima li na disku mjesta. Pojedinosti su u zapisu grešaka (izbornik Pomoć > Otvori zapis grešaka).',
  'Could not keep the text size.': 'Veličina slova nije spremljena.',
  'Could not keep the language.': 'Jezik nije spremljen.',
  'There is no such text size.': 'Te veličine slova nema.',
  'There is no such language.': 'Tog jezika nema.',
  'Something went wrong displaying this screen. Your event data is safe — reload the screen or go back to the home page.':
    'Ovaj se ekran ne može prikazati. Podaci natjecanja su sigurni: učitaj ekran ponovno ili se vrati na početnu stranicu.',
  'The category list came back empty.': 'Popis podskupina je prazan.',
  'The event status came back empty.':
    'Stanje natjecanja se ne može pročitati.',

  // The USB stick
  'The USB stick is not in the computer': 'USB stick nije u računalu',
  'Put it in, and the app makes the copy by itself.':
    'Stavi ga i aplikacija će sama napraviti kopiju.',
  'The USB stick is full': 'USB stick je pun',
  'Delete something from the stick, or choose another one.':
    'Obriši nešto sa sticka ili odaberi drugi.',
  'The app may not write on the USB stick':
    'Aplikacija ne smije pisati na USB stick',
  'If the stick has a small lock switch, turn it off. Otherwise choose another stick.':
    'Ako stick ima mali prekidač s lokotom, isključi ga. Inače odaberi drugi stick.',
  'The copy on the USB stick did not work': 'Kopija na USB stick nije uspjela',
  'Take the stick out and put it in again, or choose another one.':
    'Izvadi stick i stavi ga ponovno ili odaberi drugi.',
  'Your results are saved on this computer.':
    'Rezultati su spremljeni na ovom računalu.',
  'Could not use that folder.': 'Ta se mapa ne može koristiti.',
  'Could not make the copy.': 'Kopija nije uspjela.',
  'Could not stop the copying.': 'Kopiranje se ne može zaustaviti.',
  'The stick is out.': 'Stick nije u računalu.',

  // Events
  'Could not load the deleted events.':
    'Obrisana natjecanja se ne mogu učitati.',
  'Could not bring the event back.': 'Natjecanje se ne može vratiti.',
  'Could not delete the event.': 'Natjecanje se ne može obrisati.',
  '"{name}" is back': 'Natjecanje „{name}” je vraćeno',
  'Another event is now called "{taken}", so this one came back as "{name}". You can rename it.':
    'Drugo se natjecanje sad zove „{taken}”, pa je ovo vraćeno kao „{name}”. Naziv možeš promijeniti.',
  'Event brought back': 'Natjecanje je vraćeno',
  'This deletes "{name}" for good, with all its heats, races, scores and history. This cannot be undone.':
    'Ovo zauvijek briše „{name}”, sa svim heatovima, utrkama, bodovima i poviješću. To se ne može poništiti.',
  'You can save a backup file first. It can be opened again later with "Import from backup…" on this page, on this or another computer.':
    'Prvo možeš spremiti datoteku natjecanja. Kasnije se otvara gumbom „Uvezi iz datoteke…” na ovoj stranici, na ovom ili drugom računalu.',
  'Delete for good': 'Obriši zauvijek',
  'Back up, then delete': 'Spremi, pa obriši',
  'Keep it': 'Zadrži',
  'Could not save the backup, so the event was NOT deleted. Please try again.':
    'Datoteka nije spremljena, pa natjecanje NIJE obrisano. Pokušaj ponovno.',
  'Event deleted for good': 'Natjecanje je zauvijek obrisano',
  'An event with this name already exists. Please choose a different name.':
    'Natjecanje s tim nazivom već postoji. Odaberi drugi naziv.',
  'Another event already uses this name. Please choose a different name.':
    'Drugo natjecanje već ima taj naziv. Odaberi drugi naziv.',
  'Event name already in use': 'Naziv je zauzet',
  'Could not verify the event name.': 'Naziv natjecanja se ne može provjeriti.',
  'Could not create the event.': 'Natjecanje nije napravljeno.',
  'You have unsaved changes to another event. Discard them and edit this one instead?':
    'Promjene na drugom natjecanju nisu spremljene. Odbaciti ih i urediti ovo?',
  'You changed this event and have not saved. Discard the changes?':
    'Promjene ovog natjecanja nisu spremljene. Odbaciti ih?',
  'Could not update the event.': 'Natjecanje nije promijenjeno.',
  'Delete "{name}"? It goes to "Deleted events" on this page with all its sailors, heats, races, scores and history, and can be brought back from there.':
    'Obrisati „{name}”? Ide u „Obrisana natjecanja” na ovoj stranici, sa svim jedriličarima, heatovima, utrkama, bodovima i poviješću, i odande se može vratiti.',
  'Delete event': 'Obriši natjecanje',
  Delete: 'Obriši',
  'Keep event': 'Zadrži natjecanje',
  'Event deleted. You can bring it back from "Deleted events".':
    'Natjecanje je obrisano. Možeš ga vratiti pod „Obrisana natjecanja”.',
  'Check the event name': 'Provjeri naziv natjecanja',
  'Give the event a name with at least one letter or number.':
    'Naziv mora imati barem jedno slovo ili broj.',
  'The end date is before the start date. Please pick an end date that is the same day or later.':
    'Zadnji je dan prije prvog. Odaberi isti ili kasniji dan.',
  'Check the event dates': 'Provjeri datume',
  'Could not load your events.': 'Natjecanja se ne mogu učitati.',
  'Could not load event details.': 'Podaci natjecanja se ne mogu učitati.',
  'This event could not be found. It may have been deleted or renamed.':
    'Ovo natjecanje nije nađeno. Možda je obrisano ili preimenovano.',
  'Event not found': 'Natjecanje nije nađeno',
  'Could not read the event logo.': 'Logotip natjecanja se ne može pročitati.',
  'Logo not changed': 'Logotip nije promijenjen',
  'Could not save the logo.': 'Logotip nije spremljen.',
  'Could not remove the logo.': 'Logotip nije uklonjen.',
  'That logo cannot be saved: it must be a PNG or JPEG picture of at most 2 MB. Choose the picture again.':
    'Taj se logotip ne može spremiti: mora biti PNG ili JPEG slika do 2 MB. Odaberi drugu sliku.',
  'This event no longer exists, so the logo was not saved. Go back to the event list.':
    'Ovog natjecanja više nema, pa logotip nije spremljen. Vrati se na popis natjecanja.',
  'This event no longer exists (it may have been deleted in the meantime). Go back to the event list.':
    'Ovog natjecanja više nema (možda je u međuvremenu obrisano). Vrati se na popis natjecanja.',
  'This event is not among the deleted events, so it was not deleted for good.':
    'Ovo natjecanje nije među obrisanima, pa nije zauvijek obrisano.',
  'Could not read where the event stands.':
    'Ne može se pročitati dokle je natjecanje stiglo.',

  // SHRS options
  'Invalid qualifying thresholds': 'Neispravni pragovi za kvalifikacije',
  'Invalid final thresholds': 'Neispravni pragovi za finale',
  'Enter at least one threshold (e.g. 4,8,16).':
    'Upiši barem jedan prag (npr. 4,8,16).',
  'Thresholds must be positive whole numbers.':
    'Pragovi moraju biti cijeli brojevi veći od 0.',
  'Thresholds must be in strictly increasing order.':
    'Svaki prag mora biti veći od prethodnog.',
  'Discard thresholds must be an array of positive integers.':
    'Pragovi odbacivanja moraju biti cijeli brojevi veći od 0.',
  'Discard thresholds must contain only positive integers.':
    'Pragovi odbacivanja moraju biti cijeli brojevi veći od 0.',
  'Discard thresholds must be in strictly increasing order.':
    'Svaki prag odbacivanja mora biti veći od prethodnog.',
  'Standard SHRS 5.4 is active: after 4 races exclude 1, after 8 exclude 2, then +1 every 8 races.':
    'Vrijedi standardno pravilo SHRS 5.4: nakon 4 utrke odbacuje se 1 rezultat, nakon 8 dva, pa još 1 svakih 8 utrka.',
  'Never discard is active: no race is ever excluded, regardless of how many races are completed.':
    'Ništa se ne odbacuje, koliko god utrka bilo.',
  'Custom list active. Exclusions increase by 1 at each threshold: {list}. From {n} races on, {m} {m|race is|races are} excluded and no more are added (standard SHRS 5.4 keeps adding one every 8 races).':
    'Vrijedi vlastiti popis. Na svakom pragu odbacuje se još 1 rezultat: {list}. Od {n} utrka nadalje {m|odbacuje|odbacuju|odbacuje} se {m} {m|rezultat|rezultata|rezultata} i više se ne dodaje (standardno pravilo SHRS 5.4 dodaje po jedan svakih 8 utrka).',

  // Importing an event, backup files
  'Could not import the event.': 'Natjecanje nije uvezeno.',
  'There is a newer copy of this event':
    'Postoji novija kopija ovog natjecanja',
  'You chose {chosen}.\n\nThe same folder has a newer copy of this event: {newest}.':
    'Tvoj odabir: {chosen}.\n\nU istoj je mapi novija kopija ovog natjecanja: {newest}.',
  '“{file}”, saved {when}': '„{file}”, spremljeno {when}',
  'Open the newer copy': 'Otvori noviju',
  'Open the one I chose': 'Otvori odabranu',
  'Event imported': 'Natjecanje je uvezeno',
  '"{name}" was added from the backup file, with its sailors, heats and results.':
    'Natjecanje „{name}” dodano je iz datoteke, s jedriličarima, heatovima i rezultatima.',
  'This computer already had "{name}".':
    'Na ovom računalu već postoji „{name}”.',
  'That one was not changed, and they are two separate events now: open the right one before you score.':
    'Ono nije mijenjano i sad su to dva odvojena natjecanja: prije upisivanja otvori pravo.',
  'Its history came too: Undo / History works as before.':
    'I povijest je uvezena: Poništi / Povijest radi kao prije.',
  'The file has no history, so what was done before cannot be undone here.':
    'U datoteci nema povijesti, pa se ono što je napravljeno prije ovdje ne može poništiti.',
  'Backup saved': 'Datoteka je spremljena',
  'Could not save recovery backup.': 'Datoteka natjecanja nije spremljena.',
  'Restore event state from a saved backup file?\n\nCurrent heats, races and scores for this event will be replaced.':
    'Vratiti natjecanje iz spremljene datoteke?\n\nSadašnji heatovi, utrke i bodovi ovog natjecanja bit će zamijenjeni.',
  'Restore backup': 'Vrati iz datoteke',
  'Backup restored': 'Vraćeno iz datoteke',
  'The event is as it was in the file.':
    'Natjecanje je kakvo je bilo u datoteci.',
  'Could not restore backup.': 'Vraćanje iz datoteke nije uspjelo.',
  'This event no longer exists, so it cannot be exported. Go back to the event list.':
    'Ovog natjecanja više nema, pa se ne može spremiti. Vrati se na popis natjecanja.',
  'This backup file was made by a newer version of the app, so nothing was restored. Update the app, then open the file again.':
    'Datoteku je napravila novija verzija aplikacije, pa ništa nije vraćeno. Instaliraj novu verziju i otvori datoteku ponovno.',
  'This backup file was made by a newer version of the app, so nothing was imported. Update the app, then open the file again.':
    'Datoteku je napravila novija verzija aplikacije, pa ništa nije uvezeno. Instaliraj novu verziju i otvori datoteku ponovno.',
  'This backup file is damaged (its results cannot be read), so nothing was restored.':
    'Datoteka je oštećena (rezultati se ne mogu pročitati), pa ništa nije vraćeno.',
  'This backup file is damaged (its results cannot be read), so nothing was imported.':
    'Datoteka je oštećena (rezultati se ne mogu pročitati), pa ništa nije uvezeno.',
  'The results in this backup file cannot be worked out, so nothing was restored: {reason}':
    'Rezultati iz ove datoteke ne mogu se izračunati, pa ništa nije vraćeno: {reason}',
  'The results in this backup file cannot be worked out, so nothing was imported: {reason}':
    'Rezultati iz ove datoteke ne mogu se izračunati, pa ništa nije uvezeno: {reason}',
  'This file is not an event backup made by this app, so nothing was restored.':
    'Ovo nije datoteka natjecanja iz ove aplikacije, pa ništa nije vraćeno.',
  'This file is not an event backup made by this app, so nothing was imported.':
    'Ovo nije datoteka natjecanja iz ove aplikacije, pa ništa nije uvezeno.',
  'This file is not a whole event backup made by this app, so nothing was changed. Choose another copy, if there is one.':
    'Ovo nije cijela datoteka natjecanja iz ove aplikacije, pa ništa nije mijenjano. Odaberi drugu kopiju ako postoji.',
  'This backup file belongs to a different event, so nothing was restored. Open that event and restore it there.':
    'Datoteka pripada drugom natjecanju, pa ništa nije vraćeno. Otvori to natjecanje i vrati je ondje.',
  'This backup file is incomplete (the event details are missing), so nothing was restored.':
    'Datoteka nije potpuna (nedostaju podaci natjecanja), pa ništa nije vraćeno.',
  'This backup file is incomplete (the event details are missing), so nothing was imported.':
    'Datoteka nije potpuna (nedostaju podaci natjecanja), pa ništa nije uvezeno.',
  'This backup file names boats that are not on this computer (it was made on another one), so nothing was restored. Use “Import from backup…” on the event list instead.':
    'U datoteci su brodovi kojih nema na ovom računalu (napravljena je na drugom), pa ništa nije vraćeno. Upotrijebi „Uvezi iz datoteke…” na popisu natjecanja.',
  "This backup file's boats are not the boats on this computer ({list}), so nothing was restored. If the file was made on another computer, or those boats' sail numbers were changed since, use “Import from backup…” on the event list instead.":
    'Brodovi iz datoteke nisu isti kao na ovom računalu ({list}), pa ništa nije vraćeno. Ako je datoteka s drugog računala ili su brojevi jedra otad promijenjeni, upotrijebi „Uvezi iz datoteke…” na popisu natjecanja.',
  'This backup file is damaged (a boat in its results is not in the file), so nothing was imported.':
    'Datoteka je oštećena (nedostaje brod koji je u rezultatima), pa ništa nije uvezeno.',
  'This backup was made by an older version of the app and does not include the sailors, so it can only be restored on the computer it came from (open the event there and use Restore). Make a new backup there to move the event.':
    'Datoteku je napravila starija verzija aplikacije i u njoj nema jedriličara, pa se može vratiti samo na računalu s kojeg je. Za prijenos natjecanja ondje spremi novu datoteku.',
  'The details do not come out as the file has them.':
    'Podaci ne ispadaju isti kao u datoteci.',
  'The event could not be read.': 'Natjecanje se ne može pročitati.',

  // Entries
  'Could not load boats for this event.':
    'Brodovi ovog natjecanja se ne mogu učitati.',
  'Could not load all boats.': 'Brodovi se ne mogu učitati.',
  'Could not check race status.': 'Ne može se provjeriti jesu li utrke počele.',
  'Could not load clubs.': 'Klubovi se ne mogu učitati.',
  'Could not load the list of subgroups, so a subgroup cannot be changed. Close the app and open it again.':
    'Popis podskupina se ne može učitati, pa se podskupina ne može mijenjati. Zatvori aplikaciju i otvori je ponovno.',
  'Enter the first name.': 'Upiši ime.',
  'Enter the surname.': 'Upiši prezime.',
  'Enter the club.': 'Upiši klub.',
  'Enter the sail number.': 'Upiši broj jedra.',
  'Pick the country.': 'Odaberi državu.',
  'Pick the subgroup.': 'Odaberi podskupinu.',
  '{boat} is already sailed by {who} in this event.':
    '{boat} je u ovom natjecanju već prijavljen: {who}.',
  'You changed this sailor and have not saved. Discard the changes?':
    'Promjene nisu spremljene. Odbaciti ih?',
  'Could not save sailor changes.': 'Promjene nisu spremljene.',
  'Sailor details saved': 'Podaci su spremljeni',
  'First name, surname and club cannot be empty or only spaces.':
    'Ime, prezime i klub ne smiju biti prazni.',
  'Missing information': 'Nešto nedostaje',
  'Please select a subgroup.': 'Odaberi podskupinu.',
  'Check the sail number': 'Provjeri broj jedra',
  'The sail number has the letters {letters}, but the country is {nation}. Type only the number ({number}) and pick the right country.':
    'U broju jedra su slova {letters}, a država je {nation}. Upiši samo broj ({number}) i odaberi pravu državu.',
  'Sail number already in use': 'Broj jedra je zauzet',
  'Sail {sail} is already registered to {who}. If you add it now, this entry will be scored under {name}, not {typed}.':
    'Brod {sail} je već upisan na ime {who}. Ako ga sad dodaš, bodovat će se kao {name}, a ne {typed}.',
  'Choose "Use existing sailor" to enter {name}, or Cancel to correct the sail number or country.':
    'Pritisni „Uzmi upisano ime” da prijaviš {name} ili Odustani da ispraviš broj jedra ili državu.',
  'Use existing sailor': 'Uzmi upisano ime',
  'Already entered': 'Već je prijavljen',
  'Already registered': 'Već je prijavljen',
  'Sail {sail} is already registered in this event.':
    'Brod {sail} je već prijavljen u ovom natjecanju.',
  'Sail {sail} is already entered in this event. Check the sail number and country.':
    'Brod {sail} je već prijavljen u ovom natjecanju. Provjeri broj jedra i državu.',
  'Could not add the sailor and boat.': 'Jedriličar i brod nisu dodani.',
  'That boat is not in the app any more.': 'Tog broda više nema u aplikaciji.',
  'Remove boat {boat} ({who}) from this event?':
    'Ukloniti brod {boat} ({who}) iz ovog natjecanja?',
  'Remove boat': 'Ukloni brod',
  'Boat removed from the event': 'Brod je uklonjen iz natjecanja',
  'Boat not removed': 'Brod nije uklonjen',
  'Could not remove boat from the event.': 'Brod nije uklonjen.',
  '{m} of {n} boats were added. The boats still chosen were not.':
    'Dodano je {m} od {n} brodova. Oni koji su još odabrani nisu dodani.',
  'Could not add selected boats to the event.': 'Odabrani brodovi nisu dodani.',
  'Boat added': 'Brod je dodan',
  '{n} boats added': '{n} {n|brod dodan|broda dodana|brodova dodano}',
  'Could not add sail {sail} to the heat.': 'Brod {sail} nije dodan u heat.',
  '{sail} added': '{sail} dodan',
  'She sails from race {race} on.': 'Jedri od {race}. utrke.',
  'She sails in {heat}.': 'Jedri u heatu {heat}.',
  'She has no heat until the Final Series.': 'Do finala nema heat.',
  'She gets a heat when you create round {round}, or start the Final Series.':
    'Heat dobiva kad napraviš {round}. kolo ili počneš finale.',
  'This event no longer exists, so the sailor was not added. Go back to the event list.':
    'Ovog natjecanja više nema, pa ništa nije dodano. Vrati se na popis natjecanja.',
  'The sailor was not added: first name, surname, sail number and country are needed.':
    'Nije dodano: potrebni su ime, prezime, broj jedra i država.',
  'That boat is not entered in this event.':
    'Taj brod nije prijavljen u ovom natjecanju.',
  '{heat} has raced or is full in the meantime, so the boat was not entered. Add her again and choose another heat.':
    '{heat} je u međuvremenu jedrio ili je pun, pa brod nije prijavljen. Dodaj ga ponovno i odaberi drugi heat.',
  'The Final Series has started, so no more boats can be entered.':
    'Finale je počelo, pa se brodovi više ne mogu prijaviti.',
  'The heat has {n} boats, the most the rules allow (SHRS 2.3), so there is no room for another boat.':
    'Heat ima {n} brodova, najviše što pravila dopuštaju (SHRS 2.3), pa više nema mjesta.',

  // Importing sailors
  'The file could not be read. Choose it again.':
    'Datoteka se ne može pročitati. Odaberi je ponovno.',
  'Could not make the template.': 'Predložak nije napravljen.',
  'This Excel file could not be read. If it has a password, or is an old .xls file, open it in Excel, choose File > Save As, pick “Excel Workbook (.xlsx)” with no password, and choose the new file here. If that file cannot be read either, save it as CSV.':
    'Ova se Excel datoteka ne može pročitati. Ako ima lozinku ili je stara .xls datoteka, otvori je u Excelu, odaberi Datoteka > Spremi kao, pa „Excel radna knjiga (.xlsx)” bez lozinke i ovdje odaberi novu datoteku. Ako se ni ona ne može pročitati, spremi je kao CSV.',
  'first name': 'ime',
  surname: 'prezime',
  'sail number': 'broj jedra',
  country: 'država',
  'first name, surname': 'ime, prezime',
  'Line {line} of the file: {problem}': 'Redak {line} u datoteci: {problem}',
  '"{country}" is not an IOC country code (use {code}).':
    '„{country}” nije oznaka države (upiši {code}).',
  '"{country}" is not an IOC country code, such as CRO or SLO.':
    '„{country}” nije oznaka države, kao što je CRO ili SLO.',
  'write the sail number without the national letters ("{number}", not "{sail}").':
    'broj jedra upiši bez slova države („{number}”, a ne „{sail}”).',
  '"{subgroup}" is not a subgroup. Use M, GM, L, U25 or U16, or leave it empty.':
    '„{subgroup}” nije podskupina. Upiši M, GM, L, U25 ili U16 ili ostavi prazno.',
  '"{birthday}" is not a birthday the app can read. Write it as 1980-05-31 (year-month-day), or leave it empty.':
    '„{birthday}” nije datum rođenja koji aplikacija može pročitati. Upiši ga kao 1980-05-31 (godina-mjesec-dan) ili ostavi prazno.',
  '{boat} is {who}, but on line {n} she is {other}. Correct one of the two.':
    '{boat} je {who}, a u retku {n} je {other}. Ispravi jedno od toga.',
  'The file has no column for: {list}.': 'U datoteci nema stupca za: {list}.',
  'The headings found are: {list}.': 'Nađeni su nazivi stupaca: {list}.',
  'The first name and the surname must be in two columns.':
    'Ime i prezime moraju biti u dva stupca.',
  'Write the headings in the first row as in the template, then choose the file again.':
    'U prvi redak upiši nazive stupaca kao u predlošku, pa odaberi datoteku ponovno.',
  'There are no sailors in this file.': 'U ovoj datoteci nema jedriličara.',
  'The file could not be read: {reason}':
    'Datoteka se ne može pročitati: {reason}',
  'Line {line}: {who} — no {list}': 'Redak {line}: {who} — nedostaje: {list}',
  'no name': 'bez imena',
  'No row of this file can be entered.':
    'Nijedan redak iz ove datoteke ne može se prijaviti.',

  // Heats
  'Could not load heats for this event.': 'Heatovi se ne mogu učitati.',
  'Could not load the heats. Open Scoring to see them.':
    'Heatovi se ne mogu učitati. Otvori Bodovanje da ih vidiš.',
  '{boats} boats fit in {n} {n|heat|heats} of at most 20. SHRS 2.1: the number of heats shall be as few as possible.':
    '{boats} {boats|brod stane|broda stanu|brodova stane} u {n} {n|heat|heata|heatova} od najviše 20. SHRS 2.1: heatova treba biti što manje.',
  'Create {n} heats anyway?': 'Svejedno napraviti {n} {n|heat|heata|heatova}?',
  'More heats than needed': 'Više heatova nego što treba',
  'Create {n} heats': 'Napravi {n} {n|heat|heata|heatova}',
  'Go back': 'Natrag',
  'Cannot create heats after a race has happened.':
    'Heatovi se ne mogu napraviti nakon što je utrka odjedrena.',
  'Cannot create heats': 'Heatovi se ne mogu napraviti',
  'Could not create heats.': 'Heatovi nisu napravljeni.',
  'Heats created': 'Heatovi su napravljeni',
  'Heats already exist for this event.': 'Heatovi već postoje.',
  'Cannot recreate heats after a race has happened.':
    'Heatovi se ne mogu ponovno napraviti nakon što je utrka odjedrena.',
  'Recreate all heats?': 'Napraviti sve heatove ponovno?',
  'The current heats and any manual boat moves between heats will be discarded, and boats will be re-assigned from scratch.':
    'Sadašnji heatovi i sva ručna premještanja brodova se odbacuju, a brodovi se raspoređuju ispočetka.',
  'Recreate heats': 'Napravi heatove ponovno',
  'Keep current heats': 'Zadrži sadašnje',
  'Heats not changed': 'Heatovi nisu mijenjani',
  'Could not recreate heats.': 'Heatovi nisu ponovno napravljeni.',
  'Heats recreated': 'Heatovi su ponovno napravljeni',
  'Cannot transfer boats after a race has happened.':
    'Brodovi se ne mogu premještati nakon što je utrka odjedrena.',
  'Move boat {boat} ({who}) from {from} to {to}?':
    'Premjestiti brod {boat} ({who}): {from} → {to}?',
  'its heat': 'njegov heat',
  'Move boat between heats': 'Premještanje broda',
  'Move boat': 'Premjesti brod',
  'Could not transfer boat between heats.': 'Brod nije premješten.',
  'Boat moved': 'Brod je premješten',
  '{sail} is now in {heat}.': '{sail} je sad u heatu {heat}.',
  "Create the next round's heats from the current leaderboard?":
    'Napraviti heatove sljedećeg kola prema sadašnjem poretku?',
  'All heats in the current round must have the same number of races.':
    'Svi heatovi ovog kola moraju imati isti broj utrka.',
  'Create next round': 'Sljedeće kolo',
  'Create heats': 'Napravi heatove',
  'SHRS advisory': 'Napomena SHRS',
  'SHRS advisory: with odd/even movement tables and {n} boats in 2 heats, a temporary 2-boat imbalance between heats can occur and is expected.':
    'Napomena SHRS: s {n} brodova u 2 heata jedan heat može privremeno imati 2 broda više. To je u redu.',
  '{boat} is in {heat}.': '{boat} je u heatu {heat}.',
  'Late entries have a heat': 'Kasne prijave imaju heat',
  'No new round': 'Nema novog kola',
  'Could not create new heats from leaderboard.':
    'Heatovi sljedećeg kola nisu napravljeni.',
  'Undo the last scored race in "{heat}"?':
    'Poništiti zadnju upisanu utrku u heatu „{heat}”?',
  "This deletes that race's scores. You can bring them back in Undo / History.":
    'To briše njezine bodove. Možeš ih vratiti pod Poništi / Povijest.',
  'Undo last race': 'Poništi zadnju utrku',
  'Undo race': 'Poništi utrku',
  'Race undone': 'Utrka je poništena',
  'The results of race {race} in {heat} are taken back. To correct them, score the heat again. To get them again, open Undo / History.':
    'Rezultati {race}. utrke u heatu {heat} su poništeni. Za ispravak upiši heat ponovno. Ako ih želiš natrag, otvori Poništi / Povijest.',
  'Could not undo last race for selected heat.': 'Utrka nije poništena.',
  'Undo the latest round of heats?': 'Poništiti zadnje kolo?',
  'This deletes the latest qualifying heats. You can bring them back in Undo / History.':
    'To briše zadnje kvalifikacijske heatove. Možeš ih vratiti pod Poništi / Povijest.',
  'Undo round': 'Poništi kolo',
  'Undo not possible yet': 'Još se ne može poništiti',
  'Undo not possible': 'Ne može se poništiti',
  'Round undone': 'Kolo je poništeno',
  'The latest round of heats is removed. To get it again, open Undo / History.':
    'Zadnje kolo je uklonjeno. Ako ga želiš natrag, otvori Poništi / Povijest.',
  'Could not undo the latest round.': 'Kolo nije poništeno.',
  'This heat no longer exists (it may have been removed in the meantime). Close the app and open it again.':
    'Ovog heata više nema (možda je u međuvremenu uklonjen). Zatvori aplikaciju i otvori je ponovno.',
  'Boats cannot be added to a Final Series fleet: fleets are fixed once the Final Series starts (SHRS 4.1).':
    'Brod se ne može dodati u finalnu flotu: flote su stalne kad finale počne (SHRS 4.1).',
  'Number of heats must be between 1 and {n}.':
    'Broj heatova mora biti od 1 do {n}.',
  'No boats are registered for this event yet — add entries before creating heats.':
    'Još nema prijavljenih brodova. Prvo ih prijavi, pa napravi heatove.',
  'Cannot create heats: {reason}.': 'Heatovi se ne mogu napraviti: {reason}.',
  '{n} boats have no sail number':
    '{n} {n|brod nema|broda nemaju|brodova nema} broj jedra',
  '{boat} is entered {n} times': '{boat} je prijavljen {n} puta',
  '{boats} boats in {n} {n|heat|heats} would exceed {most} boats per heat (SHRS). Use at least {m} heats.':
    '{boats} brodova u {n} {n|heatu|heata|heatova} bilo bi više od {most} po heatu (SHRS). Treba najmanje {m}.',
  'Cannot delete heats because races have already been scored for this event. Undo the races first.':
    'Heatovi se ne mogu obrisati jer su utrke već upisane. Prvo poništi utrke.',
  'A boat can only be moved between heats of the same event.':
    'Brod se može premještati samo između heatova istog natjecanja.',
  'That boat is no longer in the heat it was dragged from (the heats changed in the meantime). Nothing was moved. Close the app and open it again, then try again.':
    'Taj brod više nije u heatu iz kojeg je povučen (heatovi su se u međuvremenu promijenili). Ništa nije premješteno. Zatvori aplikaciju, otvori je i pokušaj ponovno.',
  'Cannot {action} for "{heat}": the Final Series has already started, so the qualifying series is closed.':
    'Ne može se {action}, {heat}: finale je počelo, pa su kvalifikacije zatvorene.',
  'Cannot {action} for "{heat}": the next round ({list}) was already built from this round\'s results. Press "Undo round" on the Scoring page first.':
    'Ne može se {action}, {heat}: sljedeće kolo ({list}) već je složeno prema rezultatima ovog kola. Prvo na stranici Bodovanje pritisni „Poništi kolo”.',
  'add a boat': 'dodati brod',
  'score a race': 'upisati utrka',
  'undo the last race': 'poništiti zadnja utrka',

  // The Final Series
  'Cannot start final series': 'Finale se ne može početi',
  'Could not check final series status.':
    'Ne može se provjeriti je li finale počelo.',
  "SHRS 2026-1 Rule 4.3 applies for 6-7 completed qualifying races.\n\nApply Rule 4.3: temporarily exclude each boat's second worst race score, only for ranking the boats into final fleets.\nSkip Rule 4.3: rank without this second exclusion.\nCancel: do not start the Final Series yet.":
    'Pravilo SHRS 2026-1 4.3 vrijedi kad je završeno 6 ili 7 kvalifikacijskih utrka.\n\nPrimijeni 4.3: svakom se brodu privremeno odbacuje i drugi najlošiji rezultat, samo za podjelu u finalne flote.\nBez 4.3: podjela bez tog drugog odbacivanja.\nOdustani: finale još ne počinje.',
  'Apply SHRS 2026-1 Rule 4.3?': 'Primijeniti pravilo SHRS 2026-1 4.3?',
  'Apply Rule 4.3': 'Primijeni 4.3',
  'Skip Rule 4.3': 'Bez 4.3',
  'Could not validate heats before starting final series.':
    'Heatovi se ne mogu provjeriti prije finala.',
  'Final fleets would exceed 20 boats. Continue anyway with oversize fleets for this final-series split?':
    'Finalne flote imale bi više od 20 brodova. Svejedno nastaviti s većim flotama?',
  'Confirm oversize final fleets': 'Flote s više od 20 brodova',
  'Continue anyway': 'Svejedno nastavi',
  'Could not start final series.': 'Finale nije počelo.',
  'Final Series started': 'Finale je počelo',
  'The Final Series has already started.': 'Finale je već počelo.',
  'The Final Series has already been started for this event.':
    'Finale je već počelo.',
  'Cannot start the Final Series: {reason}':
    'Finale se ne može početi: {reason}',
  'the rules do not allow it yet.': 'pravila to još ne dopuštaju.',
  'No qualifying heats found. Please create heats before starting the Final Series.':
    'Nema kvalifikacijskih heatova. Prije finala napravi heatove.',
  'With only one heat the event is a single-fleet event (SHRS 1.1) — no Final Series applies.':
    'S jednim heatom svi jedre u jednoj floti (SHRS 1.1) i finala nema.',
  'No qualifying races have been completed yet. Final-fleet assignment is based on the Qualifying Series ranking (SHRS 4.2), so complete at least one qualifying race before starting the Final Series.':
    'Još nije završena nijedna kvalifikacijska utrka. Finalne flote slažu se prema poretku kvalifikacija (SHRS 4.2), pa prije finala završi barem jednu.',
  'Cannot start the Final Series — not all heats have the same number of races:\n\n{list}\n\nFinish the current round first.':
    'Finale se ne može početi, heatovi nemaju isti broj utrka:\n\n{list}\n\nPrvo završi ovo kolo.',
  '{heat}: {n} {n|race|races}': '{heat}: {n} {n|utrka|utrke|utrka}',
  'Round {round} has been created but not sailed.':
    '{round}. kolo je napravljeno, ali nije odjedreno.',
  'The latest round has been created but not sailed.':
    'Zadnje kolo je napravljeno, ali nije odjedreno.',
  'The Final Series is split from the qualifying races as sailed, so first take that round back with "Undo round" on the Scoring page (or sail it), then start the Final Series.':
    'Finale se slaže prema odjedrenim kvalifikacijama. Zato to kolo prvo poništi gumbom „Poništi kolo” na stranici Bodovanje (ili ga odjedrite), pa počni finale.',
  'The Final Series needs at least 2 qualifying heats. With a single heat, every boat is scored as one fleet and there is no Final Series.':
    'Za finale trebaju barem 2 kvalifikacijska heata. S jednim heatom svi se brodovi boduju kao jedna flota i finala nema.',
  'Cannot start the Final Series yet: the heats of the current round have not all sailed the same number of races. Score the missing races first.':
    'Finale još ne može početi: heatovi ovog kola nemaju isti broj utrka. Prvo upiši utrke koje nedostaju.',
  'Cannot start the Final Series: there are no qualifying results yet. Score the qualifying races first.':
    'Finale ne može početi: još nema rezultata kvalifikacija. Prvo upiši kvalifikacijske utrke.',
  'Round {round} has been built but not sailed. Undo that round first (Undo round on the Scoring page), then start the Final Series.':
    '{round}. kolo je napravljeno, ali nije odjedreno. Prvo ga poništi (Poništi kolo na stranici Bodovanje), pa počni finale.',
  'Round {round} has been built but not sailed. The Final Series is split from the qualifying races as sailed: undo that round (or sail it) first.':
    '{round}. kolo je napravljeno, ali nije odjedreno. Finale se slaže prema odjedrenim kvalifikacijama: prvo poništi to kolo (ili ga odjedrite).',
  'Final fleets would exceed {n} boats. Confirm oversize to continue or switch event policy to auto-increase heats.':
    'Finalne flote imale bi više od {n} brodova. Potvrdi veće flote ili u postavkama natjecanja odaberi dodavanje flote.',

  // Scoring a race
  'Could not load boats for selected heat.':
    'Brodovi ovog heata se ne mogu učitati.',
  'The finish order on the screen will be cleared, and you enter the race from the first boat.':
    'Redoslijed na ekranu se briše i utrka se upisuje od prvog broda.',
  'Start again?': 'Početi ispočetka?',
  'Clear and start again': 'Obriši i počni ispočetka',
  'the whole order cleared': 'cijeli redoslijed obrisan',
  '{sail} removed': '{sail} uklonjen',
  '{sail} moved': '{sail} premješten',
  'sail {sail}': 'brod {sail}',
  'sails {list}': 'brodovi {list}',
  '{code} for {sail}': '{code}, {sail}',
  'no penalty for sail {sail}': 'bez kazne, brod {sail}',
  'sail {sail} no longer level': 'brod {sail} više nije izjednačen',
  'sail {sail} level with {other}': 'brod {sail} izjednačen s brodom {other}',
  'Which boat?': 'Koji brod?',
  'Sail {sail} is in {heat} more than once: type {list}, or click the boat in the list.':
    'Brod {sail} je u heatu {heat} više puta: upiši {list} ili klikni brod na popisu.',
  'Unknown sail numbers.': 'Nepoznati brojevi jedra.',
  'Check the places.': 'Provjeri mjesta.',
  'Typed after the one left out, so too high now: {list}. Add the missing boat, then move her up in front of {boat}.':
    'Upisani nakon izostavljenog, pa su sad previsoko: {list}. Dodaj brod koji nedostaje i pomakni ga ispred broda {boat}.',
  'No change.': 'Nema promjene.',
  'Already in the finish order: {list}.': 'Već su u redoslijedu: {list}.',
  'Typed twice.': 'Upisano dvaput.',
  'Already in the finish order, and left where they were: {list}. If you meant another boat, add her and move her to her place.':
    'Već su u redoslijedu i ostali su gdje su bili: {list}. Ako je trebao biti drugi brod, dodaj ga i premjesti na njegovo mjesto.',
  'Not in {heat}: {list}. Check the list on the left.':
    'Nije u heatu {heat}: {list}. Provjeri popis lijevo.',
  'Sail {sail} is in {heats}, not in {heat}.':
    'Brod {sail} je u: {heats}, a ne u heatu {heat}.',
  'No boat of this event has {list}. If one was entered under a wrong number, correct it on the Entries page; this finish order is kept.':
    'Nijedan brod ovog natjecanja nema {list}. Ako je neki prijavljen pod krivim brojem, ispravi ga na stranici Prijave. Ovaj redoslijed ostaje sačuvan.',
  '{code}: {n} {n|boat|boats}?': '{code}: {n} {n|brod|broda|brodova}?',
  'Sail {list}.\n\nYou can still change any of them before you submit.':
    'Brodovi: {list}.\n\nPrije spremanja svakog možeš još promijeniti.',
  'Yes, {code} for all': 'Da, {code} za sve',
  'This heat has no boats assigned — nothing to score.':
    'U ovom heatu nema brodova, pa nema što upisati.',
  'Empty heat': 'Prazan heat',
  'These sail numbers are not in {heat}: {list}.':
    'Ovi brojevi jedra nisu u heatu {heat}: {list}.',
  'Remove them from finish order and score only boats in this heat.':
    'Ukloni ih iz redoslijeda i upiši samo brodove ovog heata.',
  'Invalid sail numbers': 'Neispravni brojevi jedra',
  'Still missing: {list} and {n} more.': 'Još nedostaju: {list} i još {n}.',
  'Still missing: {list}.': 'Još nedostaje: {list}.',
  'Give each a place (click its row) or a penalty such as DNS.':
    'Svakom daj mjesto (klikni njegov redak) ili kaznu kao što je DNS.',
  'Some boats are not scored yet': 'Neki brodovi još nisu upisani',
  'Could not save race scores.': 'Utrka nije spremljena.',
  'Nothing was saved.': 'Ništa nije spremljeno.',
  '"{typed}" is not a place. The only boat in the finish order is place 1.':
    '„{typed}” nije mjesto. Jedini brod u redoslijedu je na 1. mjestu.',
  '"{typed}" is not a place. Type a whole number from 1 to {most}.':
    '„{typed}” nije mjesto. Upiši cijeli broj od 1 do {most}.',
  'Place not changed': 'Mjesto nije promijenjeno',
  'Sail {sail} is the only boat in the finish order so far, so she stays at place 1. Add the others first.':
    'Brod {sail} je zasad jedini u redoslijedu, pa ostaje na 1. mjestu. Prvo dodaj ostale.',
  'There are {n} boats in the finish order, so the place must be 1 to {most}. Sail {sail} stays at place {place}.':
    'U redoslijedu {n|je|su|je} {n} {n|brod|broda|brodova}, pa mjesto mora biti od 1 do {most}. Brod {sail} ostaje na {place}. mjestu.',
  'The finish order of {heat} is not submitted, so it does not count yet.':
    'Redoslijed heata {heat} nije spremljen, pa se još ne računa.',
  'You can leave and go on later: it is kept, and is back when you score this heat again.':
    'Možeš izaći i nastaviti kasnije: ostaje sačuvan i vraća se kad ponovno upisuješ ovaj heat.',
  'Finish order not submitted': 'Redoslijed nije spremljen',
  'Leave and keep it': 'Izađi i sačuvaj',
  'Go on scoring': 'Nastavi upisivati',
  'Score anyway': 'Svejedno upiši',
  'Scoring warning': 'Upozorenje',
  'Warning: "{heat}" has already completed Race {race}.':
    'Upozorenje: {heat} već je završio {race}. utrku.',
  'According to SHRS 3.2 the boats should be divided into new heats before racing again.':
    'Prema SHRS 3.2 brodovi se prije sljedeće utrke trebaju podijeliti u nove heatove.',
  'Press "Score anyway" to score Race {race} in this heat all the same, or "Cancel" to go back and use "Create round" at the top of the heats.':
    'Pritisni „Svejedno upiši” ako ipak želiš upisati {race}. utrku u ovom heatu, ili „Odustani” pa na vrhu heatova napravi sljedeće kolo.',
  'Cannot save scores because these sail numbers are not in {heat}: {list}.':
    'Ne može se spremiti jer ovi brojevi jedra nisu u heatu {heat}: {list}.',
  'What to do:': 'Što napraviti:',
  '1) Go back to heats and re-open scoring for this heat.':
    '1) Vrati se na heatove i ponovno otvori ovaj heat.',
  '2) Check that each sail number belongs to the selected heat.':
    '2) Provjeri pripada li svaki broj jedra ovom heatu.',
  '3) Re-enter the race results and submit again.':
    '3) Upiši rezultate ponovno i spremi.',
  'Invalid sail number mapping': 'Brojevi jedra ne odgovaraju',
  'Race saved': 'Utrka je spremljena',
  '{heat} changed in the history while you were scoring it, so its scoring was closed. Nothing was submitted. What you typed is kept, and is there again when you score the same race.':
    '{heat} se promijenio u povijesti dok se upisivao, pa je upis zatvoren. Ništa nije spremljeno. Upisano je sačuvano i bit će ondje kad ponovno upisuješ istu utrku.',
  'Heat changed': 'Heat se promijenio',
  'Cannot score {heat}: {reason}.': '{heat} se ne može upisati: {reason}.',
  'sail {sail} is in the result twice': 'brod {sail} je u rezultatu dvaput',
  'No scored races found for heat "{heat}". There is nothing to undo.':
    '{heat} nema upisanih utrka. Nema se što poništiti.',
  'This change did not include the whole race it belongs to, so it was not saved. Reload the leaderboard and make the change again.':
    'Ova promjena nije obuhvatila cijelu utrku, pa nije spremljena. Otvori poredak ponovno i ponovi promjenu.',
  '{what} must be a whole number of 1 or more, not {typed}.':
    '{what} mora biti cijeli broj od 1 nadalje, a ne {typed}.',
  '{what} must be a whole number of 1 or more (it was empty).':
    '{what} mora biti cijeli broj od 1 nadalje (bilo je prazno).',
  '{what} must be a number above 0, not {typed}.':
    '{what} mora biti broj veći od 0, a ne {typed}.',
  '{what} must be a number above 0 (it was empty).':
    '{what} mora biti broj veći od 0 (bilo je prazno).',
  'The place of sail {sail}': 'Mjesto broda {sail}',
  'The place of {where}': 'Mjesto: {where}',
  'The points of {where}': 'Broj bodova: {where}',
  'The finishing place of {where}': 'Mjesto u cilju: {where}',
  '{boat} in {racename}': '{boat}, {racename}',
  '{where}: place {place} is not possible, only {n} {n|boat|boats} sailed this race.':
    '{where}: {place}. mjesto nije moguće, u toj utrci {n|jedrio je|jedrila su|jedrilo je} samo {n} {n|brod|broda|brodova}.',
  '{where}: {points} points is more than the {most} allowed.':
    '{where}: {points} bodova je više od dopuštenih {most}.',
  '"{code}" is not a result code this app knows. Use a place, or one of: {list}.':
    '„{code}” nije oznaka koju aplikacija poznaje. Upiši mjesto ili jednu od ovih: {list}.',

  // Editing the leaderboard
  'Could not load leaderboard data.': 'Poredak se ne može učitati.',
  'Could not compute tie-break comparison.': 'Usporedba se ne može izračunati.',
  'Could not read the heat sizes. While editing, codes such as DNF may show a different score until you close the app and open it again; Save always uses the right one.':
    'Veličina heatova se ne može pročitati. Dok ispravljaš, oznake kao DNF mogu prikazivati druge bodove dok ne zatvoriš i ponovno otvoriš aplikaciju. Sprema se uvijek ispravno.',
  'The results were changed in the history while you were editing. Press Cancel editing to see them, then edit again.':
    'Rezultati su se u povijesti promijenili dok ih ispravljaš. Pritisni Odustani od ispravka da ih vidiš, pa ispravi ponovno.',
  'Nothing was saved: the results were changed in the history while you were editing. Press Cancel editing to see them, then edit again.':
    'Ništa nije spremljeno: rezultati su se u povijesti promijenili dok ih ispravljaš. Pritisni Odustani od ispravka da ih vidiš, pa ispravi ponovno.',
  'Results changed': 'Rezultati su se promijenili',
  'This change cannot be saved': 'Ova se promjena ne može spremiti',
  'You have unsaved leaderboard changes. Cancel editing and discard them?':
    'Promjene poretka nisu spremljene. Odustati od ispravka i odbaciti ih?',
  'You have unsaved leaderboard changes. Leave this page and discard them?':
    'Promjene poretka nisu spremljene. Izaći i odbaciti ih?',
  'Unsaved changes': 'Nespremljene promjene',
  'Leave and discard': 'Izađi i odbaci',
  'No boat finished ahead of her in this race. Choose it for the boat behind her instead.':
    'U ovoj utrci nijedan brod nije ušao ispred njega. Odaberi to za brod iza.',
  'She is first': 'Ovaj je brod prvi',
  'Nothing was saved. Fix the results marked in red first:\n{list}':
    'Ništa nije spremljeno. Prvo ispravi rezultate označene crveno:\n{list}',
  'Some results are not valid': 'Neki rezultati nisu ispravni',
  'Leaderboard data is not initialized': 'Poredak još nije učitan',
  'No result was changed.': 'Nijedan rezultat nije promijenjen.',
  'Nothing to save': 'Nema se što spremiti',
  'Leaderboard saved': 'Poredak je spremljen',
  'And {n} more, see the history.': 'I još {n}, pogledaj povijest.',
  'To take it back, open Undo / History.':
    'Ako to želiš poništiti, otvori Poništi / Povijest.',
  'Could not save leaderboard changes.': 'Promjene poretka nisu spremljene.',
  'Cannot save race updates: missing race ID for boat {n}.':
    'Promjene se ne mogu spremiti: za brod {n} nije nađena utrka.',
  '{boat} from {was} to {now}': '{boat} iz {was} u {now}',
  '{n} other {n|result changes|results change} with it':
    'S time se {n|mijenja|mijenjaju|mijenja} još {n} {n|rezultat|rezultata|rezultata}',
  '{n} {n|result changes|results change} with it':
    'S time se {n|mijenja|mijenjaju|mijenja} {n} {n|rezultat|rezultata|rezultata}',
  Required: 'Obavezno',
  'Enter the points.': 'Upiši bodove.',
  'Number only': 'Samo broj',
  'Points must be a number with at most one decimal, e.g. 4 or 4.5.':
    'Bodovi moraju biti broj s najviše jednom decimalom, npr. 4 ili 4.5.',
  'Above 0': 'Više od 0',
  'Points must be more than 0.': 'Bodovi moraju biti veći od 0.',
  'Max {n}': 'Najviše {n}',
  'Points cannot be more than {n}.': 'Bodovi ne mogu biti veći od {n}.',
  '1 or more': '1 ili više',
  'Enter a place ({range}).': 'Upiši mjesto ({range}).',
  'A place is a whole number ({range}).': 'Mjesto je cijeli broj ({range}).',
  'The best place is 1 ({range}).': 'Najbolje mjesto je 1 ({range}).',
  'Only 1 boat sailed this race, so the place must be 1.':
    'Ovu je utrku jedrio samo 1 brod, pa mjesto mora biti 1.',
  'Only {n} boats sailed this race, so the place must be {range}.':
    'Ovu {n|je utrku jedrio|su utrku jedrila|je utrku jedrilo} samo {n} {n|brod|broda|brodova}, pa mjesto mora biti {range}.',
  'Level with another boat at the finish: the points of the places they fill are shared (RRS A7). The points are in brackets.':
    'Ušao je u cilj zajedno s drugim brodom: dijele bodove svojih mjesta (RRS A7). Bodovi su u zagradi.',
  'One of the edited races is no longer part of this event (it may have been undone in the meantime). Reload the leaderboard and make the change again.':
    'Jedne od ispravljenih utrka više nema (možda je u međuvremenu poništena). Otvori poredak ponovno i ponovi promjenu.',
  '{boat} did not sail {racename}, so it has no result there to change. Reload the leaderboard.':
    '{boat} nije jedrio ({racename}), pa ondje nema rezultat za ispravak. Otvori poredak ponovno.',
  '{boat} appears twice in {racename}. Reload the leaderboard and make the change again.':
    '{boat} je dvaput u istoj utrci ({racename}). Otvori poredak ponovno i ponovi promjenu.',
  '{boat} had no heat in {racename}: she is DNC there, and only redress from the protest committee can change that.':
    '{boat} nije imao heat ({racename}): ondje ima DNC i to može promijeniti samo zadovoljština koju odredi odbor za proteste.',
  '{name} is in the results but not in the heats on this computer. Close the app and open it again.':
    '{name} je u rezultatima, ali ne i u heatovima na ovom računalu. Zatvori aplikaciju i otvori je ponovno.',
  "The race of {racename} cannot be found in this event's results.":
    'Utrka {racename} nije nađena u rezultatima ovog natjecanja.',
  'The results of this event cannot be worked out: {reason}':
    'Rezultati ovog natjecanja ne mogu se izračunati: {reason}',
  'The results of this event cannot be worked out, so nothing was changed: {reason}':
    'Rezultati ovog natjecanja ne mogu se izračunati, pa ništa nije mijenjano: {reason}',
  'Could not note that you have read this.': 'Potvrda nije spremljena.',

  // Documents
  results: 'rezultati',
  'starting list': 'startna lista',
  'heat lists': 'popisi heatova',
  'scoring sheets': 'zapisnici',
  'quick guide': 'kratke upute',
  'user manual': 'priručnik',
  'Could not export the {what} as {format}.':
    'Dokument ({what}) nije spremljen kao {format}.',
  'Could not print the {what}.': 'Dokument ({what}) nije ispisan.',
  'Could not read the clubs of the boats.': 'Klubovi se ne mogu pročitati.',
  'Could not read the entries.': 'Prijave se ne mogu pročitati.',
  '{what} Close the export window and open it again; if it keeps happening, restart the app.':
    '{what} Zatvori prozor za ispis i otvori ga ponovno. Ako se ponavlja, ponovno pokreni aplikaciju.',
  'There was no document to save.': 'Nije bilo dokumenta za spremanje.',
  'The document is too large to export.': 'Dokument je prevelik.',
  'This kind of file cannot be saved.':
    'Ta se vrsta datoteke ne može spremiti.',
  'There was nothing to save.': 'Nije bilo ničega za spremiti.',
  'The document could not be printed. Check that a printer is installed and switched on, or save the PDF and print that.':
    'Dokument se ne može ispisati. Provjeri je li pisač instaliran i uključen, ili spremi PDF pa ispiši njega.',

  // Reporting a problem
  'You have written a report that was not sent. Discard it?':
    'Prijava je napisana, ali nije poslana. Odbaciti je?',
  'Discard the report': 'Odbaciti prijavu?',
  'Discard report': 'Odbaci prijavu',
  'Keep writing': 'Nastavi pisati',
  'Wrong results, points or places': 'Krivi rezultati, bodovi ili mjesta',
  'An error message appeared': 'Pojavila se poruka o grešci',
  'I cannot do something I need': 'Ne mogu napraviti nešto što trebam',
  'The app froze, closed or went blank':
    'Aplikacija se smrznula, zatvorila ili je ekran prazan',
  'Export, PDF or printing': 'Spremanje, PDF ili ispis',
  'Something else': 'Nešto drugo',
  'Event list (home page)': 'Popis natjecanja (početna stranica)',
  'Event page: sailors and entries': 'Prijave i jedriličari',
  'Event page: heats': 'Heatovi',
  'Scoring a race': 'Upis utrke',
  'Leaderboard and corrections': 'Poredak i ispravci',
  'Final Series': 'Finale',
  'Exports and printing': 'Spremanje i ispis',
  'History and undo': 'Povijest i poništavanje',
  'Somewhere else': 'Negdje drugdje',
  'Choose what kind of problem it is.': 'Odaberi kakav je problem.',
  'Choose where in the app it happened.': 'Odaberi gdje se dogodilo.',
  'Enter the date and time it happened.': 'Upiši datum i vrijeme.',
  'Describe what went wrong in a sentence or two (at least 10 letters).':
    'U rečenici ili dvije opiši što nije bilo u redu (barem 10 slova).',
  'Keep this under {n} characters.': 'Najviše {n} znakova.',
  'The report was not sent: {reason}': 'Prijava nije poslana: {reason}',
  'The report service is not answering.': 'Usluga za prijave ne odgovara.',
  'The internet connection is too slow to send it now.':
    'Internet je sad prespor za slanje.',
  'This computer could not reach the internet.': 'Ovo računalo nema internet.',
  'Sending reports is not set up in this copy of the app.':
    'Slanje prijava nije postavljeno u ovoj kopiji aplikacije.',
  'The report service did not accept the report ({reason}). It is saved on this computer in the "problem-reports/failed" folder next to the data file; please send that file by e-mail.':
    'Usluga nije prihvatila prijavu ({reason}). Spremljena je na ovom računalu u mapi „problem-reports/failed” pored datoteke s podacima. Pošalji tu datoteku e-mailom.',

  // Faults of the computer (shared/errors/explainError)
  'This was not saved.': 'Ovo nije spremljeno.',
  'This boat is already entered in this event.':
    'Ovaj je brod već prijavljen u ovom natjecanju.',
  'This boat is already in that heat.': 'Ovaj je brod već u tom heatu.',
  'This boat already has a result in this race.':
    'Ovaj brod već ima rezultat u ovoj utrci.',
  'A club with this name already exists.': 'Klub s tim imenom već postoji.',
  'An event with this name already exists.':
    'Natjecanje s tim nazivom već postoji.',
  'Another event already uses this name.':
    'Drugo natjecanje već ima taj naziv.',
  'This already exists.': 'To već postoji.',
  'The file is open in another program (for example Excel). Close it there, or choose another file name, then try again.':
    'Datoteka je otvorena u drugom programu (na primjer u Excelu). Zatvori je ondje ili odaberi drugi naziv, pa pokušaj ponovno.',
  'The computer does not allow this file to be opened or saved there. If it is open in another program, close it; otherwise choose another folder, such as Documents.':
    'Računalo ne dopušta otvaranje ili spremanje ondje. Ako je datoteka otvorena u drugom programu, zatvori je. Inače odaberi drugu mapu, na primjer Dokumente.',
  'The disk is full. Free some space or choose another drive, then try again.':
    'Disk je pun. Oslobodi malo mjesta ili odaberi drugi disk, pa pokušaj ponovno.',
  'The computer could not read or write this file. If it is on a USB stick, take the stick out, put it back in (or in another port) and try again.':
    'Računalo ne može čitati ili pisati ovu datoteku. Ako je na USB sticku, izvadi ga, stavi ponovno (ili u drugi utor) i pokušaj opet.',
  'The file or its folder cannot be found (a USB stick may have been taken out). Choose it again.':
    'Datoteka ili njezina mapa nije nađena (možda je USB stick izvađen). Odaberi je ponovno.',
  'The database is busy, probably because IOM Regatta Manager is open twice. Close the other window and try again.':
    'Podaci su zauzeti, vjerojatno jer je IOM Regatta Manager otvoren dvaput. Zatvori drugi prozor i pokušaj ponovno.',
  'The disk is full. Free some space on this computer (for example empty the Recycle Bin), then try again.':
    'Disk je pun. Oslobodi malo mjesta (na primjer isprazni koš), pa pokušaj ponovno.',
  'The app is not allowed to write its data file (the folder or drive is read-only). Check the drive, or restart the app.':
    'Aplikacija ne smije pisati u svoju datoteku (mapa ili disk su samo za čitanje). Provjeri disk ili ponovno pokreni aplikaciju.',
  'The computer could not read or write the data file. If the data is on a USB stick or network drive, check that it is still connected, then try again.':
    'Računalo ne može čitati ili pisati datoteku s podacima. Ako je na USB sticku ili mrežnom disku, provjeri je li spojen, pa pokušaj ponovno.',
  'The data file is damaged. Stop entering results. Close the app and start it again: it then opens its last safety copy by itself and tells you from when it is.':
    'Datoteka s podacima je oštećena. Prestani unositi rezultate. Zatvori aplikaciju i ponovno je pokreni: sama će otvoriti zadnju sigurnosnu kopiju i reći od kada je.',
  'Something this refers to no longer exists (it was removed in the meantime). Close the app and open it again, then try again.':
    'Nešto na što se ovo odnosi više ne postoji (u međuvremenu je uklonjeno). Zatvori aplikaciju, otvori je i pokušaj ponovno.',
  'The {field} is missing. Fill it in and try again.':
    'Nedostaje: {field}. Upiši to i pokušaj ponovno.',
  'A required detail of this {thing} is missing.':
    'Nedostaje obavezan podatak ({thing}).',
  item: 'stavka',
  event: 'natjecanje',
  sailor: 'jedriličar',
  boat: 'brod',
  club: 'klub',
  heat: 'heat',
  race: 'utrka',
  score: 'rezultat',
  entry: 'prijava',
  'heat assignment': 'raspored u heatove',
  'final standing': 'poredak',
  'event name': 'naziv natjecanja',
  'event location': 'mjesto natjecanja',
  'start date': 'prvi dan',
  'end date': 'zadnji dan',
  birthday: 'datum rođenja',
  'boat model': 'model broda',
  'club name': 'naziv kluba',
  'club country': 'država kluba',
  'heat name': 'naziv heata',
  position: 'mjesto',
  points: 'bodovi',
  'result code': 'oznaka',
  'The app ran into an unexpected problem, so this may not have been saved. Check the screen before going on. If it happens again, tell us with Help > Report a problem (code {code}).':
    'Dogodila se neočekivana greška, pa ovo možda nije spremljeno. Prije nastavka provjeri ekran. Ako se ponovi, javi nam: Pomoć > Prijavi problem (oznaka {code}).',
  'Operation failed: {what}': 'Radnja nije uspjela: {what}',

  // The system's windows and menus
  'IOM Regatta Manager cannot open its database':
    'IOM Regatta Manager ne može otvoriti svoje podatke',
  'The data file cannot be opened for writing. Check that the drive is connected and not read-only.':
    'U datoteku s podacima ne može se pisati. Provjeri je li disk spojen i nije li samo za čitanje.',
  'The data file is damaged. There is no good safety copy of it on this computer. If you have a copy on a USB stick: move the data file below to another folder, start the app again and press "Import from backup…".':
    'Datoteka s podacima je oštećena i na ovom računalu nema njezine ispravne kopije. Ako imaš kopiju na USB sticku: datoteku navedenu ispod premjesti u drugu mapu, ponovno pokreni aplikaciju i pritisni „Uvezi iz datoteke…”.',
  'The data file is in use, probably because the app is already open. Close the other window and start the app again.':
    'Datoteka s podacima je zauzeta, vjerojatno jer je aplikacija već otvorena. Zatvori drugi prozor i ponovno pokreni aplikaciju.',
  'The disk is full. Free some space and start the app again.':
    'Disk je pun. Oslobodi malo mjesta i ponovno pokreni aplikaciju.',
  'Database: {path}': 'Podaci: {path}',
  'Backups: {path}': 'Sigurnosne kopije: {path}',
  'No changes have been made after the last successful step. Please report this, and keep the backups folder.':
    'Nakon zadnjeg uspješnog koraka ništa nije mijenjano. Prijavi ovo i sačuvaj mapu sa sigurnosnim kopijama.',
  'This database was created by a newer version of IOM Regatta Manager (schema {n}; this version understands up to {m}). Install the newer version to open it.':
    'Ove je podatke napravila novija verzija aplikacije IOM Regatta Manager (shema {n}, a ova verzija poznaje do {m}). Instaliraj noviju verziju da ih otvoriš.',
  'IOM Regatta Manager stopped working':
    'IOM Regatta Manager je prestao raditi',
  'The window failed several times. All saved results are safe in the database. Please close and restart the app.':
    'Prozor se nekoliko puta srušio. Svi spremljeni rezultati su sigurni. Zatvori aplikaciju i ponovno je pokreni.',
  'IOM Regatta Manager could not start':
    'IOM Regatta Manager se ne može pokrenuti',
  'The window could not be opened. Your saved results are safe. Restart the computer and start the app again; if it happens again, send us the error log, the file errors.log in this folder: {path}':
    'Prozor se ne može otvoriti. Spremljeni rezultati su sigurni. Ponovno pokreni računalo i aplikaciju. Ako se ponovi, pošalji nam zapis grešaka, datoteku errors.log iz ove mape: {path}',
  'Results not saved': 'Rezultati nisu spremljeni',
  'There are results on this page that are not saved.':
    'Na ovoj stranici ima rezultata koji nisu spremljeni.',
  'Go back to submit or save them. If you close now, changes to the leaderboard are lost. A finish order you have started is here when you score that heat again.':
    'Vrati se i spremi ih. Ako sad zatvoriš, promjene poretka se gube. Započeti redoslijed ostaje i bit će ovdje kad ponovno upisuješ taj heat.',
  'Close without saving': 'Zatvori bez spremanja',
  'Choose the USB stick': 'Odaberi USB stick',
  'Use this stick': 'Uzmi ovaj stick',
  'Save document': 'Spremi dokument',
  'PDF document': 'PDF dokument',
  'Excel workbook': 'Excel radna knjiga',
  'HTML page': 'HTML stranica',
  'CSV file': 'CSV datoteka',
  'Text file': 'Tekstualna datoteka',
  'Markdown file': 'Markdown datoteka',
  'JSON files': 'JSON datoteke',
  'Save Event Snapshot': 'Spremi natjecanje u datoteku',
  'Load Event Snapshot': 'Vrati natjecanje iz datoteke',
  'Import an event from a backup file': 'Uvezi natjecanje iz datoteke',
  'Report a Problem…': 'Prijavi problem…',
  'Open Backups Folder': 'Otvori mapu sa sigurnosnim kopijama',
  'Open Data Folder': 'Otvori mapu s podacima',
  'Open Error Log': 'Otvori zapis grešaka',
  'Inspect element': 'Pregledaj element',
  'Larger Text': 'Veća slova',
  'Smaller Text': 'Manja slova',
  'Normal Text': 'Obična slova',
  'About {app}': 'O aplikaciji {app}',
  Services: 'Usluge',
  'Hide {app}': 'Sakrij {app}',
  'Hide Others': 'Sakrij ostale',
  'Show All': 'Prikaži sve',
  Quit: 'Zatvori aplikaciju',
  Edit: 'Uređivanje',
  Undo: 'Poništi',
  Redo: 'Ponovi',
  Cut: 'Izreži',
  Copy: 'Kopiraj',
  Paste: 'Zalijepi',
  'Select All': 'Odaberi sve',
  View: 'Prikaz',
  Window: 'Prozor',
  Minimize: 'Smanji',
  Close: 'Zatvori',
  'Bring All to Front': 'Sve naprijed',
  Help: 'Pomoć',
  Reload: 'Učitaj ponovno',
  'Toggle Full Screen': 'Cijeli ekran',
  'Toggle Developer Tools': 'Alati za programere',
  '&File': '&Datoteka',
  '&Close': '&Zatvori',
  '&View': '&Prikaz',
  '&Reload': '&Učitaj ponovno',
  'Toggle &Full Screen': '&Cijeli ekran',
  'Toggle &Developer Tools': '&Alati za programere',

  // Practice
  'This is the practice regatta, and nothing made in it is kept. Press "End tutorial" at the bottom of the window first, then add your own event.':
    'Ovo je regata za vježbu i ništa se iz nje ne čuva. Prvo na dnu prozora pritisni „Završi vježbu”, pa dodaj svoje natjecanje.',

  // Refusals of the rules library (regatta-core)
  '{boat} is not in {heat}.': '{boat} nije u heatu {heat}.',
  '{boat} is listed twice.': '{boat} je naveden dvaput.',
  '{boat}: unknown code {code}.': '{boat}: nepoznata oznaka {code}.',
  '{boat}: unknown penalty {code}.': '{boat}: nepoznata kazna {code}.',
  '{boat} has {code}, so she has no place to keep or share.':
    '{boat} ima {code}, pa nema mjesto koje bi zadržao ili dijelio.',
  '{boat} is tied with no finisher above.':
    '{boat} je izjednačen, a iznad njega nema broda u cilju.',
  'Every boat of {heat} needs a result. Missing: {list}.':
    'Svaki brod u heatu {heat} treba rezultat. Nedostaje: {list}.',
  'The Final Series has started: qualifying heats are closed.':
    'Finale je počelo: kvalifikacijski heatovi su zatvoreni.',
  '{heat} is from an earlier round; that round is closed.':
    '{heat} je iz ranijeg kola, a to je kolo zatvoreno.',
  'There is no heat {heat}.': 'Nema heata {heat}.',
  '{heat} has no race {race}.': '{heat} nema {race}. utrku.',
  '{kind} points must be more than 0 and at most 99, with at most one decimal.':
    'Bodovi za {kind} moraju biti veći od 0 i najviše 99, s najviše jednom decimalom.',
  'RDG2 needs the list of races to average (a heat and a race each).':
    'Za RDG2 treba odabrati utrke za prosjek.',
  'Unknown protest decision {what}.': 'Nepoznata odluka o protestu {what}.',
  'Discards: the first and second discard and the step must be whole numbers of races from 1, the second after the first.':
    'Odbacivanje: prvo i drugo odbacivanje i korak moraju biti cijeli brojevi utrka od 1 nadalje, drugo nakon prvog.',
  'Discards: the race counts must be whole numbers from 1, each larger than the one before.':
    'Odbacivanje: pragovi moraju biti cijeli brojevi od 1 nadalje, svaki veći od prethodnog.',
  'Unknown discard setting {what}.': 'Nepoznata postavka odbacivanja {what}.',
  'A boat needs an id, national letters and a sail number.':
    'Brod treba oznaku države i broj jedra.',
  'A boat needs national letters and a sail number.':
    'Brod treba oznaku države i broj jedra.',
  'The Final Series has started: no more entries.':
    'Finale je počelo: nema više prijava.',
  '{boat} is already entered.': '{boat} je već prijavljen.',
  '{boat} is not entered.': '{boat} nije prijavljen.',
  '{boat} has raced; she stays in the results (score her DNC or RET instead).':
    '{boat} je već jedrio i ostaje u rezultatima (upiši mu DNC ili RET).',
  'The number of heats must be 1 to {n}.':
    'Broj heatova mora biti od 1 do {n}.',
  'The heats must list entered boats, each once.':
    'U heatovima moraju biti prijavljeni brodovi, svaki jednom.',
  'Racing has started: the first round can no longer be redrawn.':
    'Utrke su počele: prvo kolo se više ne može ponovno složiti.',
  '{m} heats are listed for {n}.': 'Navedeno je {m} heatova umjesto {n}.',
  '{boats} {boats|boat|boats} cannot fill {n} heats.':
    '{boats} {boats|brod ne može|broda ne mogu|brodova ne može} popuniti {n} heatova.',
  '{n} heats would put more than {m} boats in a heat (SHRS 2.3).':
    'S {n} heatova u jednom bi bilo više od {m} brodova (SHRS 2.3).',
  'The seeding list must list every entered boat once.':
    'Na popisu nositelja mora biti svaki prijavljeni brod, jednom.',
  'The Final Series has started.': 'Finale je počelo.',
  '{heat} is not in the current round.': '{heat} nije u ovom kolu.',
  '{boat} is already in a heat of this round.':
    '{boat} je već u jednom heatu ovog kola.',
  '{heat} already has {n} boats (SHRS 2.3).':
    '{heat} već ima {n} brodova (SHRS 2.3).',
  'The Final Series has started: boats stay in their fleets (SHRS 4.1).':
    'Finale je počelo: brodovi ostaju u svojim flotama (SHRS 4.1).',
  '{heat} has raced; its boats stay as they sailed.':
    '{heat} je već jedrio, pa njegovi brodovi ostaju kako jesu.',
  '{boat} is already in {heat}.': '{boat} je već u heatu {heat}.',
  'Every heat of this round must sail the same races first.':
    'Prvo svi heatovi ovog kola moraju odjedriti iste utrke.',
  'The fleets must list entered boats, each once.':
    'U flotama moraju biti prijavljeni brodovi, svaki jednom.',
  'There can be 1 to {n} fleets.': 'Može biti od 1 do {n} flota.',
  'A fleet cannot be empty.': 'Flota ne može biti prazna.',
  '{fleet} cannot be larger than {other} (SHRS 4.1).':
    '{fleet} ne može biti veća od flote {other} (SHRS 4.1).',
  '{fleet} has more than {n} boats (SHRS 2.3).':
    '{fleet} ima više od {n} brodova (SHRS 2.3).',
  'Unknown assignment method {what}.': 'Nepoznat način raspoređivanja {what}.',
  'Unknown setting for fleets over 20 boats: {what}.':
    'Nepoznata postavka za flote s više od 20 brodova: {what}.',
  'The qualifying series has started: its assignment method is fixed.':
    'Kvalifikacije su počele: način raspoređivanja više se ne mijenja.',
  'Discards change only before the first race of the series (SHRS 5.4).':
    'Odbacivanje se mijenja samo prije prve utrke serije (SHRS 5.4).',
  'The final fleets are already made: the setting for fleets over 20 boats is fixed.':
    'Finalne flote su već napravljene: postavka za više od 20 brodova više se ne mijenja.',
  '{boat} did not sail this race.': '{boat} nije jedrio ovu utrku.',
  '{boat} had no heat in this race: only redress can change her DNC.':
    '{boat} nije imao heat u ovoj utrci: DNC mu može promijeniti samo zadovoljština.',
  'Redress averages stay within one series (SHRS 5.6).':
    'Prosjek za zadovoljštinu računa se unutar jedne serije (SHRS 5.6).',
  'The redressed race cannot be in its own average.':
    'Utrka za koju se daje zadovoljština ne može biti u vlastitom prosjeku.',
  'One of the recorded decisions cannot be read: {reason}. The record may be damaged, or was edited by hand.':
    'Jedna od zapisanih odluka ne može se pročitati ({reason}). Zapis je možda oštećen ili ručno mijenjan.',
  '{heat} race {race} is already scored; correct it instead.':
    '{heat}, {race}. utrka već je upisana. Umjesto toga je ispravi.',
  '{heat} race {race} comes after race {n}, which is not scored.':
    '{heat}, {race}. utrka dolazi nakon {n}. utrke, koja nije upisana.',
  'Unknown decision {what}.': 'Nepoznata odluka {what}.',
  'No qualifying race is completed yet: the fleets are split on the Qualifying Series ranking (SHRS 4.2).':
    'Još nije završena nijedna kvalifikacijska utrka, a flote se slažu prema poretku kvalifikacija (SHRS 4.2).',
  'There are no qualifying results yet.': 'Još nema rezultata kvalifikacija.',
  '{heat} has no scored race, so there is nothing to undo.':
    '{heat} nema upisanih utrka, pa se nema što poništiti.',
  "The next round ({list}) was already built from this round's results, so this race cannot be undone on its own. Undo that round first, then the race.":
    'Sljedeće kolo ({list}) već je složeno prema rezultatima ovog kola, pa se ova utrka ne može sama poništiti. Prvo poništi to kolo, pa utrku.',
  'The Final Series has started: the qualifying rounds stay as they are.':
    'Finale je počelo: kvalifikacijska kola ostaju kakva jesu.',
  'This event has no qualifying heats yet. Create the heats first.':
    'Još nema kvalifikacijskih heatova. Prvo ih napravi.',
  'There is no round to undo: these are the first heats.':
    'Nema kola za poništiti: ovo su prvi heatovi.',
  'This round cannot be undone: a race in it is already scored. Undo that race first.':
    'Ovo se kolo ne može poništiti: u njemu je već upisana utrka. Prvo poništi tu utrku.',
  '{heat} has not raced yet.': '{heat} još nije jedrio.',
  'Boat {boat} has no new id, so the boats were not renamed.':
    'Brod {boat} nema novu oznaku, pa brodovi nisu preimenovani.',
  'Boats {boat} and {other} would both be “{name}”, so the boats were not renamed.':
    'Brodovi {boat} i {other} oba bi bili „{name}”, pa nisu preimenovani.',
  'This event file is format {n}, from a newer regatta-core; this one reads format {m}.':
    'Ova je datoteka u obliku {n}, iz novije verzije, a ova čita oblik {m}.',
  'This event file has no known format version ("formatVersion": {n} expected).':
    'Ova datoteka nema poznatu oznaku oblika (očekuje se "formatVersion": {n}).',
  'Create the heats first.': 'Prvo napravi heatove.',
  'With one heat the fleet sails as one; keep scoring races in it.':
    'S jednim heatom svi jedre zajedno: samo nastavi upisivati utrke u njemu.',
  'With one heat there is no Final Series (SHRS 1.1).':
    'S jednim heatom nema finala (SHRS 1.1).',
  'it is not a decision': 'to nije odluka',
  'a change of settings without settings': 'promjena postavki bez postavki',
  'an entry without a boat': 'prijava bez broda',
  'a change to a boat that names no boat': 'promjena broda bez broda',
  'a seeding list that is not a list of boats':
    'popis nositelja koji nije popis brodova',
  'heats that are not lists of boats': 'heatovi koji nisu popisi brodova',
  'a boat put in a heat without the boat or the heat':
    'brod stavljen u heat bez broda ili heata',
  'a boat moved between heats without the boat or the heats':
    'premještanje bez broda ili heatova',
  'a race result that does not say which race': 'rezultat bez utrke',
  'a race result without its result sheet': 'rezultat bez zapisnika',
  'a protest decision that does not say which race':
    'odluka o protestu bez utrke',
  'a protest decision that names no boat': 'odluka o protestu bez broda',
  'a protest decision without its outcome': 'odluka o protestu bez ishoda',
  'fleets that are not lists of boats': 'flote koje nisu popisi brodova',
  'The file is damaged: {reason}': 'Datoteka je oštećena: {reason}',
  '{what} is not in the log.': '{what} nije u zapisu.',
  'Boats {boat} and {other} of this backup file are one boat on this computer (same letters and sail number), so nothing was imported.':
    'Brodovi {boat} i {other} iz datoteke na ovom su računalu jedan brod (ista oznaka i broj jedra), pa ništa nije uvezeno.',
  'Nothing was imported: {reason}': 'Ništa nije uvezeno: {reason}',
  'This backup file is damaged (results of a boat that is not entered), so nothing was imported.':
    'Datoteka je oštećena (rezultati broda koji nije prijavljen), pa ništa nije uvezeno.',
  'This event is no longer among the deleted events. Close the app and open it again.':
    'Ovog natjecanja više nema među obrisanima. Zatvori aplikaciju i otvori je ponovno.',
  'This boat no longer exists (it may have been removed in the meantime). Close the app and open it again.':
    'Ovog broda više nema (možda je u međuvremenu uklonjen). Zatvori aplikaciju i otvori je ponovno.',
  '"{what}" is not a category this app knows. Pick one from the list.':
    '„{what}” nije podskupina koju aplikacija poznaje. Odaberi jednu s popisa.',

  // What went wrong in the background, or stopped the app
  'If it happens again, tell us with Help > Report a problem (code {code}).':
    'Ako se ponovi, javi nam: Pomoć > Prijavi problem (oznaka {code}).',
  'The app cannot write in its data folder. Check that the drive is connected and not read-only.':
    'Aplikacija ne može pisati u svoju mapu s podacima. Provjeri je li disk spojen i nije li samo za čitanje.',
  'The data file is damaged. Close the app and start it again: it then opens its last safety copy by itself.':
    'Datoteka s podacima je oštećena. Zatvori aplikaciju i ponovno je pokreni: sama će otvoriti zadnju sigurnosnu kopiju.',
  'Something in the app did not work.': 'Nešto u aplikaciji nije uspjelo.',
  'Results you saved before are safe. Check that the last thing you did is on the screen before going on.':
    'Rezultati spremljeni prije toga su sigurni. Prije nastavka provjeri vidi li se na ekranu zadnje što je napravljeno.',
  'It will be the old one when the app is started again.':
    'Kad se aplikacija ponovno pokrene, bit će opet stara.',
  'IOM Regatta Manager cannot show its window':
    'IOM Regatta Manager ne može prikazati prozor',
  'A part of the app is missing or was blocked by another program, for example an antivirus. Your saved results are safe. Close the app and start it again; if that does not help, install the app again.':
    'Neki dio aplikacije nedostaje ili ga je blokirao drugi program, na primjer antivirusni. Spremljeni rezultati su sigurni. Zatvori aplikaciju i ponovno je pokreni; ako ne pomogne, ponovno je instaliraj.',
  'A part of the app is missing or was blocked by another program, for example an antivirus. Install the app again.':
    'Neki dio aplikacije nedostaje ili ga je blokirao drugi program, na primjer antivirusni. Ponovno instaliraj aplikaciju.',
  'The app could not open its data. Restart the computer and start the app again.':
    'Aplikacija ne može otvoriti svoje podatke. Ponovno pokreni računalo i aplikaciju.',
  'Technical detail: {reason}': 'Tehnički podatak: {reason}',
  'The app is not answering': 'Aplikacija ne odgovara',
  'The computer may only be busy, so first wait a little. All saved results are safe. If nothing happens, open the window again: changes to the leaderboard that were not saved are then lost, and a finish order you have started is here when you score that heat again.':
    'Možda je računalo samo zauzeto, pa prvo malo pričekaj. Svi spremljeni rezultati su sigurni. Ako se ništa ne dogodi, ponovno otvori prozor: nespremljene promjene na ljestvici tada se gube, a dopola upisan redoslijed čeka te kad opet otvoriš taj heat.',
  Wait: 'Pričekaj',
  'Open the window again': 'Ponovno otvori prozor',
  'The window closed by itself and was opened again':
    'Prozor se sam zatvorio i ponovno je otvoren',
  'The computer ran out of memory. Close other programs.':
    'Računalu je ponestalo memorije. Zatvori druge programe.',
  'The window stopped because of a fault in the app. If it happens again, tell us with Help > Report a problem.':
    'Prozor je stao zbog greške u aplikaciji. Ako se ponovi, javi nam: Pomoć > Prijavi problem.',
  'All saved results are here. Changes to the leaderboard that were not saved are lost; a finish order you had started is here when you score that heat again.':
    'Svi spremljeni rezultati su ovdje. Nespremljene promjene na ljestvici su izgubljene, a dopola upisan redoslijed čeka te kad opet otvoriš taj heat.',
  'Your results are saved, but the last safety copy could not be made.':
    'Rezultati su spremljeni, ali zadnja sigurnosna kopija nije napravljena.',
  'The last results are not on the USB stick':
    'Zadnji rezultati nisu na USB sticku',
  'They are saved on this computer. To copy them, start the app again with the stick in the computer and wait until the top of the window says “USB copy” with the time.':
    'Spremljeni su na ovom računalu. Za kopiju ponovno pokreni aplikaciju dok je stick u računalu i pričekaj da na vrhu prozora piše „USB kopija” i vrijeme.',
  'The last change from before is missing in the history':
    'Zadnja prijašnja promjena nedostaje u povijesti',
  'The results themselves are saved. Check the last race you entered.':
    'Sami rezultati su spremljeni. Provjeri zadnju upisanu utrku.',
  'Events from an older version could not be prepared':
    'Natjecanja iz starije verzije ne mogu se pripremiti',
  'Their results are as they were.':
    'Njihovi rezultati su ostali kakvi su bili.',
  'The app was not closed properly last time':
    'Aplikacija prošli put nije zatvorena kako treba',
  'The computer was switched off or restarted while the app was open.':
    'Računalo se ugasilo ili ponovno pokrenulo dok je aplikacija bila otvorena.',
  'The computer lost its power or was restarted, or the app stopped because of a fault.':
    'Računalo je ostalo bez struje ili se ponovno pokrenulo, ili je aplikacija stala zbog greške.',
  'Every result you saved is here. A finish order you had started is here when you score that heat again.':
    'Svi spremljeni rezultati su ovdje. Ako je redoslijed bio dopola upisan, čeka te kad opet otvoriš taj heat.',
  'The last change is not in the history yet':
    'Zadnja promjena još nije u povijesti',
  'The change itself is saved. The app tries again with the next one.':
    'Sama promjena je spremljena. Aplikacija će pokušati ponovno kod sljedeće.',
  'The backup is saved, but it is not on the list of backup files':
    'Kopija je spremljena, ali nije na popisu kopija',
  'The file itself is whole; remember where you saved it.':
    'Sama datoteka je cijela; zapamti gdje je spremljena.',
  'A saved problem report could not be sent':
    'Spremljena prijava problema nije poslana',
  'It is kept on this computer, in the "problem-reports" folder next to the data file. Your results have nothing to do with it.':
    'Sačuvana je na ovom računalu, u mapi „problem-reports” pored datoteke s podacima. S rezultatima to nema veze.',
  'The backup has the results, but not the history':
    'Kopija ima rezultate, ali nema povijest',
  'After opening such a backup you cannot go back to earlier moments of that event. On this computer nothing is changed.':
    'Kad se takva kopija otvori, u tom natjecanju ne možeš se vraćati na ranije trenutke. Na ovom računalu ništa nije promijenjeno.',
  'The event “{name}” could not be prepared for this version of the app':
    'Natjecanje „{name}” ne može se pripremiti za ovu verziju aplikacije',
  'Its results are as they were. Open it: the app tries again and says why.':
    'Rezultati su ostali kakvi su bili. Otvori ga: aplikacija će pokušati ponovno i reći zašto ne može.',
  'The finish order of the race taken back is not kept':
    'Redoslijed poništene utrke nije sačuvan',
  'The undo worked. When you score that heat again, type the whole finish order.':
    'Poništavanje je uspjelo. Kad opet upisuješ taj heat, upiši cijeli redoslijed.',
  'A finish order you had started may be lost':
    'Započeti redoslijed je možda izgubljen',
  'The file that keeps finish orders not yet submitted cannot be read. Submitted races are safe.':
    'Datoteka s redoslijedima koji još nisu predani ne može se pročitati. Predane utrke su sigurne.',
  'The app cannot remember your USB stick':
    'Aplikacija ne može zapamtiti tvoj USB stick',
  'The copies are still made now. After the next start look at the top of the window: if it does not say “USB copy”, choose the stick again.':
    'Kopije se zasad i dalje rade. Nakon sljedećeg pokretanja pogledaj vrh prozora: ako ne piše „USB kopija”, ponovno odaberi stick.',
  'The folder could not be opened': 'Mapa se ne može otvoriti',
  'You can open it yourself: {path}':
    'Možeš je otvoriti i bez aplikacije: {path}',
  'The computer did not manage to make the document. Close other programs and try again.':
    'Računalo nije uspjelo napraviti dokument. Zatvori druge programe i pokušaj ponovno.',
  'The computer does not accept this file name. Choose a shorter one, without signs such as / : * ? ".':
    'Računalo ne prihvaća ovo ime datoteke. Odaberi kraće, bez znakova kao što su / : * ? ".',
  'That is a folder, not a file. Choose a file, or type another name.':
    'To je mapa, a ne datoteka. Odaberi datoteku ili upiši drugo ime.',
  'The network drive does not answer. Check the connection, or choose a folder on this computer, such as Documents.':
    'Mrežni disk ne odgovara. Provjeri vezu ili odaberi mapu na ovom računalu, na primjer Dokumente.',
  'The computer has too many files open. Close other programs and try again.':
    'Računalo ima previše otvorenih datoteka. Zatvori druge programe i pokušaj ponovno.',
  'Something on this screen could not be read':
    'Nešto na ovom ekranu ne može se pročitati',
  'Saved results are safe. Close the app and open it again before going on.':
    'Spremljeni rezultati su sigurni. Prije nastavka zatvori aplikaciju i ponovno je otvori.',
  'A finish order you had started cannot be read':
    'Započeti redoslijed ne može se pročitati',
  'Submitted races are safe.': 'Predane utrke su sigurne.',
  'The finish order you are typing is not kept':
    'Redoslijed koji upisuješ se ne čuva',
  'You can go on, but submit it before you close the app.':
    'Možeš nastaviti, ali predaj ga prije nego što zatvoriš aplikaciju.',
  'The new totals could not be worked out. They are from before this change.':
    'Novi zbrojevi se ne mogu izračunati. Ovi su od prije ove promjene.',
};

export default MESSAGES;
