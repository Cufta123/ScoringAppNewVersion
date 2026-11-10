# Review part 3: the leaderboard screen

Reviewed on 2026-11-10 by Claude Fable 5.2, at commit `a4a947c` (branch
`main`), on top of the uncommitted changes of parts 1 and 2. Brief:
`docs/fable-review.md`, Part 3. Nothing is committed: the changes are in the
working tree.

## 1. Verdict

**With the fixes below, the leaderboard is safe to use at a regatta.**

The main promise of this screen holds. The screen shows what the library
worked out, and Save stores what the screen showed. I tried to break this
with 300 random events, each edited in two sessions, with every code,
penalties, redress (RDG1, RDG2, RDG3), DPI, a late entry, and final fleets
that had not raced. The draft on screen was the leaderboard after Save every
time.

I found five problems. All five are fixed. F1 was open after the first
pass, because it needed a rule decision. I then read the published rules
(section 4) and they settle it, so it is fixed too.

| #   | Severity | What                                                                                  | Status |
| --- | -------- | ------------------------------------------------------------------------------------- | ------ |
| F1  | major    | RDG2: a chosen round in which the boat had no heat was left out of the average        | fixed  |
| F2  | major    | Taking redress away with "Finish" moved the boat and other boats                      | fixed  |
| F3  | major    | A place typed wrongly and typed back broke a dead heat                                | fixed  |
| F4  | major    | Results sheet after the fleet split: each fleet's ranks started at 1 again            | fixed  |
| F5  | major    | Results sheet "Final Series" on its own: ranks did not follow the points on the sheet | fixed  |

Three names on paper did not follow the published rules word for word:
the fifth fleet's name (IOM class: "Iron"), the code "T1" and the code
"DGM". They changed no score. On the owner's request they are fixed too
(section 4).

For F1 and F2 I changed the library and existing tests. Please read "What I
changed that you may want to veto" in section 6.

## 2. Findings

### F1. RDG2: a chosen round in which the boat had no heat was not averaged (fixed)

- **Severity:** major. This is F2 of part 1. Part 1 asked whether the screen
  can reach it. It can.
- **Location:** `packages/regatta-core/src/standings/series.ts`
  (`settleRedress`). Reached through
  `src/renderer/components/leaderboard/Rdg2Picker.tsx:149` (the picker
  offers every column of the boat's row) and
  `src/main/functions/libraryCorrection.ts:55` (`chosenRaces`).
- **Situation:** seven boats, two heats. One boat enters after round 1, so
  she has no heat there and is DNC (5 points). She wins her heat in round 2
  (1 point). In round 3 the committee gives her RDG2 and the race officer
  ticks Q1 and Q2 in the picker.
- **Expected:** 3, the average of the chosen races, (5 + 1) / 2. The rules:
  - RRS A9 averages "her points in" the races.
  - RRS A2.2: a boat that entered any race is scored for the whole series.
    Her DNC is her score in that race (A5, SHRS 5.2).
  - RRS E1.2(c): "a race consists of one or more heats". Every heat of a
    qualifying round sails the same race, so the race is hers whichever
    heat names it.
  - RRS 90.3(d): the race committee carries out the scoring change the
    protest committee directed.
- **Actual:** 1. The picker offered Q1 like any other column and the legend
  under the table said "RDG2: Q1, Q2". The library dropped Q1, because her
  DNC there is filed under a race she did not sail. Nothing was refused and
  nothing warned.
- **Tests:**
  - "RDG2 from the race picker (RRS A9) › averages a chosen race in which
    the boat had no heat (her DNC)" in
    `src/__tests__/leaderboardEdit.wysiwyg.integration.test.jsx`.
  - `packages/regatta-core/test/review-findings.test.ts`, "F2: RDG2 naming
    a race by a heat the boat did not sail it in": five cases, among them
    part 1's two tests that were marked `it.failing`.
- **Status:** fixed in the library. In the Qualifying Series a chosen race
  is matched by its round and race number, not only by the heat that names
  it. So her DNC in a round she had no heat in is averaged, a race named by
  both of its heats is averaged once, and the explanation dialog lists the
  same races. The screen needed no change.
- **Changed from part 1's suggestion:** part 1 proposed to refuse a race
  named by a heat the boat did not sail it in (B2 while she sailed A2). By
  RRS E1.2(c) it is the same race, so it now counts as her score in that
  race. A new refusal could also have made a stored event unreadable. The
  screen cannot send such a choice anyway.
- **Not changed:** in the Final Series each fleet's race is its own (SHRS
  4.4), so only the fleet's own race matches. A decision that names another
  fleet's race is still left out silently. The screen cannot send one.

