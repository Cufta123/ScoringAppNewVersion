# Review part 5: the running bug hunt

Started on 2026-12-27 by Claude Opus 5.6, on branch `fix/bug-hunt-dec-2026`.
The rule books are the source of truth: SHRS 2026-1 (the PDF) and RRS
2025-2028. One bug, one commit; the newest entry is last. Each entry says what
went wrong for the race officer, why it was wrong, and which test fails
without the fix.

## B1. A boat that came back after a WTH was put in the lowest fleet

- **Severity:** major (wrong fleet), rare.
- **Rule:** SHRS 4.2, "boats withdrawn from the event at the time of division
  will be placed in the lowest heat".
- **What happened:** one WTH in any qualifying race was enough. A boat that
  withdrew in race 2, came back in race 3 and won still went to the bottom of
  the split.
- **Now:** she is withdrawn from her WTH until she is on the water again. DNC
  or redress after the WTH does not bring her back.
- **Where:** `regatta-core/src/standings/qualifying.ts` (`hasWithdrawn`).
- **Test:** `test/ported/final-fleet-plan.test.ts`.

## B2. Excel: an event name that starts with a year lost it in the page footer

- **Severity:** minor (a wrong name on every printed page).
- **What happened:** "2026 Europeans" printed as "Europeans" at the bottom of
  every page of the Excel exports. Excel's footer code for the font size is
  `&8`; followed by the name it became `&82026`, a font size of 82026.
- **Checked:** the workbook printed to PDF with LibreOffice, before and after.
- **Where:** `src/renderer/exports/excelShared.ts` (`footerText`).
- **Test:** `exportDocuments.test.ts`.

## B3. Excel: a title with an apostrophe, or "History", gave no file or a damaged one

- **Severity:** major for whoever types such a title.
- **What happened:** the typed title is also the sheet's name. "Kup '26'" and
  "History" ended in an error and no file; "Women's Cup" gave a workbook whose
  print setup cannot be read (ExcelJS writes the apostrophe unescaped).
- **Now:** the title in the document stays as typed; only in the sheet's name
  the apostrophe becomes a typographic one.
- **Where:** `src/renderer/exports/excelShared.ts` (`sheetName`).
- **Test:** `exportDocuments.test.ts` (opens the workbook again).

## B4. A qualifying result could not be corrected once the Final Series had started

- **Severity:** major (a wrong overall result with no way to put it right).
- **Rule:** SHRS 5.4, the overall score includes the qualifying races; RRS 63
  and A6, a protest or redress decision changes the race it is about, whenever
  it is decided. SHRS 4.1 fixes only the fleets.
- **What happened:** a protest about the last qualifying race is often heard
  after the split. The leaderboard's Edit Results then edited only the final
  races (and nothing before the first of them), while Undo refused the change
  with "Correct the result on the leaderboard instead". regatta-core and the
  main process always allowed the correction; the screen had no way to it.
- **Now:** once the Final Series has started the toolbar has Edit Final and
  Edit Qualifying. Edit Qualifying shows the qualifying table alone and says
  that no boat moves to another fleet.
- **Where:** `useLeaderboardEdit.ts`, `useLeaderboardEditSession.ts`,
  `useLeaderboard.ts`, `LeaderboardToolbar.tsx`, `LeaderboardPage.tsx`; the
  help text.
- **Test:** `leaderboardEdit.wysiwyg.integration.test.jsx` (random corrections
  after the split: what is shown is what is saved, the fleets stay),
  `LeaderboardToolbar.test.jsx`, `LeaderboardPage.test.jsx`, and the real app in
  `e2e/full-event-rules.spec.ts`.

## B5. Restoring a backup file could give two events the same name

- **Severity:** minor (two events nobody can tell apart in the list; a page
  opened by the name in its address opens the first one).
- **What happened:** the event form, bringing a deleted event back, going back
  in the history and importing a file all keep event names different. Restore
  from file wrote the file's name without looking: "Kup" renamed to "Kup 2025",
  a new "Kup" made, the old backup restored, and there were two "Kup".
- **Now:** it comes back as "Kup (restored)", as when going back. Checked for
  both kinds of backup file.
- **Where:** `src/main/functions/eventSnapshot.ts` (`restoreEventSnapshot`).
- **Test:** `eventSnapshot.log.integration.test.ts`.

## B6. A boat dragged down the finish order landed one place too low

- **Severity:** major (a wrong finishing place that looks right on the way).
- **What happened:** while a boat is dragged, a line shows where she will go.
  Dragging up was right; dragging down put her one row below the line, because
  the rows move up once she is lifted out. Dropped where she already stood, she
  changed places with the boat behind. Dropped below the last row, nothing
  happened.
- **Now:** she goes where the line is. The upper half of a row is the gap above
  it, the lower half the gap below, and the space under the list is the last
  place.
- **Where:** `src/renderer/components/scoring/FinishOrderList.tsx`.
- **Test:** `ScoringInputComponent.test.jsx`; with a real mouse in the real app
  in `e2e/scoring.spec.ts`.

## B7. "07" typed at the finish was an unknown sail number

- **Severity:** major for a fleet with single-digit numbers (the finish is
  typed as the sails are read out).
- **What happened:** a single-digit number is worn with a 0 in front (07). The
  entry form takes "07" and stores 7; typing "07" in the finish order then said
  "Not in Heat A1: 07". "CRO 07" the same.
- **Checked:** the 0 in front is in the older texts of RRS Appendix E8 for radio
  sailing. The 2025-2028 text of E8 was not found, but the boats wear it either
  way, and the entry form already reads it so (F2).
