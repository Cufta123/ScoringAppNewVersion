# UI / UX review, Phase A: findings and proposals

Reviewed on 2026-11-10 by Claude Fable 5.2, at commit `c86fb48` (branch
`main`) plus the uncommitted changes in the working tree. Brief:
`docs/fable-ui-review.md`, Phase A. No code was changed in Phase A.

**Phase B was run on 2026-11-10: the owner chose all 43 items, and all are
built.** Each item below is ticked and has a "Phase B" line saying what was
done. The summary, the tests that changed and the screenshots to compare are
in the next section. Nothing was committed.

How I looked: the visual tour at 1366×768, the tour again at 1280×720 with
ten qualifying rounds, and a throwaway copy of the tour for the screens it
misses (see "What I could not see" at the end). Screenshot names below are
files in `e2e-ui-tour/`; a name starting with `extra/`, `narrow-long/`,
`big/` or `exp/` is in that subfolder.

## Phase B: what was built

**All 43 items are built. 40 as proposed, 3 differently, and one of those
needs your decision (P1).** Typecheck, lint, the 3,041 unit tests and the 45
end-to-end tests pass on the final state. Scoring and rules were not
touched: every change is in `src/renderer/`, the tests, `e2e/` and the docs.

What the race officer gets, in numbers from the screenshots at 1366×768:

| Screen                      | Before         | After               |
| --------------------------- | -------------- | ------------------- |
| Leaderboard, boats visible  | 7              | 9                   |
| Leaderboard in edit mode    | 3              | 7, the 8th just cut |
| Entry list, boats visible   | 5              | 8                   |
| Scoring, a 10-boat heat     | scrolls        | fits whole          |
| Leaderboard column headings | scroll away    | stay in view        |
| Race heading contrast       | 3.9 to 4.3 : 1 | 14 : 1              |
| History, entries visible    | about 1.5      | about 2.5           |

**Done differently (3):**

- **P1, needs your decision.** The results sheet prints larger only as far as
  the page has room. In portrait that is the full 10.5pt up to 3 races and
  very little for 4 to 7 races. In landscape it is the full size up to 8
  races. I did not change what "Automatic" orientation picks. Say if
  Automatic should choose landscape for 4 to 8 races (30 boats then take two
  pages instead of one).
- **B6.** The spare width of the leaderboard goes to an empty last column,
  not to Name.
- **L1.** "Open" is part of the row's own button, not a second button.

**Built without a note from you (1):** H5 has both the hint line and the
"Move…" menu in each row, because the item was ticked whole.

**Not verified by eye (2):**

- P2's second rule (never fewer than five rows of a fleet beside a page
  break): the tour has no fleet longer than a page.
- The screens Phase A could not see either: the CSV import preview and its
  owner question, the "moved to the new scoring" notice, the crash screen,
  and the backup-failed banner. They use the new notice, table and button
  styles, and their tests pass, but I did not see them in a screenshot.

**Every colour pair the new styles use was computed, not eyeballed.** The
lowest is red code text on a compared (yellow) cell at 4.7 : 1; fleet bands
are 5.2 : 1 or better; all others are above 5 : 1.

### Tests that changed with the texts

No test was removed or weakened. These were changed because a text or the
markup they read changed:

- **Heat cards say "Score this heat" in a several-heat round (H1):** 8 e2e
  specs now match `/^Score (race|this heat)/`; `RoundBar.status.test.jsx`.
- **Heat cards are found by their own name:** 9 e2e files use
  `.heat-column[aria-label="Heat A1"]`. With the "Move…" menus (H5) every
  card names the other heats, so finding a card by any text in it was wrong.
- **Scoring progress "1 / 3" and "All 3 scored" (S5):** `e2e/scoring.spec.ts`,
  `e2e/scoring-edge-cases.spec.ts`.
- **Typed sail numbers are answered in the page (S3):**
  `ScoringInputComponent.test.jsx`, `e2e/scoring.spec.ts`.
- **One fleet's badge speaks about the race being sailed (H2):**
  `e2e/scoring.spec.ts` expects "Race 2 not scored yet" after race 1.
- **"Entries are closed" (E4):** `EventPage.test.jsx`, `e2e/scoring.spec.ts`.
- **Success messages (V5):** `SailorForm.test.jsx`,
  `SailorList.remove.test.jsx`,
  `HeatComponent.startFinalSeries.integration.test.jsx`,
  `e2e/full-event-rules.spec.ts`; 18 test files gained `reportSuccess` in
  their mock of `userFeedback`.
- **Export outcome in the dialog's footer (X2):** `ExportDialogs.test.jsx`.
- **Rule 4.3's "Skip" button is outlined (V2):**
  `HeatComponent.startFinalSeries.integration.test.jsx`.
- **Printed sheets' markup (P1, P2, P3):** three assertions in
  `exportDocuments.test.ts`.

### Before and after: the pairs worth a look

Before is in `e2e-ui-tour-before/`, after in `e2e-ui-tour/` (both ignored
by git). Same file name unless two are given.

1. `20-leaderboard.png`: 9 boats, even columns, fleet band and navy
   headings.
2. `23-leaderboard-edit.png`: 7 boats and most of an 8th instead of 3;
   one-line banner.
3. `16-scoring-partial.png`: the whole heat on one screen; "race Q4".
4. `10-heats.png`: the round bar; sail number first.
5. `35-heats-final.png`: "Race 2 not scored yet" on every fleet.
6. `04-event-page.png`: 8 boats; the quiet "Entries are closed".
7. `03-landing-with-event.png`: one row with "Open".
8. `30-history.png`: the list has the height; backup is one row.
9. `22-export-results-dialog-qualifying.png`: the options; Close.
10. `big/b02-scoring-20-twelve.png`: the unknown sail numbers are said
    under the typing box, not on top of the finish list.
11. `big/b04-scoring-20-scrolled.png`: the typing box stays in view.
12. `extra/x10-heats-created.png`: Recreate Heats at the far end; "Move…".
13. `extra/x05-entries-before-racing-full.png`: the add-sailor form.
14. Before `extra/x22-final-edit-rdg2-picker.png`, after
    `extra/x17-edit-rdg2-dialog.png`: the RDG2 question.
15. Before `extra/x19-export-results-after-save.png`, after
    `extra/x16-export-results-after-save.png`: "Saved …" in the footer.
16. Before `extra/x24-problem-report.png`, after
    `extra/x18-problem-report.png`.
17. Before `extra/x15-compare-start.png`, after
    `extra/x13-compare-start.png`: the instruction line.
