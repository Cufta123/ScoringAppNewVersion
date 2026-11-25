# Review part 1: regatta-core, the rules

Reviewed on 2026-11-10 by Claude Fable 5.2, at commit `a4a947c` (branch
`main`). Brief: `docs/fable-review.md`, Part 1. Nothing is committed: the
changes are in the working tree.

## 1. Verdict

**The rules library is safe to use at a regatta.** Points, discards, ties,
the fleet split, final and overall standings, heats, undo and corrections
all follow the rule text. I found no case where a normal event gets a wrong
score, place or fleet.

I found six problems. All are in rare situations. Four are fixed. Two are
open, and one of them (F2) should be decided before a regatta where the
protest committee may give redress to a boat that entered late.

| #   | Severity | What                                                              | Status |
| --- | -------- | ----------------------------------------------------------------- | ------ |
| F1  | major    | Boat order depended on the language of the computer               | fixed  |
| F2  | major    | RDG2 leaves out, without a word, a race the boat has no result in | fixed  |
| F3  | major    | A late entry put into a heat that had raced could not be removed  | fixed  |
| F4  | minor    | Redress for a "no heat" race, decided twice under different heats | fixed  |
| F5  | minor    | RDG2 with no list of races crashed replay                         | fixed  |
| F6  | minor    | A decision of the wrong shape crashes replay or is accepted       | fixed  |

F3 is "major" only because the brief counts every wrong refusal as major. In
practice it is small.

One thing to know about F1 before you update: see "Before you update" under
F1.

## 2. Findings

All finding tests are in
`packages/regatta-core/test/review-findings.test.ts`. Each test is named
after its finding (F1 to F6). The open ones are marked `it.failing`.

### F1. Boat order depended on the language of the computer

- **Severity:** major.
- **Location:** `packages/regatta-core/src/rules/seeding.ts:29`
  (`compareBoats`).
- **Situation:** the race office computer is set to Czech, Slovak,
  Estonian, Lithuanian, Latvian or Welsh, and the event has boats from
  Chile (CHI), China (CHN), the Czech Republic (CZE), Cyprus (CYP) or
  similar. The same happens when a backup file made on such a computer is
  opened on another one.
- **Expected:** SHRS 3, 3.1(4), 5.3: boats are ordered by "alphabetical
  order of their national letter", then sail number. That is A to Z. CHI
  comes before CRO on every computer.
- **Actual:** the code compared letters in the computer's own language. A
  Czech or Slovak computer treats "CH" as one letter after H, so CHI sorted
  after HUN. An Estonian one puts Z before T, so CZE sorted before CUB.
  This order decides the Race 1 draw (3.1(1)), tied boats in the Heat
  Movement Table (3.1(4)), boats that share a place at a fleet boundary
  (R6), and the listing of shared places. So the same decision log gave
  different heats on two computers. A log whose first round was drawn on
  one computer could be refused on another ("boat is not in A1").
- **Test:** "F1: boat order on a computer set to another language" (5
  languages). It failed before the fix.
- **Status:** fixed. `compareBoats` now always uses the English alphabet
  (`ALPHABET = 'en'`).

**Before you update.** Croatian, Slovenian, English, German and Italian
computers are not affected: I compared all 17,576 three-letter codes, and
on those languages the order differs from English only for codes that
contain LJ or NJ (Croatian), which no sailing nation has. So for events
scored on such computers nothing changes. An event that was already scored
on a Czech, Slovak, Estonian, Lithuanian, Latvian or Welsh computer, with
one of the national letters above, would now replay with the correct order,
which is not the order its heats were drawn in. If such an event exists,
keep it on the old version or tell me and I will describe a conversion. I
do not expect one to exist.

### F2. RDG2 leaves out a race the boat has no result in (open)

> **Update, 2026-11-10 (part 3):** fixed on the rule text (RRS A9, A2.2,
> E1.2(c), 90.3(d)). A chosen race is matched by its round and race number.
> See `docs/review/fable-part-3.md`, F1. The text below is as written then.