- **Now:** the finish order, and the main process, read 07 as 7.
- **Where:** `src/shared/boatKeys.ts` (`normalizeEntryKey`).
- **Test:** `sailInput.test.ts`.

## B8. "CRO 12" typed as the sail number became the boat "CRO CRO 12"

- **Severity:** major (the same boat twice in one event, or a second record of
  a boat already on file).
- **What happened:** the CSV import refuses national letters in the sail
  number; the add form and the edit dialog took them. Beside an entered CRO 12
  a second "CRO 12" could be added, because to the app she was another boat.
- **Now:** with Croatia picked, "CRO 12" is read as 12, and the check for a boat
  already entered works. With another country picked the form asks which of the
  two is right. The main process checks the same.
- **Where:** `src/shared/boatKeys.ts` (`typedSail`), `SailorForm.tsx`,
  `SailorEditDialog.tsx`, `SailorHandler.ts`. Boats already stored with letters
  are left as they are until they are edited.
- **Test:** `SailorForm.test.jsx`, `SailorList.edit.test.jsx`,
  `sailorEntry.integration.test.ts`.

## B9. A backup cut short by a full disk took the last free space

- **Severity:** critical (results can no longer be saved) on a nearly full
  disk.
- **What happened:** the automatic copy is made every few minutes. When the disk
  filled up half way through one, SQLite reported the error but left its half
  file and journal behind. They took every free byte, so the app could not save
  the next race either, although there had been room before the copy. The half
  file also looked like the newest good backup. Seen on a real 4 MB disk image.
- **Now:** a copy is written as `….db.unfinished` and renamed when complete;
  after a failure it is removed, and one left by a power cut is removed before
  the next copy. On the same disk image the free space is back after the error.
- **Where:** `src/main/database/backup.ts` (`writeBackup`), so also the copies
  before a migration and before going back in the history.
- **Test:** `backup.test.ts`.

## B10. "This cannot be undone" on steps that can be undone

- **Severity:** minor for the results, major for the person: someone who has
  just made a wrong step is told there is no way back.
- **What happened:** Start Final Series and Undo round said "cannot be undone",
  and undoing a race said the scores are deleted "permanently". All three are in
  Undo / History and can be taken back or brought back.
- **Now:** each question says where to take it back. Only "Delete for good" of a
  deleted event still says it cannot be undone, because there it is true.
- **Where:** `HeatComponent.tsx`, `useRoundActions.ts`.
- **Test:** `HeatRacePage.roundActions.test.jsx`,
  `HeatComponent.startFinalSeries.integration.test.jsx`.

## B11. "Reload the page" in an app that has no Reload

- **Severity:** minor (advice nobody can follow, given just when something is
  wrong).
- **What happened:** eight messages told the person to reload the page. The
  installed app has no Reload in its menu, and opening the screen again does not
  read the data again.
- **Now:** they say "Close the app and open it again".
- **Where:** `explainError.ts`, `HeatHandler.ts`, `EventHandler.ts`,
  `SailorHandler.ts`, `heatQueries.ts`, `libraryEvent.ts`,
  `useLeaderboardStandings.ts`, `HeatComponent.tsx`.
- **Test:** `explainError.test.ts` (also looks through the source for the old
  advice).

## B12. The history showed a changed setting as stored JSON

- **Severity:** minor (nothing wrong in the results; the history could not be
  read).
- **What happened:** changing the discards of an event was written as
  `{"firstDiscardAt":4,…} → {"firstDiscardAt":3,…}` in Undo / History, and the
  other settings by their internal names (`confirm-allow-oversize`).
- **Now:** in the words of the event form: "Discards (final): standard → one
  more after 3, 6 races". The same rule stored in another spelling is not
  shown as a change. Dates are written dd.mm.yyyy.
- **Where:** `src/shared/history/describe.ts`.
- **Test:** `historyDescribe.test.ts`.

## B13. Codes given by mistake and cleared left two boats swapped

- **Severity:** major (a wrong finishing order that nobody typed).
- **Rule:** RRS A4 / SHRS 5.2: a boat scores the place she finished in.
- **What happened:** order 1 2 3 4 5; DNF picked by mistake for 3 and then for
  4, and both cleared, 3 first: the order came back as 1 2 **4 3** 5. The screen
  remembered each boat's row number at the moment she got the code, and by then
  the first one had already left the list. Removing or moving another boat in
  between also put her back in the wrong place, or last.
- **Now:** the entry remembers the order the boats crossed the line, with the
  boats that have a code still in their slot. A cleared boat goes back between
  the same boats.
- **Where:** `src/renderer/utils/finishEntry.ts` (`line`, replaces `stoodAt`).
- **Test:** `finishEntry.test.ts`.

## B14. The CSV import counted Excel's empty rows as sailors

- **Severity:** minor (wrong counts, and errors pointing at the wrong line).
- **What happened:** Excel saves empty rows of a sheet as ",,,,". They were
  counted in "Import 23 sailors" and then reported as "invalid rows skipped",
  as if somebody had been left out. After an empty line the "Line n of the
  file" in an error pointed above the real row.
- **Now:** rows with nothing in them are left out before counting, a file with
  only such rows says it has no sailors, and the line numbers are those of the
  file.
- **Where:** `src/renderer/utils/sailorCsv.ts` (`filledRows`, `dataLines`),
  `SailorImport.tsx`.
- **Test:** `SailorImport.test.tsx`.

## B15. A sailor left out of the import was only a number

