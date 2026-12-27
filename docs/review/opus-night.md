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