- **Severity:** major if the leaderboard lets the committee choose such a
  race (Part 3 must check `Rdg2Picker`); otherwise minor.
- **Location:** `packages/regatta-core/src/standings/series.ts:63`
  (`settleRedress`) and `packages/regatta-core/src/event/replay.ts:690`
  (the RDG2 check in `decideProtest`).
- **Situation:** a boat enters late and has no heat in round 1, so she is
  DNC there. She sails round 2 and wins. In round 3 the protest committee
  gives her redress as the average of chosen races (RDG2) and chooses
  rounds 1 and 2. For her, the round 1 column on the leaderboard is a DNC
  filed under one of that round's races (for example A1 race 1).
- **Expected:** RRS A9: the average of the races chosen. With 3 boats in
  the largest heat, DNC is 4 points, so (4 + 1) / 2 = 2.5.
- **Actual:** 1. The library matches a chosen race only against the race
  the boat herself sailed. For a "no heat" DNC there is no such race, so
  the choice is dropped without a refusal or a note. The same happens when
  the list names a race that another heat sailed while she sailed hers
  (B2 instead of A2): it is accepted and ignored. If nothing is left to
  average, she scores DNC points.
- **Test:** "F2 (open): RDG2 naming a race the boat has no result in", two
  cases, both `it.failing`.
- **Status:** not fixed. It needs a rule decision, like R12:
  1. A chosen race of a round in which she had no heat counts as her DNC
     for that round. I recommend this. It follows R12 (redress for a "no
     heat" race is possible) and RRS A9(b) (races before the race in
     question).
  2. A chosen race that is neither hers nor a round she had no heat in is
     refused in words: "CRO 5 did not sail B2".

  The change is in two places: `decideProtest` (refuse case 2) and
  `settleRedress` (for case 1, match a `ref: null` score by its round and
  race number). `explain.ts:188` builds the same list and must follow.
  About 20 lines.

### F3. A late entry put into a heat that had raced could not be removed

- **Severity:** major by the brief's definition (a wrong refusal). Small in
  practice.
- **Location:** `packages/regatta-core/src/event/replay.ts:286`
  (`remove`).
- **Situation:** heat A1 has sailed its race. A boat enters late and the
  race office puts her into A1 (allowed, R3: she is DNC for that race).
  It was a mistake, and the race office removes her again.
- **Expected:** R2: removal is "refused only if she raced". She did not.
- **Actual:** refused with "CRO 5 has raced; she stays in the results".
  The check was "her heat has a race", not "she is on a race sheet". She
  also could not be moved, because the heat had raced.
- **Test:** "F3: a late entry put into a heat that has already raced".
- **Status:** fixed. A boat has raced when she is on the sheet of a race.
  Every boat of a heat is on its sheet when the heat is scored, so nothing
  else changes.

### F4. Redress for a "no heat" race, decided twice under different heats

- **Severity:** minor. It needs two decisions for the same boat and round,
  filed under different heats.
- **Location:** `packages/regatta-core/src/event/replay.ts:681`
  (`decideProtest`); read by `noHeatResult` in
  `standings/qualifying.ts:112`.
- **Situation:** a boat had no heat in round 1. The committee gives her
  RDG3 of 5 points, filed under heat A1. Later it changes this to 7 points
  and the decision is filed under B1. Or it clears the redress under B1.
- **Expected:** the later decision is in force: 7 points, or DNC after
  clearing.
- **Actual:** 5 points in both cases. Each heat kept its own decision, and
  the standings took the first heat that had one.
- **Test:** "F4: redress for a no-heat race, decided twice under different
  heats" (three cases; two failed before the fix).
- **Status:** fixed. A decision for a "no heat" boat now replaces her
  decisions filed under the other heats of that round and race.

### F5. RDG2 with no list of races crashed replay

- **Severity:** minor (a wrong file only).
- **Location:** `packages/regatta-core/src/event/replay.ts:188`
  (`checkOutcome`).
