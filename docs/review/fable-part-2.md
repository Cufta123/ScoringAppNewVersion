# Review part 2: history, undo and the stored log

Reviewed on 2026-11-10 by Claude Fable 5.2, at commit `a4a947c` (branch
`main`), on top of the uncommitted Part 1 changes. Brief:
`docs/fable-review.md`, Part 2. Nothing is committed: the changes are in the
working tree.

## 1. Verdict

**With the fixes below, this part is safe to use at a regatta. Without F1
it was not.** Undoing a result change from the history could silently move
boats between the heats of the next round, or between Gold and Silver, after
those lists were made. That is fixed: such an undo is now refused, in words.

The rest of the history holds up well. Going back to a point, undo of an
undo, restore from a backup file, the start-up conversion and the automatic
backups all did what they promise in every case I tried, including 200
random race-office sessions.

I found seven problems. Six are fixed. One is open (F7); it is small and
only matters for events made with the old app.

| #   | Severity | What                                                                             | Status |
| --- | -------- | -------------------------------------------------------------------------------- | ------ |
| F1  | critical | Undo from the history re-drew the next round's heats and re-split Gold / Silver  | fixed  |
| F2  | major    | "Go back to here" took a boat's corrected sail number back inside the event only | fixed  |
| F3  | major    | An undo reported success and changed nothing                                     | fixed  |
| F4  | major    | One old event that cannot be read blocked every edit of its sailors              | fixed  |
| F5  | minor    | A failed restore of an old backup file left the event half restored              | fixed  |
| F6  | minor    | After restoring an old backup file the stored tables were not the rules' results | fixed  |
| F7  | minor    | The same after going back to a point before the move to the new scoring          | fixed  |

F3, F5, F6 and F7 can only happen with events or backup files from before
the switch to regatta-core. F1, F2 and F4 can happen at any regatta.

### Three behaviour changes to know about

1. **An undo from the history can now be refused with a new message** (F1):
   "Cannot undo: the heats of a later round, or the final fleets, were made
   from the results as this change left them…". The race officer corrects
   the result on the leaderboard instead. The heats and fleets stay.
2. **Undoing an entry that is no longer in effect is refused** (F3), with
   "This change is no longer in effect, so there is nothing to undo."
   Before, it said it had worked.
3. **Restoring or importing a version 2 backup file now also writes the
   tables from the converted log** (F6), as the start-up conversion does.
   `AGENTS.md` §5 still says the restore only "writes the tables back and
   converts them". I did not edit `AGENTS.md`; please update that sentence
   if you keep the fix.

## 2. Findings

### F1. Undo from the history re-drew heats and final fleets

- **Severity:** critical.
- **Location:** `src/main/functions/logHistory.ts:86` (`undoActionOnLog`).
- **Situation:** The race office corrects a result in round 1 on the
  leaderboard. Round 2 is then built and its heat lists are published. Later
  somebody undoes that correction from the history dialog. The same happens
  with the Final Series: a protest decision in qualifying, then Start Final
  Series, then undo of the decision.
- **Expected:** Heats and fleets that are made stay as made. That is how the
  app treats every other late change: a leaderboard correction saved after
  the round was built does not re-draw it, and the scoring page refuses to
  undo a race the next round was built from. `shared/history/revert.ts`
  states the intent: only result changes are undone here, "because nothing
  else is built on a single result".
- **Actual:** The undo succeeded. Two boats swapped between Heat A2 and
  Heat B2. In the Final Series case one boat moved from Silver to Gold and
  another from Gold to Silver. Nothing told the user. The cause: the log
  stores `roundCreated` and `finalSeriesStarted` without the heats, so
  replay works them out again from whatever results come before them. The
  undo took an earlier decision out, so replay drew them again.
- **Test:** `changeJournal.integration.test.ts`: "never re-draws the next
  round: a correction the round was built on is not undone from here" and
  "never re-splits the final fleets: a decision the split was made on is not
  undone from here". Both failed before the fix.
- **Status:** fixed. `applyLog` in `logHistory.ts` now compares every heat
  and fleet before and after the undo. If any boat would move, the undo is
  refused and nothing changes. An undo that leaves the heats alone (for
  example a protest decision in a qualifying race, SHRS 3.1(5)) still works.
  The chaos test now checks this after every undo from the history.

This is a refusal, not a rule decision. If you would rather have the undo
go through and keep the heats, that needs the heats stored in the decision,
which is a larger change.

### F2. "Go back to here" took a boat's corrected sail number back, inside the event only

