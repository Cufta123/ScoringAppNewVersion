# UI / UX review brief (for Claude Fable 5.2)

## How to run this (for Antonio)

Use **two sessions**. The first finds and proposes; it changes no code.
You then choose what to do. The second session builds only what you chose.

```
cd ~/Documents/GitHub/ScoringApp-main
claude --model claude-fable-5-2
> Read docs/fable-ui-review.md. Do Phase A.
```

Use effort `high`.

When Phase A is done, open `docs/review/fable-ui.md`. Put an `x` in the
box of each item you want, like `[x]`, and write a note next to it if you
want it done differently. Then start a fresh session:

```
> Read docs/fable-ui-review.md. Do Phase B.
```

For Phase B, use Fable for the items marked _design_ (the look, spacing and
layout, where taste matters). For the items marked _mechanical_ (wording, a
missing focus style and the like), Opus or Sonnet is enough and costs much
less.

---

## Common to both phases (for the reviewer)

### What this is, and who uses it

ScoringApp (IOM Regatta Manager) is an Electron desktop app. It runs
radio-sailing regattas under the Simple Heat Racing System. Who uses it,
and how:

- **The race officer.** Often a volunteer, sometimes older, not a computer
  person.
- **Where.** A cheap laptop, often outdoors or in a tent, in sunshine, about
  1366×768 or 1920×1080 at 125% scaling, sometimes with a mouse and often
  with only the touchpad.
- **Under time pressure.** A heat lasts 10 to 15 minutes. Between heats the
  officer enters the finish order, checks the leaderboard, fixes mistakes,
  builds the next round and prints results for the notice board.
- **The cost of a mistake.** A wrong result is published to sailors.
  **Being clear and hard to get wrong matters more than being pretty.**

The owner wants the whole app to look **beautiful and harmonious, and stay
fully functional.** Read "harmonious" as one visual language: the same
spacing, type sizes, buttons, dialogs, tables and states on every screen,
and nothing that looks like it came from another app.

### The screens, in the order the officer meets them

1. **Landing:** the events list and creating an event (`pages/LandingPage`,
   `components/EventForm.tsx`, `AdvancedEventSettings.tsx`, `EventList.tsx`).
2. **Event page:** sailors and boats, import, editing
   (`pages/EventPage`, `SailorList.tsx`, `SailorForm.tsx`,
   `SailorEditDialog.tsx`, `SailorImport.tsx`).
3. **Heats and scoring:** building heats, entering the finish order, and
   the next round and the final series:
   - `pages/HeatRacePage`;
   - `HeatComponent.tsx` and `components/heats/*`;
   - `ScoringInputComponent.tsx` and `components/scoring/*`.

   This is the busiest screen.

4. **Leaderboard:** standings, editing results, redress, explanations and
   compare (`pages/LeaderboardPage`, `components/leaderboard/*`).
5. **Around them:**
   - exports and print (`components/export/*`; the documents themselves in
     `renderer/exports/*`);
   - history and backups (`EventHistoryDialog.tsx`, `components/history/*`);
   - help (`HelpMenu.tsx`, `shared/HelpModal.tsx`);
   - problem reports;
   - shared pieces (`components/shared/*`: modal, confirm, toast, empty and
     loading states);
   - `Navbar.tsx`.

All paths are under `src/renderer/`. The styles:

- `src/renderer/App.css`: 3,000 lines, with the design tokens in `:root` at
  the top.
- One CSS file each for the pages and the export dialog.

There is no UI framework, only `react-select`.

### How to look at the app cheaply

Do not start the dev app by hand. A visual tour already exists. It seeds a
realistic 30-boat event and saves a screenshot of every screen, 45 in all:

```
npm run build
UI_TOUR=1 npx playwright test e2e/ui-tour.spec.ts
```

The screenshots go to `e2e-ui-tour/`, which git ignores. The tour also
writes sample export files there (results PDF in English and Croatian,
starting list, heats, scoring sheets, Excel and others). Read
`e2e/ui-tour.spec.ts` only if a screen you need is missing from the tour.

- Look at the normal screenshots first. Open the `-full` and
  `-scrolled-right` ones only when the question is about what lies below or
  to the right.
- For narrow laptop screens, run the tour once more with
  `UI_TOUR_WIDTH=1280 UI_TOUR_HEIGHT=720`, and look only at the scoring
  page, the leaderboard and its edit mode. For a long series, run it once
  with `UI_TOUR_EXTRA_ROUNDS=6`, and look only at the leaderboards.
- Of the export samples, open only the English results PDF and the heats
  PDF. They are what the sailors see on the notice board.
- Read code to explain what you saw, not instead of looking. In `App.css`,
  search for the selector you need (`grep -n`); do not read the whole file.
  To see how consistent the styles are, count instead of reading: hard-coded
  colours outside `:root`, distinct `font-size`, `padding` and
  `border-radius` values, and button class variants.