- **Severity:** major (a boat missing from the event; found out at the start).
- **What happened:** a row with no country or no sail number was counted in
  "Import 24 sailors" and afterwards reported as "1 invalid row skipped",
  without saying who. Nobody could tell which of 24 boats was not entered.
- **Now:** the preview, before anything is imported, lists each such row with
  its line, who it is and what is missing ("Line 3: Iva Barić 8 — no country"),
  and the button counts only the sailors that will be entered. A file with no
  usable row is refused with the same list.
- **Where:** `src/renderer/utils/sailorCsv.ts` (`missingInRow`),
  `SailorImport.tsx`.
- **Test:** `SailorImport.test.tsx`.

## B16. The same boat twice in the CSV: the second sailor disappeared

- **Severity:** major (a sailor missing from the event).
- **What happened:** a mistyped sail number gave two rows "CRO 7" with two
  different sailors. The first was entered and the second only counted in
  "1 left out", after the import and without a name; the preview did not see it,
  because the boat was not on file yet.
- **Now:** the file is refused with the line, the boat and both sailors
  ("CRO 7 is Eva C, but on line 2 she is Ana A"). "07" and "7" are the same
  boat, and the same sailor twice is still entered once.
- **Where:** `src/renderer/utils/sailorCsv.ts` (`repeatedBoats`),
  `SailorImport.tsx`.
- **Test:** `SailorImport.test.tsx`.

## Check: the scoring oracle on 250 events (no bug in the app)

`scoringOracle.integration.test.ts` with `ORACLE_SEEDS=250` (40 by default)
failed for four events. The app was right: at a fleet boundary the test ordered
boats on one place by sail number only, without the national letters first
(parity R6). Test corrected; 250 of 250 agree.

## B17. "Leads by 2.200000000000001 pts"

- **Severity:** minor (the comparison of two boats; the standings are right).
- **What happened:** with a ZFP / SCP or an averaged redress the totals have
  tenths, and the compare panel subtracted them without rounding.
- **Now:** 2.2 pts, through the library's own `exactPoints`.
- **Where:** `src/renderer/components/leaderboard/ComparePanel.tsx`.
- **Test:** `ComparePanel.steps.test.tsx`.

## B18. Singapore, Trinidad & Tobago, Kosovo and three more could not be entered with their sail letters

- **Severity:** medium for a boat of these nations: she could not be entered
  under the letters on her sail, by the form or by an import.
- **Rule:** RRS G1.1 and the National Sail Letters table of Appendix G
  (2025-2028).
- **What happened:** the list was the old IOC one. It had SIN and TRI, where
  the table has SGP and TTO, and did not have KOS (Kosovo), IVB (British
  Virgin Islands), TAH (Tahiti) and AHO (Netherlands Antilles). An import with
  "SGP" was refused as an unknown code.
- **Now:** all 138 letters of the table are in the list; nations the table
  does not have keep their IOC code. An entry saved earlier as SIN or TRI
  keeps its flag, and an import with those is told to use SGP / TTO.
- **Not changed:** entries already saved as SIN or TRI are not rewritten.
- **Where:** `src/renderer/constants/iocNations.ts`, `leaderboardUtils.ts`
  (`getFlagCode`), `sailorCsv.ts` (`suggestedCode`).
- **Test:** `iocNations.test.ts` (the whole table, copied from the rulebook).

## B19. The Mac menu said "About ElectronReact" and "Hide ElectronReact"

- **Severity:** minor (only on a Mac).
- **What happened:** two labels were left from the template project; the rest
  of the menu has the app's name.
- **Now:** both take the app's own name.
- **Where:** `src/main/menu.ts`. **Test:** `menu.test.ts`.

## B20. The import preview did not know which event it was for

- **Severity:** minor (needs two boats on file with one sail number, which a
  corrected number can leave).
- **What happened:** the preview was sent the rows without the event. With two
  boats CRO 12 it looked at the one of the sailor in the file and warned of
  nothing; the import then looked at the one entered in this event, and left
  the sailor out as "registered to another sailor" without having asked.
- **Now:** the preview gets the same rows as the import.
- **Where:** `src/renderer/components/SailorImport.tsx`.
- **Test:** `SailorImport.test.tsx`; `sailorEntry.integration.test.ts` holds
  that preview and import agree in that case.

## B21. A comparison that failed showed two other boats

- **Severity:** minor (only when the comparison cannot be read).
- **What happened:** when the tie-break of a newly picked pair could not be
  read, an error was reported but the panel kept the names, totals and rule of
  the pair before.
- **Now:** "There is no comparison of these two to show."
- **Where:** `useLeaderboardCompare.ts`, `ComparePanel.tsx`.
- **Test:** `useLeaderboardCompare.test.tsx`.

## B22. "2 other boat s are also tied"

- **Severity:** cosmetic. A stray space in the compare panel when three or
  more boats are tied.
- **Where:** `ComparePanel.tsx`. **Test:** `ComparePanel.steps.test.tsx`.

## B23. A corrected name was not recorded for the sailor's other boat

- **Severity:** minor. The screens read the one sailor record and were right;
  the log of the event with her other boat kept the old name.