### F2. Taking redress away with "Finish" moved the boat and other boats (fixed)

- **Severity:** major.
- **Location:** `src/renderer/utils/leaderboardEdit.ts:86`
  (`resolveEditedCell`) and
  `packages/regatta-core/src/rules/correction.ts:209`
  (`applyRaceColumnEdit`).
- **Situation:** a boat finished 2nd. The committee gave her redress of
  1 point (RDG3), which was saved. Later the decision is taken back. The
  race officer opens the status menu of her cell, picks "Finish" and types
  nothing.
- **Expected:** RRS A6.2: redress changed no other boat's score, so taking
  it away changes none. The race is as it was sailed: she is 2nd again.
- **Actual:** she became 1st and the winner became 2nd. The screen used her
  redress points (1) as her new place. Her cell showed "1" before and "1"
  after, so nothing in it looked wrong, and Save stored the changed race
  as a correction by the race office. With 7 redress points she would have
  gone to 7th and four boats would have moved up. The same happened for
  DPI.
- **Second case, a dead heat:** boats 3 and 4 finished level on 3rd (3.5
  points each). Boat 3 got redress and it was taken away again. Even at
  her own place she came back as 3rd alone, and boat 4 became 4th with
  4 points.
- **Tests:**
  - "taking redress away again" (RDG3 and DPI) and "redress given and taken
    away again, random races (dead heats, penalties, codes)", 30 events by
    default, in `leaderboardEdit.wysiwyg.integration.test.jsx`. Both failed
    before the fix: 15 of 30 random events without the library change.
  - `packages/regatta-core/test/correction.test.ts`: "taking RDG3 / DPI
    away at the place she kept gives the race back as sailed", "… with a
    penalty at the place she kept", "… with another place moves her there".
- **Status:** fixed, in two small steps.
  1. The screen: "Finish" (or ZFP, SCP, T1) chosen for a redress or DPI
     cell with nothing typed now sends the place she kept. A boat that
     kept no place goes behind the last finisher, as a DNF set to "Finish"
     already did.
  2. The library: a boat going back to exactly the place she kept changes
     only her own score, and a dead heat she was part of stays. The rule
     already said this for FINISHED ↔ ZFP/SCP/T1 at the same place; it now
     covers redress and DPI too. The stored result is then only the
     committee's decision cleared. The race office's sheet is not
     corrected, which matters for SHRS 3.1(5).

### F3. A place typed wrongly and typed back broke a dead heat (fixed)

- **Severity:** major. It needs a dead heat, so it is rare, but the change
  is silent.
- **Location:** `src/renderer/components/leaderboard/ScoreCell.tsx:222`
  (each valid keystroke is applied at once) and
  `src/renderer/hooks/useLeaderboardEdit.ts:228` (`handleRaceChange`).
- **Situation:** two boats finished level on 5th (5.5 points each). In edit
  mode the race officer clicks into one of the two cells, types 6 by
  mistake and types 5 again. The same happens with a two-digit place: a
  boat level on 10th whose "10" is typed again is first moved to 1st by
  the "1".
