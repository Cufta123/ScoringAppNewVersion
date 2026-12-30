# AGENTS.md

This file is the project memory and operating guide for coding agents (GPT and Claude).
Use this document first. Only search the repo when this file does not answer the question.

## 1. Mission And Product

- Product: IOM Regatta Manager desktop app.
- Domain: event setup, sailor/boat management, heat/race scoring, leaderboards, final series handling.
- Stack: Electron (main), React (renderer), TypeScript, SQLite via
  better-sqlite3, built with electron-vite (Vite).
- **The rules live in `packages/regatta-core`; the app must not implement
  SHRS / RRS scoring.** Every rule of SHRS 2026-1 and RRS 2025-2028
  Appendix A (points, codes and their order, penalties, redress, discards,
  ties, what a correction does to a race, heat counts and sizes, seeding and
  recording order, fleet names, next step) is the library's, imported from
  `regatta-core` by the main process, the renderer and the tests alike. The
  app keeps storage, the projection, the conversion of old records
  (`eventLog.ts`, `raceSheet.ts`), checks of what was typed (a place
  1..boats in the race, a known code, committee points > 0 and <= 99),
  display and IPC. A rule the library lacks is added to the library, with
  tests, not written in `src/`. ESLint enforces it: `src/` cannot import the
  removed rule modules (`raceColumnEdit`, `scoringPenalty`, `statusPoints`,
  `scoring/discards`, `redress`, `sailOrder`, `fleetNames`, `heatSizing`,
  `points`, `penaltyOrder`, `raceSeeding`) nor declare a function under
  their old rule names (`REMOVED_RULE_MODULES` / `REIMPLEMENTED_RULES` in
  `eslint.config.mjs`).

## 2. First Places To Look

- Main process bootstrap: `src/main/start.ts` (tells the user when the rest
  cannot be loaded), which loads `src/main/main.ts`
- IPC registration: `main.ts` imports each handler module for its side effects
- IPC handlers (registered via `handle()` in `src/main/ipcHandlers/handle.ts`):
  - `src/main/ipcHandlers/SailorHandler.ts`
  - `src/main/ipcHandlers/EventHandler.ts`
  - `src/main/ipcHandlers/HeatRaceHandler.ts` — only imports the five files
    below (kept so `main.ts` and the tests have one import for the heat/race
    channels):
    - `HeatHandler.ts` — heats, initial heats and "recreate", boats in heats,
      transfer, next round, undo redistribution
    - `ScoringHandler.ts` — submit a race, undo a race, leaderboard result
      edits (`saveLeaderboardRaceResultsAtomic`)
    - `StandingsHandler.ts` — leaderboard reads (qualifying, final, overall),
      explain score / tie-break, the event status (`readEventStatus`), max
      heat size
    - `FinalSeriesHandler.ts` — `startFinalSeriesAtomic`
    - `SnapshotHandler.ts` — event snapshot export / restore (file dialogs)
  - `src/main/ipcHandlers/ProblemReportHandler.ts` — Help > Report a problem
    (see "Problem reports" in §10)
  - `src/main/ipcHandlers/PracticeHandler.ts` — the tutorial's practice regatta
  - `src/main/ipcHandlers/ExportHandler.ts` — saving and printing the exported
    documents (see "Exported documents" in §10)