- Do not start subagents.

### What to judge

1. **Can the officer do the job fast and without mistakes?**
   - Is the next step always obvious?
   - Is the main action of each screen the most prominent thing on it?
   - Are destructive or hard-to-undo actions clearly marked and confirmed,
     without nagging about safe ones?
   - Can the finish order be entered with the keyboard alone, quickly?
   - Are unsaved edits, errors and the current round always visible?
   - Do the messages say what to do?
2. **Harmony.**
   - One spacing scale, one type scale and one set of button styles.
   - Dialogs, tables, cards, badges, empty states, loading states and
     toasts that look and behave alike.
   - Alignment, and the density of the tables.
   - Icons and colour used with one meaning each (red = danger, green =
     done, and so on).
3. **Readable outdoors.** Contrast was tuned on purpose for sunlight (see
   the comments in `:root`): keep it. Check text sizes, hit targets for a
   touchpad, focus visibility and the reduced-motion rule.
4. **The printed results.** Clear, well balanced, and easy to read on a
   notice board from a step away.

### Hard limits

- **No change to scoring or rules.** The renderer only shows what
  `regatta-core` worked out (see `AGENTS.md` §1). Result codes are printed
  as RRS A10 names them (`scoringAbbreviation`); keep that.
- **Keep the outdoor contrast.** Do not lighten borders, secondary text or
  muted text. Every colour change must keep text at least 4.5:1 against its
  background.
- **Keep the current visual language** (navy and ocean blue) and evolve it.
  No redesign from scratch, no new UI library, no new dependency, no new
  font that must be downloaded.
- **Do not break the tests.**
  - Keep the `aria-label`s, roles and visible texts that the Playwright
    tests in `e2e/` and the jsdom tests in `src/__tests__/` look for. If a
    text must change, change the test with it, and say so.
  - Do not touch `npm` packages.
  - Never touch the owner's real database (`.erb/dll/public/Database/data/`).
- No `git commit` and no `git push`.

---

## Phase A: find and propose (no code changes)

Look at every screen of the tour, then write `docs/review/fable-ui.md`.
Write it for the owner. They have not seen your screenshots or the code.
Use plain, short sentences, and give the verdict first.

1. **Verdict.** One paragraph: how the app looks and works today, and the
   three changes that would help the race officer most.
2. **Proposed visual system.** Show how the app is today, for example "14
   font sizes, 9 paddings, 4 kinds of primary button", then the target:
   - a spacing scale;
   - a type scale;
   - the button set (primary, secondary, danger, quiet; sizes);
   - one table style;
   - one dialog layout.

   Write each as the tokens or classes you would add or change in `:root`
   and `App.css`. Keep it short: this is the frame that the per-screen items
   below fit into.

3. **Items, per screen,** in the order of the screens above. For each item:
   - [ ] **ID and title**, e.g. `L3. The Save button is lost among the
filters`;
   - **Seen in:** the screenshot file name(s);
   - **Problem:** what is wrong, and what it costs the race officer;
   - **Proposal:** concrete (what moves where, which class or token
     changes), not "improve the layout";
   - **Value:** high, medium or low;
   - **Effort:** S (under an hour), M or L;
   - **Kind:** _design_ or _mechanical_;
   - **Risk:** which tests or texts it touches.

   Start each item with an empty `[ ]` box so the owner can tick it.

4. **Quick wins.** The items that are high or medium value with effort S,
   listed by ID.
5. **Leave as is.** Things you considered and decided are fine, so nobody
   looks again.

Report only real problems. Aim for **quality over count**: about 30 to 50
items across the app. Do not list a matter of taste as a problem unless it
breaks harmony or slows the officer. Stop when every screen of the tour has
been judged.

You may test **at most two** ideas by changing CSS, re-running the tour for
the screens involved, and comparing the screenshots. Undo those changes
before you finish (`git checkout -- <file>`), and say what you tried.

## Phase B: build what the owner chose

1. Read `docs/review/fable-ui.md`. Build only the items marked `[x]`, and
   follow the owner's notes next to them. Build the visual system (section 2) first, if it is marked, because the other items build on it.
2. Work screen by screen. After each screen:
   - re-run the tour, then compare the new screenshots with the old ones,
     which you copied to `e2e-ui-tour-before/` before you started;
   - run the jsdom tests of the components you changed
     (`npx jest --config jest.unit.config.ts <path>`).
3. At the end, run:
   - `npm run typecheck`;
   - `npm run lint`;
   - `npm run test:unit`;
   - `npm run build`, then `npx playwright test`.

   All must pass.

4. In `docs/review/fable-ui.md`, mark each item _done_, _done differently_
   (say how) or _not done_ (say why). Add a short list of the before/after
   screenshot pairs worth a look.