- **Expected:** nothing changes. The cell shows the place it showed before.
- **Actual:** the first keystroke took her out of the dead heat. The second
  put her back in front of the boat she had been level with: 5 and 6
  points instead of 5.5 each. Her own cell looked unchanged. Only the other
  boat's cell showed 6. Save stored it.
- **Tests:**
  - "a place typed wrongly and typed back, in a dead heat › changes
    nothing", 30 events by default, in
    `leaderboardEdit.wysiwyg.integration.test.jsx`. Every seed failed
    before the fix.
  - `correction.test.ts`: "a two-digit place typed digit by digit" (300
    random races: for any place other than her own, typing digit by digit
    gives the same race as the place at once) and "her own place in a dead
    heat, typed again after a move away, would break the dead heat" (the
    library behaviour the screen now avoids).
- **Status:** fixed in the hook. What is typed into one cell is one
  correction, however many keystrokes it takes: each typed value is applied
  to the race as it was before the typing in that cell began. Editing
  another cell, choosing a code or leaving edit mode ends the typing.
- **What is left, by design:** if the officer moves the boat away, edits
  another cell, and then moves her back, these are two corrections and the
  dead heat is gone. The screen shows it. A dead heat cannot be entered on
  the leaderboard; Cancel Editing brings it back.

### F4. Results sheet after the fleet split: each fleet's ranks started at 1 (fixed)

- **Severity:** major. The situation is common: results exported after
  Start Final Series and before the first final race. The points on the
  sheet were right and the fleets were labelled, so I did not call it
  critical.
- **Location:** `src/renderer/utils/leaderboardStandings.ts:66`
  (`buildStandings`). In this state `overallRows`
  (`src/main/functions/libraryStandings.ts:232`) sends the rank as `place`,
  and the renderer only read `overall_rank`.
- **Situation:** 19 boats, qualifying finished, fleets made, no final race
  yet. The race officer presses Export… on the leaderboard.
- **Expected:** SHRS 1.5: boats are ranked by the Qualifying Series. The
  first Silver boat is 11th. Boats that share a qualifying place share it
  on the sheet.
- **Actual:** Gold was numbered 1 to 10 and Silver 1 to 9 again. Shared
  places were numbered apart (3, 4 instead of 3, 3). The screen itself was
  right: it shows the qualifying table in this state.
- **Test:** "the results sheet after the fleet split, before any final race
  (SHRS 1.5)", 5 events, in `leaderboardEdit.wysiwyg.integration.test.jsx`.
  It failed before the fix.
- **Status:** fixed. The renderer takes the library's rank in both states.

### F5. Results sheet "Final Series" on its own: ranks did not follow its points (fixed)

- **Severity:** major. Only the optional sheet "Final Series" is affected.
  The default sheet (both series, overall rank) was right.
- **Location:** `src/renderer/exports/resultsModel.ts:278`
  (`buildResultsModel`).
- **Situation:** Final Series sailed. In the export dialog the race officer
  chooses the Final Series on its own.
- **Expected:** SHRS 5.1: each fleet is scored on its own. The sheet shows
  the final series points, so the rank must be the fleet's final series
  place, which the library works out and each row carries.
- **Actual:** the rows stayed in the overall order (qualifying + final) and
  were numbered 1, 2, 3… from the top. In a real random event: rank 2 with
  10.5 points above rank 4 with 6.5 points. Shared places were not shown as
  shared. This was a ranking worked out in the renderer, and it disagreed
  with the library's.
- **Test:** "the results sheet of the Final Series on its own", 10 events,
  in `leaderboardEdit.wysiwyg.integration.test.jsx`. It failed before the
  fix.
- **Status:** fixed. On this sheet each fleet is printed in the order of
  the library's final series place, with that place as the rank.
- **A choice for the owner:** if this sheet is meant to keep the overall
  order, then its Net column should show the combined points instead. Say
  so and it is a two-line change. A rank and a net that disagree on one
  sheet cannot both stay.

