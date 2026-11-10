# Critical-code review brief (for Claude Fable 5.2)

## How to run this (for Antonio)

Run **one part per session**, in a fresh session, in this order. Each part
needs only its own files, so a fresh start keeps the context and the cost
small.

```
cd ~/Documents/GitHub/ScoringApp-main
claude --model claude-fable-5-2
> Read docs/fable-review.md. Do Part 1.
```

- Part 1: the regatta-core library (the rules). Most important.
- Part 2: history (undo, "go back to here", backups, conversion).
- Part 3: the leaderboard screen.

Use effort `high`. Do not use `max`, which costs much more and rarely finds more.
Use `xhigh` only for Part 1, and only if Part 1 at `high` found real bugs and
you want a second, deeper pass.

Each session writes its report to `docs/review/fable-part-N.md`. Give that
file to a cheaper model (Opus or Sonnet) for any follow-up work: bigger fixes,
commits, re-running the tests. Fable's job is to find what is wrong.

---

## Common to all parts (for the reviewer)

### What this is

ScoringApp is an Electron app that scores radio-sailing regattas under the
Simple Heat Racing System (SHRS 2026-1) and the Racing Rules of Sailing
2025–2028 (RRS, Appendix A). It is used in a live race office. A wrong
score, a wrong Gold/Silver split, or a lost result is published to sailors
and is very hard to take back. That is why this review exists.

Architecture, in short:

- `packages/regatta-core` is a pure TypeScript library. It owns every rule.
  An event is a **decision log** (entries, heats, race sheets, protest
  decisions, the Final split, and so on). `replay(log)` gives the event
  state, or refuses, in words, a decision the rules do not allow. Standings,
  score explanations and the correction rule are functions of that state.
- The app stores the log in SQLite (`Decisions` table) and **projects** the
  replayed state into ordinary tables (`projectEvent.ts`) that the screens
  read. The app should decide nothing about the rules itself.
- The renderer is React with TanStack Query and typed IPC.

### Sources of truth for rule questions

1. `docs/SHRS-2026-1.md`: a transcription of the SHRS PDF. The PDF
   (`~/Downloads/SHRS2026-1.pdf`) wins only where the two disagree; do not
   open it unless you suspect the transcription.
2. RRS 2025–2028 Appendix A (A2, A4, A5, A6, A9, A10 matter most), from your
   own knowledge. Say so when you rely on it.
3. `packages/regatta-core/docs/parity/README.md`: the R-decisions R1–R13. The
   owner has settled these. **Do not reopen them.** If you believe one
   contradicts the rule text, report it as a finding and do not change the
   code.

### What counts as a finding

A finding is a concrete input that gives a wrong result: a wrong score,
place, split, tie order, refusal or acceptance, lost or changed data,
or a crash. **It is confirmed only by a test that fails.** For each suspected
bug:

1. Write the smallest test that shows it. Put it next to the existing tests
   for that file.
2. Run only that test file.
3. If it passes, the suspicion was wrong. Delete the test, or keep it if it
   covers a case no other test covers, and move on.
4. If it fails, it is a finding. Fix it **only** if the fix is small, local,
   and you are sure of the rule. Then run that file's tests plus the tests of
   the module you changed. Otherwise leave the test in place and marked
   `it.failing(...)`, and describe the fix in the report.

These do **not** count, so do not spend effort on them: style, naming,
refactoring, comments, docs, performance that breaks nothing, type
tightening, "could be cleaner", and tests for cases that already work.

### Already done: do not redo

- 2,463 unit tests and 45 Playwright e2e tests pass. Typecheck and lint are
  clean. Do not run the whole suite to "see the state".
- The library was checked line by line against the app's old scoring logic.
  The comparisons are in `packages/regatta-core/docs/parity/*.md`. Read
  `parity/README.md` only. Open the others only when a question leads there.
- Random-event generators already exist; use them instead of writing new
  ones:
  - `packages/regatta-core/test/helpers/randomEvent.ts`: seeded random
    events, built decision by decision through `replay`.
  - `src/__tests__/chaos.integration.test.ts`: random race-office sequences
    through the real IPC handlers on real SQLite.

  Read what they already check before you add an invariant.

