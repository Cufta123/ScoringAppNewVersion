# Night work: nothing entered may be lost

Started on 2026-12-27 by Claude Opus 5.6, on branch `improve/night-dec-2026`
(from `feature/usb-backup-and-guide`), while the owner slept. One change, one
commit, with its test; the newest entry is last.

## N1. A submitted race survives a power cut

- **Found:** the database ran with `synchronous = NORMAL` (better-sqlite3's
  setting for WAL). SQLite then does not wait for the disk at each commit, so
  a laptop whose battery dies can lose the last races it said were saved.
- **Now:** `synchronous = FULL`. Every action waits until it is on the disk.
- **Test:** `DBManager.failStartup.test.ts`.

## N2. A damaged or lost data file no longer stops the app

- **Found** (tried on the built app with a file made unreadable): a damaged
  file ended in "App threw an error during load" with no advice, because the
  file was opened before the code that explains start-up failures. A deleted or
  empty file quietly became a new, empty database, with the copies beside it.
- **Now:** the newest good safety copy opens by itself, the damaged file is
  kept under another name, and the window says from when the copy is and to
  check the last races. If the USB stick has something newer, it says so, and
  those files are not written over. With no good copy the app stops, says why
  and changes nothing.
- **Caught on the way:** SQLite also reports harmless things (unused space, an
  odd empty value). Those do not count as damage, or a good file would be
  swapped for an older copy.
- **Test:** `openDatabase.test.ts` (real files), `RecoveredData.integration`,
  `RecoveredNotice.ui`, `usbCopy.test.ts`, `e2e/data-file.spec.ts`.

## N3. A half-typed finish order survives a crash

- **Found:** the order being typed in lived only on the screen. A laptop dying
  with 70 of 80 boats entered meant starting over, often without the paper in
  the right order any more.
- **Now:** every change is kept in a small file beside the database (whole or
  not at all, forced onto the disk). Scoring the heat again brings it back,
  with ties and codes, and a notice: how many boats, from when, "OK, go on" or
  "Start again". Submitting or "Discard" removes it. It never becomes a result
  by itself.
- The question when closing the window over unsaved work says so too.
- **Test:** `finishDrafts.test.ts`, `finishDraft.ui.test.tsx`,
  `e2e/finish-draft.spec.ts` (the app is killed with SIGKILL).

## N4. A dead heat can be entered when correcting results

- **Found:** "Tie with above" is only on the scoring screen. When two boats
  turned out to be level later (a missed tie, a jury decision), the only way
  was to undo every race back to that one: typing the same place moves the
  other boat down.
- **Now:** the code menu in Edit Results has "Level with the boat ahead (dead
  heat)". Both boats share the points (RRS A7) and both show "Level"; "Finish"
  parts them again. The rule is regatta-core's (`levelWithBoatAhead`).
- **Test:** `correction.test.ts`, `leaderboardEdit.wysiwyg` (random edits now
  make ties too; run once with 120 seeds, 1261 tests), `ScoreCell`,
  `e2e/leaderboard-edit.spec.ts`.

## N5. The boat list on a small laptop

- **Found** (screens at 1024 px): "Country" and "Sail #" ran into each other,
  and every boat marked "Not scored" took three lines, one of them empty, so
  the missing boats did not fit on the screen.
- **Now:** the headings have room and a marked boat takes two lines.
- **Test:** `e2e/scoring.spec.ts` measures both at 1024 px.

## Checked, nothing to change: the app killed while saving

The built app was killed (SIGKILL) 94 times at a random moment while it saved
races and made rounds of a 40-boat event, 25 times midway. After every restart
the file was whole (`integrity_check`, `foreign_key_check`), no race was half
written, and all 2729 races and rounds it had confirmed were there. This is a
killed app, not a pulled plug: for that see N1.

## N6. A race taken back does not have to be typed again

- **Found:** the help says "press Undo on the heat, then score it again", but
  then all 20 boats had to be entered anew to correct two of them.
- **Now:** when that heat is scored again, the screen is empty and offers the
  old order: "Bring the order back" or "Start empty". It is never filled in by
  itself: a race that was sailed again must not get the old result by mistake.
  It works for the Undo on the heat, "Undo last change" and "Go back to here",
  with dead heats and codes. An undo goes through even if the offer cannot be
  kept (disk full).
- Also put right: in N5 the hidden check mark could take a second line.
- **Test:** `takenBackRaces.integration.test.ts` (brought back and submitted
  unchanged, it is the same race point for point), `finishDraft.ui.test.tsx`,
  `e2e/finish-draft.spec.ts`, `e2e/scoring.spec.ts`.

## Checked: what the safer saving (N1) costs

Every action writes to the disk at most twice (the change, then its line in the
history), counted for entering a boat, building heats, scoring, a new round,
undoing a round and starting the Final Series with 80 boats. Reading writes
nothing. So a slow disk is waited for twice per action, not once per boat.
Nothing to change.

## N7. A race saved on a disk that is just full keeps its place in the history

- **Tried for real:** the app on a small disk filled to the last byte. It says
  "The disk is full. Free some space on this computer… This was not saved.",
  the finish order stays on the screen, and after space is made the same
  Submit saves it.
- **Found:** each action is stored in two steps, the change and then its line
  in the history. If the disk took the first and had no room for the second,
  the race was saved but had no line: "Go back to here" refused it for good,
  and after another action a restart did not repair it either.
- **Now:** the missing line is written as soon as there is room, before the
  next action and in the right order, so every point can be gone back to. The
  USB copy is made in that case too (this last part has no test of its own).
- **Test:** `changeJournal.integration.test.ts` (two races without a line, then
  room again: both lines there, in order, and going back to the first works).

## N8. "Save backup file…" cannot spoil the last backup

- **Found:** the file was written straight over the old one. A stick pulled out
  half-way left neither. And with the computer's disk full, a backup saved to
  a stick was reported as failed, because the app could not note it in its own
  list.
- **Now:** it is written whole beside the old one and then takes its place (as
  the automatic USB copy already did), and a saved backup is reported as saved.
- **Test:** `saveBackupFile.integration.test.ts`.

## Checked: random races and speed

- 1945 random races (codes, penalties, dead heats) taken back, brought back and
  submitted again: all the same, point for point.
- 969 random regattas with undo, going back and moving to another computer,
  after the change in N7: no difference.
- An event of 80 boats, 12 qualifying and 6 final races, with the processor
  slowed down six times: every screen opens in about a second or less.

## N9. A stick that cannot be read is not "a wrong file"

- **Found:** opening a backup from a stick that was pulled out or is going bad
  said "This file is not an event backup made by this app". On the day the
  computer broke, somebody could throw away a good copy.
- **Now:** "The computer could not read or write this file… take the stick out,
  put it back in (or in another port) and try again." Half a file says to
  choose another copy.
- Help, "Fixing a mistake", now says how to enter two boats that finished level
  (words only, no test of its own).
- **Test:** `saveBackupFile.integration.test.ts`, `explainError.test.ts`.

## N10. A club's own Excel list can be imported

- **Found:** only a CSV with the exact headings `name, surname, sail_number,
country` was taken. A list with "Ime, Prezime, Broj jedra", or with a title
  on top, got "Missing columns: …", and an Excel file could not be chosen at
  all. The CSV template opened in a Croatian Excel all in one column.