## 3. Checked and sound

**Computation in the renderer.** Every place where the renderer computes
something about scores, and whether it can differ from the library:

- `processLeaderboardEntry`: splits the columns, brackets the scores the
  library flagged (`race_excluded`), takes the library's total. Its own sum
  is used only for a row without a total, which the main process never
  sends. Sound.
- `grossPointValues` with `sumPoints` (the Total column, screen and
  exports): a plain sum of the library's race points with the library's
  own adder. Sound.
- `stripExclusionParens`, `parseRaceNum`, `currentPoints`: parsing only.
  Sound.
- The re-ranking in `applyRaceEdit`: the library's `applyRaceColumnEdit`.
  It is shown only until the preview answers. With Save pressed before the
  answer, the race shown was the race saved in 150 random events (places,
  codes, kept places, points; RDG1 and RDG2 points are placeholders until
  the preview, by design). Sound, after F2 and F3.
- `buildStandings`: merges the library's overall rank and combined total
  into the final rows and sorts by the library's rank. Sound, after F4.
- `compareUtils`: lists the boats with the same total and counts them. The
  winner, the steps and the race grid come from the main process. The
  order of boats sharing a place in that list is by boat id, not by
  national letters and sail number; it is a list, not a ranking. Sound.
- `resultsModel` `countOf` (the "n races, m discards" line): counted from
  the bracketed cells, so it cannot disagree with them. Sound.
- `resultsModel` rank for the final-only sheet: see F5.

**The edit preview.**

- The draft equals the leaderboard after Save: 300 random events, two edit
  sessions each (the second on top of saved committee decisions), in
  qualifying with a late entry and in final fleets, some of which had not
  raced. Edits: typed places, typed RDG3 / DPI points, every no-place code,
  ZFP / SCP / T1, "Finish", RDG1, RDG2 through the picker. No refusal and
  no difference. The default run is 30 events per test.
- A second Save of the same screen changes nothing.
- RDG / DPI kept places, a boat moved up under A6.1, dead heats and
  penalties in the race: covered by the runs above.
- Corrections on a boat's "no heat" DNC: redress is accepted and shown;
  anything else is refused in words by the preview and by Save.

**Cell input.**

- Places: whole numbers from 1 to the boats in the race; 0, 2.5, text and
  a place past the last boat stay red, are not applied, and block Save.
- Points (RDG3, DPI): above 0, at most 99, one decimal, comma accepted;
  "4." and ".5" are refused.
- The main process checks the same again (`checkedRaceColumn`), so an
  invalid value cannot be stored even from another client.
- Every code of `RESULT_CODES` is in the menu; RAF is shown as RET.

**Stale screens.**

- Every write goes through `useWrite` and invalidates the event (undo and
  go back in the history) or everything (restore from a file, import,
  sailor edits). I read all 25 call sites.
- An edit open while the results change underneath is marked stale and
  Save is refused; an unchanged re-read does not mark it. Existing tests
  cover both, and the series flipping underneath.
- A late preview answer cannot overwrite a newer edit, an ended edit, a
  stale edit or a running Save.
- The start-up conversion runs before the window reads anything.

**Order and grouping.**

- Shared places: the Rank column is the library's `place` (qualifying) or
  overall rank (final), on screen and in the exports.
- Final fleets are shown in the library's fleet order (`fleetIndex`),
  fifth and later fleets included.
- Discards: brackets are exactly the library's excluded scores.
- A fleet that has not raced (R10): shown with the library's overall rank
  and totals; included in the random runs.
- An event in progress: counted rounds in the table and the totals, the
  round being sailed greyed and outside every total, not editable.
- After the split and before a final race the screen shows the qualifying
  table and editing is off.

**The explanation dialog.** Its numbers come from the library's
explanation of the same standings as the row. The place under the title
comes from the row. It is read again after any write.