### How to work cheaply

- Read the files listed for your part, in the order given. Open another file
  only when a call path leads you there.
- To see what is already tested, list the test names
  (`grep -n "it(\|test(\|describe(" <file>`). Do not read whole test files
  unless you are about to extend one.
- Run single test files:
  `npx jest --config jest.unit.config.ts <path>` from the repo root. This
  works for the library tests too.
- Do not start subagents. Do the reading yourself: the files are small enough.
- Stop when you have worked through your part's checklist. A clean result for
  an area is a valid result. Say "checked, sound" and move on. Do not invent
  findings.

### Hard limits

- Never touch the owner's real database:
  `.erb/dll/public/Database/data/` and its `backups/`. Tests make their own
  databases.
- No `git commit`, no `git push`, no `npm install`, no dependency changes.
- Do not edit the R-decision table or the parity docs. Write only to your
  report, to test files, and to the code a small fix needs.

### The report: `docs/review/fable-part-N.md`

Write for a reader who has not seen your tool calls or the files. Put the
verdict in the first lines. Use plain, short sentences.

1. **Verdict.** One paragraph: is this part safe to use at a regatta, and if
   not, what must change first?
2. **Findings**, most severe first. For each one, give:
   - **Severity:**
     - _critical_: a wrong published result or lost data;
     - _major_: a wrong result in a rare but legal situation, or a wrong
       refusal;
     - _minor_: a confusing message, or a wrong result only in an illegal
       situation.
   - **Location:** `file:line`.
   - **Situation:** in race-office words, e.g. "two boats tied after 7
     races, both with one DNC".
   - **Expected:** the result, with the rule it comes from (SHRS or RRS
     number).
   - **Actual:** what the code gives.
   - **Test:** the test name and file.
   - **Status:** fixed, or not fixed with the suggested fix.
3. **Checked and sound.** One line per checklist item you verified, so nobody
   checks it again.
4. **Not checked.** What you skipped, and why.

---

## Part 1: regatta-core, the rules

Everything else depends on this part. Source: `packages/regatta-core/src`,
about 4,700 lines. Read in this order:

1. `types.ts`, `index.ts`: the decision and state shapes, and the public
   API.
2. `event/replay.ts` (800 lines): how each decision changes the state,
   and what is refused.
3. `rules/points.ts`, `rules/discards.ts`, `rules/ranking.ts`,
   `rules/heats.ts`, `rules/fleets.ts`, `rules/seeding.ts`.
4. `standings/series.ts`, `standings/qualifying.ts`, `standings/ties.ts`,
   `standings/final.ts`.
5. `rules/correction.ts`: a corrected race sheet from the leaderboard.
6. `event/undo.ts`, `event/status.ts`, `event/score.ts`,
   `event/nextStep.ts`, `event/renameBoats.ts`, `results.ts`.
7. `explain.ts`: only to check that the explanation matches the standings.

Skip `cli.ts` and `scripts/`.

Checklist: compare each item with the rule text, not with the code's
comments.

- **Points per race:** finishing places; every no-place code; the points for
  boats that did not finish, start or come, and the heat size they count
  against; ZFP / SCP / T1 penalties; DPI.
- **Moving places up:** A6.1, a gap closed when a boat is missing from a
  place, and A6.2, where an RDG or DPI boat keeps her place.
- **Redress:** RDG1, RDG2 and RDG3 (A9). What the average includes. A boat
  with nothing to average (R9). Redress for a race in which she had no heat
  (R12).
- **Discards:** how many are excluded after N races (the discard profile),
  which scores are chosen, and a change of profile (R11). Check the rule on
  which results cannot be excluded.
- **Qualifying ties (SHRS 5.7):** two-way ties, three-way ties and circular
  ties (R13). "Races in which the tied boats competed in the same heat"
  (R8). The final fallback to the last race.