- **Severity:** major.
- **Location:** `src/main/functions/logHistory.ts:151`
  (`restoreLogToAction`).
- **Situation:** A boat's sail number is mistyped at entry (CRO 100) and
  corrected in the sailor dialog (CRO 7). Later the race officer goes back
  to an entry in the history from before the correction, for any reason.
- **Expected:** Sailor and boat details are not part of an event's history
  and are never taken back (`restoreToHistoryPoint.ts`, `AGENTS.md` §10).
  The event keeps the boat as CRO 7.
- **Actual:** The boat edit is a `boatChanged` decision in the log but
  writes no journal row, so it is invisible in the history. Going back
  dropped it. The screens still showed CRO 7 (they read the `Boats` table),
  but the event's log said CRO 100 again. The library orders seeding and
  SHRS ties by the log's letters and number (SHRS 3, 3.1(iv), 5.3, parity
  R6), so a tie on a fleet boundary could be split the wrong way. Entering
  another boat as CRO 100 was refused although no boat on screen had that
  number.
- **Test:** `restoreToHistoryPoint.integration.test.ts`: "a boat's
  corrected sail number is not taken back: the event keeps the boat as the
  app has her". Failed before the fix.
- **Status:** fixed. After going back, `restoreLogToAction` adds a
  `boatChanged` for every boat whose letters, number or name differ from
  the app's records (`boatsAsOnFile`). "Undo going back" still returns the
  exact earlier log.

### F3. An undo reported success and changed nothing

- **Severity:** major.
- **Location:** `src/main/functions/revertHistoryAction.ts:115`.
- **Situation:** An event from the old app is moved to the new scoring. The
  race officer makes a correction with the new version. Then an older
  change, from before the move, is undone from the history. That undo works
  row by row and converts the tables to a log again. Now the race officer
  undoes the newer correction.
- **Expected:** The newer correction is undone, or the app says why not.
- **Actual:** The app answered "success". The boat was still DSQ. The
  second conversion had withdrawn every earlier decision, so the undo found
  nothing of that action in the log, changed nothing and did not say so.
- **Test:** `changeJournal.integration.test.ts`: "an undo is never a silent
  no-op: a change made after the move to the new scoring is still undone
  once an older change was undone". Failed before the fix.
- **Status:** fixed, in two places. `revertHistoryAction` now uses the log
  only for actions made after the last conversion; older ones are undone
  row by row, as actions from before the move already were. And
  `undoActionOnLog` refuses an action none of whose decisions are in effect,
  instead of reporting success.

### F4. One old event that cannot be read blocked every edit of its sailors

- **Severity:** major (a wrong refusal).
- **Location:** `src/main/ipcHandlers/SailorHandler.ts:163`
  (`updateSailor`).
- **Situation:** An event from an earlier season has records the rules
  cannot read (the existing test case: one boat in both heats of a round).
  Its conversion is stored as "refused". This season one of its sailors is
  entered in a new event and her sail number must be corrected.
- **Expected:** The correction is saved. The old event says on its own
  pages that it cannot be worked out. The checklist asks that a failed
  conversion blocks no other event.
- **Actual:** The edit was refused with "The results of this event cannot
  be worked out, so nothing was changed…". "This event" was the old one,
  which the user was not looking at. The sailor could not be edited at all.
- **Test:** `startupConversion.integration.test.ts`: "an old event the
  rules cannot read does not stop a sailor of it being corrected for another
  event". Failed before the fix.
- **Status:** fixed. `updateSailor` skips an event whose results cannot be
  worked out as they stand, and writes the reason to the error log. A change
  the rules refuse in a working event (two boats with the same letters and
  number) is still refused.

### F5. A failed restore of an old backup file left the event half restored

- **Severity:** minor (it needs a damaged or hand-edited version 2 file),
  but the effect was lost data on screen.
- **Location:** `src/main/functions/eventSnapshot.ts:490`
  (`restoreEventSnapshot`, version 2 branch).
- **Situation:** A version 2 backup file (no log) holds a result the app
  cannot read, for example an unknown code. The user restores it.
- **Expected:** "Nothing was restored", and nothing changes.
- **Actual:** The restore failed with an error, but the tables had already
  been replaced with the file's rows in a first transaction. The conversion
  to a log ran in a second one and failed. The screens showed the backup's
  results; the log still held the old ones; a race scored since was gone
  from the tables. The next write would have put the old results back
  without a word.
- **Test:** `eventSnapshot.log.integration.test.ts`: "a file whose results
  cannot be read restores nothing: the tables stay the event's log". Failed
  before the fix.