**The conversion notice.** It shows until confirmed. Confirming writes only
`EventLogs.report_seen_at`. An edit in progress is not marked stale by it.

**The RDG2 picker, apart from F1.** It offers only the races of the cell's
own series (SHRS 5.6), never the cell's own race, and needs at least one
race. A later edit in the same race keeps the races chosen before.

**The exports.** `resultsModel` and `resultsText` read the saved rows,
never the draft, and take rank, net and cells from them (after F4 and F5).

**Sorts that use the computer's language** (handed over by part 1):
`finishOrder.ts:35`, `startingList.ts:116`, `heats.ts:175` and `:202`,
`raceSheet.ts:188`, `:266`, `:339`. They compare sail numbers, boat ids and
heat names (digits and A–Z), and order lists on screen and paper. None
decides a score or a place.

## 4. Checked against the published rules

After the first pass I read the rule texts themselves, not my memory of
them, and compared every finding and fix with them.

**What I read.**

- _The Racing Rules of Sailing 2025–2028_ (World Sailing), full text:
  Appendix A (A1 to A10), rule 44.3, rule 61.4, rule 90.3, Appendix E
  (radio sailing) and Appendix T. Copy read:
  <https://static.cal-sailing.org/files/2025-2028-RRS-with-Changes-and-Corrections.pdf>.
- _IOM Class Championship Regulations_, IOM ICA, October 2024:
  <https://iomclass.org/wp-content/uploads/2026/04/2024-CCR-NO-TABLE.pdf>.
- _Simple Heat Racing System 2026-1_: I did not find this version online.
  Online are a 2018 text (<http://cro-rc-sailing.org/index.php/shrs>) and a
  2023 version on racingrulesofsailing.org, which refused the download. So
  I compared `docs/SHRS-2026-1.md` with the PDF in `~/Downloads`. Sections
  1 to 5 agree, apart from the three typing slips the file already lists.

**The findings against the rule text.**

| Finding | Rule text                                                                                                                                                          | Result             |
| ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------ |
| F1      | A9: "her points in all the races…"; A2.2; E1.2(c): "a race consists of one or more heats"; 90.3(d)                                                                 | settles it; fixed  |
| F2      | A6.2: "If the protest committee decides to give redress by adjusting a boat's score, the scores of other boats shall not be changed unless [it] decides otherwise" | the fix follows it |
| F3      | A7: tied boats share the points of the places they tied for                                                                                                        | the fix follows it |
| F4      | SHRS 1.5: "If no races are completed in the Final Series boats will be ranked according to their series score in the Qualifying Series"                            | the fix follows it |
| F5      | SHRS 5.1: "In the Finals Series each fleet shall be scored separately"; A2.1: the lowest series score wins                                                         | the fix follows it |

**Other rules of this part, confirmed word for word.**

- A6.1 (2025–2028) moves boats up for a disqualification, a retirement
  after finishing **and** "Did not sail the course" (NSC). The edit screen
  moves boats up for every code without a place.
- 44.3(c): the penalty is 20% of the DNF score, to the nearest tenth, 0.05
  up, added to her score, never worse than DNF, and "the scores of other
  boats shall not be changed". T1(b): 30%, worked out the same way.
- A9: averages are "to the nearest tenth of a point (0.05 to be rounded
  upward)" and use all her races, excluded scores too. SHRS 5.6: each
  series on its own.
- A2.1: of equal worst scores the earliest race is excluded.
- 90.3(b): a DNE is never excluded.
- E7(a): in radio sailing the protest committee may "add any number of
  points (including zero and fractions of points)" and other boats' scores
  do not change. This is the app's DPI.

**Where the app did not follow the text: three names, now fixed.** None
of them changed a score. An event stored with the old names is still read:
the stored decisions are not rewritten, they are read with today's names.