- **Splitting into final fleets (SHRS 4.1, 4.2):**
  - an uneven number of boats;
  - a tie on a fleet boundary (R6);
  - a split refused while a round is built but not sailed (R7);
  - no entry after the split (R1).
- **Final standings:** every boat of a higher fleet ranks above every boat
  of a lower one. Check ties inside a fleet, a fleet that has not raced
  (R10), and how qualifying points carry over, if they do.
- **Heats and seeding:** how heats are made for the next round from the
  standings, the number of heats (R4), late entries (R3) and removing a boat
  (R2).
- **Replay:** the same log always gives the same state, and the order of
  decisions inside one race does not change the result. Every refusal is a
  real rule. No illegal log is accepted.
- **Undo inside the library:** withdrawing an action and then withdrawing
  that withdrawal gives back exactly the earlier state.
- **Corrections:** a corrected race gives the same scores as entering that
  sheet from scratch.
- **Explanations:** the total `explainScore` describes always equals the
  standing's total.

Use `randomEvent.ts` for invariants that must hold for every event, and use
hand-written cases for the rule edge cases above. A good invariant test runs
a few hundred seeds in a few seconds.

---

## Part 2: history, undo and the stored log

The goal: no sequence of race-office actions, undos, "go back to here",
backup restores and app restarts may lose a result, bring back a wrong one,
or leave the tables different from what the log replays to.

There are two undo mechanisms, and the risk is in how they meet:

- If the action wrote decisions, the undo works on the **decision log**
  (`logHistory.ts`): it withdraws the action's decisions and replays.
- Otherwise it **reverts journal rows** (`revertHistoryAction.ts`,
  `restoreToHistoryPoint.ts`). The journal is the `ChangeLog` table, which
  SQLite triggers write. After the revert the log is converted again from the
  tables (`reconvertEventLog`).

Read in this order:

1. `src/main/functions/libraryWrite.ts`: the write path.
2. `src/main/functions/decisionStore.ts`: the log in SQLite. Look at the
   `PENDING` = -1 tagging, `saveLog`, `replaceLog` and `reconvertEventLog`.
3. `src/main/ipcHandlers/handle.ts` (its call observer) and
   `journalObserver` in `changeJournal.ts` (set in `src/main/main.ts`): how
   one IPC call becomes one action. Check transactions, tagging, and what
   happens when a handler throws.
4. `src/main/functions/changeJournal.ts` and `src/main/database/journal.ts`.
5. `src/main/functions/logHistory.ts`, `revertHistoryAction.ts`,
   `restoreToHistoryPoint.ts`, and `src/shared/history/{revert,restore}.ts`.
6. `src/main/functions/projectEvent.ts`: it writes only the rows that
   change, so the journal records real changes.
7. `src/main/functions/startupConversion.ts` and `eventLog.ts`.
   `eventLog.ts` converts the old tables to a log and is 750 lines. Read
   `eventToLog` only as far as a question needs.
8. `src/main/functions/eventSnapshot.ts`: backup file export, restore and
   import. Include old files of schemaVersion 2.
9. `src/main/database/backup.ts`: the automatic copies and their pruning.

Checklist:

- An action that wrote **both** decisions and journal rows, such as a boat
  edit together with a rescore. Does undo bring back both halves?
- Undo of an undo, and undo of an old action when later actions touched the
  same race (`laterActionOn`). Is a wrong undo refused, rather than done
  partly?