18. `narrow-long/24-leaderboard-edit.png`: ten races at 1280×720.
19. After only: `extra/x12-leaderboard-scrolled-down.png`: boat 24 with the
    headings still in view.
20. `sample-heats.pdf`; and before `extra/sample-results-final-en.pdf`,
    after `sample-results-en.pdf` (Bronze starts page 2 whole).

## 1. Verdict

**The app is clear, readable and close to harmonious. It is not yet fast to
work in on a small laptop, and two labels on the Scoring page say the wrong
thing.**

What is already good: one navy and blue look, dark text and borders that
hold up in sunlight, messages that say what to do, dialogs whose buttons name
the action with the safe choice first, and finish entry that works from the
keyboard alone. The printed results are well balanced.

The three changes that would help the race officer most:

1. **Make the working tables denser and keep their headers in view** (B1,
   B2, B3, S1). Today a 768-pixel screen shows 7 boats of the leaderboard and
   3 boats in edit mode. A small CSS test showed 9 and 6, with nothing
   removed. A 10-boat heat then fits on the scoring screen without scrolling.
2. **Make the Scoring page name races the way the paper does** (H1, H2). In
   Round 4 the button says "Score race 1" while the printed heat list says
   "Q4". In the Final Series every fleet shows a green "Scored" badge next to
   "Race 2 · 0 of 3 fleets scored".
3. **Keep messages off the place the officer clicks next** (S2, S3, X2). A
   mistyped sail number raises a message that sits on the finish list's
   buttons until it is closed. "Export complete" covers the Save buttons of
   the export dialog.

One finding breaks a hard limit of the brief: the race column headings of the
leaderboard (Q1, Q2, F1 …) are white on a lightened colour at about 3.9 to
4.3 : 1, below the required 4.5 : 1 (B4).

## 2. Proposed visual system

### How it is today (counted, not estimated)

Counted in `App.css` and the five small CSS files (3,615 lines) and in the
components:

| What               | Today                                                                                                                                          |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| Font sizes         | 21 different values. Eleven of them lie between 0.8 and 1.05rem (0.88, 0.9, 0.92, 0.93, 0.95 …)                                                |
| Padding            | 59 different values                                                                                                                            |
| Gaps               | 18 different values                                                                                                                            |
| Corner radius      | 4 tokens, plus 10 one-off values (3, 4, 6, 8, 9, 10, 12, 14px …)                                                                               |
| Colours            | Tokens are used well. Outside them: 25 hard-coded colours and 37 `rgba()` values in CSS, about 40 more in the leaderboard components           |
| Inline styles      | 81 `style={{…}}` in components, 59 of them in the leaderboard                                                                                  |
| Buttons            | 6 looks (plain blue, green, outline, pale, red, grey) + 9 one-off button classes + 2 buttons styled inline (the RDG2 picker)                   |
| Two "main" colours | Green for most main actions; solid blue for Create Heats, Recreate Heats and Choose CSV File (a button with no class is solid blue)            |
| Table headers      | 6 styles: navy (entries), bright blue (heat cards), pale (scoring), fleet colour (leaderboard), plain (explanation), boxed (conversion notice) |
| Dialogs            | 5 layouts. Close is green in Help and Export, outlined in History and Explanation                                                              |
| Badges and notices | About 9 pill styles and 6 banner styles                                                                                                        |
| Messages (toasts)  | "Saved" and "Success" use the same blue "i" look as a neutral notice                                                                           |

### The target

Each block below is one tick. V2 is the one the other items lean on most.

- [x] **V1. One spacing scale and one type scale**
  - **Phase B:** **done.** Tokens are in `:root` of `App.css` and every stylesheet uses them. Font sizes: 21 values → the 5 tokens (plus the 17px root, one icon, one glyph and one relative size). Gaps: 18 → the scale. Paddings: 59 → the scale (hairlines of 1 to 3px stay). Corner radius: 14 → the 4 tokens. Hard-coded colours outside the tokens: 25 → 3. Inline styles in components: 81 → 14, all of them computed values (a row's stripe, a fleet's colour, a drag cursor). Weights are 400, 600 and 700; 800 only on the page title.
  - **Proposal:** add to `:root` and replace the scattered values with them:
    ```css
    --space-1: 4px;
    --space-2: 8px;
    --space-3: 12px;
    --space-4: 16px;
    --space-5: 24px;
    --space-6: 32px;
    --text-xs: 0.8rem; /* 13.6px, rule tags only */
    --text-sm: 0.9rem; /* 15.3px, buttons, table headings, hints */
    --text-md: 1rem; /* 17px, body, inputs, table cells */
    --text-lg: 1.2rem; /* section and dialog titles */
    --text-xl: 1.9rem; /* page title */
    --control-h: 44px;
    --control-h-sm: 36px;
    --row-h: 44px;
    --row-h-compact: 36px;
    ```
    Map 0.82–0.93rem to `--text-sm`, 0.95–1.05rem to `--text-md`, 1.1–1.2rem
    to `--text-lg`. Weights: 400, 600, 700, and 800 for the page title only.
    Radius: keep the four tokens, remove the ten one-off values.
  - **Value:** medium. **Effort:** M. **Kind:** mechanical.
  - **Risk:** no texts change. Sizes move by a pixel or two, so compare the
    tour screenshots at 1280×720 for wrapped lines.

