/**
 * The Croatian of how a score was worked out and how a tie was broken
 * (regatta-core's explain.ts and ties.ts), and of what moving an old event to
 * the new scoring changed. The rule numbers stay as the rules have them.
 */
const EXPLANATIONS: Record<string, string> = {
  'Finished {place}: {points} {points|point|points}.':
    'U cilju {place}.: {points} {points|bod|boda|bodova}.',
  'Tied for {place} at the finish: the points of the places the tied boats fill are shared, {points} each.':
    'Izjednačen na {place}. mjestu u cilju: brodovi dijele bodove svojih mjesta, svaki {points}.',
  '{code} ({name})': '{code} ({name})',
  'a Z flag penalty': 'kazna zastave Z',
  'a scoring penalty': 'kazna bodovanja',
  'a post-race penalty': 'kazna nakon utrke',
  'Finished {place} with {name}: {n}% of the DNF score ({m}) is {k}; a penalty cannot make her score worse than DNF, so {points}.':
    'U cilju {place}., {name}: {n}% bodova za DNF ({m}) je {k}. S kaznom brod ne može dobiti više nego za DNF, dakle {points}.',
  'Finished {place} with {name}: {n}% of the DNF score ({m}) is {k}, so {a} + {b} = {points}.':
    'U cilju {place}., {name}: {n}% bodova za DNF ({m}) je {k}, dakle {a} + {b} = {points}.',
  'Finished {place} (tied, sharing {a}) with {name}: {n}% of the DNF score ({m}) is {k}, so {b} + {c} = {points}.':
    'U cilju {place}. (izjednačen, dijeli {a}), {name}: {n}% bodova za DNF ({m}) je {k}, dakle {b} + {c} = {points}.',
  'Redress: {points} {points|point|points} set by the protest committee.':
    'Zadovoljština: {points} {points|bod|boda|bodova}, odredio odbor za proteste.',
  'Discretionary penalty: {points} {points|point|points} set by the protest committee.':
    'Diskrecijska kazna: {points} {points|bod|boda|bodova}, odredio odbor za proteste.',
  'all her other races in this series':
    'svih ostalih utrka broda u ovoj seriji',
  'the races the protest committee chose':
    'utrka koje je odabrao odbor za proteste',
  'Redress: the average of {which}. There is nothing to average yet, so she scores as a boat with no place, {points}, until there is.':
    'Zadovoljština: prosjek {which}. Još nema od čega računati prosjek, pa brod dotad ima bodove kao bez mjesta, {points}.',
  'Redress: the average of {which} ({list}), other average-redress races left out, to the nearest tenth = {points}.':
    'Zadovoljština: prosjek {which} ({list}), bez drugih utrka s prosjekom, zaokruženo na desetinku = {points}.',
  'She had no heat in this race, so DNC: one more than the {n} {n|boat|boats} in the largest heat = {points}.':
    'Brod u ovoj utrci nije imao heat, dakle DNC: jedan više od {n} {n|broda|broda|brodova} u najvećem heatu = {points}.',
  'did not come to the starting area': 'nije došao na start',
  'did not start': 'nije startao',
  'on the course side at the start': 'prerano na startu',
  'disqualified under the U flag rule': 'diskvalificiran, zastava U',
  'disqualified under the black flag rule': 'diskvalificiran, crna zastava',
  'did not sail the course': 'nije jedrio zadanu stazu',
  'did not finish': 'nije završio',
  retired: 'odustao',
  disqualified: 'diskvalificiran',
  'disqualified, not excludable': 'diskvalificiran, ne odbacuje se',
  'withdrawn from the series': 'povučen iz serije',
  '{code} ({name}): one more than the {n} {n|boat|boats} in the largest heat = {points}.':
    '{code} ({name}): jedan više od {n} {n|broda|broda|brodova} u najvećem heatu = {points}.',
  '{code}: one more than the {n} {n|boat|boats} in the largest heat = {points}.':
    '{code}: jedan više od {n} {n|broda|broda|brodova} u najvećem heatu = {points}.',
  '{code} ({name}), by the protest committee; the boats behind her moved up: one more than the {n} {n|boat|boats} in the largest heat = {points}.':
    '{code} ({name}), odluka odbora za proteste, a brodovi iza pomaknuli su se naprijed: jedan više od {n} {n|broda|broda|brodova} u najvećem heatu = {points}.',
  'The race committee set this series to exclude no score.':
    'Regatni odbor odredio je da se u ovoj seriji ništa ne odbacuje.',
  'The race committee changed the rule: one more score is excluded at each of {list} races.':
    'Regatni odbor promijenio je pravilo: još jedan rezultat odbacuje se nakon svakog od ovih brojeva utrka: {list}.',
  'The race committee changed the rule: after {n} races 1 score is excluded, after {m} races 2, then 1 more every {k} races.':
    'Regatni odbor promijenio je pravilo: nakon {n} utrka odbacuje se 1 rezultat, nakon {m} dva, pa još 1 svakih {k} utrka.',
  'Standard rule: after 4 races 1 score is excluded, after 8 races 2, then 1 more every 8 races.':
    'Standardno pravilo: nakon 4 utrke odbacuje se 1 rezultat, nakon 8 dva, pa još 1 svakih 8 utrka.',
  '{n} {n|race|races} completed in this series, so no score is excluded yet.':
    'U ovoj seriji {n|završena je|završene su|završeno je} {n} {n|utrka|utrke|utrka}, pa se još ništa ne odbacuje.',
  '{n} {n|race|races} completed in this series, so {m} {m|worst score is|worst scores are} excluded.':
    'U ovoj seriji {n|završena je|završene su|završeno je} {n} {n|utrka|utrke|utrka}, pa se {m|odbacuje|odbacuju|odbacuje} {m} {m|najlošiji rezultat|najlošija rezultata|najlošijih rezultata}.',
  'She keeps at least one score, and a DNE is never excluded, so {n} {n|score is|scores are} excluded.':
    'Brod zadržava barem jedan rezultat, a DNE se nikad ne odbacuje, pa se {n|odbacuje|odbacuju|odbacuje} {n} {n|rezultat|rezultata|rezultata}.',
  '{code} can never be excluded.': '{code} se nikad ne odbacuje.',
  'Same points as an excluded race, but sailed later.':
    'Isti bodovi kao u odbačenoj utrci, ali jedrena kasnije.',
  'Not tied: {a} against {b} points; the lower total is ahead.':
    'Nemaju isto: {a} i {b} bodova. Ispred je onaj s manje.',
  'No rule separates them, so they share the place.':
    'Nijedno ih pravilo ne razdvaja, pa dijele mjesto.',
  'No rule separates these two directly, but other boats are tied with them on these points and those comparisons place the first higher: the higher place is settled first, and a boat shares a place only with boats no rule separates her from.':
    'Ova dva broda nijedno pravilo ne razdvaja izravno, ali s istim bodovima ima i drugih brodova, a te usporedbe stavljaju prvi više: prvo se određuje više mjesto, a brod dijeli mjesto samo s brodovima od kojih ga nijedno pravilo ne razdvaja.',
  'No rule separates these two directly, but other boats are tied with them on these points and those comparisons place the second higher: the higher place is settled first, and a boat shares a place only with boats no rule separates her from.':
    'Ova dva broda nijedno pravilo ne razdvaja izravno, ali s istim bodovima ima i drugih brodova, a te usporedbe stavljaju drugi više: prvo se određuje više mjesto, a brod dijeli mjesto samo s brodovima od kojih ga nijedno pravilo ne razdvaja.',
  'Among the boats tied on these points the tie-break goes round in a circle (each pair is compared on its own races), which the rules do not settle; the places in it were given by RRS A8 without changes.':
    'Među brodovima s istim bodovima usporedba se vrti u krug (svaki se par uspoređuje na svojim utrkama), a pravila to ne rješavaju. Mjesta su određena po RRS A8 bez izmjena.',
  'Both boats need qualifying scores.':
    'Oba broda trebaju rezultate iz kvalifikacija.',
  'The two boats are not in the same fleet.': 'Brodovi nisu u istoj floti.',
  'The fleet has sailed no race yet, so its boats are in their qualifying order.':
    'Flota još nije jedrila, pa su brodovi poredani kao u kvalifikacijama.',
  'Both boats need overall standings.': 'Oba broda trebaju ukupni poredak.',
  '{fleet} is ranked before {other} whatever the points: Gold before Silver, Silver before Bronze, and so on.':
    '{fleet} je u poretku ispred {other} bez obzira na bodove: Gold prije Silver, Silver prije Bronze i tako dalje.',
  'No Final Series race is completed, so the qualifying ranking stands.':
    'Nijedna finalna utrka nije završena, pa vrijedi poredak kvalifikacija.',
  'Qualifying {a} + {fleet} fleet {b} = {total}. Boats are ranked fleet by fleet, Gold first, then by these totals.':
    'Kvalifikacije {a} + flota {fleet} {b} = {total}. Brodovi se redaju po flotama, prvo Gold, pa po ovim zbrojevima.',
  'Overall score = qualifying series {a} + final series {b} = {total}. Boats in {fleet} are ranked among their own fleet; Gold is ranked before Silver, Silver before Bronze, and so on.':
    'Ukupno = kvalifikacije {a} + finale {b} = {total}. Brodovi flote {fleet} redaju se unutar svoje flote. Gold je ispred Silver, Silver ispred Bronze i tako dalje.',
  'Her fleet has not raced yet.': 'Flota ovog broda još nije jedrila.',

  // How a tie is broken
  '{what}: {a} against {b}, the same.': '{what}: {a} prema {b}, isto.',
  '{what}: {a} against {b}. The {nth} decides: {x} against {y}.':
    '{what}: {a} prema {b}. Odlučuje {nth}. po redu: {x} prema {y}.',
  '{what}: {a} against {b}. The {nth} ({racename}) decides: {x} against {y}.':
    '{what}: {a} prema {b}. Odlučuje {nth}. po redu ({racename}): {x} prema {y}.',
  none: 'ništa',
  '{racename} (no heat)': '{racename} (bez heata)',
  'Scores best first, excluded scores left out':
    'Rezultati od najboljeg, bez odbačenih',
  'Scores from the last race back, excluded scores included':
    'Rezultati od zadnje utrke unatrag, i odbačeni',
  'In the races they sailed in the same heat ({list}), best first, excluded scores included':
    'U utrkama koje su jedrili u istom heatu ({list}), od najboljeg, i odbačeni',
  'The same races, last race first': 'Iste utrke, od zadnje',
  'A single-heat event: RRS A8.1, then A8.2.':
    'Natjecanje s jednim heatom: RRS A8.1, pa A8.2.',
  'They never sailed in the same heat: RRS A8.1 and A8.2 without changes.':
    'Nikad nisu jedrili u istom heatu: RRS A8.1 i A8.2 bez izmjena.',
  'Scores in this fleet best first, excluded scores included':
    'Rezultati u ovoj floti od najboljeg, i odbačeni',
  'Scores from the last race back': 'Rezultati od zadnje utrke unatrag',
  'Several heats, and they sailed {n} {n|race|races} in the same heat: they are compared on those races, excluded scores included.':
    'Više heatova, a u istom su heatu jedrili {n} {n|utrku|utrke|utrka}: uspoređuju se na tim utrkama, i s odbačenim rezultatima.',

  // What moving an old event to the new scoring changed
  '{boat} has results but is not entered.':
    '{boat} ima rezultate, ali nije prijavljen.',
  '{heat}: {boat} has a result in it ({code}) but was not listed in the heat; she is put in it.':
    '{heat}: {boat} ondje ima rezultat ({code}), a nije bio na popisu heata. Stavljen je u heat.',
  '{boat} has redress RDG2 ({points} points) without the races it averages; she keeps those points as the committee set them.':
    '{boat} ima zadovoljštinu RDG2 ({points} bodova) bez utrka za prosjek. Zadržava te bodove kako ih je odbor odredio.',
  'The {fleet} fleet has no boats and no races; it is left out.':
    'Flota {fleet} nema ni brodova ni utrka, pa je izostavljena.',
  'Round {round} is missing.': 'Nedostaje {round}. kolo.',
  '{heat} has {n} boats; SHRS 2.3 allows {m}. It is kept as it was sailed.':
    '{heat} ima {n} brodova, a SHRS 2.3 dopušta {m}. Ostaje kako je jedreno.',
  'The final fleets are not the split the rules give from the results as they stand (results corrected after the split, or a split made before the round was complete); they are recorded as made.':
    'Finalne flote nisu podjela koju pravila daju iz sadašnjih rezultata (rezultati su ispravljeni nakon podjele ili je podjela napravljena prije kraja kola). Zapisane su kako su napravljene.',
  '{boat} was entered after the Final Series started; she is in no fleet.':
    '{boat} je prijavljen nakon početka finala i nije ni u jednoj floti.',
  'Decision {n} refused: {reason}': 'Odluka {n} odbijena: {reason}',
  "{where}: {boat} has {code} with no result recorded before it; DNF on the sheet (her points are the committee's).":
    '{where}: {boat} ima {code} bez ranijeg rezultata. Upisan je DNF (bodove je odredio odbor).',
  '{where}: {boat} has the unknown result {code}; she is scored DNF.':
    '{where}: {boat} ima nepoznatu oznaku {code}. Boduje se kao DNF.',
  '{where}: {boat} has {code} with no kept place recorded; the finishers leave place {place} free, so she kept it (RRS A6.2).':
    '{where}: {boat} ima {code} bez zapisanog mjesta. {place}. mjesto je slobodno, pa ga je zadržao (RRS A6.2).',
  '{where}: the place {boat} kept ({place}) was given to another boat in a later correction; she is placed after the finishers.':
    '{where}: mjesto koje je zadržao {boat} ({place}) kasniji je ispravak dao drugom brodu. Stavljen je iza brodova u cilju.',
  '{where}: no boat was stored on place {place}; the boats behind are moved up (RRS A6.1).':
    '{where}: na {place}. mjestu nije bilo broda. Brodovi iza pomaknuti su naprijed (RRS A6.1).',
  '{where}: no boat was stored on places {list} and {place}; the boats behind are moved up (RRS A6.1).':
    '{where}: na mjestima {list} i {place} nije bilo brodova. Brodovi iza pomaknuti su naprijed (RRS A6.1).',
};

export default EXPLANATIONS;
