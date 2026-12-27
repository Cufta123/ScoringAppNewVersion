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