- [x] **V2. One button set: primary, secondary, quiet, danger; two sizes**
  - **Phase B:** **done.** A button with no class is now the secondary look. Outlined now: Import from backup…, Export starting list…, Start Final Series, Undo round, Export heats…, Show earlier rounds. The grey `btn-secondary` is gone (Skip Rule 4.3 and the CSV import's Cancel are outlined). Every disabled button is pale with a dashed grey edge. Close is outlined everywhere.
  - **Problem:** a button with no class is solid blue and competes with the
    green one. The pale "ghost" button has almost the page's own colour
    (`#e8f3fc` on `#f0f6fc`), so in sunlight its shape vanishes and only the
    words remain.
  - **Proposal:** keep the class names, give each one meaning:
    ```css
    button              /* no class: the SECONDARY look, never solid blue */
    button.btn-success  /* PRIMARY, green: the one next step of a screen or dialog */
    button.btn-outline  /* SECONDARY, white with a 2px blue edge: page-level actions */
    button.btn-ghost    /* QUIET, pale blue: only on white (cards, rows, dialogs) */
    button.btn-danger   /* DANGER, red: only the confirming button of a destructive dialog */
    button.btn-sm       /* 36px high, in rows and cards; the default stays 44px */
    ```
    Page-level actions that are pale today become outlined: Import from
    backup…, Export starting list…, Start Final Series, Undo round, Export
    heats…. Retire the grey `btn-secondary` (one use, "Skip Rule 4.3").
    Close is never green. A disabled outlined button gets a grey dashed edge
    (as Submit Scores already has), so it cannot be mistaken for a live one.
  - **Value:** high. **Effort:** M. **Kind:** design.
  - **Risk:** no texts change. Tests find buttons by name, not by class.

- [x] **V3. One table style**
  - **Phase B:** **done.** One `.data-table` on the entry list, heat cards, scoring table, explanation, conversion notice, CSV preview and the leaderboard. No note asked to keep the gold, silver and bronze heading rows, so the leaderboard has the fleet colour as a band above the table and a navy heading row, with Net green.
  - **Proposal:** one `.data-table`: navy heading row with white 0.9rem bold
    text, 44px rows (`--row-h`), zebra in `--surface-2`, row lines in
    `--border` (today's `--bg-subtle` line is too faint outdoors), numbers
    centred with tabular figures. `.data-table--compact` (36px rows) for heat
    cards and the explanation dialog. The leaderboard looks like the printed
    sheet already does: the fleet colour is a band above the table, the
    heading row is navy, Net is green.
  - **Value:** medium. **Effort:** L. **Kind:** design.
  - **Risk:** none for texts. Several tests use the classes `.heat-column`,
    `.scoring-table`, `.leaderboard-scroll`: keep them.
  - **Note:** if you want to keep the gold, silver and bronze heading rows on
    screen, say so here. B4 fixes their contrast either way.

- [x] **V4. One dialog layout**
  - **Phase B:** **done.** `.dialog` with a fixed title bar, a scrolling body and a fixed pale footer, in the four widths. Used by the question dialogs, Edit sailor, Help, Explanation, History and backups, Report a problem, Export and RDG2. All still use `useDialogFocus`; every `aria-label` and button name is kept, except RDG2's (see B8).
  - **Proposal:** the Edit sailor dialog is the model. Every dialog gets a
    fixed title bar (title, one optional line under it), a body that scrolls,
    and a fixed pale footer: hint on the left, buttons on the right, safe
    choice first, main action last. Four widths: 520px (question), 680px
    (form), 860px (wide), full (export). Apply to Help, Explanation, History
    and backups, Report a problem, Export and the RDG2 picker.
  - **Value:** medium. **Effort:** M to L. **Kind:** design.
  - **Risk:** keep every dialog's `aria-label` and button names. All dialogs
    must still use `useDialogFocus`.

- [x] **V5. Messages, badges and notices: one look per meaning**
  - **Phase B:** **done.** `reportSuccess(title, body?)` is in `utils/userFeedback.ts`; 15 "done" messages moved to it with a title that names what happened (Heats created, Race saved, Leaderboard saved, Sailor and boat added, Event deleted, Backup saved …). The other `reportInfo` calls are neutral notices or refusals and stay blue. One `.pill` and one `.notice`, four tones each, replace the pill and banner styles. **Done differently in one point:** the Qualifying / Final Series badges are both neutral blue now. They were green and amber, which now mean "done" and "needs attention". Tests changed: see the list at the end.
  - **Problem:** "Leaderboard saved", "Export complete" and "Heats created
    successfully!" wear the blue "i" of a neutral notice. Green means "done"
    everywhere else. Many say "Success" as their title, which tells nothing.
  - **Proposal:** add `reportSuccess` beside `reportInfo` in
    `utils/userFeedback.ts`: green edge, tick icon, a title that names what
    happened ("Heats created", "Race saved"). Move the "done" messages to
    it (about 20 of the 37 `reportInfo` calls). One `.pill` class with four tones and one `.notice` class
    with four tones replace the nine pill and six banner styles. Meanings:
    green = done or next step, blue = neutral, amber = waiting or needs
    attention, red = danger, error or penalty code.
  - **Value:** medium. **Effort:** M. **Kind:** mechanical.
  - **Risk:** the title "Success" and the word "successfully" are checked in
    1 e2e file and 2 jsdom files. "Leaderboard saved" is checked in 1 jsdom
    file. Keep the body texts or change the tests with them.

## 3. Items, screen by screen

### Landing: events list and creating an event

- [x] **L1. An event row does not say how to open it**
  - **Phase B:** **done, slightly differently.** One row per event, no inner box, pencil and bin as two equal quiet icons. "Open" is drawn at the right end of the row's own button, not as a second button: the row then has one name for the keyboard, screen readers and the tests.
  - **Seen in:** `03-landing-with-event.png`
  - **Problem:** the event is a box inside a card. Clicking the box opens
    it, but nothing says so. The pencil has a round background, the bin has
    none. A first-time officer hunts for an "Open" button.
  - **Proposal:** one row per event, no box in a box. On the right: an
    outlined "Open" button, then pencil and bin as two equal quiet icons. The
    whole row stays clickable.
  - **Value:** medium. **Effort:** S. **Kind:** design.
  - **Risk:** tests open the event by clicking its name. Keep that working.

- [x] **L2. The help text under the advanced options is bold and heavy**
  - **Phase B:** **done.**
  - **Seen in:** `02-landing-advanced.png`
  - **Problem:** three to seven lines of bold grey text under each select
    look more important than the field labels.
  - **Proposal:** hint text at normal weight, `--text-sm`,
    `--text-secondary`. Do not make it paler.
  - **Value:** low. **Effort:** S. **Kind:** mechanical. **Risk:** none.

- [x] **L3. The delete dialog names a button that does not exist**
  - **Phase B:** **done.**
  - **Seen in:** `extra/x03-landing-delete-confirm.png`
  - **Problem:** it says the backup opens with "Import event from backup".
    The button on the page is "Import from backup…".
  - **Proposal:** use the button's exact words in `EventList.tsx`.
  - **Value:** low. **Effort:** S. **Kind:** mechanical.
  - **Risk:** no test checks this sentence.

### Entries: sailors and boats

- [x] **E1. The entry list shows too few boats**
  - **Phase B:** **done.** Rows are 45px (they were 67px): 8 boats on the first screen instead of 5.
  - **Seen in:** `04-event-page.png`, `05-event-page-full.png`
  - **Problem:** each row is 67px high because of the 44px icon buttons plus
    padding. Five boats fit on the first screen. Thirty boats take four
    screens to check against the paper entry forms.
  - **Proposal:** 44px rows: cell padding 4px 16px in this table, icon
    buttons 44px wide and 36px high. About 30 boats then take two screens.
  - **Value:** medium. **Effort:** S. **Kind:** mechanical. **Risk:** none.

- [x] **E2. The add-sailor form has two odd fields**
  - **Phase B:** **done.** Row 1: First name, Surname, Club. Row 2: Sail number, Country, Subgroup, Boat model. Club and the "Boats on file" search box have the standard border, radius and height. Tab order: first name, surname, club, sail number, country, subgroup, model.
  - **Seen in:** `extra/x05-entries-before-racing-full.png`,
    `extra/x06-entries-tab-boats-on-file.png`
  - **Problem:** Club has a thin grey border, unlike every other field, and
    sits alone on a third row. The "Boats on file" search box (the one
    `react-select`) has its own square grey look.
  - **Proposal:** row 1: First name, Surname, Club. Row 2: Sail number,
    Country, Subgroup, Boat model. Give Club and the search box the standard
    input border, radius and height.
  - **Value:** medium. **Effort:** M. **Kind:** design.
  - **Risk:** keep the labels. Check the tab order: name, surname, club,
    sail number, country.

- [x] **E3. The example texts are from another class**
  - **Phase B:** **done.** Also the club example: "e.g. JK Opatija".
  - **Seen in:** `extra/x05-entries-before-racing-full.png`
  - **Problem:** "e.g. Antonio", "e.g. Luksic", "e.g. 207386", "e.g. ILCA".
    An IOM sail number has two or three digits, and ILCA is a dinghy.
  - **Proposal:** "e.g. Ivan", "e.g. Horvat", "e.g. 112", "e.g. IOM".
  - **Value:** low. **Effort:** S. **Kind:** mechanical.
  - **Risk:** no test looks for these placeholders.

- [x] **E4. A permanent amber warning for something that is not a problem**
  - **Phase B:** **done.** "Entries are closed: a race has been scored." in the list's title row; the amber banner is gone. One e2e test and one jsdom test looked for the old sentence and were changed.
  - **Seen in:** `04-event-page.png`, `34-event-page-final.png`
  - **Problem:** "No more sailors or boats can be added because a race has
    already been scored" stays in amber for the rest of the event. Amber
    should mean "look at this now".
  - **Proposal:** a quiet line in the list's title row: "Entries are closed:
    a race has been scored." No amber.
  - **Value:** low. **Effort:** S. **Kind:** mechanical.
  - **Risk:** check `e2e/` for the old sentence before changing it.

### Scoring page: heats and the round bar

- [x] **H1. "Score race 1" in Round 4**
  - **Phase B:** **done.** In a qualifying round of several heats the card says "Score this heat" and "Undo this heat". The scoring screen says "Heat C4 · race Q4" in its context line and "Finish order · Heat C4 · race Q4" over the finish list ("race F2" in the Final Series, "race Q3" in one fleet). "Score race N" stays in one fleet and the Final Series. 8 e2e files and 1 jsdom file were changed with the text.
  - **Seen in:** `10-heats.png`, `11-heats-full.png`, `16-scoring-partial.png`,
    `sample-heats.pdf`
  - **Problem:** in a qualifying round of several heats, each heat sails
    once, so the card always says "Score race 1" and "Undo race 1", and the
    scoring screen says "Finish Order — Race 1". The round bar says "Round 4"
    and the printed sheet says "Race to be sailed: Q4". An officer with the
    Q4 sheet in hand sees "race 1" and stops to think.
  - **Proposal:** in a several-heat qualifying round the card says "Score
    this heat" and "Undo this heat". The scoring screen says "Finish order ·
    Heat C4 · race Q4". Keep "Score race N" where N is real: one fleet, and
    the Final Series.
  - **Value:** high. **Effort:** M (because of tests). **Kind:** mechanical.
  - **Risk:** "Score race" is used by 9 e2e files and 2 jsdom files, "Undo
    race" by 3 jsdom files, and the buttons' `aria-label`s contain it. Change
    the tests with the text.

- [x] **H2. Final Series: a green "Scored" badge on a fleet that still has to sail**
  - **Phase B:** **done.** In the Final Series and in one fleet the badge is "Race 2 not scored yet" (amber) or "Race 2 scored" (green), from the event status.
  - **Seen in:** `35-heats-final.png`
  - **Problem:** the round bar says "Race 2 · 0 of 3 fleets scored". Each
    fleet card says "✓ Scored", because race 1 was. The two contradict each
    other at the moment the officer decides which fleet to score.
  - **Proposal:** the badge speaks about the race being sailed: amber "Race
    2 not scored yet", green "Race 2 scored". (`HeatColumn.tsx`, from the
    event status the round bar already reads.)
  - **Value:** high. **Effort:** S. **Kind:** mechanical.
  - **Risk:** no test checks the badge text.

- [x] **H3. Create Heats is blue and second in line; Recreate Heats is loud**
  - **Phase B:** **done.** Before heats exist: Export heats… is hidden and Create Heats is green. After: "Number of heats" and an outlined Recreate Heats sit at the right end of the bar.
  - **Seen in:** `extra/x08-heats-empty.png`, `extra/x10-heats-created.png`
  - **Problem:** before heats exist, the first thing in the card is a
    disabled "Export heats…", and the real next step, Create Heats, is blue,
    not green. After that, "Recreate Heats", which throws the draw away,
    stays as a solid blue button between the round bar and the heats.
  - **Proposal:** before: hide Export heats…, make Create Heats the green
    button. After: move "Number of heats" and "Recreate Heats" to the right
    end of the bar as an outlined button. It already disappears after the
    first race.
  - **Value:** medium. **Effort:** S. **Kind:** design.
  - **Risk:** "Create Heats" and "Recreate Heats" are used by 3 e2e and 4
    jsdom files. Keep both names.

- [x] **H4. Start Final Series sits right beside the next step, from Round 1 on**
  - **Phase B:** **done.** Green next step on the left; on the right, apart: Export heats…, Undo round, Start Final Series, all outlined.
  - **Seen in:** `10-heats.png`, `extra/x10-heats-created.png`
  - **Problem:** it ends the qualifying series, yet it is the nearest
    neighbour of the green button in every round, even before any race.
  - **Proposal:** green next step on the left. On the right, apart: Export
    heats…, Undo round, Start Final Series, all outlined. It stays clickable
    and keeps explaining why it is refused.
  - **Value:** medium. **Effort:** S. **Kind:** design.
  - **Risk:** none, the names stay.

- [x] **H5. Moving a boat to another heat is drag-only, and nothing says so**
  - **Phase B:** **done, both (a) and (b).** There was no note about (b), and the item was ticked whole, so I built both: the hint line, and a "Move…" menu in each row while heats can still be changed. The menu asks the same question as a drop. If you do not want (b), say so: it is one column in `HeatColumn.tsx`.
  - **Seen in:** `extra/x10-heats-created.png`; read in `HeatColumn.tsx`
  - **Problem:** before racing, a boat changes heat by dragging her row.
    There is no hint and no keyboard way. Dragging on a touchpad is the
    hardest gesture there is.
  - **Proposal:** (a) a line under the round bar while heats can still be
    changed: "To move a boat to another heat, drag her row." (b) a small
    "Move to…" menu on each row, which also works from the keyboard.
  - **Value:** medium. **Effort:** S for (a), M for (b). **Kind:** mechanical.
  - **Risk:** none for (a). Write in your note whether you want (b) too.

- [x] **H6. Heat cards: the sail number is the last and narrowest column**
  - **Phase B:** **done.** Sail #, Sailor, Country. The heading is "Sailor" (it was "Sailor Name").
  - **Seen in:** `10-heats.png`
  - **Problem:** the officer and the sailors look boats up by sail number.
    The printed heat list puts it first. The screen puts it last.
  - **Proposal:** column order Sail #, Sailor, Country, as on paper.
  - **Value:** low. **Effort:** S. **Kind:** design.
  - **Risk:** check `HeatColumn.test.tsx` for column order.

### Scoring page: entering the finish order

- [x] **S1. The scoring screen does not fit a heat on the screen**
  - **Phase B:** **done.** One line: Back to Heats, the series, the heat and its race. Boat rows are 44px, finish rows 46px. A 10-boat heat shows whole at 1366×768 and at 1280×720.
  - **Seen in:** `15-scoring-empty.png`, `17-scoring-partial-full.png`,
    `big/b02-scoring-20-twelve.png`, `exp/16-scoring-partial.png`
  - **Problem:** 300px of titles come before the work starts (event name,
    Back to Heats, a heat bar, two more headings). Boat rows are 61px,
    finish rows 68px. A 20-boat heat is 1,220px of boats and 1,360px of
    finish list on a 768px screen.
  - **Proposal:** Back to Heats, the series badge and the heat name in one
    line. Boat rows 44px (penalty menu 36px high), finish rows 46px. I
    tested the row heights: a 10-boat heat then shows every boat and the
    whole finish list at once (`exp/16-scoring-partial.png`).
  - **Value:** high. **Effort:** M. **Kind:** design.
  - **Risk:** none for texts. The page must still begin with `EventHeader`.

- [x] **S2. The typing box scrolls away**
  - **Phase B:** **done.** The typing box is inside the sticky bar, with the count and Submit Scores.
  - **Seen in:** `big/b04-scoring-20-scrolled.png`
  - **Problem:** the count and Submit Scores stay at the top when the page
    scrolls. The box where sail numbers are typed does not, so after looking
    down the boat list the officer scrolls back up to type.
  - **Proposal:** put the "Type sail numbers" row inside the sticky bar
    (`.finish-actionbar`).
  - **Value:** medium. **Effort:** S. **Kind:** mechanical. **Risk:** none.

- [x] **S3. A mistyped sail number raises a message on top of the finish list**
  - **Phase B:** **done.** Under the typing box, in red: "Unknown sail numbers. Not in Heat A1: 121, 135. Check the list on the left." It goes with the next entry. No toast. I put the two other typing messages there too ("Which boat?" when two boats share a number, and "Already in the finish order"), so nothing typed raises a toast. The jsdom test was changed to read the page.
  - **Seen in:** `big/b02-scoring-20-twelve.png`
  - **Problem:** "Unknown sail numbers" appears bottom right and stays until
    closed. With five or more boats entered it covers the move, tie and
    remove buttons of the finish list. This is the most common slip on this
    screen.
  - **Proposal:** show it under the typing box, in the page, in red: "Not in
    Heat B1: 121, 135. Check the list on the left." It clears with the next
    entry. No toast.
  - **Value:** high. **Effort:** M. **Kind:** mechanical.
  - **Risk:** "Unknown sail" is checked in 1 jsdom file. Keep the words.

- [x] **S4. The "=" button explains itself only on hover**
  - **Phase B:** **done, then redone after the owner tried it.** "= Tie"
    was still not understood: pressing it only changed a number in the place
    box. Now the button says "Tie with above" (and "Untie" once pressed), the
    boats that are level are drawn as one joined blue block, and each tied
    row says it in words: "Level with 12 and 13: they share place 2". The
    `aria-label` is kept. See `e2e-ui-tour/big/b05-scoring-20-tie.png`.
  - **Seen in:** `16-scoring-partial.png`
  - **Problem:** ↑ ↓ and ✕ are clear. "=" means "tied with the boat above",
    which a first-time officer cannot guess.
  - **Proposal:** label it "= Tie", and "Tied" when on.
  - **Value:** low. **Effort:** S. **Kind:** mechanical.
  - **Risk:** keep the `aria-label`.

- [x] **S5. The count of boats still to score is the smallest text on the screen**
  - **Phase B:** **done.** "4 / 10" large and bold, then "6 to go"; green "All 10 scored · ready to submit" when complete. Two e2e files looked for the old sentence and were changed.
  - **Seen in:** `16-scoring-partial.png`
  - **Problem:** "4 of 10 boats scored — 6 remaining" is small grey text. It
    is the one number that says whether the race can be submitted.
  - **Proposal:** "4 / 10" at `--text-lg`, bold, then "6 to go". Green "All
    10 scored" when complete.
  - **Value:** low. **Effort:** S. **Kind:** design.
  - **Risk:** check the jsdom tests of `ScoringInputComponent` for the old
    sentence.

### Leaderboard

- [x] **B1. Leaderboard rows are 61px high by accident**
  - **Phase B:** **done.** Rows are 45px: 9 boats on the first screen instead of 7.
  - **Seen in:** `20-leaderboard.png`, `extra/x12-final-leaderboard.png`,
    `exp/20-leaderboard.png`
  - **Problem:** the Net number is a button (it opens the explanation). It
    inherits the global button's 44px minimum size and shadow, so it shows as
    a round raised disc and stretches every row. From the CSS (not seen in a
    screenshot): on hover it also takes the global solid blue background
    under its dark green number.
  - **Proposal:** in `.score-explain-btn`: `min-height: 0; min-width: 0;
box-shadow: none;` and no background on hover. Rows become 45px. Tested:
    9 boats visible instead of 7, and 30 boats take 1,350px instead of 1,830.
  - **Value:** high. **Effort:** S. **Kind:** mechanical. **Risk:** none.

- [x] **B2. Edit mode shows three boats at a time**
  - **Phase B:** **done.** Place box and code menu side by side: rows are 45px, 7 boats and most of an 8th on the first screen instead of 3. The closed menu shows the chosen code alone ("DNF"); the open menu and the tooltip have the full wording. Labels and classes are kept.
  - **Seen in:** `23-leaderboard-edit.png`, `narrow-long/24-leaderboard-edit.png`,
    `exp/23-leaderboard-edit.png`
  - **Problem:** each cell stacks the place box on the code menu, so rows
    are 91px. With ten races at 1280×720 the officer sees about 2.5 boats by
    4.5 races and scrolls both ways to find one cell.
  - **Proposal:** place box (50px) and code menu side by side. Rows become
    51px. Tested: 6 boats visible instead of 3. With many races the menu must
    be about 62px wide so a column is no wider than today.
  - **Value:** high. **Effort:** M. **Kind:** design.
  - **Risk:** keep the labels "Race N value" and "Race N status" and the
    classes `race-cell-input`, `race-cell-status` (used by e2e tests).

- [x] **B3. The column headings scroll away**
  - **Phase B:** **done.** The table scrolls inside its own box (both ways), so the heading row stays. See `extra/x12-leaderboard-scrolled-down.png`.
  - **Seen in:** `21-leaderboard-full.png`, `extra/x13-final-leaderboard-full.png`
  - **Problem:** below the first screen nothing says which column is Q6 and
    which is Q7. In edit mode that is how a result lands in the wrong race.
    The headings are meant to stick, but they cannot inside the sideways
    scrolling box.
  - **Proposal:** when a table is taller than the window, give
    `.leaderboard-scroll` `max-height: calc(100vh - 96px); overflow: auto`,
    so the heading row sticks at the top of the table's own scroll area. The
    Rank, Name and Sail # columns keep sticking as today.
  - **Value:** high. **Effort:** M. **Kind:** design.
  - **Risk:** the tour and some e2e tests scroll `.leaderboard-scroll`
    sideways: re-run them.

- [x] **B4. Race column headings are below the 4.5 : 1 limit**
  - **Phase B:** **done.** Race headings are white on navy (14 : 1) with a line between columns. The in-progress heading is full white, italic, with a dashed edge. The fleet bands are 5.2 : 1 or better.
  - **Seen in:** `20-leaderboard.png`, `extra/x12-final-leaderboard.png`;
    computed from `TablePieces.tsx` and `leaderboardUtils.ts`
  - **Problem:** race headings get a 15% white layer over the heading
    colour. White text on the result: Qualifying 4.16, Gold 3.85, Silver
    4.11, single fleet 4.26. The "Q4\*" heading of a round in progress is
    75% white on that, lower still. The plain heading colours are fine (5.2
    to 7.9).
  - **Proposal:** remove the white layer; separate race columns with a 1px
    line. The in-progress heading: full white, italic, dashed edge.
  - **Value:** high. **Effort:** S. **Kind:** mechanical. **Risk:** none.

- [x] **B5. Two places still fade text with opacity**
  - **Phase B:** **done.** Both are solid `--text-muted` on `--bg-subtle` (6.5 : 1).
  - **Seen in:** `extra/x20-final-edit.png` (the "16" beside DNS); CSS
  - **Problem:** in edit mode the points of a cell with a code are shown at
    45% opacity, about 2.8 : 1. Discarded scores in the compare panel are at
    62%, about 3.8 : 1. The project's own rule is no opacity for disabled or
    secondary text.
  - **Proposal:** solid `--text-muted` on `--bg-subtle` for both.
  - **Value:** medium. **Effort:** S. **Kind:** mechanical. **Risk:** none.

- [x] **B6. Race columns have different widths**
  - **Phase B:** **done differently.** Every race column has one width. The spare width goes to an empty last column, not to Name: Name's width is fixed, because the columns that stay in place while scrolling are positioned from it.
  - **Seen in:** `20-leaderboard.png` (Q1 92px, Q2 163px)
  - **Problem:** the table stretches to the page and hands the spare width
    to some race columns. The eye cannot run down evenly spaced columns.
  - **Proposal:** one fixed width for every race column; spare width goes to
    Name.
  - **Value:** low. **Effort:** S. **Kind:** design. **Risk:** none.

- [x] **B7. Compare gives no visible instruction**
  - **Phase B:** **done.** A line under the toolbar as soon as Compare is on: "Click two boats to compare them.", then "Now click a second boat.", then where the comparison is. Exit Compare is outlined.
  - **Seen in:** `extra/x15-compare-start.png`
  - **Problem:** after pressing Compare the rows get tighter and the button
    turns into a green "Exit Compare". Nothing on screen says "click two
    boats". The hint exists but appears only after the first click.
  - **Proposal:** show the line "Click two boats to compare them" under the
    toolbar as soon as Compare is on. "Exit Compare" is outlined, not green.
  - **Value:** medium. **Effort:** S. **Kind:** mechanical.
  - **Risk:** check `ComparePanel.steps.test.tsx`.

- [x] **B8. The RDG2 race picker is a foreign object**
  - **Phase B:** **done.** A centred dialog: "RDG2 for GER 170 in Q9: average of which races?", tick boxes in columns, Cancel, then green "Use these races". The button was "Apply" and the dialog's name was "Select races for RDG2"; no test used either. With no other race in the series the dialog now says so.
  - **Seen in:** `extra/x22-final-edit-rdg2-picker.png`,
    `narrow-long/26-leaderboard-edit-rdg2-scrolled-right.png`
  - **Problem:** a small pop-up with its own square buttons, styled inline.
    It sticks to the window's right edge and covers Save Changes. It does not
    say for which boat and race the redress is.
  - **Proposal:** a centred dialog in the standard layout (V4). Title: "RDG2
    for GER 170 in F2: average of which races?". Tick boxes in columns.
    Buttons: Cancel, then green "Use these races".
  - **Value:** medium. **Effort:** M. **Kind:** design.
  - **Risk:** the tour finds it by `role="dialog"` with "RDG2" in its name;
    2 e2e files press "Apply". Keep the name or change them together.

- [x] **B9. The editing banner is three lines that never go away**
  - **Phase B:** **done.** One line; the rest is behind "How editing works".
  - **Seen in:** `23-leaderboard-edit.png`
  - **Problem:** it pushes the table 120px down for as long as editing
    lasts. The officer reads it once.
  - **Proposal:** one line: "Editing: type a place or pick a code. Nothing
    is saved until you press Save Changes." The rest behind "How editing
    works".
  - **Value:** low. **Effort:** S. **Kind:** mechanical.
  - **Risk:** no test looks for "Editing results".

### Export dialog

- [x] **X1. Close is green, like the main action**
  - **Phase B:** **done.** Also the Close of Report a problem's last screen.
  - **Seen in:** `08-export-starting-list-dialog.png`,
    `22-export-results-dialog-qualifying.png`, `33-help.png`
  - **Problem:** in Export, PDF and Close are both green. In Help, Close is
    green too. In History and Explanation it is outlined.
  - **Proposal:** Close is outlined in every dialog (`ExportDialog.tsx`,
    `HelpModal.tsx`).
  - **Value:** medium. **Effort:** S. **Kind:** mechanical. **Risk:** none.

- [x] **X2. "Export complete" covers the Save buttons and shows a very long path**
  - **Phase B:** **done.** The dialog's footer says "✓ Saved <file>" with the folder beside it, cut in the middle (the whole path is its tooltip). No toast. The jsdom test was changed to read the footer.
  - **Seen in:** `extra/x19-export-results-after-save.png`,
    `40-final-leaderboard-edit.png`
  - **Problem:** the message lands on PDF, Excel and HTML, the buttons the
    officer presses next. It shows the whole file path broken over five
    lines.
  - **Proposal:** while the dialog is open, show the result in its footer:
    "✓ Saved Kup_Kvarnera_2026_results.pdf" with the folder beneath, cut in
    the middle. No toast.
  - **Value:** medium. **Effort:** M. **Kind:** mechanical.
  - **Risk:** no test checks "Export complete".

- [x] **X3. Half of the options are below the fold**
  - **Phase B:** **done.** Plain group titles with a rule between groups, tighter fields, the logo as one row. At 768px the column now shows Document, Logo and the start of Signatures.
  - **Seen in:** `22-export-results-dialog-qualifying.png`
  - **Problem:** at 768px the option column shows Document and Logo only.
    Signatures, columns and sorting need scrolling inside a narrow column.
    The framed groups spend much of the height on frames.
  - **Proposal:** plain group titles in place of frames, tighter gaps, the
    logo as one compact row.
  - **Value:** low. **Effort:** M. **Kind:** design.
  - **Risk:** keep every option's label.

### Printed documents

- [x] **P1. The results sheet uses small type even when there is room**
  - **Phase B:** **done differently, and it needs your decision.** The row size now grows as far as the page has room, up to 10.5pt, with Rank and Net a step larger (12pt beside 10.5pt), for sheets of 8 races or fewer. Discards are in the darker grey, like Total. But in portrait there is room for the full size only up to 3 races; with 4 to 7 races the gain is small (the sample, 5 races, prints at 9.3pt). Landscape gives the full 10.5pt up to 8 races. I did not change what "Automatic" orientation picks. **If you want Automatic to choose landscape for 4 to 8 races, say so.** It costs a second page for 30 boats.
  - **Seen in:** `extra/sample-results-final-en.pdf`
  - **Problem:** rows are about 9pt whatever the number of races. On a
    notice board, a step away, the grey bracketed discards and the grey Total
    are hard to read.
  - **Proposal:** in `resultsDocument.ts`, pick the row size from the number
    of race columns: 8 or fewer, 10.5pt rows with Rank and Net at 12pt.
    Discards and Total in the darker grey.
  - **Value:** medium. **Effort:** M. **Kind:** design.
  - **Risk:** `exportDocuments.test.ts` checks the built document; adjust it
    if it pins sizes. Codes stay as RRS A10 names them.

- [x] **P2. A fleet can leave three rows alone on the next page**
  - **Phase B:** **done, half seen.** A fleet that fits on a page stays on one: in the sample, Bronze now starts page 2 whole (it left boats 28 to 30 alone before). A fleet longer than a page can still break, but not within its first or last five rows. I have not seen that second rule in a PDF: the tour has no fleet longer than a page.
  - **Seen in:** `extra/sample-results-final-en.pdf` (Silver, boats 28–30)
  - **Problem:** a reader of page 1 thinks Silver ends at 27.
  - **Proposal:** keep a fleet on one page when it fits; otherwise never
    leave fewer than five rows on either side of the break.
  - **Value:** low. **Effort:** S. **Kind:** mechanical. **Risk:** none.

- [x] **P3. Heat list: the sail number does not stand out**
  - **Phase B:** **done.** Sail # is 14pt bold. Subgroup and Boat model are off by default, with two tick boxes under "Columns" in the Export heats dialog. The list is no longer than before: two heats of ten still share a page.
  - **Seen in:** `sample-heats.pdf`
  - **Problem:** sailors find themselves by sail number. It is the same
    size as the name. "Subgroup" and "Boat model" repeat "M" and "IOM" on
    every row.
  - **Proposal:** Sail # at 14pt bold. Subgroup and Boat model off by
    default, as tick boxes like the starting list has.
  - **Value:** medium. **Effort:** S. **Kind:** design.
  - **Risk:** `exportDocuments.test.ts` may check the heat list's columns.

### History, help and problem report

- [x] **D1. The history list gets a third of its own dialog**
  - **Phase B:** **done.** Backup file is one row above the footer. The filter moved into the title bar. The list shows about 2.5 entries instead of 1.5.
  - **Seen in:** `30-history.png`, `31-history-go-back-question.png`
  - **Problem:** the Backup file box takes 160px at the bottom, always. The
    list above shows about one and a half entries at 768px. The list is why
    the officer opened the dialog.
  - **Proposal:** Backup file becomes one row: title, Save backup file…,
    Restore from file…, the explanation as one line of hint. The list takes
    the rest. The title bar stays fixed (V4).
  - **Value:** medium. **Effort:** M. **Kind:** design.
  - **Risk:** check `EventHistoryDialog.test.jsx`.

- [x] **D2. The help text describes an older app**
  - **Phase B:** **done.**
  - **Seen in:** `33-help.png`
  - **Problem:** it says "go to _Heat Race_" (the page is called Scoring)
    and "select the heat and press _Undo Race_" (each heat card now has its
    own Undo). The dialog is titled "Help & glossary", the menu says "Help
    and glossary".
  - **Proposal:** rewrite those two sentences with today's names; one
    spelling of the title.
  - **Value:** medium. **Effort:** S. **Kind:** mechanical.
  - **Risk:** "Help and glossary" is used by 1 e2e and 1 jsdom file. Keep
    that spelling.

- [x] **D3. Report a problem scrolls as one long page**
  - **Phase B:** **done.**
  - **Seen in:** `extra/x24-problem-report.png`
  - **Problem:** the title and the Send button scroll away, the scrollbar
    cuts the rounded corner, and the text areas have thinner borders than
    the other fields.
  - **Proposal:** the standard layout (V4), with the standard input border.
  - **Value:** low. **Effort:** M. **Kind:** design.
  - **Risk:** `e2e/problem-report.spec.ts` fills this form: keep the labels.

### Shared pieces

- [x] **T1. A blue strip shows at the top left whenever a dialog is open**
  - **Phase B:** **done.**
  - **Seen in:** `06-sailor-edit-dialog.png`, `19-discard-dialog.png`,
    `29-explain.png`
  - **Problem:** the hidden "skip to content" link sticks out 6px above the
    dimmed page.
  - **Proposal:** hide `.skip-link` with `transform: translateY(-200%)`
    until it has focus.
  - **Value:** low. **Effort:** S. **Kind:** mechanical. **Risk:** none.

- [x] **Z1. The visual tour shows stale and missing screens**
  - **Phase B:** **done.** The tour reloads the window after every step it seeds through IPC, and starts the Final Series through the screen, so the final screens and the sample results PDF are right. New screens are in `e2e-ui-tour/extra/` (x01 to x20) and `big/` (b01 to b04); the numbered screenshots keep their numbers, so two runs compare file by file. The Rule 4.3 question is shot only with `UI_TOUR_EXTRA_ROUNDS=2` or `3`.
  - **Seen in:** `36-final-leaderboard.png`, `38-export-results-dialog-final.png`
  - **Problem:** the tour starts the Final Series through direct calls, so
    the leaderboard on screen is not refreshed. Its "final" screenshots and
    its sample results PDF show the qualifying series. This is a fault of
    the tour, not of the app. The tour also has no picture of: entries before
    racing (three tabs), no heats yet, creating heats, the Start Final Series
    questions, the final leaderboard, Compare, the RDG2 picker, Report a
    problem, editing and deleting an event, and a full 20-boat heat.
  - **Proposal:** in `e2e/ui-tour.spec.ts`, reload the window after the
    Final Series is seeded, and add those screens.
  - **Value:** medium (Phase B needs it to compare before and after).
    **Effort:** M. **Kind:** mechanical.
  - **Risk:** none, the tour runs only with `UI_TOUR=1`.

## 4. Quick wins

High or medium value, under an hour each:

- High: **H2**, **B1**, **B4**
- Medium: **L1**, **E1**, **H3**, **H4**, **H5** (the hint line only),
  **S2**, **B5**, **B7**, **X1**, **P3**, **D2**

B1, B4 and H2 together are perhaps an hour and remove the worst of the
leaderboard height, the contrast fault and the contradicting badge.

## 5. Leave as is

I looked at these and they are right. Nobody needs to look again.

- **The look itself:** navy and ocean blue, 17px base size, dark secondary
  text and dark borders. All main colour pairs pass: white on blue 5.2, on
  green 5.3, on red 5.3; muted text on white 7.6.
- **The navbar:** three levels, the open section in white. It does not stay
  on screen when the page scrolls; making it stay would cost 64px of a 768px
  screen for good.
- **Question dialogs:** safe choice first and focused, the button names the
  action, red only on the destructive button (`19-discard-dialog.png`,
  `extra/x03-landing-delete-confirm.png`).
- **The Edit sailor dialog:** the best dialog in the app, and the model for
  V4.
- **Finish entry from the keyboard:** type sail numbers, Enter, Ctrl/Cmd +
  Enter to submit. The box has focus when the screen opens.
- **The dashed Submit Scores button** while boats are missing, and the amber
  "Not scored" rows after a refused submit.
- **Leaderboard content:** Rank, Name and Sail # stay while races scroll;
  the round in progress is greyed with a note; codes in red with their
  points; discards in brackets; Total grey, Net green.
- **Text fields, not number fields,** for places and points.
- **Where toasts appear** (bottom left; bottom right on the scoring
  screen), apart from the two cases in S3 and X2.
- **The export dialog's live preview** and its row of format buttons.
- **The printed results as a whole:** header, PROVISIONAL mark, fleet
  bands, legend, signature lines, page numbers.
- **The event name repeated in each heat's band** on the heat list (useful
  when the page is cut into strips).