1. **The fifth fleet was called "Fleet 5". For the IOM class it is
   "Iron".** IOM Class Championship Regulations 14.1: "If the SHRS Racing
   system is used following names for fleet division shall be used. Gold –
   Silver – Bronze – Copper – Iron". It matters only with five heats, 81
   boats or more. _Fixed:_ the fifth fleet is Iron (`fleetName`). A stored
   decision or heat that says "Fleet 5" is read as Iron
   (`canonicalHeatId`, `currentDecision`), and the next write renames the
   stored heat in place, keeping its races and their ids. Tests:
   `packages/regatta-core/test/older-names.test.ts` and
   `src/__tests__/olderNames.integration.test.ts`.
2. **"T1" is not a scoring abbreviation of RRS A10.** A10 says its
   abbreviations "shall be used". A post-race penalty "is a 30% Scoring
   Penalty" (T1(b)), which A10 writes as SCP. _Fixed:_ results print SCP
   (leaderboard, exports and their legend, explanation, history), through
   the library's `scoringAbbreviation`. Where no points stand beside the
   code (menus, the finish list, the glossary) it reads "SCP 30%", so it
   can be told from the 20% penalty. The code in the log stays `T1`. The
   legend of the exports now also says "RDG", as the cells always did.
3. **"DGM" is not in A10 since 2017.** _Fixed:_ it is no longer offered
   or shown. A stored DGM is read as DNE (`currentCode`), on replay and
   from the tables, and a save stores DNE.

**Small differences that remain; for the owner.**

1. **DPI points take one decimal.** E7(a) allows any fraction. A penalty of
   a quarter point cannot be typed. I have never seen one given.
2. **RDG2 is "the races the committee chose".** A9(b) is "all the races
   before the race in question". The picker can do that and more, which
   rule 61.4(c) allows ("as fair an arrangement as possible"). There is no
   one-click "all races before".
3. **Average redress leaves out other races with average redress.** A9(a)
   read word for word would include them, which is circular. In World
   Sailing Case 116 a boat given redress in races 3 and 4 gets the average
   of races 1 and 2 for both (I read a summary of the case, not its text).
   The app does the same.

**Not found online.** The IOM ICA standard Notice of Race and Sailing
Instructions, which the Championship Regulations (6.6, 6.8) make binding
for World and Continental Championships. They may name the racing system
and change scoring. The app scores SHRS only; the MYA describes HMS as
"the accepted system for use around the world". Before the app scores such
an event, read its Notice of Race and Sailing Instructions against it.

## 5. Not findings, but worth knowing

- **A dead heat shows the place, not the points.** Two boats level on 2nd
  both show "2" and score 2.5. The Net is right, but the cells of the row
  do not add up to it. Penalty cells already show their points ("ZFP 5.2").
  Showing "2 (2.5)" would be a display decision for the owner.
- **"Finish" on a coded boat puts her last.** A DNF, or a boat the
  committee disqualified, set to "Finish" becomes the last finisher until
  a place is typed. No other boat moves, and the screen shows it.
- **The place field's upper limit counts every boat filed under the
  race**, including a late entry's "no heat" DNC. A place past the last
  finisher is not refused; the boat goes last. Nothing invalid is stored.
- **The explanation's title has no place** when it is opened after the
  split and before a final race.

## 6. What changed

Code:

- `packages/regatta-core/src/standings/series.ts`, `standings/qualifying.ts`,
  `event/state.ts`, `explain.ts`: a chosen race is matched by round and
  race number (F1).
- `packages/regatta-core/src/rules/correction.ts`: one condition (F2).
- The three names (section 4): in the library `types.ts`
  (`scoringAbbreviation`, `currentCode`, no DGM), `rules/fleets.ts` (Iron,
  `canonicalHeatId`), `event/replay.ts` (`currentDecision`), `event/undo.ts`,
  `event/state.ts`, and the two JSON schemas; in the main process
  `scoreStatus.ts`, `eventLog.ts`, `projectEvent.ts`, `logHistory.ts`,
  `libraryStandings.ts`, `libraryExplain.ts`; on the screens
  `constants/penaltyLabels.ts`, the leaderboard cell, the explanation, the
  finish list, the glossary, the exports and `shared/history/describe.ts`.
  `AGENTS.md` and the library README say the same.