- **Now:** Excel (.xlsx) or CSV; usual English and Croatian headings; a title
  and empty rows above are fine; dates and formulas are read. The template is
  an Excel file. A missing column is named in words, with the headings the
  file has. An old .xls says how to save it so it can be read. A full name in
  one column is refused, not guessed apart.
- No new package: ExcelJS is already there for the exports.
- **Test:** `SailorImport.test.tsx` (real workbooks), `e2e/import-sailors.spec.ts`.

## N11. The text can be made bigger

- **Found:** nothing in the app made the text bigger. Even Ctrl + did nothing,
  because the app has its own menu bar without it.
- **Now:** Help has "Text size": Normal, Large, Largest. The menu stays open,
  so each can be tried. Also in View, and with Ctrl +, Ctrl - and Ctrl 0. The
  size is kept for the next start. Printed documents are not changed by it.
- The Largest on a 1024-pixel screen is laid out as an 800-pixel one: the whole
  tour of the app was run at 800 x 540 and every step could still be done.
- **Test:** `textSize.test.ts`, `Navbar.test.jsx`, `menu.test.ts`,
  `e2e/text-size.spec.ts`.

## N12. Scoring in one column: the box to type in is on top

- **Found** while trying N11: below 900 pixels the scoring screen becomes one
  column, and the box to type in and Submit were under all the boats of the
  heat, out of sight.
- **Now:** there they are on top and stay pinned, the boats under them, then
  the finish order. The usual two columns are as before.
- **Test:** `e2e/scoring-one-column.spec.ts`.

## Checked: random clicking in the real app

- 12 runs, about 22 000 random clicks and entries (scoring, editing, undo, going
  back, deleting, exports): no unexpected error, no blank screen, nothing in
  the error log. After six of them the event was taken back to its start, its
  middle and one step, and forward again: the same tables each time.

## N13. An Excel list made by a website is read too

- **Found** by trying 26 kinds of workbooks (LibreOffice, two Python
  libraries): a file whose parts are named the other permitted way, with a
  table, a comment or a chart in it, was refused as "has a password or is an
  old .xls". Such files come from websites and other programs, not from Excel.
- **Now:** only the cells are read, the rest is left out before it can fail.
  If a file still cannot be read, the message also offers CSV.
- **Test:** `SailorImport.test.tsx` and `e2e/import-sailors.spec.ts`, with
  `e2e/fixtures/entries-from-a-website.xlsx` (made-up names).

## N14. The history moves with the event

- **Found:** a backup file (also the one on the USB stick) had the results but
  not the history. On another computer, or after "Back up, then delete", the
  event was right but nothing done before could be undone: the one moment a
  person is likeliest to need it.
- **Now:** the file also has every decision ever made, with its action and
  time. The import makes them again in that order, so "Undo / History" shows
  the same steps and goes back to any of them. The message after the import
  says whether the history came. An older file, or a history that cannot be
  read, imports as before, without it; an older version of the app opens the
  new file too, and leaves the history out.
- **Not in it:** the logo, and points from before an old event was moved to the
  new scoring.
- **Checked:** 2892 random regattas (72 000 actions): the same history, and the
  same event at 15 000 points and after 5 000 undos on both computers. A very
  large event (80 boats, 60 races, over 200 actions) imports in 0.4 s here.
- **Test:** `eventSnapshot.log.integration.test.ts` ("its history"),
  `e2e/usb-copy.spec.ts`.

## N15. An Excel list: what Excel hides is not imported