- **The go-back question in History:** it lists what will be taken back
  before asking.
- **The explanation dialog's content** and its rule tags.
- **Focus ring, reduced-motion rule, 44px buttons, 20px tick boxes,**
  dd.mm.yyyy dates.
- **Fleet colours as identity** (the dot and band for Gold, Silver, Bronze).

## 6. The two CSS tests I ran

Both were appended to the CSS, the tour was re-run, and both were undone
with `git checkout -- src/renderer/App.css
src/renderer/pages/LeaderboardPage/LeaderboardPage.css`. The app was built
again afterwards. Results are in `e2e-ui-tour/exp/`.

1. **Leaderboard density** (B1, B2): the Net button without its inherited
   size and shadow; place box and code menu side by side.
   - View: rows 61 → 45px, 7 → 9 boats visible (`exp/20-leaderboard.png`).
   - Edit: rows 91 → 51px, 3 → 6 boats visible
     (`exp/23-leaderboard-edit.png`).
2. **Scoring density** (S1): boat rows with 3px padding and a 36px penalty
   menu; finish rows with 38px controls.
   - Boat rows 61 → 43px, finish rows 68 → 50px. A 10-boat heat shows whole
     (`exp/16-scoring-partial.png`).

## 7. What I could not see

- **The tour's Final Series screens were stale** (item Z1). To see them, and
  the screens the tour lacks, I ran a temporary copy of the tour
  (`e2e/zz-tmp-fable-extra.spec.ts`) and deleted it afterwards. Its pictures
  are in `e2e-ui-tour/extra/` and `e2e-ui-tour/big/`. That folder is ignored
  by git.
- **Not seen at all, so not judged:** the Start Final Series questions
  (backup, Rule 4.3, confirm), the CSV import preview and its owner
  question, the "moved to the new scoring" notice, the crash screen,
  loading and empty states, and the backup-failed banner.
- **Not opened, as the brief says:** the Excel, HTML, CSV, text and Markdown
  exports, the Croatian PDF, the starting list PDF and the scoring sheets
  PDF.
- **The hover colour in B1** comes from reading the CSS, not from a
  screenshot.