- **Situation:** a log holds `{ kind: 'RDG2' }` with no `races`.
- **Expected:** refused in words, as every other bad value.
- **Actual:** `TypeError: Cannot read properties of undefined`.
- **Test:** "F5: RDG2 without a list of races".
- **Status:** fixed. RDG2 needs a list of races, each with a heat and a
  race number.

### F6. A decision of the wrong shape crashes replay or is accepted (open)

> **Update, 2026-11-11:** fixed, the first way below. `replay` checks the
> shape of each decision before it applies it (`checkShape` in
> `event/replay.ts`) and refuses in words: "One of the recorded decisions
> cannot be read: … The record may be damaged, or was edited by hand." The
> nine tests pass, with ten more shapes added. Restoring or importing such a
> file says so and changes nothing (`eventSnapshot.log.integration.test.ts`).
> The table above was updated for F2 and F6; the text below is as written
> then.

- **Severity:** minor. The app builds every decision itself, so this needs
  a damaged or hand-edited backup file.
- **Location:** `packages/regatta-core/src/event/replay.ts:707`
  (`applyDecision`), `:309` (`givenRound`), `:509` (`checkFleets`).
- **Situation:** a log from a file holds a decision with a field missing or
  of the wrong kind.
- **Expected:** the comment in `replay.ts` says a file can come from
  anywhere and replay refuses in words.
- **Actual:** eight shapes throw a `TypeError`: a race with no `lines` or
  no `race`, a correction with no `lines`, a protest decision with no
  `outcome`, an entry with no `boat`, a settings change with no
  `settings`, fleets or heats that are not lists, and a `null` decision.
  One is accepted and gives a broken event: `heatsCreated` with
  `heats: ['b1', 'b2']` (ids, not lists of ids) makes heats whose boats
  are the letters "b" and "1".
- **Test:** "F6 (open): a decision of the wrong shape", nine cases, all
  `it.failing`.
- **Status:** not fixed. It is not a one-line fix. Two ways:
  1. Check the shape of each decision at the top of `applyDecision` and
     refuse in words.
  2. Run `schema/event.schema.json` on a log that comes from a file. The
     app does not do this today (no schema check under `src/main`).

  Part 2 should check what the race officer sees when a restore or import
  meets such a file. I expect "unexpected problem, note the code", with
  nothing changed, because the write is one transaction.

## 3. Checked and sound

Each line was checked against the rule text. "Random events" means the new
test `test/invariants.test.ts`: 200 seeded events by default, run once with
1,500. Those events held 458 qualifying ties, 122 ties of three or more
boats, 68 boats in a tie-break circle, 126 fleet splits (25 with SHRS 4.3),
84 late entries and about 660 protest decisions per 200 events.

- **Points per race.** Finishing place = points (A4). Ties share the
  places they fill (A7). Every no-place code scores the largest heat + 1
  (SHRS 5.2). ZFP and SCP add 20%, T1 30% of the DNF score to the tenth,
  never past the DNF score (44.3(c), T1(b)). DPI and RDG3 take the points
  set, 0 to 99 with one decimal. I tested all 990 legal tenth values: none
  is refused.
- **Moving places up.** A disqualification moves only the boats behind,
  one place up (A6.1). RDG and DPI change no other boat (A6.2). Random
  events, every protest decision.
- **Redress.** RDG1 averages her other counted races of the same series,
  discarded ones included, other average-redress races left out, to the
  tenth (A9, SHRS 5.6). Nothing to average gives DNC points until there is
  (R9). Redress for a "no heat" race works (R12). See F2 and F4 for the
  two gaps.
- **Discards.** Count per completed races: 0, 1 from 4, 2 from 8, 3 from
  16 (SHRS 5.4), and the custom profiles. The worst scores are excluded,
  the earliest of equal ones (A2.1), never DNE or DGM (90.3(b)). Totals
  equal the kept scores. Random events, every boat, both series. A changed
  profile is refused once the series has a race and free again when the
  races are undone (R11), because the check reads the replayed races.
