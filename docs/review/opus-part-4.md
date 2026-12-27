# Review part 4: entries, import, exports and closing the app

Reviewed on 2026-12-27 by Claude Opus 5.6, at commit `c173830` (branch
`main`). The fixes are the commit after it.

## 1. Verdict

No new fault was found in the scoring rules (`packages/regatta-core` is not
changed). The faults were around them: entering boats, the CSV import, the
printed sheets, and closing the app.

| #   | Severity | What                                                                                                                                            | Status |
| --- | -------- | ----------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| F1  | major    | With unsaved results the window did not close and said nothing; after Cmd+Q the rolling backups had also stopped while the app ran on           | fixed  |
| F2  | major    | "07" is stored as 7 but was looked up as "07": a second boat on file, and an edit to "012" gave one event two boats CRO 12                      | fixed  |
| F3  | major    | An event name with `/`, `#` or `?` ("Kup 2026/27") led to a blank page or the wrong screen                                                      | fixed  |
| F4  | major    | One-fleet event: the heat list and scoring sheet always said "Race to be sailed: Q1", also for race 4                                           | fixed  |
| F5  | major    | Scoring: a code picked by mistake and cleared left the finisher last, not on her place                                                          | fixed  |
| F6  | major    | CSV from Excel (Windows-1250): "Lukšić" lost its letters without a word                                                                         | fixed  |
| F7  | major    | CSV: "Croatia", "HR", "CRO 3" as a sail number and unknown subgroups were imported as they were; the app's own template used SVN instead of SLO | fixed  |
| F8  | minor    | Saving over a file open in Excel showed "EBUSY: resource busy or locked…"                                                                       | fixed  |
| F9  | minor    | An older first / second / every discard profile became a four-step list when the event was only renamed                                         | fixed  |
| F10 | minor    | CSV import: the same file, corrected, could not be chosen again after an error                                                                  | fixed  |

F7 changes behaviour: a file with such a value is now refused whole, with the
line and what to write instead.

## 2. Decided by the owner (27 December 2026)

- **O1.** Events are independent; the league across events is dropped. One
  event no longer refuses a correction made in another. When two boats on file
  have the same letters and number, the typed sailor finds her own.
- **O2.** The CSV writes a discard as `[7]`. The other formats keep `(7)`.
- **First priority:** everything a person does can be taken back, to any
  point, and the same actions give the same result.

## 3. Taking things back: gaps found and closed

| #   | What could not be taken back, or not repeated                                                                      | Now                                                                |
| --- | ------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------ |
| T1  | Corrections of a sailor or boat (name, club, subgroup, country, sail number, model) were not in the history at all | in the history, with Undo, and go back with the event              |
| T2  | Deleting an event was final                                                                                        | "Deleted events" on the event list: Bring back, or Delete for good |
| T3  | A sailor entered under a wrong name kept the boat after the entry was taken back: the right name was not accepted  | a boat in no event is entered as typed                             |
| T4  | A boat model typed for a boat already on file was dropped without a word                                           | saved                                                              |
| T5  | An event older than its history could not go back to before its first recorded change                              | "Start of the history" is a point too                              |
| T6  | Going back could give two events the same name (events are opened by name)                                         | "Name (restored)"                                                  |
| T7  | Entries and imports were shown in the history by an internal name                                                  | in words                                                           |

`timeTravel.integration.test.ts` plays random regattas through the real
handlers, goes back to random points, repeats the same actions and compares
everything the screens show, step by step; then plays the whole regatta again
in an empty database. No case was found where the same actions gave another
result.

Also fixed: a damaged problem report no longer stops the ones after it; when
one of several boats on file is refused, the others are entered and the message
says how many.

Not taken back: the export logo (choose the picture again), and corrections of
sailors and boats made before this version (they were not recorded).

## 4. Taking things back, made plain

The function was there, but the dialog was hard to follow: every scored heat
was called "Race scored", each took a third of a small screen, a going back was
one more entry on top, and the button was an unnamed icon in a 1024 px window.

- The button is "Undo / History" at every width; the dialog starts with the
  last change and "Undo last change".
- One line per change, named: "Heat B4 scored", "CRO 12 entered".
- One line is marked "The event is here now"; what was taken back stays in the
  list, struck through, and "Bring everything back" returns it.
- The question names every change that will be taken back or count again.
- "Undo only this change" is under Details, so the main list has one choice.
- A place reads "place 4 (4 points)", not "4 (4 points)".
- For slow computers: details are worked out when opened, 40 lines are drawn at
  first, and stepping on from a going back does not copy the database again.
  With 80 scored heats and the window's process slowed 6 times, the dialog
  opens in about 0.2 s (the database part ran at the Mac's full speed).
- **Bug found on the way (T8):** each going back also put back every earlier
  one, row by row, so undoing the event's settings step by step wrote twice as
  much each time: 8,191 history rows at the 13th step. Now each row goes
  straight to its earlier value, one write (`netRows`).

## 5. How it was checked

- F2, F4, F5, F8 and F9: the new tests fail on `c173830` and pass now.
- F1: reproduced in Electron, then checked in the built app on macOS (Go back,
  Cmd+Q and go back, close without saving; the last backup is written).
- F3, F6, F7: reproduced or read in the old code; new tests cover the new one.
  F10 follows from how a browser file field works; it has no test.
- T1–T7: `timeTravel.integration.test.ts` (200 random regattas on the final
  code, also checking what the dialog says about where the event is; it fails when details are not taken back) and
  `entryDetails.integration.test.ts`.
- 3,125 unit tests, 45 end-to-end tests, typecheck and lint pass. The visual
  tour passes. Windows and Excel were not tested.