- **Status:** fixed. The table write and the conversion are now one
  transaction.

### F6. After restoring an old backup file the tables were not the rules' results

- **Severity:** minor.
- **Location:** `src/main/functions/eventSnapshot.ts:234`
  (`convertWrittenTables`, used by restore and import of version 2 files).
- **Situation:** A version 2 file from the old app stores a result the
  rules score differently (the existing start-up test case: 3 points for a
  boat that finished 2nd). The file is restored or imported.
- **Expected:** As at start-up: the tables are written from the converted
  log, so every screen shows the rules' result.
- **Actual:** The tables kept the old app's rows. Totals and race points on
  the leaderboard were right, because they come from the library. The place
  and code shown in a race cell come from the tables and could be stale
  until the next write to the event. That next write then recorded the
  catch-up as its own change in the history.
- **Test:** `eventSnapshot.log.integration.test.ts`: "an old app's file:
  the tables are written from the rules, like at start-up". Failed before
  the fix.
- **Status:** fixed. Restore and import of a version 2 file now replay the
  converted log and write the tables from it, exactly as
  `startupConversion.ts` does.

### F7. The same after going back to a point before the move to the new scoring

> **Update, 2026-11-11:** fixed on the owner's decision. After a go-back
> or an undo to before the move, the tables are converted to the log and
> then written from it (`libraryWrite.reconvertAndProject`, used in both
> places and for old backup files). The journal records the rewrite as part
> of that action, so "Undo going back" still works. The test below passes;
> a second one covers the undo path ("a result change from before the
> move, undone"). The text below is as written then.

- **Severity:** minor.
- **Location:** `src/main/functions/restoreToHistoryPoint.ts:204`, and the
  same pattern at `revertHistoryAction.ts:177`.
- **Situation:** An old event whose stored results the rules score
  differently is moved to the new scoring; the move rewrites the tables.
  The race officer goes back to an entry from before the move.
- **Expected:** The tables equal what the stored log replays to (the goal
  stated for this part).
- **Actual:** The old app's rows come back and are converted to a log, but
  the tables are not written from that log. Until the next write they
  differ from it (in the test: 3 points stored, 2 in the log). The visible
  effect is the same as F6: a stale place or code in a race cell. Totals
  are right.
- **Test:** `restoreToHistoryPoint.integration.test.ts`: "back to before
  the move to the new scoring: the tables are what the converted log replays
  to", marked `it.failing`.
- **Status:** not fixed. I left it because "go back" promises the rows
  exactly as they were, and writing the rules' results over them changes
  that promise; this is the owner's call. Suggested fix: after
  `reconvertEventLog` in both places, do what the start-up conversion does
  (`replay(loadLog(id))`, then `projectEvent` when it replays). The journal
  then records the rewrite as part of the go-back, so "Undo going back"
  still works.

## 3. Checked and sound

- **An action with decisions and journal rows:** a log-era undo withdraws
  the decisions and the projection rewrites the rows, in one transaction.
  Results, SHRS 3.1(5) rows and standings come back exactly (existing test,
  re-run).
- **Undo of an undo:** exact. The decisions come back as the undo's own.
- **Undo of an old action when a later action touched the same race:**
  refused with the name of the later action, nothing changed. Also refused
  when the race was undone and scored again since.
- **Go back to before the Final split, before a late entry, before the
  heats:** exact, over the existing random sessions. The log restored is
  the log that was in force then; I checked the `withdrawn_by` /
  `action_id` logic of `logAfterAction` against undo chains, earlier
  go-backs and decisions re-added by an undo.
- **Go back to before the conversion action, then "Undo going back":**
  exact both ways; the event still accepts corrections afterwards. New
  test: "back to before the move to the new scoring, and back again".
- **`reconvertEventLog` losing information:** withdrawn decisions stay in
  the table. Protest decisions, the kept place of an RDG/DPI boat, the
  frozen sheet and RDG2 race lists survive the round trip (projection
  writes them, conversion reads them; 1,000-seed round-trip test plus the
  chaos test). What the new log no longer knows is which action made which
  decision; that was F3.
- **A handler that throws halfway:** every write path I read is one
  transaction, so a throw leaves nothing. The observer's `after` runs in
  `finally`, so whatever a call did commit is tagged to that call. Nothing
  is left tagged `PENDING` unless the tagging itself fails (see section 4).
- **Tables equal the replayed log after every step:** added to the chaos
  test (writing the replayed log into the tables must change no row). Holds
  on 200 seeds. The existing check that the tables convert back to the same
  event also holds.
- **`saveLog`:** the stored log is always the new log, order included. I
  walked through removal from the middle, re-ordering and decisions with
  identical text.
- **Start-up conversion:** a second run converts nothing. A failing event
  is rolled back, logged and tried again; the others go on (existing
  tests). The conversion runs after the start-up backup (`main.ts`).
- **Restore of a version 3 file over an event with history:** the old
  decisions are withdrawn, not deleted; the journal keeps its rows; going
  back to before the restore returns the old event (existing test).
- **Restore of a version 2 file over an event with history:** can be gone
  back from. New test: "a restore from it can be gone back from".
- **Version 2 restore and row ids:** `Heats`, `Races`, `Scores` and
  `Boat_Event` use AUTOINCREMENT, so the ids in a file cannot have been
  given to another event since.
- **Import:** all in one transaction; a refused log imports nothing
  (existing tests).
- **Pruning:** only files named `auto-*` are ever deleted.
  `pre-migration-*` and `before-going-back-*` are never touched. When the
  old app is upgraded, the first start runs schema migrations before it
  converts the events, so a `pre-migration-*` copy from before the move
  exists and stays. A database already at the newest schema that still
  holds an unconverted event (a conversion that failed earlier) has only
  the `auto-*` start-up copy, which is pruned like any other.
- **Deleting an event:** deletes its log and its history, and no other
  event's history. It does delete the `ChangeActions` rows of other
  events' actions that wrote decisions but no table rows (a boat edit, a
  conversion that changed no row). Nothing reads those rows, so nothing
  breaks.