- **Found:** a club's list of members filtered to those who are coming brought
  in every member, also the rows the filter hides; and a hidden sheet (last
  year's) was taken before the one on the screen.
- **Now:** only the rows Excel shows are imported. The question before the
  import says how many hidden rows are left out and how to get them in.
- **Test:** `SailorImport.test.tsx`; looked at in the app.

## N16. The newest safety copy, also with a wrong clock

- **Found by reading:** the copies were ordered by the time in their names. An
  old laptop with a dead clock battery is back in 2009 after a power cut. If
  that power cut also damaged the data file, the app opened a copy from weeks
  ago although it had one from that day.
- **Now:** every copy has the next number in its name, and the numbers say which
  is newer, for opening one and for deleting old ones. Copies from before have
  no number and are older than all that do.
- **Test:** `openDatabase.test.ts`, `backup.test.ts` with the clock set back.

## N17. A file held by an antivirus on Windows

- **Found by reading:** the app writes each copy under another name and then
  moves it into place. On Windows an antivirus often holds a new file for a
  moment and the move is refused (npm's own `graceful-fs` works around the same
  thing). The app would say that the automatic backup failed or that the stick
  is read-only, and could not put a safety copy in place of a damaged file.
- **Now:** the move is tried again for about a second (`src/main/moveFile.ts`),
  everywhere a file is replaced.
- **Test:** `moveFile.test.ts` with a refused move. Not seen on a real Windows.

## N18. A backup file that could not be opened on another computer

- **Found** by random events with corrected sail numbers. A boat entered under
  a wrong number and removed, then another boat corrected to that number: the
  file has two boats CRO 30, and the import refused all of it ("are one boat on
  this computer"). The copy on the USB stick was then of no use. An old bug,
  not one of this night.
- **Now:** the boats of the event come first; the removed one gets a record of
  her own.
- **Test:** `eventSnapshot.log.integration.test.ts` ("whose removed boat had the
  number another boat has now"); it fails without the change.

## N19. Corrected sailors and event details in the moved history

- **Found** by the same random events: after N14 the moved history did not have
  the corrections of a sailor (a wrong sail number is the commonest thing to
  correct) nor of the event's name, place and dates, and older steps named the
  boat by her new number. A step taken back in another event with the same boat
  was shown as going back in this one.
- **Now:** they are in the file and made again step by step, for the boats and
  sailors the import adds. A sailor who was on that computer before is left
  alone: she may be in its other events.
- **Checked:** 2819 random regattas with 8000 corrections and 2740 without, the
  second kind with some of the boats already there: the same steps, and the same
  event at each of 27 000 points and after 11 000 undos.
- **Test:** `eventSnapshot.log.integration.test.ts` ("with corrected details").

## N20. Two copies of an event on one stick

- **Found by reading:** when the regatta moves to a second computer with the
  same stick, that one writes "Kup (2).json" beside the first one's "Kup.json"
  (it must not write over it). Whoever opens the stick on a third computer, or
  back on the first, picks the name without a number: the older copy.
- **Now:** if the folder has a newer copy of the same event, the app says when
  each was saved and asks which to open. The newer one is the green button.
- **Then:** every .json in the folder was read whole to find it. Twenty files of
  9 MB of another program (a Downloads folder) froze this Mac for 0.4 s, an old
  laptop for longer. Now the first 600 bytes tell when a backup was saved, and
  only a newer one is read.
- **Test:** `eventSnapshot.log.integration.test.ts` ("beside another copy"),
  `useEventImport.test.tsx`, `e2e/usb-copy.spec.ts` with two computers.

## Checked: any point again, and two events with the same boats

- 7900 random regattas, taken back to points picked at random (also forward, to
  a point before an earlier going back) 36 000 times, with new actions in
  between: the event, its standings and the boats' details were each time
  exactly what they had been at that point. No refusal, no difference.
- 1251 pairs of events with the same boats, 34 000 actions and goings back in one of
  them: the results of the other changed once, for the reason below.

## Open question for the owner: level boats in a 5.7 circle (R6)

Nothing was changed here; R6 covers it and it is rare.

- **The case:** five boats on 4 points, sailed in two heats. SHRS 5.7(ii) goes
  round in a circle (10 beats 9, 9 beats 8, 8 beats 4, 4 beats 10), so RRS A8
  gives the first place. Boats 4 and 9 both have 3 and 1, never met, and are
  level by A8 too. Then the national letters and sail number decide which of
  the two is placed first (R6).
- **What is odd:** with 9 first, 4 and 9 share 1st and 10 is 3rd. With 4 first,
  4 is 1st, 10 is 2nd and 9 is 3rd. So a corrected sail number (also corrected
  in another event of the same boat) can move a boat from a shared 1st to 3rd.
- **The other way:** every boat level at the top of the circle shares the place,
  as R13 does outside a circle. Here 4 and 9 would always share 1st. One small
  change in `rankByTotal` (`packages/regatta-core/src/rules/ranking.ts`).

## N21. A message stays long enough to be read

- **Found** in screenshots of the app at 985 x 450 (a full HD laptop at 150 %
  with the Largest text): "Cannot start final series" explains in 45 words what
  is wrong and what to do, and was gone after 5 seconds, like "Race saved". So
  was "Race undone", which says how to get the race back.
- **Now:** a message that closes by itself stays as long as it takes to read it
  slowly: 5 seconds for a few words, up to about 20 for three sentences. A click
  still closes it at once. Errors stay until closed, as before.
- **Test:** `userFeedback.reason.test.ts`.

## Checked: a small window, and the app open all day

- At 985 x 450 every button, box and link of the pages and dialogs opened (17
  screens: events, new event, USB copy, help, report, entries, sailor, history,
  heats, undo round, scoring, leaderboard, export, compare, editing) can be
  reached.
- 200 rounds through all the pages of an event with 40 boats and the history:
  the memory (11 to 12 MB, 214 MB for the window) and the speed stayed the same.
- The USB copy looks at every event after each change: with 11 big ones the
  window waited 15 ms at most.

## Checked: the documents against the standings

11 000 results sheets of 1435 random regattas (every code, redress, discards,
dead heats, final fleets): in each row the points printed for the races add up
to the printed Total, without the ones in brackets to the Net, and the order
follows the Net. The PDF page and the CSV had the same cells every time, and
1414 Excel files, read back, too. The check itself was tried with four faults
put in on purpose and found each.

## N22. Back on the first computer: two events of one name

- **Found by thinking the move through:** a regatta goes to a second laptop and
  comes back. The first one then has "Kup", as it was before, and "Kup
  (imported)" with the new races. The message said only that "Kup (imported)"
  was added; going on in "Kup" is an easy mistake, noticed a few races later.
- **Now:** the message says that this computer already had "Kup", that it was
  not changed, and to open the right one before scoring.
- **Test:** `useEventImport.test.tsx`, `eventSnapshot.log.integration.test.ts`.

## N23. A wrong sail number found in the middle of a finish order

- **Found by thinking a race through:** the officer types the finish order and
  sees that a boat was entered under a wrong sail number. It is corrected on the
  Entries page, but on the way there the app only offered to throw away the
  whole order ("Leaving will discard it"), 30 typed boats too.
- **Now:** the order can wait (it is kept since N3): "Leave and keep it",
  "Discard" or "Go on scoring". It is back when the heat is scored again.
- Also, an order with a boat whose number was corrected was not brought back at
  all. She now keeps her place under the new number.
- **Test:** `finishDrafts.test.ts`, `e2e/finish-draft.spec.ts` ("in the middle of
  a finish order").

## N24. A number in the middle that is not in the heat

- **Found the same way:** the officer types "101 45 205 88" at once, and 45 is a
  slip or a boat of another heat. The others went in, 205 and 88 a place too
  high, and nothing said so: 45 added afterwards came last. The message was
  only "Not in Heat A1: 45. Check the list on the left."
- **Now:** it says where 45 is ("Sail 45 is in Heat B1, not in Heat A1.") or that
  no boat of the event has it and where to correct a wrong entry. While a boat
  is still missing it also names the boats that stand too high and says to move
  the missing one up in front of them.
- **Test:** `sailInput.test.ts`, `e2e/scoring.spec.ts` ("rejects numbers not in the
  heat").

## N25. A sail number typed twice

- **Found the same way:** in "101 205 101" one of the two is another boat,
  misread on the water or mistyped. The second was dropped, and unless nothing
  at all was added nobody was told; the boat really meant was found missing at
  the end and got the last place.
- **Now:** "Typed twice. Already in the finish order, and left where they were: 101. If you meant another boat, add her and move her to her place."
- **Test:** `sailInput.test.ts`, `e2e/scoring.spec.ts`.

## N26. A finish order that waits is shown on its heat

- **Follows from N23:** an order left for later was not to be seen anywhere until
  that heat was opened again. Forgotten, the heat simply looked not scored.
- **Now:** the heat's card says "Not submitted: 12 of 20 boats" in place of "Not
  scored yet". After a power cut too.
- **Test:** `e2e/finish-draft.spec.ts`.

## N27. Finding a boat among 80 entries

- **Found the same way:** to correct a sail number the officer has to find the
  boat on the Entries page. Ctrl+F does nothing in the app, and the list of a big
  regatta is several screens long.
- **Now:** from ten boats on there is "Find a boat" above the list: a sail
  number, name or club, also "CRO 12" and "saric" for Šarić. A number finds the
  sails that begin with it. When nothing matches it says that all the boats are
  still entered.
- **Test:** `SailorList.find.test.tsx`.

## N28. The bigger text went back to normal by itself

- **Found by:** the whole test set failing twice in the same places after the
  random clicking. The tests shared one browser folder, where a random "Largest"
  had stayed.
- **Was:** Chromium keeps a zoom for each address, and the app set it only when
  the window loaded. With "Largest" chosen inside an event, the home page was
  drawn large until the window was made wider: then its text fell to normal.
  An old size could come back on a page the same way.
- **Now:** the chosen size is set on every page. Each test has a browser folder
  of its own, beside its database.
- **Test:** `e2e/text-size.spec.ts` (fails on the old code).
- **My mistake in this:** the random clicking left its "Largest" in Electron's
  shared folder on this Mac (`~/Library/Application Support/Electron`), which
  `npm start` may use too. The app now overrides it on every page.

## N29. Finish order typed on the number pad

- **Found by thinking about the hands:** on a number pad the space is far away;
  `+`, `-`, `*`, `/` and the point are beside the digits. "101+205+88" was taken
  for one unknown sail number.
- **Now:** they separate the numbers like a space. "ITA-12" is still one boat,
  and so is a sail number of the heat that has such a sign itself ("12/A").
- **Test:** `sailInput.test.ts`.

## Checked: random clicking again

6 runs of 80 seconds after N20 to N27, in events of 5 to 24 boats at every
stage: no error, no message from the console, no broken page.

## N30. One penalty for all the boats left

- **Found by walking through a day:** the wind dies and ten boats are stopped by
  the time limit, or five do not come on Sunday. Each needed her own menu: open,
  find DNF, choose, ten times over, in every race.
- **Now:** under the boat table: "The 5 boats not scored yet: Same penalty for
  all…" with DNF, DNS and DNC. It asks first and names the boats, so a forgotten
  finisher is seen; each can still be changed before submitting.
- **Test:** `restOfHeat.ui.test.tsx`; looked at in the app, also at 800 pixels.

## N31. The latest event is first on the home page

- **Found by walking through the second day:** the events were listed in the
  order they were made, so this week's regatta was under those of past years,
  and one just created or imported could be below the edge of the window.
- **Now:** by date, the latest first; of the same day the newest first.
- **Test:** `eventOrder.integration.test.ts`.

## Open question for the owner: a boat forgotten until after the first race

**Decided on 28 Dec 2026: she can be entered, and the screen asks. See N53.**

Nothing was changed here.

- **The case:** race 1 is scored, and then it turns out that a boat is not in the
  entries (she came late, or was missing in the Excel file). The Entries page
  then says "Entries are closed: a race has been scored." The only way to add her
  is to go back to before race 1 and enter the races again.
- **What is ready:** regatta-core and the heats page can already take such a
  boat: DNC for the races she missed (RRS A5.1), and "Add to heat" for a heat
  that has not raced.
- **Why it is your decision:** with one boat more, DNC and the like may cost more
  points in races already published. A clear question before adding her would
  have to say so.

## N32. "Where am I?": finding a boat in the results

- **Found the same way:** a skipper comes to the table and asks about his place
  and points. In a fleet of 80 his row had to be looked for by eye, over several
  fleets after the split.
- **Now:** the same "Find a boat" as on the Entries page. Only the rows found are
  shown, with their real rank; a click on Net explains the points as before.
  While comparing, a boat already picked stays. While editing, the field is not
  there and every boat is in sight, because a new place moves the others.
- **Test:** `e2e/find-boat.spec.ts` (entries, results, compare, edit, fleets).

## Checked: random clicking after N28 to N32

6 runs of 80 seconds (about 3,500 clicks), each with its own browser folder: no
error of the app, no broken page. The only differences after a reload were the
emptied "Find a boat" and the first tab of "Add Sailors", both as meant.

## N33. An edit of the results says what it has changed

- **Found by walking through a protest:** DSQ picked in the third race. The boats
  behind moved up, but on screen a changed result looked like any other, and a
  slip in another column (a menu opened by mistake) could be saved unseen. After
  Save: "Your leaderboard changes have been saved."
- **Now:** changed results have an orange frame, and the green bar says "Q3: CRO
  25 from 3 to DSQ. 9 other results change with it." The message after Save says
  the same, and where to take it back. A result put back is not in the list.
- **Test:** `editChanges.test.ts`, `e2e/find-boat.spec.ts` (the edit part).

## N34. The history finds a boat as the other lists do

- **Was:** "Find a boat or heat" in Undo / History wanted the text exactly:
  "saric" did not find Šarić, "cro12" and "CRO 07" found nothing, and "3" also
  found CRO 13.
- **Now:** the same forgiving words as in the entries and the results; a number
  is a whole number at both ends.
- **Test:** `SailorList.find.test.tsx` (the history lines).

## N35. A penalised boat whose points changed was not marked

- **Found by a new check of N33:** after random edits the marked results must be
  exactly those the save then changes in the database. 6 checks of 1,200 failed.
  In 4 of them a boat with ZFP kept her place, but another boat was made level
  with her, so her points changed and nothing said so. The other 2 were the
  test's own fault: it did not compare places.
- **Now:** such a result is written with its points, "3 ZFP (5.2)", and marked
  when they change. 1,200 of 1,200 agree.
- **Test:** `leaderboardEdit.wysiwyg.integration.test.jsx` (30 seeds in the normal
  run, `EDIT_SEEDS` for more).

## Checked: random clicking after N33 and N34, and a second start

6 runs of 75 seconds in events with 2 to 6 rounds sailed: no error of the app.
Starting the app twice brings the open window to the front.

## N36. After the split, before the first final race, Compare did nothing

- **Found by walking through the start of a Final Series:** this is when a
  skipper asks "why is she in Gold and not me?". Compare said "Click two boats",
  but a click on a row did nothing. The explanation of the points had no place in
  its title, and a large box "Final series ready" stood against the table and
  pushed it down.
- **Now:** Compare works there on the qualifying standings, the explanation gives
  the place, and the box is a short line: whose places these are (SHRS 1.5) and
  where the fleets are.
- **Test:** `e2e/find-boat.spec.ts` (the part before the first final race).

## N37. A finish order typed in was lost by going back and forward

- **Found the same way:** two boats of Final Gold typed in, "Undo last change"
  (the split), then "Bring everything back". The question said "Nothing is lost",
  but the typed order was gone. It was kept under the heat's id, and a heat
  brought back in the history has a new id. A second hole: undoing race 4 of a
  heat wrote the offer of race 4 over the order already typed for race 5.
- **Now:** it is kept by heat name and race number. The message when the heat
  changes under the scoring screen says that what was typed is kept.
- **Test:** `finishDrafts.test.ts`, `takenBackRaces.integration.test.ts`,
  `e2e/finish-draft.spec.ts` ("going back and forward").

## N38. A boat that goes home

- **Found by walking through day two:** on the Entries page the officer finds no
  "remove" (rightly, a race is scored) and nothing about what to do instead. And
  a withdrawn boat stays in her heats, so WTH had to be picked from the list of
  codes for her in every race to the end of the event.
- **Now:** the Entries page says "A boat that goes home is scored WTH (withdrawn)
  in her next race". From then on the scoring screen names her: "Withdrawn: 101.
  Score her WTH again", one press. Nothing is filled in by itself, and a boat
  that sails again is no longer named. Who has withdrawn is regatta-core's rule
  of the fleet split (SHRS 4.2).
- **Test:** `withdrawn.ui.test.tsx`, regatta-core `final-fleet-plan.test.ts`.

## N39. "Score this heat" opened the scoring view halfway down

- **Found on the screenshots of N38:** the button is at the foot of the heat's
  card. With 12 boats or more the page was scrolled to reach it, and the scoring
  view opened just as far down: the name of the heat, the race and "Back to
  Heats" were out of sight.
- **Now:** the scoring view, and the heats after it, open at their top.
- **Test:** `e2e/find-boat.spec.ts`. It fails without the fix.

## N40. The comparison of two boats was out of sight

- **Found on the screenshots:** after the second boat is picked the answer is
  under the table. With more than ten boats that is below the screen, so nothing
  seemed to happen. In the fleets, a boat of another fleet silently replaced the
  first one, and nothing said that both must be of one fleet.
- **Now:** the page moves just enough to show the answer for each new pair, and
  the instruction says "of the same fleet" once a final race is scored.
- **Test:** `e2e/find-boat.spec.ts`. It fails without the fix.
- **Corrected after the commit:** I committed the first version although the check
  had two failures (my command cut off the exit code). One was the new test: the
  fleet the boats are not in also had the answer in the page, unseen but read out
  by a screen reader; it is now empty. The other was the tests' own helper: its
  click on a closing toast fell on the button under it.

## N41. A double click closed the question it had opened

- **Found by double-clicking every main button of the Scoring page:** many people
  double-click everything. "Start Final Series" opened its question, and the
  second click, beside the dialog, closed it again: the button seemed to do
  nothing. The same for every button that is not under the dialog itself, such
  as "Delete event".
- **Now:** for the first 0.6 seconds a press beside a dialog closes nothing, and
  the second click of a double click presses nothing inside it. Escape and
  Cancel work at once.
- **Test:** `e2e/event-management.spec.ts` ("a double click"). It fails without
  the fix. The other main buttons (create heats, score, submit, create and undo
  a round, undo in the history) did nothing twice.

## N42. A double click in the finish order touched two boats

- **Found the same way as N41:** in the finish order the rows move after a click,
  so the second click of a double click falls on another boat. On ✕ it removed
  the next boat too; on an arrow it moved the boat straight back, so the arrow
  seemed to do nothing.
- **Now:** a double click there is one press. Two separate clicks are still two.
- **Test:** `e2e/scoring.spec.ts` ("a double click in the finish order"). It
  fails without the fix.
- **Corrected:** my first probe for N41 sent three clicks instead of two. With a
  real double click the other main buttons of the Scoring page are still fine.

**Checked after N42:** six runs of random clicking, 75 seconds each (about 3400
steps): no error of the app. The differences it reported were a search text or
an open tab that a reload clears, and one refused request of its own (23 boats
in one heat).

## N43. "Race saved" did not say which race

- **Found by walking through an event sailed as one fleet:** after every race the
  message was the same, `Race scores for "Heat A1" were saved.` Whoever scores
  race 5 and wonders whether race 4 went in could not tell.
- **Now:** "Race saved. Heat A1, race Q5", named as on the screen and on paper.
- **Test:** `e2e/finish-draft.spec.ts`.

**Checked in the same walk, nothing to change:** a boat moved to another heat,
the question before Recreate Heats, the same heats again after it, a boat entered
after the heats were made, the heat list for race 6 of one fleet, and discards and
ties after 5 races.

## N44. A double click on an answer went through to the page behind

- **Found by double-clicking the answers too:** the first click on "Delete"
  closed the question, the second fell on the list behind it and opened another
  event. The same could happen behind every dialog.
- **Now:** for 0.6 seconds after a dialog closes, the second click of a double
  click does nothing. A single click works at once.
- **Test:** `e2e/event-management.spec.ts` ("a double click on Delete"). It fails
  without the fix.

## N45. A double click on "Score this heat" entered a boat as first

- **Found with real double clicks at three window sizes:** the button at the foot
  of a card opens the scoring view, and by the second click a boat's row is at
  that spot. She was entered as first, in every window size tried, and the order typed after her was one place too low.
- **Now:** when the page or the view changes under the pointer, the second click
  of a double click does nothing for 0.6 seconds. One place for it,
  `utils/doubleClick.ts`, used by the dialogs of N44 too.
- **Test:** `e2e/scoring.spec.ts` ("a double click on Score enters no boat"). It
  fails without the fix.

## N46. A double click switched things on and straight off again

- **Found by double-clicking the buttons of the Leaderboard, the history and the
  Help menu:** "Compare", "Show earlier rounds", "Details" and "Help" opened and
  closed at once, so they seemed not to work. A double click on "Cancel Editing"
  also switched Compare on, which had come to the same spot.
- **Now:** one rule for the whole app (`watchDoubleClicks`): a double click on a
  button is one press. The separate handling of N41 and N42 is gone, their tests
  stay. Clicks more than half a second apart still count one by one.
- **Test:** `e2e/find-boat.spec.ts` ("Compare" and "Cancel Editing").
- **The first test of this proved nothing:** it clicked within the 0.6 seconds of
  N45, so it passed without the new rule. It now waits, as does the one of N42,
  and both fail without the rule.

**Checked after N46:** five runs of random clicking, 60 seconds each (about 2300
steps): no error of the app. The differences reported were a search text, an open
tab and the message about edit mode, which a reload clears.

## N47. The buttons of the finish order did nothing for a hand that shakes

- **Found by moving the mouse 2 to 4 pixels during a click:** a row of the finish
  order can be dragged, and such a click on ↑, ↓, "Tie with above" or ✕ was taken
  for the start of a drag. Nothing happened, and nothing said why.
- **Now:** a press that begins on a button or on the place box is never a drag.
  The rest of the row is dragged as before.
- **Test:** `e2e/scoring.spec.ts` ("a hand that shakes"). It fails without the
  fix.

## N48. Sail numbers typed after a click were lost, and Enter undid a tie

- **Found by mixing the mouse and the keyboard:** after a click on a boat, on a
  penalty, an arrow or "Tie with above", the sail numbers typed next went
  nowhere. The Enter after them pressed the clicked button again: the tie just
  entered was off, without a word, and the points of both boats were wrong.
- **Now:** a digit typed anywhere on the scoring screen goes into the box for sail
  numbers, the first one included. The box with a boat's place keeps its own.
- **Test:** `e2e/scoring.spec.ts` ("typed after a click"). It fails without the
  fix.

## N49. The mouse's back button threw unsaved edits away

- **Found with the "back" button many mice have at the thumb:** while results were
  being edited it went to the page before, and the edits were gone without a
  question. A half-filled sailor dialog closed the same way. Every button of the
  app asks first; this one went past them.
- **Now:** it asks what the top bar asks ("You have unsaved leaderboard changes"),
  and does nothing while a dialog is open. With nothing unsaved it goes back as
  before. Only the left button closes a dialog by a press beside it.
- **Test:** `e2e/leaderboard-edit-advanced.spec.ts` ("the mouse's back button").
  It fails without the fix. Pressed here through the browser's own test
  interface on a Mac; not tried with a real mouse on Windows.

## N50. "Skip to main content" left an empty window

- **Found by following the link that Tab reaches first:** Tab and Enter on any page
  led to an address the app has no page for. The window was empty, without a
  button to get back; only closing the app helped.
- **Now:** the link moves the keyboard to the content, and the page stays.
- **Test:** `e2e/navigation.spec.ts` ("Tab and Enter"). It fails without the fix.

**Checked after N50:** six runs of random clicking, 70 seconds each (about 3500
steps), now also with "back" and with numbers typed anywhere: no error of the
app. The differences reported were messages and an open tab that a reload clears.

## N51. A wrong click in the finish order can be undone

- **Found while looking for what cannot be taken back:** everything submitted can
  be undone in the history, but not a step of the order being typed. A boat
  removed by mistake went back last, without her tie and her penalty; whoever
  pressed the wrong ✕, arrow or code had to know how to put it right by hand.
- **Now:** under the typing box one line says what the last click did ("Last step:
  sail 12 removed.") with "Undo", step by step back to the empty order, and
  "Bring it back" for an undo too many. "Start again" can be undone as well.
  Ctrl+Z does the same. A click that changed nothing is not a step. The line is
  always there, so no row moves under the pointer.
- **Limits:** the steps are those of this visit to the scoring screen. An order
  kept from before is the start.
- **Test:** `entrySteps.test.ts` (200 random entries taken back to every point and
  forward again) and `e2e/scoring.spec.ts` ("a wrong step").

## N52. One wrong correction can be undone without losing the others

- **The same gap in Edit Results:** whoever had entered ten corrections and got the
  eleventh wrong could only correct it by hand (the boats that moved with it, a
  code, a dead heat) or press Cancel Editing and lose all of them.
- **Now:** the line of N51 is in the edit banner too: "Last step: sail 15 in Q2."
  with "Undo" and "Bring it back", back to the results as saved. A number typed
  into one cell is one step. The totals after an undo are worked out by
  regatta-core again, as after any edit.
- **Test:** `e2e/leaderboard-edit-advanced.spec.ts` ("one wrong correction").

**Checked after N52:** 194 random edits of results (places, codes, dead heats) in
five events of 8 boats and 5 races, undone one by one: after each undo every
place, code, total and net was what it had been before that edit, at the end
nothing was changed, and bringing all of them back gave the last state again.
Six runs of random clicking after it, 65 seconds each: no error of the app.

## N53. A boat can be entered after racing has started (owner's decision, 28 Dec 2026)

- **Before:** the first scored race closed the entries. A boat that came on the
  second day could not be entered at all without undoing everything.
- **Now:** on the Entries page there is "Add a late boat…". The app asks what the
  boat scores in the races it missed: DNC (the rule, and the choice if one is not
  sure), average points or typed points (both only by the protest committee). It
  says which heat the boat sails in and from which race. If a heat gets larger, it
  says that DNF, DNC and the like now score one more for everybody (SHRS 5.2).
  Nothing is written before the answer, and Cancel leaves the form as typed.
- **Between two rounds** no heat is left for the boat: the next round puts it in
  its smallest heat, or the Final Series in a fleet, and the app says where.
- **A boat added by mistake** can be removed until it has raced. The entry is one
  step in Undo / History.
- **Closed** once the Final Series has started, with the reason on the page.
- **Also:** in an event with one fleet, a boat left without a heat could never be
  given one after the first race. The notice on the Scoring page now offers it.
- **The limit:** a boat cannot be added to a race already scored. If it did sail
  the last race and was only not on the list, that race is undone, the boat added,
  and the race scored again (its finish order can be brought back). The question
  says so.
- **Test:** `late-entry-plan.test.ts` (regatta-core),
  `lateEntry.integration.test.ts`, the random sessions (`chaos`, `timeTravel`,
  `differential`), `LateEntryDialog.test.jsx`, and `e2e/late-entry.spec.ts`: the
  whole way through the real app in five situations.

**Checked after N53:** six runs of random clicking, 55 seconds each, that kept
entering late boats: no error of the app, and the entry list grew by exactly one
with each answer and by none with Cancel. The question was looked at on windows
of 1366 x 700, 1024 x 600 and 683 x 467 (large letters).

## N54. What the project template had left behind

- **The Mac app's seal was broken.** `scripts/notarize.js` was set where the
  packager expects its signing step, and did nothing there, so the app was never
  signed. macOS can call such an app damaged once it is downloaded. The app is now
  signed on the computer that builds it (no Apple account). Checked on a packed and
  unpacked Mac app: the seal is valid and the app starts. It is still not known to
  Apple, so the first start needs a right click and "Open" or the `xattr` line.
- **Builds on GitHub** used Node 20, which has had no updates since April 2026.
  They use Node 22 now, as the tests there already did.
- **Removed:** the template's own address for publishing, its collection page and a
  file to pack that does not exist. The debugging settings for VS Code work with
  electron-vite again.
- **The error log** is checked in the real app now: it must name our files and
  lines. No test did that; I found it by breaking it.
- **Test:** `projectSetup.test.ts`, `e2e/error-messages.spec.ts`.

## N55. Everything on the latest versions (owner's wish, 28 Dec 2026)

- **Electron 42 to 45.** 42 had had no security updates since 20 October.
  macOS 12 is no longer supported by it.
- **The database driver (better-sqlite3 13)** now brings ready files for Windows
  and Mac. Nothing is compiled any more, so building on Windows needs no Visual
  Studio, and a package holds only the files of its own system.
- **React 19, Vite 8.4, the messages (react-toastify 11), the icons.** The screens
  were photographed before and after: 65 pictures, no difference beyond the shape
  of a few icons and a pixel or two. The exported results are the same.
- **"Import from backup…"** would have opened in Downloads every time (new in
  Electron). It opens where the last backup was saved or opened, as before.
- **ESLint 10** with a rule set of our own instead of two abandoned ones; the
  borders around regatta-core are kept word for word. **TypeScript 6**: 7 is out,
  but the test and lint tools do not take it yet.
- **Not possible:** `exceljs` has had no new version for two years.

## N56. Dress rehearsal, the old versions, and the tests on Windows

- **A whole regatta through the screen**, the window slowed six times (not the
  database): 79
  boats from an Excel list, 5 rounds in 4 heats, a boat entered late, 4 final
  fleets with 2 races. On the way: an unknown number, a number twice, a forgotten
  boat, the app killed in the middle of a race, back 13 changes and forward again.
  All 395 places typed in the qualifying are on the leaderboard as typed. Nothing
  took longer than a second.
- **Events of the published builds** (1.0.0 of 5 November, 4.6.0 of 29 October),
  made with those builds and opened with this one: from 1.0.0 every place and
  total is the same. From 4.6.0 every total is the same; 13 of 44 boats changed
  places in the qualifying, all among boats with equal totals (the tie rule was
  corrected in November). Overall places are the same.
- **Tests that knew only a Mac:** three GUI tests failed on Linux, where letters
  are wider, and three on Windows. The app was right in all six.
- **The open question on a 5.7 circle (R6) hardly matters.** In 6400 simulated
  qualifying series of 30 to 80 boats and 6 to 10 races the other way changed no
  place. With 20 boats and 4 races it did in 4 of 3000.
- **The smallest example:** 6 boats, 2 heats, 2 races. Heat A1: 4, 5, 2. B1: 3,
  1, 6. A2: 4, 2, 1. B2: 3, 6, 5. Boats 1, 2, 5 and 6 all have 5 points, and
  beat each other in a circle (5 beats 2, 2 beats 1, 1 beats 6, 6 beats 5). Now:
  2, 1, 6, 5 are 3rd to 6th, 2 before 6 only for her lower number. The other way:
  2 and 6 share 3rd, 1 and 5 share 5th.

## N57. A boat let go before the screen caught up with the mouse

- **Found** by reading the code while a drag test failed on GitHub's Linux
  machine. The failures themselves were the test's own (higher rows; Playwright
  scrolls a small window in the middle of a drag).
- **What was wrong:** the drop read the place from the last screen drawn, not from
  the mouse. If the screen was behind, the boat landed at the place before, or
  did not move, and nothing said so.
- **How sure:** two component tests show it. In the running app I did not see it:
  96 of 96 drags were right, also with the window slowed six times. So it is
  rare at most.
- **Now** the drop reads where the mouse is. Test: `FinishOrderList.drag.test.jsx`.

## N58. The last step in words is not cut on wide letters

- **Found** on GitHub's Linux machine: "Undone: sail 101 removed." lost its end
  where the letters are wider than on a Mac or on Windows.
- **Now** it takes a second line. The line it stands in is always high enough for
  two, so the finish order below does not move. Test in `scoring.spec.ts`.
- On GitHub the tests now run in a window of the same size as here.

## N59. A new look (28 Dec 2026)

Asked for by the owner: easier to understand, and professional. Every screen was
photographed before and after, at 1366x768 and at 1024x728.

| Screen, 1366x768            | Before             | After               |
| --------------------------- | ------------------ | ------------------- |
| Leaderboard, boats in sight | 9                  | 11                  |
| Entries, boats in sight     | 7                  | 8                   |
| Three heats of 10           | 9 rows, no buttons | whole, with buttons |
| Scoring, a heat of 10       | the 10th cut       | whole               |

- **The app's icon** was still the one of the template the project began with (an
  atom). Now a boat, also in the top bar.
- **Buttons and labels looked the same** ("Qualifying" beside "Show earlier
  rounds"). Now a rectangle can be pressed and a pill cannot.
- **The sail number is first** on the scoring screen; it was the third column.
- **The heat was named three times** on the scoring screen; now once.
- **Editing results:** Undo has its place at the right end; it floated in the
  middle of the box.
- **Going back:** the question is as high as its words; it was mostly empty.
- **One name for one thing:** "First Name" / "First name", "Sail №" / "Sail #",
  "Skipper" / "Sailor" were mixed. The help and the printed guide follow.
- **Letters:** IBM Plex Sans, in the app. It was another font on each computer.
- The settings of an event ("Progressive | Final fleets max 20") are no longer on
  the first page; they are in the event's Edit form.

## N60. One line at the top of the page (28 Dec 2026)

The owner asked about the layout of the whole page. Three changes, each a commit
of its own (N60, N61, N62), so that each can be refused.

- The event's name had a line of its own, and the page's buttons another. Now
  they share one: the leaderboard's toolbar, on Entries the state of the heats and
  "Go to Scoring". Where they do not fit, the buttons go under the name.
- The words "Heats" and "Leaderboard" under a tab with the same name are gone from
  sight (a screen reader still has them).
- While a heat is scored only one line is above the work, with the event's name at
  its right end.
- The first plan was the name in the dark top bar. Refused: a long name would push
  the sections and Undo / History out at 1024 px.

## N61. The list of boats beside the form (28 Dec 2026)

The form to add a boat filled the screen; one boat of the list was in sight. Now
the form is on the left and stays there, the list is on the right: 11 boats in
sight at 1366x768. Under 1100 px wide they are one under the other, as before.
Test: `entries-beside-form.spec.ts`.

## N62. Compare: the answer in sight (28 Dec 2026)

The answer opened under the whole table, below the screen. Now it is beside the
table; under 1100 px wide it lies on the lower third of the screen, and the boats
picked at the top of the table stay in sight. Test: `compare-in-sight.spec.ts`.

## N63. Compare: the answer in one sentence (28 Dec 2026)

- The panel began with a red box on the other tied boats, then "Status: TIED Tie
  broken in favour of ...", and said "unresolved" and "at sorted position 2". Now
  the answer is first ("Both have 10 pts. Ivan Horvat is ahead on the
  tie-break."), then the rules with "still level" or "separates them", then the
  other boats on the same points.
- That no rule separates two boats was a rule card without a name; it is now the
  answer itself.
- In a narrow window the panel could hide the boats just picked (long event name,
  or a boat low in the table). The page now moves them above it.
- A long name ran out of the panel.

## N64. Starting the Final Series: one question (28 Dec 2026)

- First came "Save recovery backup?" (Save / Skip), then, if the file window was
  closed, "Continue without backup?", and only then "Start Final Series?". The
  first two are from the time when the start could not be taken back; Undo /
  History does that now. The backup is a button in the one question.
- In a question with a red button ("Discard") it stood between the other two. It is
  now at the left end, away from the green one.

## N65. The first page on a race day, and small things (28 Dec 2026)

- The event being sailed today is first on the list, says "Today" and has the green
  "Open". Until now an event planned for next year could stand above it, and the
  green button was "New event".
- Editing an event now says "Edit event" above the form.
- **Submit with boats missing:** the badge made every such row higher, so the rows
  below moved from under the pointer. It is now in the Place column ("Missing", the
  word the message uses) and the rows keep their height.
- "Number of heats" did not stand at the left edge of the page.

## N66. Export: four buttons instead of seven (28 Dec 2026)

CSV, Text and Markdown are for other programs; they stood beside PDF and Print as
if they were as good a choice. They are behind "More formats" now.

## N67. Entries: what was added, and the order of the list (28 Dec 2026)

- **A mistake of N61:** with the form on the left, "Sailor and boat added" came up
  on top of the "Add sailor" button, for each boat. What was added is now said
  beside the button ("CRO 205 Zoran Anić added.") and stays until the next one;
  other messages come at the right while boats are entered.
- **"Sailor" sorted by first name.** Now by surname, as the printed list; boats of
  one surname, club or country by sail number.
- The list opens by sail number, with the columns in the order of the heats and the
  scoring screen. It began with the country.
- The headings that sort can be reached with Tab.

## N68. Dialogs over everything; the tests in a wide window (28 Dec 2026)

- **A mistake of N61, never published:** with the form on the left, the question
  for a late boat came up under the list of entries, and "Add CRO 77" could not be
  pressed. All 90 app tests passed: they run in a window of 1024 px, where the form
  is above the list. Every dialog is now drawn at the end of the page
  (`shared/Dialog`), so no layout can cover one.
- The app tests can be run in the window of a usual laptop: `E2E_WIDTH=1366`. On
  GitHub they are run that way on Windows, at 1024 px on Linux.
- **Found by that, and older:** the cross of a message that waits behind a dialog
  stayed in sight over the dialog for 0.3 s after it opened (the library's fade).
- "Still missing: sail 149, 163, 191", without the word before each number.

## N69. A short reason in "How the score was calculated" (28 Dec 2026)

- "Equal to an excluded score: the one from the race sailed earliest is excluded."
  stood in full in every row it was true for. Now "Same points as an excluded race,
  but sailed later." (RRS A2.1). A test checks that this is so in 120 random events.

## N70. The Largest text on a small screen (28 Dec 2026)

The visual tour at 788x540, what the Largest text leaves of a small laptop:

- Entries: a boat takes one line once racing has started (name and club broke in
  two; only the column the list goes by still shows its arrow; before racing, with
  the bin in the row, or with a name of more than 20 letters in the list, a club of
  two words still breaks), and "Find a boat" with its buttons one row.
- Heats: "Start Final Series" fell into a row of its own before the first race.
- Leaderboard: "Export…" fell into a row of its own.
- Editing results: the notice's words stood under its icon with a hole above them.
  Now the words first, then the last step with its Undo, then the changes.
- At every size: a row picked in Compare was two shades of blue under the mouse.
- The first try failed on GitHub, on Windows and Linux: there the scroll bar takes
  15 to 17 px of the page, on a Mac nothing, and "Export…" still fell into a second
  row, as did the buttons of Entries. Narrower buttons, and on a Mac the
  test now runs in a page as narrow as theirs.

## N71. A tutorial on a practice regatta (28 Dec 2026)

Asked for: on the first start the app should teach itself, with a sample race.

- **On the real screens, not pictures of them.** A strip along the bottom says one
  thing to do; a frame shows where; the step is over when it was done. Sixteen steps:
  add, correct and remove a boat, make the heat, type a finish order, a DNF, submit,
  the standings, correct a result, take it back, print.
- **Nobody gets stuck:** "Do it for me" presses the buttons of a step slowly, "Take me
  back" returns from another page, "End tutorial" is always there.
- English or Croatian, chosen in the first dialog and changed at any time.
- **Nothing real is touched.** The practice has a database of its own, in memory
  (`main/database/practice.ts`): its sailors never come up among the boats on file,
  and the safety copies and the USB stick go on with the real data. Its rows are
  numbered from a thousand million up, so a call that crosses from one to the other
  finds nothing instead of the wrong event.
- A new event or an import is refused in it: it would be gone at the end.
- Offered once, and only while the computer has no event. Then: Help > Tutorial.
- Found by its test: at 1024 px the page could not be scrolled clear of the strip
  (the page's height was fixed), and "Sailor details saved" lay on the next button.

## N72. A user manual with pictures (28 Dec 2026)

Asked for: the whole documentation in Help, with chapters, how-tos and pictures on
which it is marked what to press.

- Help > User manual, instead of "Help and glossary": 7 chapters, one topic per thing
  to do, in English or Croatian. The numbers of the steps stand on the picture.
- It opens at the chapter of the screen it is opened from, and where it was closed, so
  one can press a step and come back to read the next one. "Find" looks in all of it.
- **The pictures cannot go stale unseen:** a test takes them from the app, going
  through a whole regatta. It fails when a button of the manual is gone, and one
  command takes them all anew.
- At the Largest text on a small laptop the contents are one line above the page.
- The old help said nothing wrong, but the manual's first draft did: a boat that goes
  home is WTH, not DNC in each race, as Entries says itself.
- The Help menu, one line longer since the tutorial, no longer fitted a small laptop
  with the Largest text. It is lower now and scrolls if it must.

## N73. A second lesson: two heats and the finals (28 Dec 2026)

The tutorial taught one heat only. Asked for: two heats too, and whether it should
ask or just show it.

- **It asks.** Most small regattas never need heats, so the first lesson stays short
  and ends with the question: [Practise two heats] or [Finish]. Help > Tutorial asks
  which lesson, so the second can be repeated without the first.
- Eleven steps on a regatta with its entries ready: create two heats, score both,
  make round 2, start the Final Series, sail Gold and Silver, read who won.
- 24 boats, not fewer: up to 20 the app rightly warns that one heat is enough, and
  with 22 (11 in a heat) its note on odd heats lay over the buttons of the next step.
- Typing twelve numbers is learnt once. After the first heat every step says that
  [Do it for me] enters the rest; it types only the boats still missing.

## N74. The manual on paper (28 Dec 2026)

- [Print…] in the manual: the open page, its chapter (offered first) or all of it, 24
  pages with a numbered list of contents. Same dialog and preview as every export.
- Steps stay on one page with their picture, and a note with what it belongs to.
- The pictures go in as JPEG: as WebP the PDF had 10 MB, now 4.

## N75. The whole app in Croatian or English (28 Dec 2026)

Asked for: the language of the app can be chosen.

- **Help > Language, English or Hrvatski, seen at once** and kept on that computer.
  A new installation starts in the computer's own language. The first dialog, the
  tutorial and the manual have the same choice, and it is one choice for all.
- Everything is in it: screens, messages, questions, history, the reasons for each
  score, the system's menu, countries, the template for Excel, the manual with its
  pictures, the practice regatta. Codes (DNF, OCS), "heat", "Gold" and "Silver" stay.
- A printed document starts in the app's language and can still be made in the other.
- **English cannot creep back in:** a text of a screen without its Croatian does not
  compile, a test finds every message in the code, and another walks through the app
  in Croatian and fails on any English word on a screen.
- Found on the way:
  - The browser's own "Please fill out this field" is in the computer's language, not
    the app's. The app now says it itself.
  - "Tie with above" is twice as long in Croatian and squeezed the names of the boats
    into a column of three letters at 1024 px. It says "Isto kao iznad".
  - Names in the heats were split into syllables with the Largest text on a small
    laptop, in English too. The flag gives way there while boats can be moved.
- Not covered: the little calendar of a date field and the system's own windows for
  opening and saving a file speak the computer's language.

## N76. The tutorial left a step out on a slow computer (28 Dec 2026)

Seen on GitHub's slow Windows machine: from step 11 straight to 13. The tutorial looks
five times a second whether a step is done. When the next page took longer than that to
draw, the same step was found done twice and two steps were taken. It now goes on from
a step only once (`usePractice.test.tsx` fails without the fix).

## N77. The end of the tutorial asked for an event that was gone (29 Dec 2026)

Found in the log of `npm start`: "There is no event 1001000001". That number is of the
practice regatta. At the end of the tutorial, or on the way to the second lesson, the
practice was closed first and the page changed a moment later, so the old leaderboard
was drawn once more and asked for its event. Both now change together. No real event was
touched: the numbers of a practice are never those of a real event. `tutorial.spec.ts`
fails without the fix, as it now wants an empty error log.

The hang of the printed manual on GitHub was the test, not the app: it left the real
"Save as" window open there, with nobody to answer it.

## N78. No error is silent, none is unexplained (29 Dec 2026)

Asked for: whatever goes wrong or stops the app is told to the user, clearly, in both
languages. All places that catch an error were read.

- **Errors in the background went to the log only.** An uncaught fault, history that could
  not be written, a backup without its history, an old event that could not be prepared, a
  finish order that was not kept, a forgotten USB stick, a folder that did not open: each
  is now said, with what it means for the results, why, and what to do.
- **Reads that only add something to a screen** failed without a word in 20 places. What no
  screen says itself is now said for it.
- **The app stops:** the window opened again after a crash without saying why; a window
  that hung just stood there; a power cut was never mentioned; an app that a virus scanner
  had damaged showed Electron's box of English code. All have words now.
- **While closing**, a failed last backup or last copy to the stick was lost. It is said.
- **English of others:** a plain error of Electron or a library was shown as it was
  ("database is locked" had a test of its own). Only the app's own messages pass now.
- **An export** that never ended said "Working…" for ever. It gives up after 90 seconds.
- **Found on the way:** what the main process said right after the page loaded could come
  before the page listened, and was lost: also "Automatic backup failed". The page now says
  when it listens.
- Importing sailors went on when its check for boats of other owners failed, and would have
  left them out. It stops and says why.
- When a whole part of the app is gone (tried with the database engine), it could still not
  say so: what it needs from outside is loaded before its first line. It now starts from a
  small file of its own (`start.ts`) that can.
- The code of an error comes from the clock. One that began with a digit was not recognised,
  and its sentence stayed in English, about every fourth time. GitHub met one and stopped the
  release. The same for 37 messages with an unusual name in them (very long, with a colon):
  they are now recognised whatever a boat or a sailor is called.
- Not covered: a computer that fails so badly that the app cannot draw anything. The next
  start says that it was not closed.

## N79. The tutorial is offered to who comes from an older version too (30 Dec 2026)

Asked for by the owner. The welcome was left out as soon as the computer had an event, so
nobody who updated from 4.6.0 or 1.0.0 ever saw it. Now every computer gets it once, on its
first start of a version 5. With events there it says first that they are still here, and
where the tutorial is later. Tried on data made by the real 4.6.0 and 1.0.0.

- It waits for "Your data is back from a safety copy": the two could now meet, and that one
  matters more.
- Beginning the practice closed every message on the screen, also a problem told at the
  start ("an old event could not be prepared"). Those now stay.

Version 5.0.1.
