# Code quality: less code, no copies

Started on 2026-12-27 by Claude Opus 5.6, on branch
`refactor/code-quality-dec-2026` (from `fix/bug-hunt-dec-2026`). The app
behaves as before; a change is only made when it removes code, removes a copy
or measurably speeds something up. One piece, one commit; the newest entry is
last.

**Measured at the start** (outside the tests): almost no dead functions, but
about 150 names exported for nobody, some twenty copied blocks of 45 tokens
or more (most of them in the exports and their dialogs), and no unused CSS.

## Q1. What nobody uses is gone or private

- 140 functions, constants and types were exported but used only in their own
  file. They are private now, so the compiler and the reader can see at once
  that nothing else depends on them.
- The `readAllSailors` call had a handler, a query and a type, and no screen
  that called it. Removed.
- The renderer's `types.ts` passed on nine types nobody imported from it.
- Six files left with one export use a default export, the convention here.
- **Test:** the whole unit suite; the call's own test now covers
  `readAllBoats` alone.

## Q2. One frame around every printed document

- The results, the starting list and the heat lists each put the same page
  together by hand: header, signatures, screen footer, page footer, flags,
  file. `buildDocument` (`exports/documentShell.ts`) does it now; a document
  brings only its tables, its CSS and its words.
- Venue, dates and class were worked out three times (HTML, Excel, text), the
  signature labels four times. Both are in `exports/documentCopy.ts`.
- Gone with them: an "as of" switch that was always on, two copies of the
  same orientation rule, and a second table of a heat row's values.
- **Check:** 4332 documents (PDF, Excel, CSV, text, Markdown; both languages,
  every status, option and orientation) made before and after are identical
  byte for byte.
- **Test:** `documentCopy.test.ts`, `exportDocuments.test.ts`.

## Q3. The three Excel workbooks share their steps

- Making the workbook, the coloured band over a fleet, a country or a heat,
  and the end (signatures, frozen panes, page setup, file) are one function
  each in `exports/excelShared.ts`: `newWorkbook`, `writeBand`,
  `finishWorkbook`. A font is `calibri(10, INK)` and a fill `solidFill(NAVY)`
  instead of five to eight lines each time.
- The columns of a heat list were listed twice for Excel and once for the PDF;
  `heatColumns` decides for both.
- **Check:** the same 4332 documents as in Q2, identical byte for byte (for
  Excel every file inside the .xlsx, apart from its "modified" time).
- **Test:** `exportDocuments.test.ts`.

## Q4. The three export dialogs share one hook

- Each dialog had its own copy of reading the logo, making the flags, building
  the preview, the export job and the print job. `useDocumentExport` does it;
  a dialog now holds its options and its model.
- "Official holds only for what it was chosen for" (B56, B61) was written
  twice; it is `useMarkedStatus`.
- The dialogs are mounted only while they are open, so their `open` switch,
  passed through five files, always said yes. Removed.
- **Test:** `ExportDialogs.test.jsx` (24 tests, unchanged but for `open`) and
  the export run in the real app (`e2e/export-layout.spec.ts`).

## Q5. The save call lost an argument nobody read

- Saving the leaderboard sent "also update the final standings" along; the
  handler ignored it since the standings are worked out on every read. Gone
  from the call, its type and eighteen places in the tests.

## Q6. One copy of the RRS A7 and A8 steps