- **Qualifying ties (SHRS 5.7).** Single-heat events use A8.1 then A8.2.
  With several heats, each pair is compared on the races they sailed in
  the same heat, excluded scores included, then A8.2 on those races; boats
  that never met use plain A8. A "no heat" DNC is shared with nobody (R8).
  Places are 1, 2, 2, 4. Boats on one place are level with each other, and
  no boat is below a boat she beats unless the circle flag is set (R13).
  Random events.
- **Fleet split.** As many fleets as heats; sizes differ by at most one,
  larger fleets first (4.1); better ranking in the higher fleet (4.2);
  with 6 or 7 races the second-worst score is left out for the split only
  (4.3); a shared place at a boundary is split by national letters and
  sail number (R6). Random events, with the 4.3 total worked out again
  from the rule text. The split is refused while a round is built and not
  sailed (R7), and an entry is refused after it (R1): read in `replay.ts`
  and covered by `status.test.ts` and `event.test.ts`.
- **Final standings.** Every boat has a score in every race of her fleet.
  Discards count per fleet (4.5, 5.4). A fleet that has not raced is in
  qualifying order (R10, 1.5). Overall = qualifying + final (5.5). Every
  boat of a higher fleet is above every boat of a lower one once a final
  race is sailed; before that the qualifying ranking stands (1.5). Random
  events.
- **Heats and seeding.** The Race 1 walk 1, 2, …, n, n, …, 1 (3.1(1)).
  The Heat Movement Table as a rotation; I checked the formula against the
  3-heat table by hand. Boats without a place follow DNF, RET, NSC, OCS,
  DNS, DNC, WTH, UFD, BFD, DSQ (3.1(3)); ties by letters and sail number
  (3.1(4)). The next round reads the race office's sheet, not protest
  decisions (3.1(5)). More heats than boats is refused (R4). A late entry
  into a raced heat is DNC there (R3). Removing a boat: see F3 (R2).
- **Replay.** The same log gives the same state; a frozen log and a frozen
  state are not changed by replay or by reading the results (random
  events). The order of a protest decision, another protest decision and a
  correction of the same race does not change the results (all six
  orders, random events). I read every refusal in `replay.ts`; each is a
  rule or an R-decision. See F1, F5, F6 for the exceptions.
- **Undo inside the library.** A heat's last race taken out and entered
  again after every other decision gives the same results (random events).
  Undo builds a new log and does not change the old one, so the old log
  still replays to the earlier state.
- **Corrections.** A corrected sheet gives the results of that sheet
  entered in the first place (random events). For the leaderboard's
  in-place correction (`applyRaceColumnEdit`), new test
  `test/correction-sheet.test.ts`: after 24,000 random corrections the
  race is always a finishing order a sheet can hold (no gap, ties
  numbered 1, 2, 2, 4), and every boat has the points that sheet scores
  from scratch.
- **Explanations.** `explainScore` takes its total, place and scores from
  the standings themselves. The existing `test/explain.test.ts` checks
  this; I ran it with 400 seeds after the fixes.

After the fixes: the whole library suite passes (39 files, 993 tests), and
so do four app test files that use the changed paths
(`EventHandler.removeBoatFromEvent.integration`,
`leaderboardCorrection.rules.integration`,
`regattaCore.differential.integration`, `chaos.integration`; 146 tests).
The library typechecks, and ESLint is clean on the changed files. I did not
run the full app suite or the e2e tests.

## 4. Not checked

- **RRS text.** During the review I used RRS 2025–2028 from my own
  knowledge. Afterwards I read the rules the open points depend on in the
  published rulebook (section 8). They say what I assumed, 44.3(c)
  included. I did not open the SHRS PDF; the transcription had no sign of
  an error.
- **`cli.ts`, `scripts/`, the JSON schemas:** skipped, as the brief says.
- **Converted records** (`heats` and `fleets` given in `heatsCreated`,
  `roundCreated`, `finalSeriesStarted`): read, not tested. They are
  checked for shape only, by design. One thing to know for Part 2: fleets
  given as made may leave out an entered boat, and that boat is then
  missing from the overall standings once a final race is sailed.