- `src/renderer/utils/leaderboardEdit.ts`: `resolveEditedCell` (F2).
- `src/renderer/hooks/useLeaderboardEdit.ts`: typed values in one cell are
  one correction (F3).
- `src/renderer/utils/leaderboardStandings.ts`: the rank before any final
  race (F4).
- `src/renderer/exports/resultsModel.ts`: the final-only sheet (F5).

Tests:

- `src/__tests__/leaderboardEdit.wysiwyg.integration.test.jsx`: extended,
  as the brief asked. New: the random runs with redress, DPI, every code,
  a late entry and final fleets; Save before the preview answers; F1; F2;
  F3; F4; F5.
- `packages/regatta-core/test/review-findings.test.ts`: part 1's two open
  F2 tests now pass or are replaced, see below.
- `packages/regatta-core/test/correction.test.ts`: F2 cases and the
  digit-by-digit property.
- `src/__tests__/leaderboardCorrection.rules.integration.test.ts`: see
  below.

**What I changed that you may want to veto.**

_F1._ Part 1 left its F2 open for your decision and wrote two tests marked
`it.failing`. I decided it on the rule text (section 4) and changed the
library. The first test now passes as written. The second expected a
refusal for a race named by the wrong heat; I replaced it with "is her
score in that race", for the reasons under F1. To go back, remove the
`roundOf` argument at the two `settleRedress` calls in
`standings/qualifying.ts`.

_F2._ Two existing tests said that taking redress away at the boat's own
place breaks a dead heat she was in (boat 3 on 3rd alone, boat 4 on 4th):

- `correction.test.ts`, "taking the redress away gives her a place back in
  the order";
- `leaderboardCorrection.rules.integration.test.ts`, the test of the same
  name. Its comment said: "A typed place moves her in … a dead heat is
  entered with the tie control, not by typing a place."

I changed both to expect the race as it was sailed, and added a case for
another place typed (she moves there, as before). My reason is RRS A6.2:
the redress changed no other boat's score, so removing it must not either.
On the real screen nobody types a place here; the officer picks "Finish"
in the status menu. If you want the old behaviour back, restore
`holdsPlace(previousStatus) &&` at `correction.ts:209` and the two tests.
Then F2 stays fixed except for a boat that was in a dead heat.

Run and passing:

- the whole unit suite, after the last change: 172 files, 3,007 tests (the
  random tests of this part also at 100 to 300 events with `EDIT_SEEDS`);
- `npm run typecheck`, and ESLint on every changed file;
- `npm run build`, then the whole e2e suite: 45 tests.

## 7. Not checked

- **HMS, and the IOM ICA standard Notice of Race and Sailing
  Instructions**: not read (section 4).
- **SHRS 2026-1, pages 3 and 4** (the Heat Movement Tables): not compared
  with the PDF again; part 1 covered the tables.
- **The drawn documents** (PDF / HTML, Excel) and `resultsCopy`: I checked
  the model they are all drawn from and the text formats' row values, not
  each renderer.
- **`ComparePanel`, `RdgLegend`, `SectionDivider`, `LeaderboardToolbar`**:
  read for what they compute (nothing about scores), not tested.
- **An event converted on first use** (its start-up conversion failed):
  whether the conversion notice appears at once or only after the next
  write. It belongs with part 2's start-up conversion.
- **Corrections of a round the next round was already built from**, and
  what they do to that round's heats: the library's and part 2's ground
  (part 2, F1).
- **Two-digit and wrong-then-right typing in the real component**: tested
  through the hook with the calls `ScoreCell` makes, not by typing into a
  rendered cell.