- "Boats level with each other" was grouped twice (regatta-core's scoring and
  the app's corrected sheets), and "where do two score lists first differ" was
  written three times (the ranking, its explanation, the compare panel). Both
  are regatta-core's now (`levelGroups`, `firstDifference`), so the
  explanation cannot compare lists in another way than the ranking does.
- **Test:** `packages/regatta-core/test/lists.test.ts` and the comparison with
  the old rules (`regattaCore.differential`).

## Q7. The main process asks the database one way

- How a boat is called in a log was read by three copies of one query and
  compared by two copies of one test: `boatOnFile.ts`.
- What the standings count for every boat in every race was collected twice
  (the tables' projection, the conversion check): `settledPoints.ts`.
- An event's rows were deleted by two lists of six statements (delete for
  good, restore from a backup) that had to be kept in the same order by hand:
  `deleteEventRows.ts`.
- An event's heats by name were read twice: `heatIdsByName`.
- **Check:** 1006 random regattas moved to another computer by a backup
  half-way, and as many with edits taken back: 0 differences.
- **Test:** `deleteEventRows.integration.test.ts` (new), the round trip and
  conversion suites.

## Q8. The app starts without the Excel library

- Measured first, on a regatta of 80 boats and 14 races: saving a race takes
  11 ms, reading a leaderboard 6 to 10 ms, the event's status 5 ms. There is
  nothing to win there, so no cache was added.
- What the app did load for nothing at every start was ExcelJS, 1.3 MB of its
  6.6 MB of code. `newWorkbook` now loads it with the first Excel export.
- **Measured** (reload to first paint, median of 9, on a processor slowed six
  times): 124 ms before, 104 to 108 ms after; without slowing, 56 and 48 ms.
  Memory of the start screen 46 MB before, 34 MB after.
- **Test:** `e2e/export-layout.spec.ts` saves a results workbook in the real
  app. Until now only the UI tour did.

## Q9. One frame for all eight dialogs

- The dimmed page, the box, the title bar, the focus trap and "a click beside
  it closes" were written out in eight components. They are
  `components/shared/Dialog.tsx`; a dialog now holds its content.
- Help and the history were mounted all the time and reset themselves by an
  effect each time they opened. They are mounted while open, so they start
  fresh by themselves.
- One behaviour changed, on purpose: five of the dialogs closed on the end of
  a click, so selecting the text of the history filter and letting go beside
  the dialog closed it. All eight now go by where the press began, as the
  sailor and problem-report forms already did.
- **Test:** `ConfirmDialogHost.test.jsx` (the press inside that ends beside),
  `useDialogFocus.test.tsx`, `EventHistoryDialog.test.jsx`; the whole e2e set.

## B62. Comparing two boats during the qualifying called its races "F1"

- **Severity:** low; a wrong label, no score. Found while tidying the panel.
- **What happened:** the races two compared boats sailed in the same heat are
  listed under the comparison. Before the final series they came in the list
  meant for final races, so the panel wrote "F1: 3 vs 5" for race Q1.
- **Now:** qualifying races always come as qualifying races.
- **Where:** `main/functions/libraryExplain.ts` (`explainTieBreak`).
- **Test:** `libraryExplain.integration.test.ts` (failed on the old code).

## Q10. The comparison panel and the two result tables

- The panel wrote out every line twice, once for each boat, and the two rules
  it explains (RRS A8.1, A8.2) twice again: `GridRow`, `nameClass`, one line
  for both rules.
- Both tables had their own Total and Net headings, race headings and test of
  "did these two meet in this race": `TotalHeaders`, `RaceHeaders`,
  `isSharedRace` in `TablePieces.tsx`. Since B62 the qualifying table needs to
  look in one list, not two.
- **Check:** panel and tables drawn from 400 random states before and after:
  the HTML is the same to the letter.
- **Test:** `compareTables.test.tsx` (new).

## Q11. Text and Markdown results, Save and its preview

- The two text formats each decided which fleets have a table, what stands in
  a fleet's heading and what an empty sheet says: `sectionLines`.
- "What you see before Save is what Save stores" rested on two copies of the
  same step staying equal: `leaderboardChange` is now used by both.
- **Check:** 4332 exported documents are the same as before.
- **Test:** `exportDocuments.test.ts`, the leaderboard preview and save suites.

## Q12. Forms: one field, one submit button, one "discard?" question

- The sailor form and the problem report each had their own state, "clear the
  problem once the field changes", "go to the first field with a problem", and
  six attributes repeated on every control: `useFormFields`, `FormField`.
- The green button with its "Saving…" was written out in five forms
  (`SubmitButton`), the question before typed changes are dropped in four
  places (`confirmDiscard`).
- **Check:** both forms in 27 states (empty, refused, typed, being saved,
  a country or subgroup not on the list) are drawn the same, attribute by
  attribute, with the focus on the same field.
- **Test:** `formFields.test.tsx` (new).

## Q13. Small copies

- `restore.ts`: "what is in effect now" and the two lists of a go-back were
  each written twice; `liveActions` gives both, `onlyIn` the lists.
- `schema.ts`: two readers of a table's UNIQUE indexes are one.
- `eventLog.ts`: a heat's first crew was worked out twice in a row, "this boat
  joins the heat" written twice.
- `confirmAction` is `confirmChoice` with one alternative less, not a second
  copy of its defaults. The heats dialog draws its two column boxes in a loop.
- **Check:** the whole unit set (3308), the whole e2e set (54), 1006 random
  regattas moved between computers and converted: no difference.

## Q14. The compiler refuses dead code

- `noUnusedLocals` is on in the app, its build config and regatta-core: a
  function, import or type nobody uses is now an error in `npm run typecheck`,
  which runs before every commit. It was off because 44 files imported
  `React` without using it; those imports are gone.
- **Test:** the type check itself; whole unit set.

## Q15. The CSV import, and "1 boat, 3 boats"

- `SailorImport.tsx` (418 lines, the most tangled component but one) read the
  file, judged its rows and drew three screens. Reading and judging is
  `readSailors` in `utils/sailorCsv.ts`; the question before and the summary
  after are `import/ImportPreview` and `import/ImportResult`. The screen
  itself is 187 lines.
- The summary no longer ends in a stray "•", and "all boats were already
  registered" is not said when others were left out.
- A number with its noun was put together anew in 20 places: `shared/plural`.
- **Check:** 4332 exported documents and 1200 drawn tables are the same.
- **Test:** `SailorImport.test.tsx`: five new, on what follows an import (it
  had none).

## Q16. Editing the leaderboard opens in half the time

- **Measured** in the real app, 80 boats and 14 races, on a processor slowed
  six times (median, until the screen shows it):

  | Action                     | Before  | After  |
  | -------------------------- | ------- | ------ |
  | Edit Qualifying            | 1252 ms | 699 ms |
  | Edit Final                 | 567 ms  | 329 ms |
  | type a place (qualifying)  | 73 ms   | 51 ms  |
  | choose a code (qualifying) | 81 ms   | 54 ms  |

- Most of it was one thing: the table has 800 code menus, and to lay it out
  the browser measured the text of every code in each, although their width is
  set. `contain: size` says so. Not one box or pixel moved.
- The menu's options are drawn again only when the choice changes.
- `ScoreCell` (the most tangled component) was a cell for reading and one for
  editing in one function: `ReadCell` and `EditCell`. The race, its status and
  the boat are read from the row; the tables no longer pass them beside it.
- **Test:** `ScoreCell.editAtMax.test.jsx`: two new; the 1200 drawn tables are
  the same; the whole e2e set.

## Q17. The conversion of old events: reading apart from deciding

- `eventToLog` was the longest function (494 lines) because it also read the
  tables. The reading is `storedEvent.ts`; what is left decides.
- An event's settings became a decision in two places (the form, the
  conversion), which had to agree for a converted event to keep its rules:
  `settingsDecision.ts`. `discardProfile` was a second name of
  `toDiscardProfile`.