## 4. Not checked

- **The history dialog in the renderer** (`EventHistoryDialog`, what it
  offers and how it words a refusal). It is not in this part's file list.
  The two new refusal messages reach it through the normal error path.
- **A failure of the tagging step itself** (`tagChanges` throwing, for
  example on a full disk). Decisions would stay tagged `PENDING` and the
  next action would take them as its own. I reasoned about it and wrote no
  test. It needs a database failure at one exact moment.
- **Save backup file on an event that was never converted.** The export
  converts the event and then waits for the save dialog. Another action
  finishing during that wait would be recorded as the one that converted
  the event. It needs a start-up conversion that failed and then succeeds;
  I did not test it.
- **`eventToLog` line by line.** I read it and relied on the round-trip
  and chaos tests for its correctness. I did not look for new old-app table
  shapes it might misread.
- **The real `better-sqlite3` engine and the e2e tests.** Every test here
  runs on `node:sqlite`, as the existing ones do. I changed no renderer
  code, so I did not run Playwright.
- **The export logo.** A restore from a file replaces it, and it is not in
  the journal, so going back does not return the old logo. It is a picture,
  not a result; I did not treat it as a finding.

## 5. What changed in the working tree

Code (four files, all small):

- `src/main/functions/logHistory.ts`: F1, F2, and the "no longer in
  effect" refusal of F3.
- `src/main/functions/revertHistoryAction.ts`: F3.
- `src/main/functions/eventSnapshot.ts`: F5, F6.
- `src/main/ipcHandlers/SailorHandler.ts`: F4.

Tests (extended, no new files): `changeJournal.integration`,
`restoreToHistoryPoint.integration`, `eventSnapshot.log.integration`,
`startupConversion.integration`, `chaos.integration` (two new invariants).

Run after the changes: the 31 test files that touch history, backups,
conversion, sailors and handlers (531 tests) pass; the chaos test passes on
200 seeds; `npm run typecheck` is clean; ESLint is clean on the changed
files. I did not run the whole unit suite or the e2e tests.

## 6. Added on 2026-11-11: decisions left without their action

Not checked in the first pass, found afterwards and fixed.

- **Situation 1.** The app stops (a crash, the power) after a write is
  stored and before the call is given its entry in the history. The stored
  decisions stayed marked "unfinished". The first call after the next
  start, even a read, claimed them as its own.
- **Situation 2.** "Save backup file…" on an event not yet moved to the new
  scoring converts it first and then waits on its dialog. Any call that
  finished meanwhile claimed those decisions.
- **Why it matters:** an undo or a go-back of the wrong entry would have
  taken those decisions back too.
- **Fix:** each call marks its own decisions (`decisionStore.pendingMark`,
  kept across what the call waits on) and claims only those. At start-up a
  write left unfinished becomes an entry of its own, "Change saved just
  before the app last stopped" (`changeJournal.settleUnfinishedCalls`).
- **Tests:** `changeJournal.integration.test.ts`, "the decisions of a call
  belong to that call", three cases.
