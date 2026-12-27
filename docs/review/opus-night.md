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
