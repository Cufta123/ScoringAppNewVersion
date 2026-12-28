/** The Croatian of the history: what was done, and why it cannot be undone. */
const HISTORY: Record<string, string> = {
  // What an action is called (shared/history/describe.ts)
  'Start of the history': 'Početak povijesti',
  'Event created': 'Natjecanje napravljeno',
  'Moved to the new scoring': 'Prebačeno na novo bodovanje',
  'Change saved just before the app last stopped':
    'Promjena spremljena neposredno prije gašenja aplikacije',
  'Event settings changed': 'Postavke natjecanja promijenjene',
  'Boat entered': 'Brod prijavljen',
  'Boats imported from a file': 'Brodovi uvezeni iz datoteke',
  'Sailor or boat details changed': 'Podaci jedriličara ili broda promijenjeni',
  'Event brought back after it was deleted': 'Obrisano natjecanje vraćeno',
  'Event imported from a backup file': 'Natjecanje uvezeno iz datoteke',
  'Boat removed from the event': 'Brod uklonjen iz natjecanja',
  'Heats created': 'Heatovi napravljeni',
  'Heats recreated': 'Heatovi ponovno napravljeni',
  'Heat added': 'Heat dodan',
  'Boat added to a heat': 'Brod dodan u heat',
  'Heats deleted': 'Heatovi obrisani',
  'Race added': 'Utrka dodana',
  'Race scored': 'Utrka upisana',
  'Score added': 'Rezultat dodan',
  'Score changed': 'Rezultat promijenjen',
  'Result changed': 'Rezultat promijenjen',
  'Results edited on the leaderboard': 'Rezultati ispravljeni u poretku',
  'Boat moved to another heat': 'Brod premješten u drugi heat',
  'Final Series started': 'Finale počelo',
  'Score deleted': 'Rezultat obrisan',
  'Next round heats created': 'Heatovi sljedećeg kola napravljeni',
  'Last race of a heat undone': 'Zadnja utrka heata poništena',
  'Last race undone': 'Zadnja utrka poništena',
  'Heat assignment undone': 'Raspored u heatove poništen',
  'Missed races scored automatically': 'Propuštene utrke upisane automatski',
  'Standings recalculated': 'Poredak ponovno izračunat',
  'Event restored from a backup file': 'Natjecanje vraćeno iz datoteke',
  'Undone from the history': 'Poništeno iz povijesti',
  'Went back to an earlier point': 'Vraćeno na ranije stanje',
  'Automatic change': 'Automatska promjena',
  'Undid “{what}”': 'Poništeno: „{what}”',
  '{racename} scored': '{racename}: upisano',
  '{racename}: scores removed': '{racename}: rezultati uklonjeni',
  'Results corrected: {list}': 'Rezultati ispravljeni: {list}',
  'Round {round} heats created': 'Heatovi {round}. kola napravljeni',
  'Round {round} heats removed': 'Heatovi {round}. kola uklonjeni',
  'Heats created: {n} {n|heat|heats}':
    'Heatovi napravljeni: {n} {n|heat|heata|heatova}',
  'Heats recreated: {n} {n|heat|heats}':
    'Heatovi ponovno napravljeni: {n} {n|heat|heata|heatova}',
  '{boat} moved to {heat}': '{boat} premješten u heat {heat}',
  '{boat} added to {heat}': '{boat} dodan u heat {heat}',
  '{list} entered late, in {heat}': 'Kasna prijava: {list}, u heatu {heat}',
  '{list} entered late': 'Kasna prijava: {list}',
  '{list} entered': 'Prijavljeno: {list}',
  '{n} {n|boat|boats} imported from a file':
    '{n} {n|brod uvezen|broda uvezena|brodova uvezeno} iz datoteke',
  '{list} removed from the event': 'Uklonjeno iz natjecanja: {list}',
  '{boat}: details changed': '{boat}: podaci promijenjeni',
  'details changed': 'podaci promijenjeni',

  // One line of the details
  'place {place}': '{place}. mjesto',
  'place {place} {code}': '{place}. mjesto {code}',
  '{result} ({points} {points|point|points})':
    '{result} ({points} {points|bod|boda|bodova})',
  '{before} → {after}': '{before} → {after}',
  'score removed (was {result})': 'rezultat uklonjen (bilo je {result})',
  '{boat}, {racename}: {what}': '{boat}, {racename}: {what}',
  'a heat that no longer exists': 'heat kojeg više nema',
  '{heat} race {race} added': '{heat}, {race}. utrka dodana',
  '{heat} race {race} removed': '{heat}, {race}. utrka uklonjena',
  '{heat} race {race} changed': '{heat}, {race}. utrka promijenjena',
  '{heat} (Qualifying) created': '{heat} (kvalifikacije) napravljen',
  '{heat} (Final) created': '{heat} (finale) napravljen',
  '{heat} (Qualifying) deleted': '{heat} (kvalifikacije) obrisan',
  '{heat} (Final) deleted': '{heat} (finale) obrisan',
  '{heat} renamed to {other}': '{heat} preimenovan u {other}',
  '{boat} taken out of {heat}': '{boat} izvađen iz heata {heat}',
  '{boat} put in {heat}': '{boat} stavljen u heat {heat}',
  'a heat': 'heat',
  '{boat} removed from the entry list': '{boat} uklonjen s popisa prijava',
  'boat {n}': 'brod {n}',
  'Event "{name}" created': 'Natjecanje „{name}” napravljeno',
  'Event changed': 'Natjecanje promijenjeno',
  Name: 'Naziv',
  Location: 'Mjesto',
  'Start date': 'Prvi dan',
  'End date': 'Zadnji dan',
  'SHRS version': 'Verzija SHRS-a',
  'Qualifying heat assignment': 'Raspored u heatove u kvalifikacijama',
  'Discards (qualifying)': 'Odbacivanje (kvalifikacije)',
  'Discards (final)': 'Odbacivanje (finale)',
  'Qualifying discards locked': 'Odbacivanje u kvalifikacijama zaključano',
  'Final discards locked': 'Odbacivanje u finalu zaključano',
  'Final fleets over 20 boats': 'Finalne flote s više od 20 brodova',
  'progressive assignment': 'raspored prema poretku',
  'pre-assignments': 'unaprijed određeni raspored',
  'add a fleet': 'dodaj flotu',
  'allowed if confirmed': 'dopušteno uz potvrdu',
  standard: 'standardno',
  never: 'nikad',
  'one more after {list} races': 'još jedan nakon {list} utrka',
  'after {n} and {m} races, then every {k}':
    'nakon {n} i {m} utrka, pa svakih {k}',
  yes: 'da',
  no: 'ne',
  '(none)': '(prazno)',
  Country: 'Država',
  'Sail number': 'Broj jedra',
  'Boat model': 'Model broda',
  Sailor: 'Jedriličar',
  'First name': 'Ime',
  Surname: 'Prezime',
  Birthday: 'Datum rođenja',
  Club: 'Klub',
  Subgroup: 'Podskupina',

  // The history window
  '“{what}” was undone. Everything else stayed as it was.':
    '„{what}” je poništeno. Sve ostalo je ostalo kako je bilo.',
  'The change could not be undone.': 'Promjena se ne može poništiti.',
  'Done. The results were worked out again.':
    'Gotovo. Rezultati su ponovno izračunati.',
  'Could not go back. Nothing was changed; the details are in the log.':
    'Vraćanje nije uspjelo. Ništa nije mijenjano, a pojedinosti su u zapisu grešaka.',

  // Why something cannot be undone
  'Cannot undo: {reason}': 'Ne može se poništiti: {reason}',
  'Cannot go back: {reason}': 'Ne može se vratiti: {reason}',
  'the heats of a later round, or the final fleets, were made from the results as this change left them, and undoing it would move boats between them. Correct the result on the leaderboard instead; the heats and fleets stay as they are.':
    'heatovi kasnijeg kola ili finalne flote složeni su prema rezultatima nakon ove promjene, pa bi poništavanje premjestilo brodove. Umjesto toga ispravi rezultat u poretku: heatovi i flote ostaju kakvi jesu.',
  'This change is no longer in effect, so there is nothing to undo.':
    'Ova promjena više ne vrijedi, pa se nema što poništiti.',
  'Cannot undo: the result of {racename} was changed again later by “{what}”. Undo that change first.':
    'Ne može se poništiti: rezultat ({racename}) je kasnije opet promijenjen („{what}”). Prvo poništi tu promjenu.',
  'Cannot undo: the details of {boat} were changed again later by “{what}”. Undo that change first.':
    'Ne može se poništiti: podaci broda {boat} kasnije su opet promijenjeni („{what}”). Prvo poništi tu promjenu.',
  'Cannot undo: the details of {boat} were changed again later. Undo that change first.':
    'Ne može se poništiti: podaci broda {boat} kasnije su opet promijenjeni. Prvo poništi tu promjenu.',
  'this boat': 'ovaj brod',
  'This point is no longer in the history of this event.':
    'Ovog mjesta više nema u povijesti ovog natjecanja.',
  'Nothing was changed after this point.':
    'Nakon ovog mjesta ništa nije mijenjano.',
  'Could not save a backup first, so nothing was changed. Check that the disk is not full.':
    'Prvo se nije mogla spremiti sigurnosna kopija, pa ništa nije mijenjano. Provjeri nije li disk pun.',
  'Cannot go back: the data no longer matches the history (it was changed another way). Nothing was changed; a backup was saved.':
    'Ne može se vratiti: podaci više ne odgovaraju povijesti (promijenjeni su na drugi način). Ništa nije mijenjano, a kopija je spremljena.',
  'Cannot go back: a boat or sailor this event used then has since been deleted from the app. Nothing was changed.':
    'Ne može se vratiti: brod ili jedriličar iz tog vremena u međuvremenu je obrisan iz aplikacije. Ništa nije mijenjano.',
  'This change cannot be undone automatically: its history entry has data this version of the app does not recognise.':
    'Ova se promjena ne može sama poništiti: u njezinom zapisu ima podataka koje ova verzija aplikacije ne poznaje.',
  'This change is no longer in the history.':
    'Ove promjene više nema u povijesti.',
  'This change belongs to another event.':
    'Ova promjena pripada drugom natjecanju.',
  'Scoring a race, heats and the entry list are undone on the scoring page (Undo last race), which checks that later heats do not depend on them.':
    'Upis utrke, heatovi i prijave poništavaju se na stranici Bodovanje, gdje se provjerava ovise li kasniji heatovi o njima.',
  'This action left nothing to undo.': 'Nema se što poništiti.',
  'The app made this change by itself and would make it again.':
    'Ovu je promjenu aplikacija napravila sama i napravila bi je opet.',
  'Event settings are changed in the event settings.':
    'Postavke natjecanja mijenjaju se u uređivanju natjecanja.',
  'Cannot undo: {what} was changed again later. Undo that change first.':
    'Ne može se poništiti: kasnije je opet promijenjeno ({what}). Prvo poništi tu promjenu.',
  'Cannot undo: {what} was changed again later by “{action}”. Undo that change first.':
    'Ne može se poništiti: kasnije je opet promijenjeno ({what}), „{action}”. Prvo poništi tu promjenu.',
  'the heat order frozen by this protest decision (SHRS 3.1.5)':
    'raspored heatova zadržan ovom odlukom o protestu (SHRS 3.1.5)',
  'unknown table {what} in the history':
    'nepoznati podaci u povijesti ({what})',
  '{what} row was changed outside the history':
    'podaci su mijenjani izvan povijesti ({what})',
};

export default HISTORY;