- "Go back to here" to a point before the conversion action ("Moved to the
  new scoring"), before the Final split, or before a late entry.
- `reconvertEventLog` after a journal revert. Can it lose information that
  only the log held, such as withdrawn decisions, protest decisions or the
  kept place of an RDG/DPI boat?
- A handler that throws halfway. Is anything left tagged `PENDING`, or
  written but not tagged? Does the next action then swallow those
  decisions?
- After every step, the tables must equal `projectEvent(replay(log))`, and
  `eventToLog(tables)` must replay to the same standings. Check what the
  chaos test asserts. Extend that test rather than writing a new one.
- Restart: startup conversion runs twice, and an event's conversion fails.
  Nothing may be converted twice, and no other event may be blocked.
- Backup restore and import over an event that already has history. What
  happens to the old log and journal? Can the restored state be undone?
- Pruning: a `pre-migration-*` copy is never deleted. Pruning can never
  delete the only copy taken before a destructive action.

Relevant existing tests (list their names first):

- `chaos.integration`, `changeJournal.integration` and
  `restoreToHistoryPoint.integration`;
- `HeatRaceHandler.undoAndGuards.integration` and `historyRevert`;
- `projectEvent.roundtrip`, `startupConversion.integration` and
  `eventSnapshot.log.integration`;
- `backup` and `schema.migrations`.

---

## Part 3: the leaderboard screen

The goal: the screen shows exactly what the library computed, and an edit
saves exactly what the screen showed. The renderer must not compute a rule
of its own that could disagree with the library.

Read in this order:

1. The main-process side:
   - `src/main/functions/libraryStandings.ts`: the rows the screen
     receives;
   - `src/main/functions/libraryCorrection.ts`: the save path for an
     edited race;
   - `src/main/ipcHandlers/StandingsHandler.ts`.
2. The data flow:
   - `src/renderer/api/{queries,writes,queryKeys}.ts`;
   - `src/renderer/hooks/{useLeaderboard,useLeaderboardStandings}.ts`;
   - `src/renderer/utils/{leaderboardUtils,leaderboardStandings}.ts`.
3. Editing:
   - `src/renderer/hooks/{useLeaderboardEdit,useLeaderboardEditSession}.ts`;
   - `src/renderer/utils/{leaderboardEdit,leaderboardSave,raceCellInput}.ts`;
   - `components/leaderboard/{ScoreCell,Rdg2Picker,editValidity}.tsx`.
4. Display:
   - `pages/LeaderboardPage/LeaderboardPage.tsx`;
   - `components/leaderboard/{QualifyingTable,FinalFleetTable,TablePieces,ScoreExplanationDialog,ConversionNotice,LeaderboardToolbar}.tsx`;
   - the compare feature: `hooks/useLeaderboardCompare.ts` and
     `utils/compareUtils.ts`.
5. Last, and only to check that they use the same rows as the screen and do
   not recompute anything: `src/renderer/exports/{resultsModel,resultsText}.ts`.

Skip `App.css`.

Checklist:

- **Computation in the renderer:** list every place where the renderer
  computes something about scores. These include `grossPointValues`,
  `processLeaderboardEntry`, `stripExclusionParens`, `currentPoints`, the
  re-ranking in `applyRaceEdit`, `buildStandings` and `compareUtils`. For
  each, can its result differ from the library's for some event? A
  difference is a finding.
- **The edit preview:** the edit preview of a race must equal what is stored
  after Save and after a reload. Look at RDG/DPI kept places, codes, ties at
  the finish, and a boat moved up under A6.1. The test
  `leaderboardEdit.wysiwyg.integration` exists; extend it.
- **Cell input:** a place from 1 to the boats that sailed, points with a
  decimal comma, and every code. An invalid value must never reach Save.
- **Stale screens:** after any write, undo from the history dialog, restore
  or startup conversion, the leaderboard reads again (query invalidation).
  An edit session opened on old data must not overwrite newer data.
- **Order and grouping:**
  - shared places shown as shared;
  - final fleets in fleet order;
  - discards in parentheses on exactly the excluded races;
  - a fleet that has not raced (R10);
  - an event in progress (a round built but not sailed).
- **The explanation dialog** matches the row it was opened from.
- **The conversion notice** shows until it is confirmed, and confirming it
  changes nothing else.

Relevant existing tests:

- the `LeaderboardPage`, `QualifyingTable`, `ScoreCell` and `useLeaderboard`
  tests;
- `leaderboard*`, `ScoreExplanationDialog`, `ConversionNotice` and
  `compareUtils`;
- the e2e specs `e2e/leaderboard-edit*.spec.ts` and
  `e2e/full-event-rules.spec.ts`.

The e2e tests need `npm run build` first. Run them once at the end, and only
if you changed renderer code.