- **Check:** 1006 random regattas converted and moved: no difference.
- **Test:** the round trip, differential, chaos and event suites (360).

## Q18. Writing the event into the tables, step by step

- `projectEvent` was one function of 325 lines. Its steps are functions now
  (settings, heats renamed, dropped, their boats, their races, the results),
  each under 80 lines, and the main one reads as the list of them.
- The races an RDG2 averages were written out twice (`averagedRaces`), the
  boats of a query twice (`boatIds`), the standard discards a second time.
- **Check:** the whole unit set (3315); 1006 random regattas; saving a race
  takes as long as before (11 to 12 ms).

## Q19. One main process for the tests

- 42 test files each carried their own copy of the same fake Electron, the
  same database stand-in, the same way of opening it and of calling a handler
  (20 to 45 lines). It is `src/__tests__/helpers/mainProcess.ts` now
  (`electronMock`, `dbManagerMock`, `openDb`, `call`); about 1000 lines less.
- `jest.mock` runs before the imports wherever they stand, so the imports went
  to the top and the lint exceptions around them are gone.
- **Check:** the 989 tests of the 43 files that held a copy, by name, before
  and after: the same ones, all passing. The whole set: 3315.

## Q20. Boats and header rows of the exports

- The heat lists and the starting list each described a boat, trimmed her
  texts and worked out her subgroup and model; `exports/exportBoat.ts` does.
  Their Excel header rows are one function (`writeHeaderRow`).
- **Check:** 4332 generated documents, byte for byte the same.
- **Measured, nothing to do:** opening the heats page (12 ms), picking a boat,
  choosing a code and moving a boat while scoring (8 to 10 ms) with 80 boats
  and a processor slowed 6 times.

## Q21. An event is typed in one place

- Creating and editing an event each had the same four fields, the same
  checks of the name, the dates and the discards, and the same trimming.
  `useEventFields` holds and checks them, `EventFields` draws them;
  `EventList` and `EventForm` are half as long.
- Whether an edit changed anything was a list of eleven values written twice;
  the settings now give the values they show (`settings.current`).
- Seen by the user: a field emptied while editing shows the same grey example
  as when creating. Nothing else; the two messages for a name in use stay
  (joined by mistake at first, caught by the e2e test).
- **Test:** `eventFields.test.jsx` (13), written on the old code: both forms
  save the same way and refuse the same things; leaving an unsaved edit asks.
- **Check:** the whole unit set (3328), 15 e2e tests.

## Q22. One last step for every edited cell

- A typed place or code and an applied RDG2 each remembered the edit, ranked
  the race again, showed it and asked for the preview, in their own copy.
  `applyEdit` does it for both, so the two cannot come apart. The file is not
  shorter; there is one path instead of two.
- **Check:** 514 leaderboard tests, 14 e2e tests of the editing.

## Q23. The last small copies

- Said in one place now: the boat columns of a leaderboard row (twice in the
  main process, twice in the renderer), what the two results tables take
  (`LeaderboardTableProps`), how an undo is written into the history (three
  times in `revertHistoryAction`), and the View menu (four lists, two of them
  shorter copies of the others).
- **Test:** the View menu on both systems, as shipped and in development,
  written on the old code.
- **Check:** the whole unit set (3332) and the whole e2e set (54); 1200
  drawings of the tables the same; 1006 random regattas.
- Left as they are: `EventHistoryDialog`, `ProblemReportDialog`,
  `HeatComponent`, `actionTitle` and `checkShape` are long, but nothing in
  them is there twice; cutting them up would only add lines.