- **A theoretical mismatch, no test written.** Three boats tied on
  qualifying points, where A is level with B and with C and B beats C
  (R13), B in Gold and A and C in a Silver fleet that has not raced while
  Gold has. The Silver table lists A before C (qualifying place, R10); the
  overall table lets A and C share the place. It needs two dead heats and
  a fleet boundary inside the tie. I judged a test not worth the time.
- **Wording of the explanations** beyond totals and places.
- **Performance.**

## 5. Notes that are not findings

- **"Largest heat" (SHRS 5.2) is read for the whole series.** In the
  qualifying series it is the largest heat of any round, the round just
  built included. In the Final Series it is the largest fleet, so a DNF in
  Silver scores Gold's size + 1. This is the owner's reading and the tests
  pin it (`event.test.ts`, "5.2 in the Final Series uses the largest final
  fleet"). One effect to know: a late entry that makes a heat larger
  raises every no-place score of the series by one.
- **DGM** is not a code of RRS 2025–2028. It is kept as not excludable,
  which harms nothing.
- **A boat with WTH in any counted race** goes to the lowest fleet (4.2),
  even if she sailed again later. WTH means she left the series, so this
  is right as long as the code is used as intended.

## 6. For parts 2 and 3

- **Part 3:** does `Rdg2Picker` offer the column of a round in which the
  boat had no heat? If yes, F2 is reachable from the screen and is major.
  `libraryCorrection.chosenRaces` turns the chosen race ids into heat and
  race, so such a column becomes a race she did not sail.
- **Part 3:** other sorts that use the computer's language:
  `renderer/utils/finishOrder.ts:35`, `renderer/exports/startingList.ts:116`,
  `renderer/exports/heats.ts:175` and `:202`, `main/functions/raceSheet.ts:188`,
  `:266`, `:339`. They sort sail numbers and heat names, so I expect no
  effect, but I did not check them.
- **Part 2:** a log from a backup file is not checked against the schema
  before replay (F6).

## 7. What changed

Code (two files, 33 lines added, 5 removed):

- `packages/regatta-core/src/rules/seeding.ts`: F1.
- `packages/regatta-core/src/event/replay.ts`: F3, F4, F5.

New tests:

- `packages/regatta-core/test/review-findings.test.ts`: F1 to F6 (21
  tests, 11 of them `it.failing` for F2 and F6).
- `packages/regatta-core/test/invariants.test.ts`: 9 checks on random
  events. `INVARIANT_SEEDS=1500` runs more; 200 take about 6 seconds.
- `packages/regatta-core/test/correction-sheet.test.ts`: in-place
  corrections against the sheet.

To run them:

```
cd packages/regatta-core
npx jest test/review-findings.test.ts test/invariants.test.ts test/correction-sheet.test.ts
npx jest            # the whole library, about 10 seconds
```

For the follow-up model: decide F2 with the owner, then make the change
described there and turn its two `it.failing` tests into `it`. F6 can wait
for Part 2's answer. Then run the full app suite once and commit.

## 8. What the rules say about the open points (read online, 2026-11-10)

Read in two published copies of the RRS 2025–2028 rulebook (links below);
the wording is the same in both.

### F2: which races an average-points redress includes

- **RRS A9** is advice, not an order: "If the protest committee decides to
  give redress by adjusting a boat's score for a race, it is advised to
  consider scoring her (a) points equal to the average, to the nearest
  tenth of a point (0.05 to be rounded upward), of her points in all the
  races in the series except the race in question; (b) points equal to the
  average […] of her points in all the races before the race in question;
  or (c) points based on the position of the boat in the race at the time
  of the incident that justified redress."
- **RRS A2.2:** "If a boat has entered any race in a series, she shall be
  scored for the whole series." So a late entry has points (DNC) in the
  races before she entered, and those races are among "all the races".
- **The redress rule** (Part 5): the committee "shall make as fair an
  arrangement as possible for all boats affected", and may adjust the
  scoring, "see rule A9 for examples".
- No rule and no World Sailing case I found says a DNC is left out of the
  average. Case 116 limits how many races may be scored with average points
  (below) and says nothing on how the average is worked out. Scoring
  programs offer both ways and let the committee choose (HalSail: "Av all
  races", which includes "any non-finishing points such as DNC", and "Av
  excluding DNC").

What this means for F2:

1. **A chosen race in which she was DNC must count.** A9(a) and (b) say
   "all the races", and A2.2 gives her points in each. The library drops
   that race without a word, so its result (1 in the test) is not the
   average the committee chose (2.5). This confirms option 1 of F2. If the
   committee wants the DNC left out, it does not choose that race: RDG2 is
   the tool for exactly that.
2. **The race is the round, not the heat.** SHRS 1.1 says a race consists
   of its heats. "Race 2" for a boat is her score in round 2, in whichever
   heat she sailed it, or her DNC if she had none. So the better fix is to
   match an RDG2 choice by round and race number, not by heat. Then a
   choice that names B2 for a boat who sailed A2 means her A2 score, and
   nothing has to be refused. In the Final Series a fleet's race is its
   own (SHRS 4.4, 5.1), so there a race of another fleet is refused.

So the second `it.failing` test of F2 ("a race another heat sailed … is
refused") should change when F2 is fixed: expect her own score of that
round in the average, not a refusal.

### F6: a decision of the wrong shape

No rule applies. This is about a damaged file, not about scoring. It stays
a software decision (section 2, F6).

### The point I was not sure of: 44.3(c)

Confirmed. **RRS 44.3(c):** "The race score for a boat that takes a Scoring
Penalty shall be the score she would have received without that penalty,
made worse by the number of points stated in the notice of race or sailing
instructions. When the number of points is not stated, the penalty shall be
20% of the score for Did Not Finish, rounded to the nearest tenth of a
point (0.05 rounded upward). The scores of other boats shall not be
changed; therefore, two boats may receive the same score. However, the
penalty shall not cause the boat's score to be worse than the score for
Did Not Finish." **T1(b):** "A Post-Race Penalty is a 30% Scoring Penalty
calculated as stated in rule 44.3(c)." The library does exactly this.

### Also read, and matching the library

- **A6.1:** "If a boat is disqualified from a race, or retires after
  finishing, or is scored Did not sail the course, each boat with a worse
  finishing place shall be moved up one place."
- **A6.2:** redress changes no other boat's score "unless the protest
  committee decides otherwise".
- **A2.1:** of equal worst scores, "the score(s) for the race(s) sailed
  earliest in the series shall be excluded".
- **A10:** the codes are DNC, DNS, OCS, ZFP, UFD, BFD, SCP, NSC, DNF, RET,
  DSQ, DNE, RDG, DPI. DGM is not among them, as noted in section 5.

### Not a finding, but worth knowing: Case 116

World Sailing Case 116, as the RYA guidance summarises it: the protest
committee "should ensure that fewer than half of the race scores included
in a boat's series score are based on average points", counted after
exclusions. Q&A 2018-002 applies this to each series of a multi-series
event on its own. This binds the committee, not the scorer, and the library
rightly does not enforce it. A warning on the leaderboard when a boat
passes the limit would be a help, not a rule. I could not open the case
itself (the site refused the request), so this is from the RYA page and
the search summaries.

### Sources

- RRS 2025–2028 rulebook:
  <https://static.cal-sailing.org/files/2025-2028-RRS-with-Changes-and-Corrections.pdf>
  and
  <https://www.yachtingnz.org.nz/sites/default/files/2025-03/Yachting%20New%20Zealand%20Racing%20Rules%20of%20Sailing%202025%202028%20PRINT.pdf>
- US Sailing, changes that affect race administration (44.3 rounding):
  <https://ussailing.org/wp-content/uploads/2025/01/Changes-to-RRS-2025-2028-that-affect-Race-Admin.pdf>
- RYA redress guidance (A9 options, Case 116):
  <https://www.rya.org.uk/network/running-racing/guidance-and-good-practice/racing-rules/redress/>
- HalSail, redress options in a scoring program:
  <https://www.halsail.com/Help/Show/Rdg>