- **The scoring rules live in `packages/regatta-core`** (SHRS 2026-1 + RRS
  2025-2028 Appendix A): a log of decisions in, heats, scores, standings and
  explanations out; no database, no UI. The app stores each event's log and
  asks the library for everything else (§4, "The event is its decision
  log"). Its own README, tests (`cd packages/regatta-core && npx jest`) and
  rule decisions (`docs/parity/`); how the app was switched to it:
  `docs/regatta-core-switch.md`.
- Pure/domain logic (extracted out of the handlers): `src/main/functions/`
  (see §5 for the full module map).
- Cross-process helpers: `src/shared/`. Code in `src/shared` takes data and returns results: it must
  not import main-process, renderer, database, Electron, React or Node code
  (an ESLint rule enforces this), so any future viewer can run it unchanged.
- IPC contract (every channel's arguments and result): `src/shared/ipc.ts`
- Preload bridge and exposed API: `src/main/preload.ts`
- Renderer DB access wrapper: `src/renderer/api/db` (re-exports `eventDB`,
  `heatRaceDB`, etc. over `window.electron.sqlite.*`).
- Renderer server state (TanStack Query, "the one refresh rule", §3):
  `src/renderer/api/queryClient.ts` (defaults), `queryKeys.ts` (every key),
  `queries.ts` (every read as query options), `writes.ts` (`useWrite`: every
  write, and what it invalidates).
- Renderer routes: `src/renderer/App.tsx`
- Database (TypeScript, main process only): `src/main/database/`.
  Open + startup: `DBManager.ts` (exports the typed `db`, `dbPath`,
  `autoBackup`; its startup dialog words its own advice but recognises
  damaged / busy / full / read-only files with `classifyDatabaseFailure` from
  `shared/errors/explainError.ts`); versioned schema migrations: `schema.ts`;
  change journal triggers: `journal.ts`; views: `views.ts`; automatic
  backups: `backup.ts`; the installed app's data folder: `dataLocation.ts`
- App menu: `src/main/menu.ts`
- Build: `electron.vite.config.ts` (electron-vite: main, preload, renderer;
  the `regatta-core` alias, the report key, where each part is written —
  §7). The renderer's page is `src/renderer/index.html`.
- Unit test config: `jest.unit.config.ts`

## 3. Runtime Architecture

### Main process

- Creates `BrowserWindow` and loads renderer via `resolveHtmlPath('index.html')`
  (`main/util.ts`): under `npm start` the Vite dev server
  (`ELECTRON_RENDERER_URL`, set by electron-vite), otherwise the built
  `../renderer/index.html` beside the main bundle's folder. The preload is
  `../preload/preload.js` (`resolvePreloadPath`).
- Enables `contextIsolation: true` and uses preload bridge.
- Imports all handler modules for side-effect registration.

### Renderer process

- Uses `HashRouter` with these routes:
  - `/`
  - `/event/:name`
  - `/event/:eventName/heat-race`
  - `/event/:eventName/leaderboard`
- Uses `window.electron` API from preload (via the `src/renderer/api/db` wrapper).

### Renderer data: the one refresh rule (TanStack Query)

- **One `QueryClient`** (`api/queryClient.ts`), provided at the app root
  (`App.tsx`). Defaults for local data only this window writes:
  `staleTime: Infinity` (an answer is fresh until a write says otherwise;
  nothing is read again because a page mounted or the window got focus, which
  would fight an edit), `retry: false` for queries and mutations (a failure is
  told in words — `useReportQueryError` → `reportError`, or the screen's own
  error state — never retried silently), and `networkMode: 'always'` (the
  default pauses everything while the browser says it is offline: a race
  officer at sea has no internet).
- **Keys in one place**, `api/queryKeys.ts`. Everything about an event is
  under `['event', eventId, …]` (entries, heats, the heat list with boats and
  race counts, a heat's boats / races, the three standings, max heat sizes,
  the event status, explanations, tie-breaks, history, conversion report, export
  logo), so one invalidation of `queryKeys.event(id)` refreshes all of it.
  Global: `['events']` (its rows carry flags worked out from the races) and
  `['onFile', …]` (boats, clubs, categories on file).
- **Every read** is a `useQuery` with the options in `api/queries.ts` (the IPC
  call typed by the contract). A check made just before a write (a name taken,
  races already sailed, the event status) uses `useReadNow` (a fetch
  with `staleTime: 0` through the same key).
- **Every write** goes through `useWrite(write, affected)` (`api/writes.ts`, a
  `useMutation`): once it succeeds it invalidates what it affected and resolves
  only after the screens' queries were read again. `{ eventId }` = the event +
  the events list (every heat, scoring, leaderboard, entry and history write);
  `'events'` (a new event); `'everything'` (import of an event, restore from a
  file, a sailor entered or edited, a CSV import, an undo or go-back). Deleting
  an event puts it in "Deleted events" on the event list (`Events.deleted_at`,
  `DeletedEvents.tsx`), whole, until `restoreDeletedEvent` or
  `deleteEventForGood`; the latter removes its queries. Undo / go back in the history are writes like any other. Never
  reload a screen by hand, never add a window event or a refresh token: say
  what the write affected.
- **Editing is never overwritten**: the leaderboard shows the saved standings
  outside edit mode and its draft inside. If the saved standings change while
  editing and not by our own Save (an undo / go-back), the draft stays,
  `editIsStaleRef` is set with a "Results changed" warning, and Save is refused
  until Cancel editing. An unchanged re-read (structural sharing keeps the same
  rows) does not count. The standings change only once all their reads are back
  (no qualifying rows next to final fleets of before). The scoring page closes
  the scoring view if the heat list read again says its heat is gone or was
  raced (not while our own submit runs).
- **The leaderboard preview** (`previewLeaderboardEdit`) is a `useMutation`
  that invalidates nothing (the main process rolls it back); TanStack calls a
  `mutate`'s own `onSuccess` for the newest call only, so an older answer never
  overwrites a newer edit, and `reset()` on leaving edit mode / Save / a stale
  edit drops the one on its way.
- Not data writes, so direct IPC calls: exporting documents, printing, saving a
  backup file, the problem report, `previewSailorImport` (a dry run).
- Tests render through `src/__tests__/helpers/renderWithQuery` (re-exports
  @testing-library/react; `render` / `renderHook` wrap a NEW client per call
  with the app's defaults and return it as `queryClient`). To simulate a change
  from elsewhere (the history), change the mock and
  `queryClient.invalidateQueries({ queryKey: queryKeys.event(id) })`. Writes
  start their IPC call a microtask after the click: `waitFor` the mock call.

### Preload contract

- **One typed contract: `src/shared/ipc.ts`.** `IpcContract` maps every invoke
  channel, grouped as the renderer uses them (`sailorDB`, `eventDB`,
  `heatRaceDB`, `exportDB`, `problemReportDB`), to its arguments and its
  result, written as a function type
  (`readBoatsByEvent(eventId: number): EventBoatRow[]`). The rows and results
  it names live in `src/shared/rows.ts` (rows straight from SQL describe the
  columns the handler selects, with LEFT JOIN columns nullable) and the other
  `src/shared` modules; `renderer/types.ts` re-exports them under the old names.
  `WindowToMainMessages` / `MainToWindowMessages` type the one-way messages
  (`app:logError`, `app:listening`, `app:backupStatus`, `app:problem`,
  `app:openProblemReport`).
- Main: `handle(channel, listener)` is generic over the contract: a channel
  name not in it, a listener whose parameters do not take the channel's
  arguments, or a result of the wrong shape does not compile. The arguments
  are still untrusted at runtime (convert and check them). `db` is
  better-sqlite3's `Database` type (`Db` in `database/DBManager.ts`): a
  statement's rows are `unknown` until the call site says what the SQL
  returns (`.all(id) as EventBoatRow[]`, the contract's row types), so a row
  is never `any`; the cast itself is not checked against the SQL, the
  contract is what the SQL promises.
- Preload: `src/main/preload.ts` exposes the groups under
  `window.electron.sqlite.*`, built from the runtime list `SQLITE_CHANNELS`. A
  compile-time check (`_ChannelListCheck`) makes that list name exactly the
  contract's channels, group by group; `preload.contract.test.ts` checks at
  runtime that every exposed channel has a `handle()` registration and the
  reverse. `window.electron.sqlite` is typed `IpcApi` (every channel as an
  async method).
- Wrapper throws on `false` return values, so renderer callers should expect exceptions.
  `importSailors` instead resolves `{ imported: 0, skipped: 0, errors }`
  (`ImportSailorsFailure`, part of its contract result).
- Renderer: `src/renderer/api/db.ts` derives every group (`eventDB`,
  `heatRaceDB`, …) from the contract; it declares no method by hand.
- `window.electron.appEvents` (not a sqlite group): `logError` sends a window
  error to the error log; `onBackupStatus` reports automatic-backup failures.

## 4. Database Model (SQLite)

The schema is built by numbered migrations in `src/main/database/schema.ts`.
`PRAGMA user_version` records how far a database has been migrated; on open,
every newer migration runs once, in order. To change the schema, APPEND a
migration — never edit a shipped one. `DBManager.ts` takes a
`pre-migration-*` backup before any pending migration, and refuses to start
(error dialog, exit) if a migration fails or the database comes from a newer
app version, rather than running on a half-migrated file.
`schema.migrations.test.ts` runs the real migrations against node:sqlite. (`schema.ts`,
`journal.ts` and `backup.ts` take the narrow `SqlConnection` of
`connection.ts` — `exec` and `prepare(...).get/all/run` — so the same code
runs on better-sqlite3 and node:sqlite).

Backups (`backup.ts`) go to `<db folder>/backups`: on start-up, every 5 min
while data changes, and on quit, via `VACUUM INTO`. The newest 24 `auto-*`
copies are kept plus the last one of each earlier day; `pre-migration-*` are
never pruned. Which copy is newer is told by the number at the end of its name
(`byAge`), never by its time: an old laptop's clock can go back to 2009. Help → Open Backups Folder opens the folder. To go back to one
by hand: quit, copy a backup over `scoring_app.db`.

`openDatabase.ts` opens the data file at the start. When its pages are damaged
(`PRAGMA quick_check`; unused space and odd values do not count) or it is gone
or empty, the newest good backup is put in its place, the damaged file stays
beside it as `scoring_app.damaged-<time>.db`, and the window says once from
when the copy is (`RecoveredDataHandler.ts`, `RecoveredNotice.tsx`). The USB
copy then writes under new names, so newer files on the stick are kept. With
no good backup the app refuses to start and changes nothing. A finished
file gets its name through `src/main/moveFile.ts`, which waits while a Windows
antivirus holds it; do not use `fs.rename` for that. The connection
runs with `synchronous = FULL`: a saved race survives a power cut.

A finish order typed in but not submitted is kept after every change in
`finish-drafts.json` beside the database (`main/functions/finishDrafts.ts`,
`hooks/useFinishDraft.ts`), and is back when that heat is scored again, with a
notice. It is kept by heat name and race number (a round taken back and brought
back in the history has new heat ids). It is not a result and not in the history. Leaving the scoring view
before submitting asks (`useScoringSession` `confirmLeaving`): leave and keep it,
discard, or go on scoring. Submitting or discarding removes it; one of a heat
raced, renamed or without one of its boats since is not brought back. It knows
its boats by id, so one whose sail number was corrected keeps her place. The heat's card
says "Not submitted: 12 of 20 boats" (`useKeptOrders`). "Same penalty for all…" under the
boat table codes every boat not scored yet, after a question that names them
(`RestOfHeat`). A boat whose last result is WTH (`withdrawn` of
`readEventStatus`, regatta-core's `withdrawnBoats`) is offered as WTH in every race
after (`WithdrawnNotice`); nothing is filled in by itself. The same file has the finish order of a race that was taken
back (`main/functions/takenBackRaces.ts`: Undo on a heat, "Undo last change",
"Go back to here"). That one is only offered ("Bring the order back"), never
filled in, and nothing in keeping it can fail the undo.

Those are on the computer's own disk. The copy outside it is the **USB copy**
(`main/functions/usbCopy.ts`, wired in `ipcHandlers/UsbCopyHandler.ts`): the
user picks a stick once, and every event's backup file (the one "Import from
backup…" opens) is kept up to date in `<stick>/IOM Regatta Manager`: 1.5 s
after a change (the IPC observer in `main.ts` says something ran,
`total_changes()` whether it wrote), at start, and on quit (at most 5 s). Every
15 s it looks whether the stick is there. Rules: every file starts with a
mark (`usbCopy`: this computer and event, a hash of the content, its length),
and what the stick holds is read from the marks, never remembered, so two
sticks used in turn both come up to date; only events whose content differs are
written, under another name first, then renamed; a file without this computer's
mark is never written over (the copy is "Name (2).json"); the picked folder is
never created, nor used when it was on another disk and now is not; a deleted
event's file stays. The folder is remembered in `usb-copy.json` beside the
database. Tests:
`usbCopy.test.ts`, `UsbCopy.ui.test.tsx`, `e2e/usb-copy.spec.ts`.

Key tables:

- `Events`
- `Sailors`
- `Boats`
- `Clubs`
- `Categories` (seeded with KADET/JUNIOR/SENIOR/VETERAN/MASTER)
- `Boat_Event` (boat-event association)
- `Decisions` (the event's decision log) and `EventLogs` (migration 9)
- `Heats`, `Races`, `Scores`, `Heat_Boat` (the projection of the log)
- `BackupFiles` (migration 13): the backup files saved for an event, full
  path and time; not journalled, deleted with the event.
- No standings tables: `Leaderboard` and `FinalLeaderboard` were dropped in
  migration 10, `GlobalLeaderboard` in 12. Standings are worked out on every
  read, never stored.
- `RaceAssignmentSnapshots` (SHRS 3.1(5): a race's sheet as it was before the
  committee's decisions, written by the projection)

Important migration details:

- `Boats.sail_number` used to have a UNIQUE constraint. Migration 1 migrates
  it away by rebuilding the table (note the transient `Boats_tmp` table).
- `Scores` has a unique index covered by `Scores.uniqueIndex.migration.test.ts`.
- Every migration runs before anything else reads the database
  (`DBManager.ts`; the app stops if one fails), so code may rely on every
  table and column the migrations create. Tests build their database with the
  same `migrate`.
- **Foreign keys are ENFORCED** (better-sqlite3 is built with
  `SQLITE_DEFAULT_FOREIGN_KEYS=1`) and **no table declares ON DELETE CASCADE**,
  so every delete cascades by hand. A missed referencing table does not orphan
  a row — it aborts the whole operation with "FOREIGN KEY constraint failed".
  Anything that deletes an event's races must clear `RaceAssignmentSnapshots`
  first; `deleteEvent` and `restoreEventSnapshot` both missed it and made any
  event with a protest decision undeletable. Covered by
  `eventLifecycle.integration.test.ts`, which asserts `PRAGMA foreign_key_check`
  is clean afterwards.
- Migration 2 makes `Boat_Event (boat_id, event_id)` unique;
  `associateBoatWithEvent` is `INSERT OR IGNORE`.
- Migration 1 adds `idx_races_heat_id` and `idx_heats_event_id`
  (298 ms -> 3 ms for the DNC backfill probe on a four-season database).
  `Scores(boat_id)` and `ANALYZE` are deliberately excluded — both help one
  query on the leaderboard click and hurt the other more. Re-measure before
  adding either; `DBManager.performanceIndexes.test.ts` records the numbers.
- Migration 4 adds the **change journal** (`src/main/database/journal.ts`):
  SQLite triggers on `Events`, `Boat_Event`, `Heats`, `Heat_Boat`, `Races` and
  `Scores` (and `RaceAssignmentSnapshots`, hidden in the history) append one
  `ChangeLog` row per inserted/updated/deleted row (whole row before and after
  as JSON, plus readable labels in `context`). An update that changes nothing
  is not logged. The decision log is not journalled: it is its own history.
  Deleting
  an event for good deletes its history. Updates of `Boats` and `Sailors`
  (migration 15) append a row for each event the boat is or was entered in;
  `ChangeActions.event_id` is the event an undo or go-back was made in, so in
  another event's history it reads as a change of details. The triggers list the columns as they were
  when installed: a migration that adds a column to a journalled table must
  call `installJournalTriggers(db)` again. The IPC wrapper (`handle.ts`) groups
  what one call wrote under a `ChangeActions` row via the observer that
  `main.ts` installs (`changeJournal.ts`); tests leave it unset unless they
  test the journal. `readEventHistory` serves it; `shared/history/describe.ts`
  turns rows into sentences and nets out a row written several times by one
  action (scoring first enters DNS for every boat). The Navbar's History button
  (`EventHistoryDialog`) shows it on the event, scoring and leaderboard pages.
  **Undo from the history** (`revertHistoryAction`, IPC of the same name):
  only result changes (leaderboard edits, an earlier undo, and the removed
  `updateRaceResult` / `updateScore` / `insertScore` / `deleteScore` channels,
  whose history rows stay in existing databases) — scoring a race, heats
  and entries feed later heats and keep their scoring-page Undo with its
  guards. An action that made decisions is undone on the log
  (`logHistory.undoActionOnLog`): its decisions are withdrawn and the ones it
  withdrew come back, refused if a later action changed the same race (the
  error names that action). An action from before the event's log was
  converted is undone row by row (rules in `shared/history/revert.ts`: every
  row put back as it was, only if no later action changed it), then the
  tables are converted to the log again and written from that log
  (`libraryWrite.reconvertAndProject`, as the start-up conversion does), so
  the tables are always what the log replays to. The undo is recorded
  with `ChangeActions.reverts_action_id`, so it can be undone too. The undo is
  a `useWrite` on everything, so every screen reads again (§3,
  the one refresh rule); an edit in progress on the leaderboard keeps its draft
  and refuses Save.
  An action that only changed sailor or boat details in the event
  (`isDetailsOnly`) is undone field by field (`entryDetails.undoDetails`),
  refused only if the same field was changed again.
  Covered by `changeJournal.integration.test.ts` (real migrations and
  handlers; an undo restores results, SHRS 3.1.5 rows and standings exactly),
  `historyDescribe.test.ts`, `historyRevert.test.ts` and
  `EventHistoryDialog.test.jsx`.

- Migration 5 adds the **`CountedRaces` view** (`src/main/database/views.ts`):
  a qualifying race counts once EVERY heat of its round has sailed it (SHRS
  1.1). The standings no longer read it (regatta-core counts a round the same
  way and returns the round still being sailed as `pending_races`, shown
  greyed "Q3\*" outside every total); the DNC completion of the tables
  (`ensureDncScoresForMissedQualifyingRaces`, run before an event's tables
  are converted to a log) still joins it. The migrations create it, so the
  tests that read it build their database with the real `migrate`.
- **The event is its decision log** (`docs/regatta-core-switch.md`).
  Every write is a decision: a handler builds it, `libraryWrite.applyToEvent`
  replays the stored log with it (regatta-core refuses, in words, what the
  rules do not allow), stores it (`decisionStore.saveLog`) and writes the
  new state into `Heats` / `Races` / `Scores` / `Heat_Boat` / the Events
  settings (`projectEvent`), all in one transaction. The tables are a
  projection the screens and exports read; `projectEvent.roundtrip.test.ts`
  checks that they convert back to the same event. An event made before
  this version is converted from its tables when the app starts, after the
  start-up backup (`startupConversion.ts`; one `convertEventLog` history
  action per event, "Moved to the new scoring", not undoable; an event that
  fails is logged and tried again on use). `eventLog.eventToLog` converts;
  `EventLogs` keeps what it assumed (notes), what it could not express
  (anomalies, worded with sail numbers) and, migration 11, every result
  the rules score differently from what the old app stored (`changes`,
  from `logDifferences`). The leaderboard shows that report
  (`ConversionNotice`, IPC `readConversionReport`) until the race officer
  confirms it (`markConversionReportSeen`, `report_seen_at`). A decision is never deleted: taking it back marks
  it `withdrawn_by` the action that did; decisions are tagged with the
  `ChangeActions` row of the call that made them. Until then they carry
  that call's own mark, a negative number (`decisionStore.pendingMark`; the
  IPC wrapper runs each call under its mark, `journalObserver.run`), so a
  call that writes and then waits on a dialog keeps its decisions and a
  call that finishes meanwhile takes only its own. A write stored but not
  grouped when the app stopped becomes an action of its own at the next
  start (`changeJournal.settleUnfinishedCalls`, "Change saved just before
  the app last stopped"), before anything else writes. A call whose action
  could not be stored (the disk took the change and was then full) is grouped
  before the next call or after it, in order (`groupFinishedCalls`).
  Reads: `readLeaderboard`, `readFinalLeaderboard`, `readOverallLeaderboard`
  (`libraryStandings`: the library's places, totals, race points and
  `race_excluded`, in the old row shapes with one array per race column; the
  place, status and kept place shown in each race are the projected ones),
  `explainBoatScore` /
  `explainTieBreak` (`libraryExplain`), `readEventStatus`
  (`libraryEvent`: regatta-core's `eventStatus`, see the round bar in §10). Undo from the history and "go back to a point" work on
  the log (`logHistory`); a point before the event's conversion uses the
  row-based journal, converts again and writes the tables from the new
  log. A backup file carries the log
  (§5, `eventSnapshot.ts`): restoring it replaces the event's log (one
  action, nothing converted), importing it renames its boats
  (regatta-core `renameBoats`); only a version 2 file (no log) is
  converted from its tables. Tests that mock the database for a read mock
  `functions/libraryStandings` too.

DB file paths:

- Packaged: under `app.getPath('userData')/scoring_app.db`, where userData is
  `<appData>/IOM Regatta Manager` (productName in `release/app/package.json`).
  Builds before Nov 2026 used the template's name; `src/main/database/dataLocation.ts`
  keeps a computer on `<appData>/electron-react-boilerplate` when its database
  is there (and points userData at it), so a renamed build never looks empty.
- Dev (`npm start`, not packaged): `<repo>/public/Database/data/scoring_app.db`
  (git-ignored; `app.getAppPath()` is the repo), unless only
  `<repo>/.erb/dll/public/Database/data/scoring_app.db` exists — where the
  webpack dev build (before Nov 2026) actually kept it, next to its bundle —
  which is then used (`resolveDevDataDir` in `dataLocation.ts`).
- `SCORING_APP_DB_PATH` overrides both (the e2e tests: a fresh file per run).

## 5. Domain Rules And Scoring Notes

The handlers (`ipcHandlers/`) only wire IPC: turn the request into decisions
and hand them to `applyToEvent`. What the rules say is regatta-core's; the
modules under `src/main/functions/` connect it to the database. Map of that
directory:

- The library and its log: `decisionStore.ts` (the `Decisions` table:
  load, save, replace with a backup's (`replaceLog`), withdraw, tag,
  convert), `eventLog.ts` (tables to log, the
  conversion of older events; `coreHeatId` and its inverse `appHeatName`,
  the app's heat name for a library heat), `raceSheet.ts` (a race's
  sheet from stored rows), `libraryWrite.ts` (`currentEvent`,
  `applyToEvent`, `previewOnEvent`: a write applied, read and rolled back;
  `replaceEventLog`: a backup's whole log replayed, stored and projected),
  `projectEvent.ts` (state to tables), `settledPoints.ts` (every boat's
  points in every race as the standings count them), `boatOnFile.ts` (how a
  boat is called on file and so in a log), `libraryStandings.ts` (the three
  standings reads; `replayEvent`; `storedResults`, the stored results both
  the standings and the explanations read), `libraryExplain.ts` (score and
  tie-break explanations), `libraryEvent.ts` (`readEventStatus`: regatta-core's
  `eventStatus` with the library's heats named by the app's heat ids, and
  its Final Series verdict in the Start Final Series shape
  (`toEligibility`)),
  `libraryCorrection.ts` (a leaderboard Save as `raceCorrected` /
  `protestDecided` decisions; SHRS 3.1(5): who decided), `logHistory.ts`
  (undo and go back on the log).
- `revertHistoryAction.ts` / `restoreToHistoryPoint.ts` — undo and go back:
  on the log, or row-based for actions before the event's conversion.
- `changeJournal.ts` — the change journal's grouping per IPC call (§4).
- `raceScoring.ts` — `checkedRaceColumn` (the edit screen's whole race,
  its input checked — each boat once, places 1..boats in the race, known
  codes, committee points > 0 and <= 99 — and scored with regatta-core's
  `scoreRaceColumn`: what a Save sends to the library), `getMaxHeatSize`,
  `ensureCompleteRaceScoresForEvent` (DNS / DNC rows older write paths left
  out, completed before a conversion; RRS A5.1), `rescoreRace` (row-based
  undo, scored by the library's `scoreRaceColumn`).
- `deleteEventRows.ts` — the one delete of an event's entries, heats, races
  and results, in foreign-key order.
- `heatQueries.ts`, `seriesGuards.ts` — shared reads and the guards on
  closed qualifying heats (in the app's words; regatta-core refuses the same
  writes, and `readEventStatus` gives the screens its verdicts).
- `scoreStatus.ts` — `normalizeScoreStatus`: a sent or stored status read
  into the library's vocabulary (`RESULT_CODES`; RAF read as RET; an unknown
  code refused in words). Nothing else: what a code scores and the 5.3
  order are the library's.
- **Event settings** (assignment mode 3.1/3.2, discards 5.4, fleets over 20
  boats 2.3) are one object in the event's log: `insertEvent` records them as
  the event's first `settingsChanged` decision and `updateEvent` as another
  (regatta-core refuses a change the racing has fixed). The `shrs_*` columns
  on Events are their projection (written by `projectEvent`, read by the
  event form through `readAllEvents`), and the input for converting older
  events; nothing else writes them, and nothing decides from them (the
  Final Series reads the fleets setting from the log). The discard locks are
  worked out from the races on read (parity R11); the stored flags were
  dropped in migration 14. Allowed values and their one normalizer:
  `shared/eventSettings.ts`.
- `labels.ts` — heats, races and boats named as the screen names them.
- `validation.ts` — input sanitising for the handlers.
- `retryWhenBusy.ts` — retry a write a few times while SQLite reports
  `SQLITE_BUSY` (insertSailor, insertEvent).
- `sailorEntry.ts` — THE rule for entering a sailor and boat, used by the add
  form (`enterSailorInEvent`, one IPC call, one transaction), the CSV import
  and `importEventSnapshot`: a boat is letters + sail number (reused with her
  sailor; someone else's boat answers `ownerConflict` and writes nothing until
  called again with `useRegisteredSailor`; a boat in no event is nobody's and
  is entered as typed), a sailor is name + club (+ birthday
  when both have one), a club is name + country. The form used to make six
  calls (insertClub/insertSailor/insertBoat/associate…): a Cancel on the
  owner question left a sailor with no boat, and a second "Ivan Horvat" got the
  first one's club and subgroup. Those channels are removed. The import asks
  first (`previewSailorImport` lists the rows whose boat is someone else's;
  `importSailors(rows, { ownerConflicts: 'skip' | 'use-registered' })`), and a
  row without club or subgroup leaves a known sailor's as they were.
  The file is Excel or CSV: a workbook (`renderer/utils/sailorWorkbook.ts`)
  becomes CSV text, row for line (rows and sheets hidden in Excel left out,
  which the preview says), and both go through `sailorCsv.ts`. The
  headings may be a club's own, English or Croatian, under a title
  (`sailorColumns.ts`: add a heading there); a full name in one column is
  refused, never split.
- `textSize.ts` — the text size of this computer (`text-size.json` beside the
  database; Help menu, View menu, Ctrl +/-/0): the window's zoom factor, set
  again after each load and on every page (Chromium keeps one per address). New screens must fit 800 CSS pixels (Largest on a
  1024-pixel screen).
- `eventSnapshot.ts` — the backup file: export, restore into the same
  event, import as a new event (format and type: `shared/eventSnapshot.ts`).
  **An event's data is its decision log plus its Events row** (name, place,
  dates, SHRS version, logo); the boats, sailors, clubs and categories it
  names travel beside it as `people`. A file is `schemaVersion: 3`:
  `{ schemaVersion, exportedAt, event_id, log, history?, people, tables }`, where
  `log` is the event's decisions in force in order (exactly `loadLog`; boat
  ids are this database's `boat_id`s as text) and `people` holds every boat
  the log names (removed boats included) with her sailor and club, plus
  every category name. `tables` (Events, Boat_Event, Heats, Races, Scores,
  RaceAssignmentSnapshots, Heat_Boat) is still written, for a person
  reading the file and for an older app version; a v3 reader takes only
  `tables.Events` (the event's own row) from it. An event whose stored log
  cannot be read or replayed is written as version 2 (no `log`), so its
  backup still restores. Restore (`restoreEventSnapshot`, History and
  backups → Restore from file…; the file must be of this event, and its
  log's boats on this computer) withdraws the decisions in force and
  appends the file's (`libraryWrite.replaceEventLog` → `replaceLog`:
  replayed, refused in words if the library refuses it, stored and
  projected), and writes the Events row's own fields, all in one action
  that can be gone back from; nothing is converted and EventLogs is not
  touched. Import (`importEventSnapshot`, landing page "Import from
  backup…", IPC `importEventSnapshotFromFile`) matches or creates each boat
  of the log by letters + sail number through `sailorEntry` (stored, not
  entered: the log enters them), renames the log's boats to them with
  regatta-core's `renameBoats` (the event's boats first; a removed one whose
  number another boat has now gets a record of her own), replays and projects it, and records an EventLogs row "came from a
  backup file" (no anomalies; the start-up conversion leaves it alone); a
  taken name gets " (imported)". A **version 2** file (no `log`: older
  backups and problem reports) works as before: restore writes the tables
  back and converts them (`reconvertEventLog`); import copies them with
  every id remapped (RDG2 `rdg_race_ids` included) and converts. A version
  1 file (no `people`) is refused by import in words; a newer version than
  3 is refused by both. Standings are never read from a file (older files
  carry `Leaderboard` / `FinalLeaderboard`; they are ignored). The file's
  optional `history` (`functions/historyInFile.ts`: every decision, also the
  ones taken back, every correction of the event's name, place and dates and
  of its sailors and boats, and the action each belongs to) is made again by the
  import, action by action under its own name and time, so the event can be
  taken back to any point on the other computer too. Corrections
  are made only to boats and sailors the import added (one who was here before
  keeps what this computer has). Not in it: the logo and anything before the
  event's conversion. A missing, damaged or refused history never stops an import:
  the event comes in with one action (`withHistory: false`). When the
  picked file's folder has a newer copy of the event (`functions/newerCopy.ts`: a
  stick used in two computers) nothing is imported yet: the call returns
  `askWhich`, `useEventImport` asks, and calls again with the answer. This is also how a problem report's
  `event-snapshot.json` is opened, and how an event deleted after "Back up,
  then delete" comes back (the restore only works on an event that still
  exists). A new event-scoped table that is not a projection of the log
  goes into the file, the v3 restore and the import together (and, for
  version 2 files, the restore's delete and reinsert). Covered by
  `eventSnapshot.log.integration.test.ts` (round trip, import, refusals, a
  version 2 file) and `eventLifecycle.integration.test.ts` (version 2).
- `RaceAssignmentSnapshots` (SHRS 3.1(5)): `projectEvent` writes a
  whole-race freeze for every race with a committee decision, and the
  conversion (`raceSheet.sheetFromFrozen`) reads it back. No module caches it.

Shared (renderer + main) — plain TypeScript both processes run; no rules
(those are regatta-core's, §1):

- `subgroups.ts`.
- `eventSettings.ts` — `QualifyingAssignmentMode`, `HeatOverflowPolicy` and
  their normalizers (the vocabulary of an event's SHRS settings).
- The IPC contract (`ipc.ts`) and the types it names, one definition for both
  processes: `rows.ts` (table rows, joined reads, leaderboard rows, write
  payloads), `scoring/tieBreakTypes.ts` (the tie-break explanation),
  `finalSeriesEligibility.ts`, `importSailors.ts`, `scoring/explain.ts`
  (`BoatScoreExplanation`), `exportTypes.ts`, `problemReport.ts`,
  `conversionReport.ts`, `history/describe.ts`, `eventSnapshot.ts` (the
  backup file's format, `EventSnapshotFile`). The renderer's names for them
  in `renderer/types.ts` are aliases; where the renderer must tolerate partial
  rows (test fixtures) it keeps a looser type the real row is assignable to
  (`RawLeaderboardEntry`, `OverallLeaderboardEntry`). When a handler returns a
  new shape, define it in `src/shared` and name it in the contract.
- `discardProfile.ts` — the stored SHRS 5.4 setting: parsing, normalising
  (what the event form typed) and `toDiscardProfile` (the library's
  `DiscardProfile`). The count is the library's `discardCount`.
- `boatKeys.ts` — how a race officer names a boat when entering a finish.

What the app imports from `regatta-core` instead of keeping its own copy
(each was an app module until the library took it over):

- **Correcting a result in place** — `applyRaceColumnEdit`, `returnToOrder`, `levelWithBoatAhead`,
  `scoreRaceColumn`, `holdsPlace`, `keepsProvidedPoints`, `slotOf`
  (`packages/regatta-core/src/rules/correction.ts`, tests in
  `test/correction.test.ts`). A correction gives the race the result it
  would have had if the corrected finish had been entered on the scoring
  screen: a new place MOVES the boat (the boats in between make room; two
  moves swap two boats); a code with no finishing place (DNF, OCS, BFD, UFD,
  DSQ, RET, …) on a boat that had one moves every boat behind her up (RRS
  A6.1, and the same for every other no-place code); a place for a boat that
  had none pushes the boats from that place down; RDG/DPI change no other
  boat and keep her place in the order (A6.2, A10); ZFP/SCP/T1 keep the
  place. A code changed again (in the same edit, or a saved DSQ / DNE taken
  back) first puts the boat back where she stood (`returnToOrder`; the row's
  `race_left_slots` says where for a saved one). "Level with the boat ahead"
  in the code menu makes a dead heat (`levelWithBoatAhead`, RRS A7); "Finish"
  on a level boat puts her right behind the ones she was level with. `scoreRaceColumn` scores a column from places and codes (A7
  averages, 44.3(c), SHRS 5.2) and never compacts a gap that fits. The
  leaderboard's Save sends every touched race WHOLE (`{ raceId, cells }`);
  the main process checks the input and scores it again
  (`raceScoring.checkedRaceColumn`) and turns it into decisions for the
  library (`libraryCorrection`): what is shown is what is saved.
  `saveLeaderboardRaceResultsAtomic` takes `(event_id, operations,
updateFinalLeaderboard)` and accepts nothing but whole races. There is no
  "Shift other boats" toggle and no duplicate-place dialog.
- **The edit draft** (`renderer/utils/leaderboardEdit.ts`) only re-ranks the
  edited race's column with `applyRaceColumnEdit`. It works out no totals,
  discards or redress averages: after every edit the hook sends the touched
  races to `previewLeaderboardEdit`, which saves them exactly as Save does,
  reads the three standings back and rolls back
  (`libraryWrite.previewOnEvent`); those rows replace the draft, so totals,
  discards, redress averages and places on screen are regatta-core's. Until
  the answer arrives the other columns and the totals show what they showed
  before the edit. An RDG1 / RDG2 cell keeps the boat's current points in
  that race until then (a value Save accepts: above 0, at most 99; the
  library ignores it and averages from the races, RRS A9). A change the rules
  refuse comes back as `{ ok: false, reason }` and is shown as a warning.
  Reads carry `race_excluded` (true per excluded score); `processLeaderboardEntry`
  brackets those and takes the library's total. Nothing in the renderer
  works discards out.
- **Points** — `noPlacePoints` (SHRS 5.2), `penaltyPoints` (RRS 44.3(c) /
  T1), `toTenth`, `redressAverage` (A9), `sumPoints` / `exactPoints` (totals
  without float noise).
- **Codes** — `NO_PLACE_CODES` (SHRS 5.3 order), `PENALTY_CODES` (ZFP, SCP,
  T1), `COMMITTEE_CODES` / `REDRESS_CODES`, `RESULT_CODES` (all of them, in
  that order: the leaderboard's code menu, the exports' legend,
  `normalizeScoreStatus`), `FINISHED`. Labels stay in
  `renderer/constants/penaltyLabels.ts` (display only).
- **Discards** — `discardCount`, `excludedScores`, `NOT_EXCLUDABLE`.
- **Order** — `compareBoats` (SHRS 3 / 3.1(iv) / 5.3), `inRecordingOrder` and
  `codeRank` (5.3 recording order of the scoring screen's finish list),
  `sheetPlaces` (RRS A7: each finisher's place on a result sheet, boats level
  sharing the first of their group).
- **Heats and fleets** — `MAX_HEAT_SIZE` (2.3), `MAX_HEATS`, `fewestHeats`
  (2.1 / 2.3: the heat-count default), `movementImbalanceExpected` (the note
  under the Heat Movement Tables: the next-round advisory), `fleetName` /
  `fleetIndex` (4.1 names, 5.5 precedence), `allHeats` / `findHeat` (an
  event's heats and final fleets, one by id) and `largestHeat` (5.2).
- **What next** — `eventStatus` (where the event stands and what may be
  done now: series, round, heats, `nextStep`, and for each action the
  screens offer — score / undo a heat's race, create / undo a round, start
  the Final Series — `ok` or the reason, and `offered`; read by
  `readEventStatus`), `undoLastRace` / `undoLatestRound` (the undo
  handlers' new logs, refused with the status's reasons), `nextInRound` /
  `hasRaceToSail`.

When extending the handler, keep this pattern: pure logic goes in a
`functions/` module (so it is unit-testable), the handler only wires IPC.

Observed rule implementation details (all in regatta-core):

- Supported statuses: `FINISHED` and `RESULT_CODES` — penalties that keep the
  place (`ZFP`, `SCP`, `T1`), no-place codes (`DNF`, `RET`, `NSC`, `OCS`,
  `DNS`, `DNC`, `WTH`, `UFD`, `BFD`, `DSQ`, `DNE`), and the committee's
  (`DPI`, `RDG1`, `RDG2`, `RDG3`). Codes of older rule books are read as
  today's and never offered or shown: stored `RAF` is `RET`
  (`normalizeScoreStatus`), stored `DGM` is `DNE` (regatta-core `currentCode`;
  replay reads a stored decision through `currentDecision`).
- **What is printed is the RRS A10 abbreviation** ("These scoring
  abbreviations shall be used"): regatta-core's `scoringAbbreviation`. `T1`
  (the post-race penalty, "a 30% Scoring Penalty", T1(b)) prints **SCP**;
  `RDG1` / `RDG2` / `RDG3` print **RDG**. `T1` stays the code in the log, the
  tables and the IPC rows. Leaderboard cells, the exports and their legend,
  the explanation dialog and the history sentences print the abbreviation;
  where no points are shown beside it (menus, tooltips, the finish list, the
  glossary) the post-race penalty is "SCP 30%" (`workingCode` in
  `renderer/constants/penaltyLabels.ts`).
- Exclusion count logic (`discardCount`, standard profile):
  - `<4` races: 0 exclusions
  - `4-7`: 1 exclusion
  - `>=8`: `2 + floor((races - 8) / 8)`
- Some statuses are non-excludable (`NOT_EXCLUDABLE`: `DNE`).
- Tie-break logic has dedicated handling for shared-race and multi-heat scenarios.

When changing scoring logic, change it in `packages/regatta-core` and update
or add its tests first.

### Full rule reference (SHRS 2026-1 + RRS Appendix A)

This is the source-of-truth summary of the scoring spec the app implements.
Rule numbers are SHRS unless prefixed `RRS`. The rules are implemented in
`packages/regatta-core/src` (`rules/`: points, discards, seeding, fleets,
ranking; `standings/`: series, qualifying, final, ties; `event/`: replay,
race scoring), where the file named below is not an app module.

General / series structure

- 1.1 — Two or more heats per race ⇒ event has a **Qualifying Series** then a
  **Final Series**. A single heat ⇒ the event is sailed as one fleet, scored
  like a Qualifying Series, and sections 2–4 do not apply. (Final-series start is
  gated by regatta-core's `eventStatus(...).startFinal`; `SINGLE_FLEET` when
  the round has `< 2` heats.)
- 1.5 — If **no Final Series races are completed**, boats are ranked by their
  Qualifying Series score (`standings/final.ts`; `readOverallLeaderboard`
  returns the qualifying standings until a final race is sailed).
- 1.6 — RRS T1 (post-race penalties) applies; modelled by the `T1` status.

Number/size of heats

- 2.1–2.2 — As few heats as possible; sizes as equal as possible.
- 2.3 — **Max 20 boats per heat** (`MAX_HEAT_SIZE` in `rules/fleets.ts`;
  `fewestHeats` in `rules/heats.ts` is the heat-count default; overflow
  governed by `shrs_heat_overflow_policy`).

Qualifying assignment (`rules/seeding.ts`)

- 3.1 — **Progressive**: Race 1 seeds top-down `1,2,3,4,5,5,4,3,2,1`
  (`serpentine`); later races use the Heat Movement Table (`nextHeat`). Non-finishers ordered
  `DNF, RET, NSC, OCS, DNS, DNC, UFD, BFD, (DSQ)`; ties by alphanumeric
  national-letter + sail number (`compareBoats`; the scoring screen's
  finish list uses `inRecordingOrder`).
- 2.2 — heats "as equal as possible" means within one boat, and **nothing pins
  the extra boat to Heat A**. The 3.1(1) walk drops it wherever it stops (10
  boats / 3 heats → A=3, B=3, C=4), and the movement table then rotates the odd
  heat between rounds. The PDF says so itself, above the Heat Movement Tables:
  "the largest heat size could move from one heat to another". Only 4.1 orders
  group sizes, and only for final fleets (Silver ≤ Gold ≤ …), which
  `startFinalSeriesAtomic` implements by handing the remainder to the earliest
  fleets. Do not "fix" qualifying to match it.
- The next round (`roundCreated`) is built only from a round every heat has
  sailed; the library refuses otherwise. (The app once fell back to a
  re-seeded draw, a fabricated draw published as if it were sailed.)
- 3.1.5 — **Only protest-committee decisions** leave heat assignments as
  they were: the next round reads the race office's sheet, not the
  committee's `protestDecided`. An ordinary race-office correction
  (`raceCorrected`) does change them. The leaderboard save marks each cell
  the user typed in (`edited`); `libraryCorrection` decides from it which
  changes are the committee's (RDG, DPI always; DSQ / DNE when typed
  or already the committee's) and which the race office's.
- 3.2 — **Pre-assignment**: equal size/ability, published before racing.
  (`shrs_qualifying_assignment_mode` = `progressive` | `pre-assigned`.)
  The app's pre-assignment keeps every boat in her round-1 heat for the whole
  qualifying series; there is no import of a rotating published schedule.
- The assignment mode is fixed once the qualifying series has begun (a
  qualifying race scored, or the qualifying discard lock set), and
  `shrs_heat_overflow_policy` once the Final Series is split: `updateEvent`
  refuses a change, `readAllEvents` returns `qualifying_started` /
  `final_series_started` and the edit form disables the field with a note.
  The overflow policy (shown as "Final fleets over 20 boats") is used ONLY by
  the fleet split (`rules/fleets.ts`); qualifying heats are always capped at 20, so it matters
  only when boats were entered after the heats were made.
- 2.1 — The heat count defaults to the fewest the entry list allows; choosing
  more shows a warning under the control and asks before Create / Recreate
  (`useHeatManagement` `extraHeatsNote`).

Final Series (`rules/fleets.ts`, `standings/final.ts`)

- 4.1 — Fleet naming and precedence are `fleetName` / `fleetIndex`: Gold,
  Silver, Bronze, Copper, **Iron** (IOM Class Championship Regulations 14.1,
  the names "shall be used" when SHRS is), then "Fleet 6"… each with its own
  rank (never a shared catch-all rank). The fifth fleet was "Fleet 5" before
  Nov 2026: a stored decision or heat that still says so is read as Iron
  (`canonicalHeatId`, `currentDecision`, `coreHeatId`); the projection renames
  a stored "Final Fleet 5" heat in place on the next write, keeping its row
  and race ids. Stored decisions are never rewritten.
- 4.1 — Same number of fleets as qualifying heats (may shrink if withdrawals
  allow). Fleets `Gold, Silver, Bronze, Copper`; sizes as equal as possible with
  `Gold >= Silver >= Bronze >= Copper`.
- 4.2 — Fleet assignment by qualifying ranking (best ⇒ Gold); withdrawn boats go
  to the lowest fleet.
  Boats that share a qualifying place (no rule separates them) are split in
  SHRS's own tie order, national letters then sail number (3, 3.1(iv), 5.3),
  not by boat_id. The rankings use the same order wherever no rule decides
  (shared places, a 5.7 circle that plain A8 cannot settle). Decided Nov
  2026 (parity R6), see
  `packages/regatta-core/docs/parity/README.md`.
- 4.3 — If the Qualifying Series has **>5 and <8 completed races (6 or 7)**, a
  boat's **second-worst** race is temporarily excluded **for fleet-assignment
  ranking only** (`startFinal.rule43` of `eventStatus`; the
  split in `rules/fleets.ts`). Does not affect series scores.
- 4.4–4.5 — A final race = one heat per fleet; fleets may sail different numbers
  of races.

Scoring (`event/score.ts`, `rules/points.ts`, `standings/series.ts`)

- RRS A4 — Low Point: finishing place = points (1st⇒1, …).
- RRS A6.1 — A boat disqualified or retiring **after finishing** is removed from
  the finishing order and every boat behind her **moves up one place**. A
  correction to any other code with no finishing place does the same (see
  `rules/correction.ts`).
- RRS A7 — **Race ties**: tied places share the summed points equally. Enterable
  from the scoring screen via the per-row "Tie with above" control (the level boats are then drawn
  as one joined block and each tied row says whom she is level with and the
  place they share), which submits a
  shared place (`tied` on the sheet line) for the library to average.
- RRS A5.1 / 5.3 — **Every entered boat is scored for every race in the
  series.** A boat who sailed in no heat for a round (added mid-event via
  `assignBoatToHeat`, or entered and never started) is scored **DNC** at
  (largest heat + 1), not left without a row
  (the library scores her DNC in every counted race of a round she had no
  heat in; the projection files that DNC under one of the round's races).
  A round counts once EVERY heat of it has sailed the race. Qualifying only:
  in the Final Series a boat races one fleet (4.1) and fleets may sail
  different numbers of races (4.5), so a Gold boat must not collect DNCs for
  Silver's races. Without this (in the old app) a boat with a short score
  vector could discard her only score and rank **first into Gold**.
- 5.2 (changes RRS A5.2) — A boat scored DNS/DNF/DSQ/etc. gets **(boats in the
  largest heat) + 1** points — NOT boats entered in the series.
- 5.3 — Recording order: finishers by place, then
  `DNF, RET, NSC, OCS, DNS, DNC, WTH, UFD, BFD, DSQ, DNE`; ties alphanumeric.
  Position-keeping penalties (`ZFP`, `SCP`, `T1`) keep the boat's finishing
  place (`compareRecorded`, `inRecordingOrder`, `PENALTY_CODES`).
- 5.4 — **Discards** (per series, Qualifying and Final counted independently):
  0 below 4 completed races, 1 at 4–7, 2 at 8–15, then +1 per additional 8.
  Non-excludable: `DNE` (RRS 90.3(b)). Configurable per event before the
  first warning signal (stored as `shared/discardProfile.ts` reads it); an explicitly **empty**
  threshold list means **never discard**. The count is series-wide — fleet-wide
  in the Final Series, since 5.1 scores each fleet separately.
  The library (`rules/discards.ts`) additionally caps it per boat so a boat
  always keeps one score. **That cap is an app-level guard, not rule text** — 5.4 says
  "excluding her worst score" with no exception for a boat who has only one.
  It is a backstop for a boat whose score vector is shorter than the series,
  which the DNC rule above prevents; if it ever fires, the missing
  scores are the bug. Use the same capped count for a boat's total AND her A8.1
  tie-break vector.
- 5.5 — Overall event score = Qualifying + Final series scores. Lowest in Gold
  wins; fleets rank `Gold > Silver > Bronze > Copper > Iron > …` regardless
  of raw points (`fleetIndex`).
- 5.6 — Redress averages computed separately per series: an RDG2 average covers
  ONLY races in the same series as the redressed cell — never a Q+F pool.
- RRS A9 (2025–2028) redress: RDG1 = average of all other races in the
  series, RDG2 = average of PC-chosen races (in the `protestDecided`
  decision; projected to `Scores.rdg_race_ids`), RDG3 = PC-set points (never
  recomputed). Averages include discarded races, EXCLUDE other RDG1/RDG2
  races, round to the tenth (0.05 up), and are LIVE: the library works them
  out on every replay; the leaderboard edit shows them from the library's
  preview (the renderer has no copy).
- Series ties that A8 cannot break (identical scores) SHARE the place
  (1, 2, 2, 4) — `rules/ranking.ts`, used by qualifying, final and overall
  standings: a boat shares a place only with boats no rule separates her
  from.
- 5.7 — **Event ties**:
  - (i) Single-heat events: RRS A8.1 then A8.2.
  - (ii) Multi-heat events: A8.1/A8.2 except — (1) only races where the tied
    boats were in the **same heat** count; (2) **excluded scores ARE used**
    (changes A8.1); (3) resolve the higher-placed tie before the lower; (4) if
    the tied boats never shared a heat, use plain RRS A8.1/A8.2.
  - "Single-heat" is an **event-level** property: true only when every boat
    raced the identical set of races.
  - (ii) is **not transitive** (each pair is compared on its own shared
    races), so A can beat B, B beat C and C beat A. The ranking gives each
    place to a boat no remaining tied boat beats, and settles a true circle
    by plain RRS A8.1/A8.2. (The old app sorted with the comparator, so the
    order followed the database rows; found by the regatta-core comparison,
    Nov 2026.)

RRS A8 detail (tie-break primitives)

- A8.1 — Compare each boat's scores best→worst; first difference wins; excluded
  scores NOT used.
- A8.2 — If still tied, compare last race backward; excluded scores ARE used.

## 6. Event Locking (Removed)

Event locking was removed entirely (June 2026):

- No `lockEvent`/`unlockEvent` IPC handlers, no lock checks in mutating handlers, no lock UI.
- New databases no longer create `Events.is_locked`; older databases may still
  carry the column, but nothing reads or writes it.
- Do not reintroduce lock checks. (The discard locks are a different thing:
  worked out from the races, never stored; migration 14 dropped their flags.)

## 7. Commands Agents Should Use

Run from repo root.

- Install deps: `npm install` (its `postinstall` installs `release/app`'s
  `better-sqlite3`; since version 13 it brings a ready binary for every system
  that works with any Electron, so nothing is compiled (`--ignore-scripts`: npm would run node-gyp for it) and Visual Studio is not
  needed; `npmRebuild` is off for the same reason: a compiled copy would be
  loaded before the ready ones, also in a package for another processor).
  Electron itself is downloaded at its first start, or by
  `npx install-electron --no`
- Dev app: `npm start` = `electron-vite dev --watch`: renderer from the Vite
  dev server on port 1212 (`PORT=…` for another; a busy port is refused)
  with hot reload; main and preload built to `out/` (git-ignored) and
  rebuilt on change, a main change restarting the app. In dev the main
  bundle loads `better-sqlite3` from `release/app/node_modules` by absolute
  path (`output.paths` in the config).
- Build: `npm run build` = `electron-vite build` → `release/app/dist/main/main.js`,
  `release/app/dist/preload/preload.js`, `release/app/dist/renderer/`
  (`index.html` + `assets/`). Main and preload are CommonJS, every
  dependency bundled except `release/app`'s (`better-sqlite3`, left to
  `require`); `NODE_ENV` (and in the production main `DEBUG_PROD`,
  `START_MINIMIZED`, `IOM_REPORT_KEY`) are replaced at build time with
  `define`, as the webpack builds did.
- Build/package Windows: `npm run package` (build + `electron-builder --win
--x64`; productName, appId, icons, `extraResources`, asar with `*.node`
  unpacked are in package.json `build`; the packaged app is `release/app`:
  its `dist` and `node_modules`). Locally on macOS without Wine:
  `npx electron-builder --mac --dir`.
  The Mac app is signed on the computer that builds it (`identity: "-"`, no
  Apple account): without it the seal is broken and macOS calls a downloaded
  app damaged. `hardenedRuntime` must stay off with it, or the app does not
  start. `publish` is null: the app has no updater, releases come from the
  workflow. `projectSetup.test.ts` guards these settings, and that every
  package the source imports is declared.
- Typecheck: `npm run typecheck` (`tsconfig.json` for the app and tests,
  `tsconfig.node.json` for `electron.vite.config.ts`)
- GUI tests: `npm run build`, then `npx playwright test` (they launch
  `release/app/dist/main/main.js` in a window of 1024 px; `E2E_WIDTH=1366` runs
  them in that of a usual laptop, where Entries and Compare stand side by side.
  After a layout change run both: GitHub does, Linux narrow and Windows wide)
- Lint: `npm run lint`
- Lint fix: `npm run lint:fix`
- Unit tests: `npm run test:unit` (`jest.unit.config.ts`: every test of
  `src/__tests__` and `packages/*/test`; no build needed)

If the native module gives trouble: delete `release/app/node_modules` and run
`npm install` again.

Tooling notes:

- **What is held back, and why** (28 Dec 2026, everything else is the latest):
  TypeScript stays on 6 until `ts-jest` and `typescript-eslint` take 7;
  `@types/node` stays on 24, the Node inside Electron 45. The `overrides` in
  package.json: `eslint-plugin-react` and `eslint-plugin-jsx-a11y` do not name
  ESLint 10 yet but work with it, `exceljs` gets patched versions of what it
  uses. Try to remove them at the next update.
- npm 11.6 drops parts of `package-lock.json` meant for other systems, and
  `npm ci` on GitHub then refuses it. `projectSetup.test.ts` finds that; repair
  with `npx npm@11.21.3 install --package-lock-only --ignore-scripts`.
- The version is in `package.json` and `release/app/package.json` (and their lock
  files). It went from 4.6.0 back to 1.0.0 once, and is 5.x since 28 Dec 2026:
  always upwards. A release keeps the files of older versions beside the new
  ones, so remove those by hand.
- Font Awesome 7 pads every icon; `--fa-width: auto` in App.css undoes it.
- A **pre-commit hook** (husky + lint-staged) runs `eslint --fix` on staged
  JS/TS and `prettier --write` on staged json/css/md. It blocks commits on lint
  **errors** but not on the existing `no-console` warnings. Installed via the
  `prepare` script on `npm install`; hook lives in `.husky/pre-commit`.
- DB-migration safety tests (`Scores.uniqueIndex.migration.test.ts`,
  `Heat_Boat.uniqueIndex.migration.test.ts`) run the migration SQL against a
  real in-memory SQLite via the built-in `node:sqlite` module — no `python` and
  no native `better-sqlite3` build. (The Scores test previously shelled out to
  `python` and failed without it on PATH; that dependency has been removed.)

## 8. Test Map

The rules are tested in the library itself:
`packages/regatta-core/test` (`cd packages/regatta-core && npx jest`),
including `test/ported/`, the rule scenarios of the app's old scoring
tests, rebuilt on decision logs when that engine was removed.

High-signal tests in `src/__tests__` include:

The app on the library:

- `regattaCore.differential.integration.test.ts` (`DIFF_SEEDS`): random
  events through the real handlers, every step compared with the same
  event as a log replayed by the library.
- `timeTravel.integration.test.ts`, `entryDetails.integration.test.ts`: going
  back to any point and repeating the same actions.
- `chaos.integration.test.ts` (`CHAOS_SEEDS`): random sessions of every
  race-office action; after each step the tables convert back to a log
  that gives the same event (§10).
- `projectEvent.roundtrip.test.ts`: the projection converts back to the
  same event (1,000 seeds).
- `leaderboardEdit.wysiwyg.integration.test.jsx` (`EDIT_SEEDS`): Save
  stores exactly the race shown, and the whole draft (points, discards,
  totals, places, overall) is the leaderboard after Save.
- `scoringOracle.integration.test.ts` (`ORACLE_SEEDS`): random events
  scored from the rule text alone (§10).
- `libraryEvent.test.ts`, `libraryExplain.integration.test.ts`,
  `regattaCore.import.test.ts`.
- Published-results replays: `euroIom2025.published.test.ts` (the 2025
  European Championship sheet as a decision log: every race, discard, nett
  and the overall order, three differences pinned and explained),
  `euroIom2025.startingHeats.test.ts` (the library's Race 1 draw against
  the published one) and `iomWorlds2024.published.test.ts` (HMS event;
  checks the library's discards, totals and order only — its sheet has
  one documented nett error, ARG 63).

Handlers, history, renderer:

- `HeatRaceHandler.*` (create / recreate heats, next round, transfer,
  submit, undo and guards, Save, Final Series start),
  `eventSettings.locks.integration.test.ts`,
  `EventHandler.removeBoatFromEvent.integration.test.ts`,
  `leaderboardCorrection.rules.integration.test.ts` (what a leaderboard
  Save stores, per rule: RRS A6.1/A6.2/A7/A9/A10, SHRS 5.2, 44.3(c)/T1,
  every refusal),
  `restoreToHistoryPoint.integration.test.ts`,
  `changeJournal.integration.test.ts`,
  `eventSnapshot.log.integration.test.ts` (the backup file with the log:
  restore, import, refusals, version 2 files)
- `scoreStatus.test.ts`, `compareUtils.test.ts`,
  `leaderboardUtils.exclusions.test.ts` (the library's discards shown as
  sent), `RoundBar.status.test.jsx` (the round bar and heat cards show
  what the status says), `readEventStatus.integration.test.ts` (the status
  through the real handlers; the handlers do what it said)
- `DBManager.failStartup.test.ts` (startup advice per failure kind and
  `classifyDatabaseFailure`), `retryWhenBusy.test.ts`
- `ScoringInputComponent.test.jsx`, `useLeaderboard.scoring.test.jsx`,
  `ComparePanel.steps.test.tsx`

`npm run test:unit` runs every `src/__tests__/**/*.test.*` and the
library's `packages/*/test` tests. CI runs typecheck, lint and
`test:unit` on Node 24 and will not publish a release if they fail. Tests avoid
the native `better-sqlite3` build. Prefer real SQLite via node:sqlite
(Node >= 22.5), built with the real `migrate` (`database/schema.ts`) and
served through `helpers/mainProcess.ts` (its header shows the two mocks a test
needs; `openDb` opens the database, `call` calls a handler),
over SQL-sniffing mocks: a hand-built fixture whose shape production never
writes (race_number = round) hid the DNC backfill bug for a release.

## 9. Fast Change Workflow

For most feature/fix requests, do this in order:

1. Identify if change touches renderer UI, IPC contract, handler logic, or DB schema.
2. Update the contract first (`src/shared/ipc.ts`; the compiler then points at
   `preload.ts`, the handler and every renderer call site).
3. Implement logic change in handler/functions.
4. Add or update tests in `src/__tests__`.
5. Run targeted tests, then broader test set.
6. Run lint when touching multiple files.

## 10. Known Quirks To Avoid Mistakes

- Handlers are registered by import side effects; deleting imports can silently break IPC.
- Register IPC handlers with `handle()` from `ipcHandlers/handle.ts`, not
  `ipcMain.handle` directly. It logs the channel name and rethrows, so a
  handler body needs no try/catch just to report a failure. Keep an inner
  try/catch only when the catch does real work (SQLITE_BUSY retry, snapshot
  rollback, per-row error collection).
- Returning `false` from preload methods is converted to thrown errors by wrapper.
- App uses hash routing, so route handling assumptions must match `HashRouter`.
- Destructive work belongs in ONE handler, not a renderer sequence. "Recreate
  heats" was a delete-heats call then `createInitialHeatsAtomic`; the
  destructive half ran first, so a rejected create left the event with no heats.
  `recreateInitialHeatsAtomic` is one handler: the new draw is one
  regatta-core decision (`heatsCreated`) applied through `applyToEvent` in one
  transaction, so a refusal keeps the old heats.
- Renderer state such as `racingStarted` can be stale — never let it be the only
  guard on a destructive channel. `removeBoatFromEvent` and
  `recreateInitialHeatsAtomic` re-check server-side.
- Dead channels were removed (`insertHeat`, `insertRace`, `insertScore`,
  `updateScore`, `deleteScore`, `readAllScores`, `deleteHeatsByEvent`,
  `undoLastScoredRace`, `updateRaceResult`, `updateEventLeaderboard`,
  `updateFinalLeaderboard`): the app never called them and several wrote scores
  without checking whether the heat was closed. The history labels in
  `shared/history/describe.ts` and the revertable list in
  `shared/history/revert.ts` still name them, because existing databases hold
  `ChangeActions` rows recorded under those channels. Do not re-add a score
  write path outside `submitHeatRaceScoresAtomic` and
  `saveLeaderboardRaceResultsAtomic`.
- Async actions that mutate rounds go through `useExclusiveAction` (renderer
  hook). The ref inside it is load-bearing: two clicks in the same tick both
  read `busy === false` from state. `busy` only drives `disabled`.
- The handlers are intentionally thin wiring: the logic lives in
  `src/main/functions/`. Add new pure logic there, not inline in the handler.
  This had drifted twice — 718 lines of domain helpers had accumulated back in
  the handler (moved out in Sept 2026), and later the fleet split, the
  next-round assignment and the per-boat score were inline in their handlers
  (now each a single library decision applied through `applyToEvent`:
  `finalSeriesStarted`, `roundCreated`, `raceScored`). The heat/race
  channels are split by area (`HeatHandler`, `ScoringHandler`,
  `StandingsHandler`, `FinalSeriesHandler`, `SnapshotHandler`); a helper two of
  them need goes to `functions/`, never copied.
- `handle()` is generic over the channel: its listener's parameters are the
  contract's argument types (`shared/ipc.ts`) and its result must be the
  contract's. They come from the window and are not trusted at runtime, so
  still convert ids once at the top of the handler
  (`const event_id = Number(raw_event_id)`) and pass numbers on. Do not
  annotate a listener's parameters with a narrower local type, and do not
  reintroduce `any` in `src/main`.
- `functions/` modules import `db` directly from `DBManager` (not passed in),
  and only call `db.prepare` inside functions — never at module top level, so
  importing a module never touches the database.
- When adding a channel, write its shape in ONE place: `src/shared/ipc.ts`
  (arguments and result; a new row or result type goes in `shared/rows.ts` or
  its own `src/shared` module). Then the compiler asks for the rest: its name
  in `SQLITE_CHANNELS` (`preload.ts`, the runtime list the bridge is built
  from) and its `handle()` registration (`preload.contract.test.ts` fails
  without it). The renderer method appears in `api/db.ts` by itself. A
  renderer call site that does not match the contract is a compile error: fix
  the call site, not the contract, unless the handler really returns
  something else.
- The global leaderboard feature is removed from the UI (Sept 2026). The route,
  both nav entry points, the page, the component and the
  `readGlobalLeaderboard` / `updateGlobalLeaderboard` channels are gone; users
  could previously navigate to a page that existed only to say the feature was
  on hold. Its table was dropped in migration 12; a revived feature would
  work standings out from the event logs, as every other screen does.

- `Races.race_number` counts races WITHIN one heat, so nearly every
  qualifying race is `race_number = 1` (each round is a new set of heats).
  Never group qualifying races by `race_number` alone; the round is the heat
  name suffix (`getHeatRoundFromName`, "Heat B3" -> 3).
- Qualifying writes are guarded server-side (`functions/seriesGuards.ts`): no
  scoring or undoing a qualifying heat once the Final Series has started, or
  once the next round was built from it (undo the redistribution first).
  regatta-core refuses the same (replay; `undoLastRace` / `undoLatestRound`
  build the undo's log), and `readEventStatus` gives the screens the same
  verdicts before they ask.
- Undo deletes a race's `RaceAssignmentSnapshots` rows INSIDE its transaction,
  before the race (FKs enforced, no cascade).
- **Late entries** (owner, 28 Dec 2026: a boat may be entered after racing has
  started, and the screen asks what she scores). Entries close when the Final
  Series starts, not at the first race.
  - The rules are in regatta-core (`event/lateEntry.ts`: `lateEntryPlan`,
    `lateEntryDecisions`, `newRoundDecisions`). `enterSailorInEvent` and
    `associateBoatWithEvent` write NOTHING once a race is scored and answer
    `{status: 'racingStarted', lateEntry}`; the renderer asks
    (`useLateEntryQuestion`, `LateEntryDialog`) and calls again with the choice.
    Do not decide any of it in the renderer.
  - The races she missed: DNC (RRS A5.1, the default), or redress the protest
    committee gave, average (RDG1) or typed points (RDG3). The dialog says when
    she makes the largest heat larger, as DNF, DNC… then score one more for
    every boat, in the races sailed too (SHRS 5.2).
  - Her heat: one of the round that has not raced, the smallest suggested; the
    heat of a single fleet, raced or not; else none, and creating the next round
    puts her in its smallest heat (`lateEntries` in its result, told in a
    toast), as the Final Series puts her in a fleet. Never a 21st boat (SHRS 2.3).
  - `readEntryStatus` tells the Entries page whether racing has started, why
    entries are closed, and which boats have raced: only the others can be
    removed.
  - A boat entered between the draw and the first race is in no heat. The heats
    view shows `UnassignedEntriesNotice`, which offers the same heats
    (`insertHeatBoat`).
  - A boat cannot be added to a race already scored. If she did sail it, that
    race is undone, she is added, and it is scored again.
- Sailor/boat edits intentionally apply everywhere, past events included
  (one record per sailor/boat). Do not add per-event entry snapshots. They ARE
  in the history of every event the boat is (or was) entered in, and go back
  with it (`entryDetails.ts`, migration 15; owner, 27 Dec 2026).
- **Everything a person does can be taken back, and the same actions give the
  same result** (owner's first priority, 27 Dec 2026). A new write must be
  journalled or a decision, covered by "Go back", and added to
  `timeTravel.integration.test.ts`: random sessions through the real handlers;
  going back to any point gives exactly what the screens showed then, and
  repeating the actions, from there or in an empty database, gives the same
  step by step (`CHAOS_SEEDS`, `CHAOS_FROM`). Never make a result depend on a
  row id, the time or chance. Not in the history: the export logo.
- An edit of the results says what it has changed (`utils/editChanges.ts`): the
  changed cells are marked, the banner has a line for each race ("Q3: CRO 25
  from 3 to DSQ. 9 other results change with it."), and so has the message after
  Save.
- "Find a boat" (`components/shared/FindBoat.tsx`, `utils/findBoat.ts`) narrows
  a long entry list or results table on screen, from ten boats on. It must never
  narrow an export, an edit or anything saved.
- Events are independent (the league idea is dropped): never refuse something
  in one event because of another.
- Point totals go through regatta-core's `sumPoints` / `exactPoints`. A
  plain sum of tenth-point RDG scores carries float noise, equal totals stop
  comparing equal, and the SHRS 5.7 tie-break is skipped.

- **Independent oracle tests** (`scoringOracle.integration.test.ts`,
  `leaderboardEdit.wysiwyg.integration.test.jsx`, rules in
  `fixtures/scoringOracle.ts`) score random events from the rule text alone,
  sharing no scoring code with the app, and compare after every round: race
  points (A4/A7, 44.3(c) to the tenth, SHRS 5.2), discards (5.4), places and
  two-boat ties (5.7), race-1 seeding and the Heat Movement Tables (3.1, mixed
  nations), undo/re-score, the fleet split (4.1/4.2/4.3), final scoring per
  fleet and the overall (5.5); and that a leaderboard correction saves exactly
  what was shown and equals entering the corrected finish. `ORACLE_SEEDS` /
  `EDIT_SEEDS` raise the number of random events (default 40 / 30).
- **Go back to a point in the history** (`restoreEventToHistoryPoint`,
  `functions/restoreToHistoryPoint.ts`, migration 6 adds
  `ChangeActions.restores_to_action_id`): puts back every journalled change
  of the event made after the chosen action: on the log, the log as it was
  in force right after that action (`logHistory.restoreLogToAction`; the
  event's own columns come back from the journal); before the event's log,
  row by row, then converted again and the tables written
  from that log (`reconvertAndProject`). One transaction. Each row
  is written once, straight to its value then (`netRows`): putting back change
  by change would repeat every earlier going back. Each row must be exactly as the change being put back left it, or nothing changes (a row
  altered outside the journal, or a boat since deleted from the app, is
  refused with a plain message). A `before-going-back-*` backup is written
  first (never pruned); if it fails nothing is changed. Going on from a going
  back with nothing done between writes no second copy: the first one has
  everything. Going back is itself
  an action, undone by going to the newest change before it ("Bring
  back everything"). Sailor and boat details go back too (`entryDetails.restoreDetails`):
  a value is what the first change made to it since found there; only for
  boats the event had then, or that no other event has. An event older than
  its history can also go back to before its first entry (action id 0,
  `START_OF_HISTORY`). A name another event has taken since comes back as
  "Name (restored)".
  `shared/history/restore.ts` works out which entries are in effect
  (`undoneActions`, following undo chains and earlier go-backs) and what a
  go-back would take back and bring back (`restorePreview`), which the
  dialog lists before asking. Afterwards every screen showing the event reads
  it again (the one refresh rule, §3); a scoring view whose heat changed is
  closed, and a leaderboard edit started before is refused on Save.
  `timeline` (same file) is what the dialog shows: one row per thing done, and
  the one place where the event stands (`at`, `before`, `cameFrom`). Going
  back moves that place; it is not one more change on top.
  `restoreToHistoryPoint.integration.test.ts` checks, over random sessions,
  that going back to any earlier entry gives exactly the state recorded then,
  that another event is untouched, and that going to the newest change returns.

- **Shared sail numbers** (`shared/boatKeys.ts`): sail numbers are national,
  so ITA 12 and CRO 12 can both race. Heats are built by boat_id; in scoring a
  boat is named by her sail number where it is unique in the heat, else by
  national letters + number ("ITA 12"; "ita12" is accepted). Only the same
  letters AND number twice (or two blank sail numbers) is refused — at entry
  (`associateBoatWithEvent`), heat creation and scoring. Earlier any repeated
  number refused to create heats or score the heat.
- **Chaos test** (`chaos.integration.test.ts`, `CHAOS_SEEDS`, default 25):
  random sessions of every race-office action through the real handlers.
  Only the guards listed in it may refuse; after each step foreign keys,
  one score per boat per race, places inside the race, every race scored by
  `scoreRaceColumn`, and every total vs its races and discards must hold. It
  found: moving a boat out of a heat that had raced (she sailed the round
  twice; `transferBoatBetweenHeats` now refuses raced heats), a correction
  that put a boat past the last place (redress gap; `applyRaceColumnEdit`
  now fills the nearest free slot), and an undo from the history that left two
  boats on one place unaveraged (the row-based undo calls `rescoreRace`).
  Since the switch it also converts the tables back to a log after every
  step and checks that it gives the same event.
- **Every failure reaches the user in words they can act on.** The rule:
  - Main process: `handle()` (`src/main/ipcHandlers/handle.ts`) passes every
    error through `explainError` (`src/shared/errors/explainError.ts`):
    the app's own refusals (plain `new Error('…')`) go through unchanged,
    but only when `isOwnMessage` knows them (every sentence has its Croatian
    in `i18n/hr/messages.ts`): a plain Error of Electron or a library is
    English for developers and counts as unexpected;
    SQLite failures (busy, disk full, read-only, I/O, damaged file, foreign
    key, unique, not null) become plain sentences; anything else (TypeError,
    a technical message) becomes "unexpected problem … Help > Report a problem (code XXXX)".
  - Write refusals for the race officer: say what did not happen, why, and
    what to do. Name heats, races and boats as the screen does (`raceLabel`,
    `boatLabel` in `src/main/functions/labels.ts`), never by database id.
    `isTechnicalText` lists what must never appear (ids, null/undefined,
    SQLITE, stack frames).
  - Every error, with its code, goes to `logs/errors.log` next to the data
    file (`src/main/errorLog.ts`, capped at 1 MB, previous kept as
    `errors.1.log`); Help menu > Open Error Log opens it. Window errors are
    sent there over `app:logError`.
  - Renderer: `reportError(title, error)` shows the title plus the reason
    (`describeError`); use `getErrorMessage(error)` (strips Electron's
    "Error invoking remote method" wrapping) whenever a message is matched
    or shown, never `error.message` directly.
  - **Nothing goes to the error log only.** With nobody waiting for an answer
    (a timer, the start, something after a call) use `reportProblem`
    (`src/main/backgroundProblems.ts`): title, what it means for the results,
    and it adds the cause and what to do. It keeps them until the page says
    `app:listening`. `logError` alone is for what the user is told in another
    way or what changes nothing for them (say which in a comment).
  - Reads: `api/queryClient.ts` tells every failed query no screen has put
    into words within a second (`wasTold`).
  - When the app stops: `loadGuard.ts` (a part cannot be loaded; both
    languages), `failStartup` (the data file), `did-fail-load`,
    `unresponsive` (Wait / Open the window again), `render-process-gone`
    (opened again, with the reason), `functions/lastRun.ts` (a file `running`
    beside the database: not closed last time, told at the next start), and
    what fails while closing gets a system box. `AppBoundary` stands around
    the whole page. An export gives up after 90 s (`inTime`).
  - Automatic-backup failures are told to the window (`app:backupStatus`)
    and stay on screen until backups work again. So do problems of the copy
    on the USB stick (`app:usbCopyStatus`, `UsbCopyWatch`), which the navbar
    shows as well ("USB copy 14:32" / "No USB copy"); its words are in
    `utils/usbCopyText.ts`, its dialog is `UsbCopyDialog` (Help menu, navbar,
    and the line under the events).
  - Only one copy of the app runs at a time (`requestSingleInstanceLock`;
    skipped when `SCORING_APP_DB_PATH` is set, as in the e2e tests).
  - Tests: `staleScreen.errors.integration.test.ts` calls every channel with
    ids that no longer exist and fails on any technical or "unexpected"
    answer; the chaos test fails on a refusal worded technically.
- The main process tells and logs uncaught errors instead of dying, and
  reloads the window if the page process dies.

- **The Navbar** (`components/Navbar.tsx`) has three levels, and new items
  go in the level they belong to, not as another equal button: the app name
  (home); inside an event, its sections Entries / Scoring / Leaderboard
  (`event` + `section` props; the open one is solid white with
  `aria-current="page"`); on the right, small and without a button shape,
  History and the Help menu (`HelpMenu.tsx`: tutorial, user manual, Report a
  problem). Pages with unsaved work pass `guardNavigation`, and every
  navigation from the bar runs through it. A page's own next step is a button
  in the page (the entries page's green "Go to Scoring"), not in the bar.
- **Every event page starts with `shared/EventHeader`** (the event's name,
  where and when, and in the same line what can be done on the page: the
  leaderboard's toolbar, on Entries `HeatsSummary` and "Go to Scoring"; every
  line above a table is a boat less in it. The scoring view has only its
  `.scoring-context` line, with the event's name at the right end) inside
  `.page-wrapper` (one width, 1400px, for all three, so switching sections
  does not move the content). There are no breadcrumbs: the Navbar's
  highlighted section says where you are, its brand goes home.
- **One home per feature.** The entries page is the entry list (add, import,
  edit, export the starting list) plus one line on where the racing stands
  (`heats/HeatsSummary`). The heats (`HeatComponent`: creating them, moving
  boats, the Final Series, "Export heats…") are on the Scoring page
  only; the event page used to show the whole component a second time.
- **Taking the event back is in one place**: the Navbar's "Undo / History" (its
  name shows at every window width) opens "Undo and history"
  (`EventHistoryDialog`). It is for someone who has just made a mistake, often
  over 60, on a small screen, so keep it this plain: on top the last change
  (or, after going back, where the event is now) with one or two buttons,
  "Undo last change" and "Bring everything back"; below, one line per change
  in words that tell it from the next (`actionTitle`: "Heat B4 scored", not
  "Race scored"), changes that no longer count struck through as "Taken back",
  and "The event is here now" on one line. Details, with "Undo only this
  change" for a result or a sailor's details, open on demand. Every going back
  asks first with `history/GoBackQuestion`, in place of the list: what will be
  taken back or count again, change by change. A change shows as running for
  at least half a second, so a double click does not press what comes next.
  40 lines are drawn at first. The backup file is behind the footer's "Backup
  file" (`history/BackupFileSection`: Save backup file…, Restore from file…, the
  files saved recently: the `BackupFiles` table, migration 13, recorded by
  the main process when it writes a file, IPC `readBackupFiles`, marked when
  a file has been moved or deleted since; not the window's localStorage). A restore invalidates everything (§3) and the
  pages, this dialog's history included, read it again. Starting the Final Series still offers to save a file first.
  Importing a backup as a NEW event is on the landing page.
- **Entries page adding** is one block, "Add sailors", with three tabs: One
  sailor, Boats on file (boats from earlier events), CSV file. Once a race is
  scored it is behind "Add a late boat…" on the list, without the CSV file. The
  form is on the left and the list on the right from 1100px on
  (`.entries-layout`), so who enters sixty boats sees each arrive; one under
  the other in a narrower window and while the rows of a file are looked over.
  The list has the columns of the heats (Sail #, Sailor, Country, ...), opens
  by sail number and sorts Sailor by surname. It shows its count; it no longer collapses.
- **Comparing two boats** shows the answer beside the table (`.compare-panel`,
  sticky), in a window under 1100px on the lower third of the screen: never
  under the table, where nobody saw it.
- **Leaderboard toolbar** (`leaderboard/LeaderboardToolbar`, classes in
  LeaderboardPage.css, no inline styles): viewing has Edit results, Compare,
  Export… (secondary); once the Final Series has started, Edit final and Edit
  qualifying instead of Edit results (a qualifying race can still be corrected;
  the fleets stay, SHRS 4.1); editing has only Cancel editing and the green Save
  changes (Compare and Export read saved results, so they are hidden).
  Between the split and the first final race the page shows, explains and
  compares the qualifying standings (SHRS 1.5), under a notice that says so.
- **One visual system** (App.css, top; Nov 2026, `docs/review/fable-ui.md`).
  New UI uses it; do not add a one-off size, colour or component look.
  - Tokens in `:root`: spacing `--space-1…6` (4, 8, 12, 16, 24, 32px), type
    `--text-xs…xl`, `--control-h` 44 / `--control-h-sm` 36, `--row-h` 44 /
    `--row-h-compact` 36, the four radii. Every font size, gap and radius in
    the stylesheets is a token.
  - Shape carries meaning: a rounded rectangle (`--radius`) can be pressed, a
    pill (`.pill`, a solid tint with no edge) only says how something stands.
    They looked the same until 28 Dec 2026. No icons beside headings.
  - Words: sentence case everywhere ("Edit results"); only names keep capitals
    (Final Series, Gold Fleet, the pages Entries / Scoring / Leaderboard). One
    word for one thing: Sail #, Sailor. The sail number comes first in every
    table a boat is looked up in.
  - Type: IBM Plex Sans from `src/renderer/fonts` (OFL), the same on every
    computer. A font with a slashed 0 was tried and refused: beside an 8 it is
    harder to read. Printed sheets keep their own font.
  - Buttons, one meaning each: no class or `btn-outline` = secondary (white,
    dark edge, blue words; a button with no class is never a solid colour);
    `btn-success` = primary, green, the ONE next step of a screen or dialog;
    `btn-ghost` = quiet, pale blue, only on white (cards, rows, dialogs);
    `btn-danger` = only the confirming button of a destructive dialog;
    `btn-sm` = 36px, in rows and cards. Close and Cancel are never green.
    Row icons are `icon-action-btn` (+ `btn-icon-danger` for delete).
  - Tables: `data-table` (pale heading row, the top bar is the only dark one; 44px rows, zebra, `--border`
    row lines) and `data-table--compact` (36px: heat cards, dialogs). The
    leaderboard is `data-table lb-table` inside `.lb-frame` with the fleet's
    colour as a band above it (`.lb-band`), as on the printed sheet;
    `.leaderboard-scroll` scrolls both ways inside its own box so the
    heading row stays in view; every race column has one width and an empty
    last column (`FillHeader` / `FillCell`) takes the spare.
  - Dialogs: `.dialog` with `.dialog-head`, `.dialog-body`, `.dialog-foot`
    (hint left in `.dialog-hint`, buttons right, safe choice first, main
    action last); widths `dialog` 520, `dialog--form` 680, `dialog--wide`
    860, `dialog--full` (export). The overlay keeps `feedback-modal-overlay`.
  - Messages: `.notice` (+ `--ok`, `--warn`, `--danger`, `--compact`) and
    `.pill` (same tones, `--tag` for rule references). Green = done or next
    step, blue = neutral, amber = waiting or needs attention, red = danger,
    error or penalty code. A notice's content is an icon and ONE child
    (`<p>` or `<div>`), because it is a flex row. Toasts:
    `reportSuccess(title, body?)` for something done (green tick; the title
    names what happened, never "Success"), `reportInfo` for a neutral notice.
- **A disabled button of any kind** (btn-success, btn-outline, …) is solid
  pale with dark text, a pale edge and no shadow (App.css, after `.btn-ghost`);
  a variant must not keep its colour when disabled.
- **The landing page** is one column: "Events" with Import from backup… and
  New event on the right, then the events. The create form opens from New
  event (before the first event it is open, with "How it works"). An event
  is one row: the whole row opens it and ends in "Open"; one sailed today
  (`utils/isOnToday`) is first, says "Today" and has the green one; edit and delete are
  two equal quiet icons (`icon-action-btn`, delete with `btn-icon-danger`),
  never a filled red button.
- **The Scoring page's round bar** (`heats/RoundBar`): "Qualifying · Round 4
  · 1 of 3 heats scored" and ONE green button for the next step (Score the
  first heat still to sail; once a round of several heats is complete,
  Create round N; in one fleet or the Final Series, the fleet that is
  behind). On the right, apart from it and all secondary: Number of heats +
  Recreate heats (while heats can be set up; before there are heats, Create
  heats is the green button and Export heats is hidden), Export heats, Undo
  round (rounds built from results only) and Start Final Series. Each heat
  card of the round being sailed has its own Score / Undo (no
  select-then-act step): "Score this heat" / "Undo this heat" in a
  qualifying round of several heats (each heat sails once; the scoring
  screen names the race as the paper does, "Heat C4 · race Q4",
  `nextRaceCode` in `utils/heatView.ts`), "Score race N" / "Undo race N" in
  one fleet and the Final Series, where the card's badge speaks about the
  race being sailed ("Race 2 not scored yet"), as the bar does. While heats
  can be changed a boat moves by dragging her row or by "Move…" in her row
  (`HeatColumn` `moveTargets` / `onMoveBoat`). A scored heat of a
  several-heat qualifying round gets no Score
  (SHRS 3.1: redistribute first). **All of it reads the event status**
  (`readEventStatus` → `functions/libraryEvent` → regatta-core's
  `eventStatus`, query key `['event', id, 'status']`, so the one refresh
  rule keeps it fresh; `hooks/useEventStatus`): the series, the round, which
  heats are current, the next step, and per action `offered` (shown) and
  `ok` (enabled; else disabled with the library's reason as its title).
  Start Final Series stays clickable when refused and explains why
  (`finalSeriesMessages`, from `startFinal.eligibility`). It asks one question
  (a backup file is offered in it, not asked before; Undo / History takes the
  start back), after 6 or 7 races also SHRS 4.3. `useRoundActions`
  reads the status again before asking and says a refusal instead. The
  entries page's `HeatsSummary` line is worded from it too. The renderer
  words; it decides nothing about rounds or series (no `roundStatus`, no
  `getLastHeats`, no counting groups for the Final Series). The handlers
  refuse what the status refuses, in the same words (the chaos test checks
  every round action against the status read before it).

- **Outdoor readability is a requirement**: the app is used by race officers
  (often 60+) on cheap laptops in sunshine. Root font is 17px; secondary text
  and borders are dark tokens (`--text-secondary`, `--border-strong`); the
  window opens maximised. Every colour pair a judge must read is >= 4.5:1
  (white on `--teal` 5.3, on `--danger` 5.3; compute, do not eyeball). Do not
  reintroduce pale greys, small uppercase labels, half-transparent
  (`opacity`) disabled buttons, or top toasts. Toasts are 360px wide and
  bottom-LEFT on every screen except the scoring screen (`/heat-race`) and
  Entries while its form is open (the form is on the left, its button at the
  foot; what was added is said beside that button, not in a toast), where
  they are bottom-RIGHT: elsewhere result inputs and row buttons are right of
  the sail number and name, so the left covers only names and ranks (top and
  bottom-right covered the inputs); on the scoring screen the boat table fills
  the left and, with boats missing, is taller than the finish-order column, so
  a left toast covers the amber "Missing" rows the judge must click next,
  while the lower right is free (its Submit bar is at the top). The position
  is chosen centrally per toast (`userFeedback.toastPosition`, from the route
  when the toast is shown); never pass `position` at a call site. Toasts from
  before a dialog opened are hidden until it closes (`useDialogFocus` with
  `utils/toastsBehindDialog.ts`): they lay on the dialog's buttons. A warning
  the page raises by itself passes `ofPage: true`, and waits the same way. Dark
  text, bold title over the body (`ToastMessage`), at most four at once, and an
  identical toast (same kind + title + body) is refreshed, not stacked
  (`userFeedback.showToast`). Errors, and warnings with no mark on the page,
  stay until dismissed; a warning whose problem is ALSO marked on the page
  (missing boats in the boat table, red leaderboard cells) is reported with
  `reportWarning(..., { inline: true })` and closes itself. What closes itself
  (that, `reportInfo`, `reportSuccess`) stays as long as it takes a slow reader
  to read (`readingMs`: 5 or 8 s at least, 20 s for three sentences; it pauses
  on hover and keyboard focus). Say `inline` explicitly; never guess.
  A Submit with boats missing marks them in the boat table ("Missing",
  `useScoringInput` `isMissingSail`). What the typing box could not use (a
  sail number not in the heat, one that two boats share, one already in the
  order) is NOT a toast: it is shown under the box (`typedNotes`), inside the
  sticky bar with the count and Submit, until the next entry. It says which heat
  of the round an unknown number is in, or that no boat of the event has it
  (`whereUnknown`), and which boats typed after one left out stand too high
  (`typedAfterSkipped`), and which number was typed twice (`typedAgain`). An export
  dialog says what it saved in its own footer (`useExportRunner` `saved`),
  not in a toast, which sat on the Save buttons. Dates on screen go through
  `utils/formatDate.ts` (dd.mm.yyyy; `formatDateTime` for dd.mm.yyyy
  HH:mm:ss, 24 hour; never `toLocale*String`, which shows US format). Every
  dialog is a `components/shared/Dialog`, mounted only while it is open: the
  overlay, the title bar and, through `hooks/useDialogFocus`, initial focus,
  the Tab trap, Escape (newest dialog only) and focus restore. A double click
  on a button is one press everywhere, and does nothing to what the first click
  brought under the pointer (page, scoring view, dialog): `utils/doubleClick.ts`. The mouse's back
  button asks what the top bar's `guardNavigation` asks (`utils/backButton.ts`). A yes/no
  question is an `AppModal` / `confirmAction`.
  A form that shows its problems under the fields is `useFormFields` with
  `shared/FormField` around each control; every form ends in a
  `shared/SubmitButton`, and typed changes are dropped only after
  `confirmDiscard`.
  Confirm buttons name the action ("Create heats", "Discard changes"), not
  "Confirm"/"OK", and the safe choice is the first button, focused by default.
  **Every race cell shows its exact points; nothing hides them** (the jury
  and the competitors must be able to check every number). A finish alone
  on its place shows the place, which is its points (RRS A4). A penalty
  cell shows code and points ("ZFP 5.2", "(DSQ 11)"). A dead heat shows
  the place and its shared points ("2 (2.5)", "(4 (4.5))" when discarded;
  RRS A7; `getSharedPlacePoints` in `utils/leaderboardUtils.ts`). The same
  on the exported sheets in every format, with a legend line for the dead
  heat, and in the greyed cells of a round still being sailed
  (`pendingRaceText`). There is no option to leave points out: the old
  "Show penalty points" option of the results sheet was removed, and a
  value an older version remembered is ignored.
  A sailor is edited in `SailorEditDialog` (opened by the pencil in the
  sailor list): labelled fields, country picked from the list with its flag,
  each problem shown under its field, a sail number + country already in the
  event refused, typed changes never closed away without "Discard changes".
  On the scoring screen Ctrl/Cmd+Enter
  submits the race (the Submit button's title says so). A digit typed anywhere there goes to the sail-number
  box, and a press on a button of a draggable row is never a drag. Every change of the finish order being
  entered is a step with a label (`utils/entrySteps.ts`, `edit(label, change)`
  in `useScoringInput`), so Undo and Ctrl+Z take it back. Edit results has the
  same (`useLeaderboardEditSteps`): a new kind of edit there must call
  `recordStep`.
  `UI_TOUR=1 npx playwright test e2e/ui-tour.spec.ts` seeds a 30-boat event
  and saves a screenshot of every screen (to `e2e-ui-tour/`) for review.
- **The app speaks English and Croatian** (`src/shared/i18n/`; Help > Language,
  `LanguageChoice`). English is written where it is used and is the key:
  - `t('Create heats')`, `t('Score {heat}', { heat })` or `<T text="…" />` (with
    `**bold**`) for a text of a screen. Add its Croatian to `hr/screens.ts`:
    without it the code does not compile. Counted words are
    `{n|heat|heats}`, in Croatian three forms (1, 2-4, 5+). One English word with
    two meanings gets a note: `t('Open##status')`.
  - Messages (toasts, questions, errors, history lines) stay plain English
    wherever they are made, also in the main process and regatta-core; the place
    that SHOWS one calls `say(message)`. `reportError`, `reportSuccess`,
    `confirmAction` and the history do it already. Add the pattern to
    `hr/messages.ts`: `i18nMessages.test.ts` finds every message in the code and
    fails when one has no Croatian. Never compare or store the translated text.
  - `nameOnScreen('Create heats')` is a button's name now, for the tutorial and
    the manual, whose Croatian texts keep the ENGLISH name in `[button]` (or
    `[[name]]`, without a frame).
  - Choosing a language redraws the app from `App`; a `memo` component must call
    `useLanguage()` itself, and a text in `useMemo` depends on it.
  - Kept in `language.json` beside the database (`functions/appLanguage.ts`);
    until one is chosen the computer's language decides. The system menu is redrawn
    too. A document starts in the app's language and can be printed in the other.
  - What the browser would say about an empty or wrong field is ours
    (`utils/fieldMessages.ts`); countries come from `utils/nations.ts`.
  - Croatian words are longer: look at `CROATIAN_SHOTS=<folder>
CROATIAN_SIZE=771x540 npx playwright test croatian` after a change of the
    layout. That spec walks the whole app in Croatian and fails on any English
    left on a screen. `launchApp` starts in English unless given `{ language }`.
- **The user manual** (`renderer/manual/`, Help > User manual): the one home of
  the instructions; a changed flow is changed here too. `chapters.ts` holds the
  words in both languages: a topic is one thing to do, as numbered steps, with
  `[button]` for a button by its real name (`manual.test.tsx` looks each one up
  in the screens). It opens at the chapter of the screen (`remembered.ts`: or
  where it was closed on it). The pictures are taken from the app by
  `e2e/manual.spec.ts`, which walks the whole way in every run, so a button that
  is gone is noticed, once in English and once in Croatian: the manual shows the
  screens in its own language. `npm run build && MANUAL_PICTURES=1 npx playwright
test manual` writes them anew (`pictures/en/`, `pictures/hr/`, and `en.ts` /
  `hr.ts` with where each step's number goes, in percent), then `npx prettier --write src/renderer/manual`. Do that after a
  change of the look. [Print…] in it (`ManualPrintDialog`,
  `exports/manualDocument.ts`) makes a PDF of a page, a chapter or all of it from
  the same words and pictures. The numbers are drawn over the picture, not in it. The
  language, `[button]` and `**bold**` are shared with the tutorial (`renderer/guide/`).
- **The tutorial** (`renderer/tutorial/`, Help > Tutorial, offered once on
  every computer, `WelcomeDialog`: also on one with events from a version before 5,
  in words of its own, and only after `RecoveredNotice`): the user runs a practice regatta on the
  real screens. `Tutorial` wraps the routes; `TutorialBar` is a strip along the
  bottom (the page, dialogs and toasts end above it: `--tutorial-height`, so new
  things fixed to the window's bottom must use it); `Spotlight` frames what to
  press. Two lessons (`lessons.ts`), each on a practice regatta of its own:
  `steps.ts` (one heat, entries to printing) and `heatsLesson.ts` (24 boats: two
  heats, round 2, the Final Series). The first start begins the first one, whose end
  offers the second; Help > Tutorial asks which (`LessonDialog`). Per step the text in both languages, the way
  through it (`acts`, found by the words on the screen, `screen.ts`; also what "Do it
  for me" presses) and when it is over (`deeds`: an IPC channel in the practice's
  history, or `isDone`). Change it with the flow it shows; `e2e/tutorial.spec.ts`
  goes through it all (`TUTORIAL_SHOTS=<folder>` saves a picture of each step).
  **Practice data**: `startPractice` / `endPractice` put a database in memory in
  place of `db` (`openPractice` in `DBManager.ts`), so read `db` where it is used,
  never keep it in a constant. What must go on with the data file meanwhile uses
  `onSavedData` (the USB copy) or was given it at the start (backups). Reloading the
  window ends the practice. In e2e `launchApp` presses "Not now";
  `{ keepWelcome: true }` leaves the offer open.
- **The quick guide** (`exports/quickGuide.ts`, Help > Quick guide to print…,
  `QuickGuideDialog`): one A4 page in English or Croatian. It must stay one
  page (`e2e/quick-guide.spec.ts` counts the PDF's), and a `[name]` in its text
  is a button's real name (`quickGuide.test.ts` looks each up in the screens):
  rename a button there too, and update the guide when a flow it tells changes.
- **Exported documents** (results, starting list, heat lists / scoring
  sheets): one dialog (`components/export/`, opened by "Export…" on the
  leaderboard, "Export starting list…" on the event page, "Export heats…" on
  the Scoring page) with the options on the left and a live preview on the right (a
  sandboxed `<iframe srcdoc>` of the exact document, rebuilt 200 ms after the
  last change); a dialog has only its options and its model, the rest (logo,
  flags, preview, buttons) is `useDocumentExport`. `src/renderer/exports/` holds pure builders from plain data and
  options to one self-contained HTML string (`resultsDocument`, `startingList`,
  `heats`; shared `documentShell` `buildDocument`: header / print CSS /
  signatures, words shared by every format in `documentCopy`; EN and HR
  wording in `i18n.ts`, codes and Q1/F1 labels never translated), the text
  formats (`resultsText`: TXT, Markdown, CSV) and the styled workbooks
  (`resultsExcel`, and the Excel writers inside `startingList` / `heats`, over
  `excelShared`; ExcelJS itself is loaded by the first Excel export, so import
  only its types). Every format of a document is drawn from one model
  (`resultsModel`), so they cannot disagree. All user text goes through
  `escapeHtml` (and `cssString` inside the page-footer CSS); no external
  resources. **PDF** = Electron renders that same HTML (`ExportHandler`:
  temp file, hidden window with `javascript:false`, sandbox, no preload, own
  session; `printToPDF` with the footer "Page x of y"; window and temp file
  removed in every outcome). **Print** loads the same page in the same kind of
  window and calls `webContents.print`. The page size and margins live in the
  document's CSS (`@page`); on screen / print / HTML file the page numbers are
  CSS margin boxes, for the PDF Electron's footer (`HtmlTarget`). Excel, HTML,
  CSV, TXT and Markdown go through the main process's save dialog too
  (`exportDocumentFile`). A cancelled dialog is `{ status: 'canceled' }`, not an
  error. Exports read the SAVED standings only (`ResultsExportDialog` gets
  `leaderboard` / `eventLeaderboard`, never `editableLeaderboard`; covered in
  `LeaderboardPage.test.jsx`). Options are remembered per event and document
  type in localStorage (`useExportOptions`, never required), except the round
  of the heat lists, which is the latest unless chosen by hand. A remembered
  status holds for the results or entries it was chosen for
  (`useMarkedStatus`), a typed title
  that names a round for that round (`titleRound`). The **event logo**
  is `Events.export_logo` (migration 7; a PNG/JPEG data URL shrunk to 600 px by
  `exports/logo.ts`, refused over 5 MB or if not a picture): kept out of
  `readAllEvents` (own channels `readEventExportLogo` / `saveEventExportLogo`),
  deliberately NOT in the change journal (the triggers were not reinstalled),
  carried by event snapshots and backups. Flags come offline from
  react-world-flags (`exports/flags.ts`), in the PDF / HTML only; Excel has the
  country code. jsPDF / jspdf-autotable / file-saver were removed (Nov 2026).
  **E2E hook**: with
  `SCORING_APP_EXPORT_DIR` set AND `SCORING_APP_HIDDEN=1` the handler writes
  into that directory under the suggested name without a dialog and Print does
  nothing; `e2e/ui-tour.spec.ts` uses it to save sample files.
- **Typed results are never corrected silently.** Leaderboard cells and the
  scoring page's place field are text inputs (a `type="number"` field changes
  on the mouse wheel / arrow keys). `utils/raceCellInput.ts` decides what is
  valid: a place is a whole number 1..boats in that race; RDG3/DPI points are

  > 0, <=99, one decimal, comma accepted. Invalid input stays red with the
  > range, is not applied, and Save refuses naming each cell
  > (`editValidity.tsx` context -> `useLeaderboard.invalidCells`). The main
  > process also refuses a place past the last boat of the race
  > (`raceScoring.checkedRaceColumn`).

- **Problem reports** (Help > Report a Problem… in the menu bar and in the
  Navbar's Help menu, and the crash screen's "Report this problem"):
  `ProblemReportHost` (mounted in `App.tsx`, outside the ErrorBoundary so it
  opens when a screen crashed) captures the window first
  (`captureProblemScreenshot`), then shows `ProblemReportDialog`: kind,
  area (preset from the route), when, what went wrong, what they were doing,
  what they expected, optional name and phone/e-mail, and four attachments the
  user can switch off (event data, history, error log, screenshot + computer
  details). The event comes from the Navbar (`setReportEventContext`). The form
  and its rules live in `shared/problemReport.ts`. The main process
  (`functions/problemReport.ts`) builds one payload: the event snapshot plus the
  boats, sailors and clubs it uses (logo left out), the history as text and
  JSON, the newest 512 KB of the error log, the JPEG. `problemReportOutbox.ts`
  writes it to `<data folder>/problem-reports/<id>.json.gz` BEFORE sending and
  deletes it only on a 2xx; no internet / 429 / 5xx keep it (retried 30 s after
  start and every 10 min, `startProblemReportOutbox`), any other 4xx moves it
  to `failed/`. The service is `report-worker/` (Cloudflare Worker + Resend,
  own README and `node --test` tests, excluded from the app's tsconfig and
  ESLint, deployed as `iom-report` on the developer's Cloudflare account;
  secrets APP_KEY, RESEND_API_KEY, TO_ADDRESS). The URL is in
  `functions/problemReportConfig.ts`; the key is NOT in the (public) repo: the
  production build (`electron.vite.config.ts`, `define`) puts it in from `IOM_REPORT_KEY` or the git-ignored
  `.report-key` file (CI: the `IOM_REPORT_KEY` repo secret), and a build
  without it keeps reports on the computer.
  `SCORING_APP_REPORT_URL` / `_KEY` override them; with `SCORING_APP_HIDDEN=1`
  (e2e) nothing is sent unless a URL is given. `e2e/problem-report.spec.ts`
  sends a real report to a stand-in server and checks what arrived.
- The main window refuses navigation away from the app page
  (`isSameAppPage` in `main/util.ts`): a file dropped on the window used to
  replace the app with that file, and the packaged menu has no Reload. Only
  http(s) links are opened in the browser (`isWebLink`).

## 11. What To Search Only If Needed

Only run repo-wide search if needed after using this file.

- IPC channel usage: search by channel name string.
- SQL writes: search for `.run(` in `src/main/ipcHandlers`.
- Score status handling: search `status`, `penalty`, `RDG`, `exclude` in `ScoringHandler.ts` and `functions/scoreStatus.ts`.

## 12. Definition Of Done For Agent Changes

A change is complete when all are true:

- Behavior change implemented in the correct layer.
- Related tests added or updated.
- Affected tests pass.
- No new lint/type issues introduced by the change.
- IPC and preload contracts remain consistent across main and renderer.

## 13. Claude Compatibility

This file is the single source of truth for all coding agents (Claude and GPT).
There is no separate `CLAUDE.md`; Claude reads `AGENTS.md` directly.