- **What happened:** a sailor with two boats on file (last year's number and
  this year's) has one record. Correcting her name told the events of the
  edited boat only. Undoing such a correction already told all her boats.
- **Now:** both do. As before, another event never refuses the correction.
- **Where:** `src/main/ipcHandlers/SailorHandler.ts` (`updateSailor`).
- **Test:** `entryDetails.integration.test.ts`.

## B24. "Delete" on one event threw away what was typed in another

- **Severity:** minor (typed changes lost without a question).
- **What happened:** with one event open for editing, pressing the bin of
  another closed the form at once, before the question, and also when the
  answer was "Keep event". Cancel and "Edit" on another row both ask first.
- **Now:** deleting an event leaves the open form alone.
- **Where:** `EventList.tsx`. **Test:** `EventList.cancelEdit.test.jsx`.

## B25. An event could be named with spaces only, and then not opened

- **Severity:** minor.
- **What happened:** the browser's "required" takes spaces for a name; the
  name was then trimmed to nothing. An event is opened by its name, so such
  an event (or one named "..") sent the user back to the first page.
- **Now:** creating and renaming both ask for a name with at least one letter
  or number.
- **Where:** `eventPath.ts` (`isEventName`), `EventForm.tsx`, `EventList.tsx`.
- **Test:** `EventForm.doubleSubmit.test.jsx`, `EventList.cancelEdit.test.jsx`.

## B26. One message still said "until the page is reloaded"

- **Severity:** minor. Left over from B11: the installed app has no Reload.
- **Now:** "Close the app and open it again", and "subgroup", as the screen
  calls it, instead of "category".
- **Where:** `SailorList.tsx`. **Test:** the source scan in
  `explainError.test.ts` now knows this wording too.

## B27. "LUKŠIĆ" and "Lukšić" were two sailors, "JK ŽAL" and "JK Žal" two clubs

- **Severity:** minor for the results (the boat decides those), a nuisance on
  file: a sailor entered a second time with a new sail number got a second
  record, and correcting one did not correct the other.
- **What happened:** names were compared by SQLite, whose NOCASE knows only
  a-z; clubs had to be written exactly alike. The question "this boat is
  someone else's" already compared properly.
- **Now:** all three compare the same way. A club written exactly as typed
  goes before one that differs in capitals. Correcting a club's capitals in
  the edit form works as before.
- **Not changed:** doubles already on file are not merged.
- **Where:** `src/main/functions/sailorEntry.ts`.
- **Test:** `sailorEntry.integration.test.ts`.

## B28. Import messages named the wrong line after a cell with a line break

- **Severity:** minor. "Line 14 of the file" pointed at another sailor when a
  cell above had a line break in it (Alt+Enter in Excel, often in a club name).
- **Now:** the lines are counted as Excel and the parser see them.
- **Where:** `src/renderer/utils/sailorCsv.ts` (`dataLines`).
- **Test:** `SailorImport.test.tsx`; also compared once with the parser on
  20,000 random files (not kept).

## B29. A club or subgroup typed for a known sailor stayed old on another event's page

- **Severity:** minor (a wrong club or subgroup on the screen and in the
  starting list of another event, for up to five minutes or until the app was
  restarted; the database was right).
- **What happened:** entering a sailor who is on file updates her club,
  subgroup and model, one record for every event. The form refreshed only the
  event it was on; another event opened a moment before kept what it had read.
  The edit form and the CSV import already refreshed everything.
- **Now:** the add form does too. The `onFile` refresh option had no other
  user and is gone (AGENTS.md updated).
- **Where:** `SailorForm.tsx`, `api/writes.ts`.
- **Test:** `SailorForm.test.jsx` (another event's entries are read again).

## B30. Messages told the scorer to press buttons that do not exist

- **Severity:** minor, but it is the person who does not know the app who
  reads them.
- **What happened:** the warning before scoring a heat a second time said
  "Press OK", with buttons "Score anyway" and "Cancel". Scoring or undoing a
  race of an earlier round said "Undo the heat redistribution first", and so
  did the reasons on the disabled button, which is called "Undo round".
- **Now:** the messages name the buttons as they are written: "Score anyway",
  "Undo round". The question of "Undo round" has a button of the same name.
- **Where:** `heatRounds.ts`, `useScoringSession.ts`, `useRoundActions.ts`,
  `seriesGuards.ts`, regatta-core `event/undo.ts` (words only).
- **Test:** `heatRounds.test.ts`,
  `HeatRaceHandler.undoAndGuards.integration.test.ts` and others that pin
  the words.

## B31. The Croatian legend: "Ukupno" ran into its meaning

- **Severity:** cosmetic, on every Croatian results sheet with the Total
  column.
- **What happened:** the legend gives each term a fixed 10 mm; "Ukupno" is
  wider, so its meaning began 2 mm further right than all the others, with
  only a space between. A long meaning wrapped under the term.
- **Now:** the term's column is 13 mm wide and the meaning wraps beside it.
- **Where:** `exports/documentShell.ts` (`.legend`).
- **Test:** `e2e/export-layout.spec.ts` (new; measures the preview, which is
  the HTML the PDF is printed from).

## B32. Fleet tables stood 1.1 mm to the right of their coloured band

- **Severity:** cosmetic, on every final results sheet and on the starting
  list grouped by country.
- **What happened:** the "(continued)" row that repeats on the next page had
  a 2.2 mm left border. In a collapsed table half of a cell's border lies
  outside the cells, so the whole table moved right, on the first page too,
  where that row is hidden under the band.
- **Now:** the stripe is painted in the row's background. Checked on a real
  PDF of three pages: the table is flush, the repeated band has its stripe.
- **Where:** `exports/documentShell.ts` (`continuedBandRow`).
- **Test:** `e2e/export-layout.spec.ts` (left and right edges of each fleet).

## B33. "Race saved" lay over the buttons of the Undo dialog

- **Severity:** important for the people who use the app: on a small laptop
  the moment they most need Undo, right after saving a wrong race.
- **How it was found:** a "monkey" clicking at random in the real app got
  stuck in front of a dialog.
- **What happened:** toasts are drawn above everything. In a 1024 px window
  "Race saved" (5 seconds) covered both "Cancel" and "Yes, go back"; an error
  or a warning that stays until dismissed covered them until someone closed
  it. The invisible frame around the messages also swallowed clicks.
- **Now:** messages from before a dialog opened are hidden while it is open
  and are back when it closes; their time still runs out. What the dialog
  itself reports is shown. Only the messages take clicks, not their frame.
- **Where:** `utils/toastsBehindDialog.ts` (new), `useDialogFocus.ts`,
  `userFeedback.ts`, `App.css`; AGENTS.md updated.
- **Test:** `toastsBehindDialog.test.tsx`; `e2e/scoring.spec.ts` saves a race
  and undoes it at once in a 1024 x 700 window.

## B34. The page's own warning came up over the open Undo dialog

- **Severity:** minor; the other half of B33, found the same way.
- **What happened:** going back with "Undo / History" while a heat was being
  scored closes that scoring and says so ("Heat A1 changed in the history
  ..."). The warning stays until dismissed, came up while the dialog was still
  open, and lay on its buttons when the user wanted to go back one step more.
  "The results were changed in the history while you were editing" and
  "Automatic backup failed" could do the same.
- **Now:** a warning the page raises by itself (`reportWarning(..., { ofPage:
true })`) waits behind an open dialog and is there when it closes.
- **Where:** `userFeedback.ts`, `ToastMessage.tsx`, `toastsBehindDialog.ts`;
  used in `HeatRacePage.tsx`, `useLeaderboardEdit.ts`, `App.tsx`.
- **Test:** `toastsBehindDialog.test.tsx`.

## B35. "There are 1 boats"

- **Severity:** cosmetic, but the first place typed in every heat can show it.
- **What happened:** with one boat in the finish order, typing another place
  answered "There are 1 boats in the finish order, so the place must be 1 to
  1". The heat note ("1 boats fit in 1 heat"), the red result cell and two
  refusals had the same plural.
- **Now:** one boat is one boat, and the finish order says what to do: "Sail 12
  is the only boat in the finish order so far, so she stays at place 1. Add
  the others first."
- **Where:** `FinishPlaceInput.tsx`, `raceCellInput.ts`,
  `useHeatManagement.ts`, `raceScoring.ts`, regatta-core `event/replay.ts`.
- **Test:** `FinishPlaceInput.test.tsx` (new), `raceCellInput.test.ts`,
  `HeatComponent.heatCountDefault.test.jsx`.

## B36. The app offered 14 heats for 8 boats, asked twice, then refused

- **Severity:** minor. Found by the monkey.
- **Rule:** SHRS 2.1 (as few heats as possible), 2.2 (equal heats): a heat
  without a boat is no heat.
- **What happened:** "Number of heats" always offered 1 to 26. With 8 boats
  and 14 chosen the app asked "Recreate all heats?", and after "yes" showed a
  red "Could not recreate heats. 8 boats cannot fill 14 heats."
- **Now:** the list ends at the number of boats entered (at most 26), also
  when boats are removed after the choice. The core still refuses it.
  (So the note of B35 can no longer speak of one boat; its wording there is
  back to the plural only.)
- **Where:** `useHeatManagement.ts` (`mostHeats`), `HeatSetupBar.tsx`,
  `HeatComponent.tsx`.
- **Test:** `HeatComponent.heatCountDefault.test.jsx`.

## B37. A birthday written "1.5.1980." made the same sailor a second one

- **Severity:** minor; only files with a birthday column.
- **What happened:** the birthday in an import file was stored and compared as
  the text it was. A spreadsheet set to Croatian rewrites 1980-05-01 as
  "1.5.1980." when the file goes through it, and at the next event the sailor
  on file was entered again as another person of the same name and club. A
  birthday that is no date at all was stored without a word.
- **Now:** year-month-day and day.month.year are read as the same day and
  stored as 1980-05-01; birthdays stored before are compared the same way.
  "5/1/1980" is not guessed (5 January or 1 May): the import names the line,
  as it does for a wrong country.
- **Where:** `shared/birthday.ts` (new), `sailorEntry.ts`, `sailorCsv.ts`.
- **Test:** `birthday.test.ts`, `sailorEntry.integration.test.ts`,
  `SailorImport.test.tsx`.

## B38. With three boats level, the remove button stood outside its row

- **Severity:** minor; seen on small screens (1024 to about 1100 px wide).
- **What happened:** the note "Level with 101 and 102:" was not allowed to
  break, so it pushed the buttons of that row to the right: 56 px past the
  edge at 1024 px. The more boats level, the further. The arrows and the ✕ of
  that row were no longer under those of the other rows.
- **Now:** the note breaks when it does not fit, and a long name does too. The
  buttons keep their place in every row.
- **Where:** `App.css` (`.finish-label`, `.finish-level-note`).
- **Test:** `e2e/scoring.spec.ts`, "three boats level: every button stays
  inside its row".

## B39. A DSQ in the middle of a dead heat separated the boats that were still level

- **Severity:** serious: wrong points in the race, though rare (three or more
  boats level at the line).
- **Rule:** RRS A7: boats tied at the finishing line share the points of the
  places they tied for. RRS A6.1: a disqualified boat's place goes to the boats
  behind her. Neither unties the others.
- **What happened:** a dead heat is kept as marks between neighbours. With 1,
  2 and 3 level on place 1, a DSQ for 2 took away both of her marks, and 3
  was scored second: 1 and 2 points instead of 1.5 each. The same happened
  when 2 was taken off the list or moved elsewhere in the order.
- **Now:** the boats that were level with the one that left stay level with
  each other.
- **Where:** `finishOrder.ts` (`pruneTies`, `reorderBoats`).
- **Test:** `finishEntry.test.ts`, "a boat leaves the middle of a dead heat".

## B40. A code picked by mistake and cleared took the boat out of her dead heat

- **Severity:** moderate: half a point or more per boat, and easy to miss.
- **What happened:** a code picked for the wrong boat and cleared again puts
  her back in the place where she crossed (that was so already), but no
  longer level with the boats she had tied with: 1 = 2 became 1, 2.
- **Now:** she is level with them again, whichever codes were given and
  cleared and in whatever order. Only if the officer has untied the boats on
  both sides of her in the meantime is she left level with neither.
- **Where:** `finishEntry.ts` (`levelWith`, `blockOf`, `rejoined`).
- **Test:** `finishEntry.test.ts`: single codes, two codes, and 500 random
  sequences of codes given and cleared.

## B41. Leaderboard: a wrong code changed again left the boat last, and the others moved up

- **Severity:** serious: wrong scores for several boats, with nothing on the
  screen to say so.
- **Rule:** RRS A6.1 moves boats up only for a boat that is out of the
  finishing order; A6.2: redress changes no other boat's score.
- **What happened:** in Edit Results a code such as DSQ takes the boat out of
  the order and the boats behind her move up at once. The place she had was
  forgotten in the same moment. So with a code picked for the wrong boat:
  - "Finish" picked again put her last (the 10 of "DSQ 10" was read as her
    place), and everyone who had been behind her kept the place gained;
  - RDG1-3 or DPI picked instead kept the others moved up, as if she had
    never finished;
  - ZFP, SCP or T1 gave her the last place plus the penalty.
    On Windows, going through the closed list with the arrow keys picks each
    code on the way, so there it needed no mistake at all.
- **Now:** the place and the boats she was level with are remembered until the
  edit ends. A second choice first puts her back there, so the result is the
  one the last choice alone gives, also after corrections to other boats in
  between.
- **Where:** `regatta-core` `returnToOrder`; `leaderboardEdit.ts`
  (`orderSlotOf`, `putBackInOrder`), `useLeaderboardEdit.ts`
  (`rowsBeforeStatus`).
- **Test:** `leaderboardEdit.wysiwyg.integration.test.jsx`, "a code chosen by
  mistake and changed again"; `correction-sheet.test.ts`.

## B42. A saved disqualification taken back put the boat last

- **Severity:** serious: the boat and everyone who had finished behind her get
  wrong points, and the next round's heats are drawn from the wrong order.
- **Rule:** RRS 66 lets the protest committee change a decision. Without the
  DSQ the race is what the finishing order gives (RRS A4); SHRS 3.1(5) draws
  the heats from the order at the finish.
- **What happened:** the event keeps the race office's finishing order beside
  the committee's DSQ, but the leaderboard was not told of it. "Finish" chosen
  for a boat disqualified in an earlier save put her on the last place, and
  Save wrote that as a corrected finishing order. Redress taken back was
  right already (it keeps the place she had).
- **Now:** the leaderboard reads, for a DSQ or DNE of the committee, where the
  boat stands without it, dead heats included, and "Finish" puts her there.
  A DNF or another code of the race office has no place to go back to: she
  comes in last and her place is typed, as before.
- **Where:** `libraryStandings.ts` (`leftSlot`), `shared/rows.ts`
  (`race_left_slots`), `useLeaderboardEdit.ts`.
- **Test:** `leaderboardEdit.wysiwyg.integration.test.jsx`, "a saved DSQ taken
  back".

## B43. Messages after an undo spoke of "assignments" and "score(s)"

- **Severity:** minor (wording), but it is what one reads right after undoing
  something.
- **What happened:** "Removed 3 heats and 24 assignments." after a round was
  undone, "8 score(s) removed." after a race, and "Heat A: 2 race(s)" when the
  Final Series cannot start.
- **Now:** "The latest round of heats is removed. To get it again, open Undo /
  History." and the same for a race; counts have their own singular.
- **Where:** `useRoundActions.ts`, `finalSeriesMessages.ts`, `HeatHandler.ts`.
- **Test:** `HeatRacePage.roundActions.test.jsx`, `finalSeriesMessages.test.ts`.

## B44. A correction after a DSQ could mix up the disqualified boat with the one behind her

- **Severity:** serious but rare: a race office correction in a race that
  already has a protest committee's DSQ or DNE. It decides the heats of the
  next round, and the scores if the disqualification is taken back.
- **Rule:** SHRS 3.1(5): the next heats come from the order at the finish,
  which the committee's decisions do not change. RRS A7 for the ties.
- **What happened:** the corrected finishing order is built from the results
  on the leaderboard, where a disqualified boat has no place, so she was put
  back at the _number_ of her old place. With 1st a, 2nd D (disqualified) and
  3rd b, a DNF for a makes b first, and D came back at "2", behind b. A tie
  she was in was lost the same way.
- **Now:** she goes back between the boats she finished between, level with
  those she tied with. A boat the race office has just moved is not a mark
  for that, unless there is no other.
- **Where:** `raceSheet.ts` (`keepOrderOfDecided`), `libraryCorrection.ts`.
- **Test:** `raceSheet.decidedOrder.test.ts`;
  `HeatRaceHandler.saveLeaderboard.integration.test.ts`, "a boat ahead of the
  decided one loses her place". Besides, 829 random runs of a decision, a
  correction and the decision taken back all end as the correction alone.

## B45. With no boats entered, the Scoring page said to create the heats

- **Severity:** minor; the first thing a new user can run into.
- **What happened:** an event with no entries showed "Choose the number of
  heats above and press Create Heats", and pressing it was refused.
- **Now:** the page says that no boats are entered yet and has the button "Go
  to Entries". Create / Recreate Heats appear once there is a boat.
- **Where:** `HeatComponent.tsx`, `useHeatManagement.ts` (`noEntries`),
  `HeatRacePage.tsx`.
- **Test:** `HeatComponent.heatCountDefault.test.jsx`, "with nobody entered
  points to the entries". `e2e/error-messages.spec.ts` used this refusal as its
  example; it now takes the only boat out behind the screen's back.

## B46. Excel: a long event name was cut off

- **Severity:** medium; it is the title of the official results.
- **What happened:** the title, venue and document name sit in merged cells on
  one line. Excel neither lets text out of a merged cell nor makes a merged row
  taller, so "Otvoreno prvenstvo Hrvatske klase IOM 2026 - Memorijal Ivana
  Horvata" lost its end in the heat lists and the starting list. With a table
  of fewer than six columns the print area also ended before the title did.
- **Now:** a text that does not fit wraps and its row is as tall as it needs;
  the printed page covers the whole title block.
- **Where:** `exports/excelShared.ts` (`linesNeeded`, `writeTitleBlock`,
  `setupPage`).
- **Test:** `exportDocuments.test.ts`, "gives a long event name the lines it
  needs, and prints all of it"; the workbooks were also drawn with LibreOffice.

## B47. Excel: the logo covered the event name

- **Severity:** medium; seen on every workbook of an event with a logo.
- **What happened:** the logo was placed a number of columns from the right,
  whatever their width, so it landed in the middle of the page. The title was
  only kept clear of it in tables of nine columns or more.
- **Now:** the logo's right edge is on the right edge of the title block and
  the title gets the columns to the left of it (it wraps there, see B46).
- **Where:** `exports/excelShared.ts` (`logoPlace`, `writeTitleBlock`).
- **Test:** `exportDocuments.test.ts`, "keeps the logo off the event name in
  …" (narrow and wide table; the narrow one fails without the fix); drawn with
  LibreOffice.

## B48. Excel: a long event name ran into the footer text beside it

- **Severity:** minor, printed on every page.
- **What happened:** the footer had the event name on the left and "Generated
  by IOM Regatta Manager" in the middle. Excel does not keep the two apart, so
  from about 65 letters they were printed over each other. A very long name
  could also pass Excel's 255 characters for a footer.
- **Now:** "Generated by …" is on its own line under the name; a name over 100
  characters is shortened, in the footer only.
- **Where:** `exports/excelShared.ts` (`setupPage`, `shortened`).
- **Test:** `exportDocuments.test.ts`, "keeps a long event name in the footer
  off the other texts"; drawn with LibreOffice.

## B49. Starting list: "1 nations", "2 država"

- **Severity:** cosmetic, on a published document.
- **What happened:** the word next to the number of nations never changed with
  the number, in either language.
- **Now:** 1 nation / 2 nations; 1 država / 2 države / 5 država.
- **Where:** `exports/i18n.ts` (`Counts.nations`), `exports/startingList.ts`.
- **Test:** `exportDocuments.test.ts`, "counts the nations in words".

## B50. Excel: long names, clubs and models were cut off in the tables

- **Severity:** medium; the printed results lost the end of a club's name.
- **What happened:** the columns have a fixed width and the rows were one line
  high, so "Jedriličarsko društvo Galeb Kostrena" ended in the middle of a
  word. The PDF wraps such texts (`columnWidths.ts`: never cut); the workbooks
  did not.
- **Now:** a text wider than its column wraps and its row grows, in the
  results, the starting list, the heat lists and the scoring sheets. Rows whose
  texts fit look as before.
- **Where:** `exports/excelShared.ts` (`wrapLongTexts`), used by the three
  workbook builders.
- **Test:** `exportDocuments.test.ts`, "wraps a long name or club in the
  workbooks instead of cutting it"; drawn with LibreOffice in both languages.

## B51. PDF results: a long boat type was cut in the middle of a word

- **Severity:** minor, on the published results.
- **What happened:** names and clubs wrap in the PDF, the "Type" column did
  not: "Kantun S Evolution 2026" was printed as "Kantun S E".
- **Now:** the boat type wraps too.
- **Where:** `exports/resultsDocument.ts` (`RESULTS_CSS`).
- **Test:** `e2e/export-layout.spec.ts`, "a long boat type is shown whole".

## B52. Event list: the end of a long event name was hidden

- **Severity:** minor; the wrong event could be opened, or deleted.
- **What happened:** the name and the venue were kept on one line and ended in
  "…", with no way to see the rest. Two events of the same series, "… proljeće"
  and "… jesen", looked the same; the venue was not shown at all.
- **Now:** the name and the venue wrap and are shown whole.
- **Where:** `App.css` (`.event-item-title`).
- **Test:** `e2e/event-management.spec.ts`, "a long event name is shown whole
  in the list, with its place".

## B53. Export heats kept opening on an old round

- **Severity:** important; the wrong heat lists can end up on the notice board.
- **What happened:** the round chosen in "Export heats" was remembered for the
  event. Printing round 1 again once was enough: for round 3, 4 and every later
  one the dialog opened on round 1, with a proper looking list.
- **Now:** the dialog starts with the latest round. A round chosen by hand
  holds until a new round is made or the page is left.
- **Where:** `components/export/HeatsExportDialog.tsx`.
- **Test:** `ExportDialogs.test.jsx`, "goes back to the latest round once a new
  round is made".

## B54. Export: the title could not be added to or typed anew

- **Severity:** medium; a corrected list is usually named by adding a word.
- **What happened:** typing " corrected" after the standard title gave
  "Starting Listcorrected": the space was taken for the standard title and
  dropped. Clearing the field letter by letter brought the whole standard title
  back with the last one. The two signature labels did the same.
- **Now:** the space stays, and an emptied field stays empty until it is left;
  left empty, it shows the standard text again.
- **Where:** `components/export/CommonOptionsFields.tsx`, `OptionFields.tsx`.
- **Test:** `ExportDialogs.test.jsx`, "the title and the signature labels can
  be added to and typed anew".

## B55. Export heats: a title typed for one round was printed for the next

- **Severity:** medium; a list of round 4 headed "Round 3, corrected".
- **What happened:** a typed title is remembered, also when it names a round.
- **Now:** a typed title that names the round it was typed for is used for
  that round only; other rounds have the standard title. A title without a
  round in it stays for all of them.
- **Where:** `components/export/HeatsExportDialog.tsx` (`titleRound`).
- **Test:** `ExportDialogs.test.jsx`, "a typed title with the round in it is
  not used for the next round".

## B56. Results stayed "Official" after another race or a correction

- **Severity:** important; a published sheet claimed something nobody decided.
- **What happened:** the status chosen in "Export results" was remembered for
  the event. Once Saturday's results were marked Official (or Final), every
  later sheet said so too: with Sunday's races in it, or after a protest
  changed a result.
- **Now:** the status belongs to the results it was chosen for. When any result
  changes, the document is Provisional again and the dialog says why. If the
  change is taken back, the results are Official as before.
- **Where:** `components/export/ResultsExportDialog.tsx` (`resultsMark`,
  `statusFor`).
- **Test:** `ExportDialogs.test.jsx`, "results marked Official are provisional
  again once they change".

## B57. Excel results: a redress score was cut at both ends

- **Severity:** medium; the bracket that marks a discarded race was lost.
- **What happened:** the race columns are wider when a cell has points after a
  code, but redress was left out of that check. With redress as the only such
  entry, "(RDG (12.5))" was shown as "RDG (12.5)", like a score that counts.
- **Now:** redress gets the wide column too.
- **Where:** `exports/resultsExcel.ts` (`hasPoints`).
- **Test:** `exportDocuments.test.ts`, "has room for a discarded redress,
  brackets included"; drawn with LibreOffice.

## B58. PDF results: scores with points were cut in narrow race columns

- **Severity:** important; the points of a dead heat, or the bracket of a
  discard, were missing on the published sheet.
- **What happened:** only penalties and redress could wrap, and only from about
  eight races on. "RDG (12.5)" was already cut with six races on a portrait
  page, "12 (12.5)" (level at the finish, RRS A7) with sixteen.
- **Now:** any score that does not fit takes a second line at its space. In the
  very narrow columns of a sheet of twenty races or more it is also printed
  smaller, so that neighbours do not touch.
- **Where:** `exports/resultsDocument.ts` (`RESULTS_CSS`, `NARROW_RACE_MM`).
- **Test:** `e2e/export-layout.spec.ts`, "a score with points is shown whole in
  a narrow race column"; sheets of 6 to 24 races measured: nothing is cut.

## B59. "Edit Final" showed no field to type in

- **Severity:** medium; the banner said "type a place" with nothing to type in.
- **What happened:** the final races stand to the right of all the qualifying
  races, which are read-only there. On a 1024-pixel screen, or on any screen
  after a long qualifying series, only grey Q columns were in sight.
- **Now:** when editing starts, each fleet's table moves sideways to F1, unless
  it is in sight already.
- **Where:** `components/leaderboard/FinalFleetTable.tsx`.
- **Test:** `e2e/edit-final-in-sight.spec.ts`.

## B60. The Croatian CSV could not be opened in a Croatian Excel

- **Severity:** medium; points turned into dates.
- **What happened:** Excel splits a CSV by the computer's regional settings,
  with a semicolon where the decimal sign is a comma. The CSV exported in
  Croatian used commas and decimal points, so a Croatian Excel put every line
  in one column, and split by hand, 2.5 points became "2. svi".
- **Now:** in Croatian the separator is a semicolon and the points have a
  decimal comma. The English CSV is unchanged.
- **Where:** `exports/resultsText.ts` (`csvLine`), `leaderboardUtils.ts`
  (`escapeCsvCell` also quotes a semicolon).
- **Test:** `exportDocuments.test.ts`, "Croatian CSV is written the way a
  Croatian Excel reads it". Not tried in a real Excel (none on this computer).

## B61. The starting list stayed "Official" after a late entry

- **Severity:** medium; the same as B56, on the other document with a status.
- **What happened:** a starting list once marked Official was still headed
  "Official" after a boat was added or a sail number changed.
- **Now:** the status belongs to the entries it was chosen for; when they
  change the list is Provisional again and the dialog says why.
- **Where:** `components/export/StartingListExportDialog.tsx`,
  `exports/commonSettings.ts` (`contentMark`, now shared with the results).
- **Test:** `ExportDialogs.test.jsx`, "a list marked Official is provisional
  again after a late entry".
