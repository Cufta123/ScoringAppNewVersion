/**
 * The app could not use its data file at the start and opened a safety copy
 * instead (main/database/openDatabase.ts); the window says so.
 */
export interface RecoveredData {
  /** `damaged`: the file could not be read. `missing`: gone, or empty. */
  why: 'damaged' | 'missing';
  /** When the safety copy was made (ISO): what came after is not in it. */
  copyFrom: string;
  /** When the USB stick got its last copy, if that is newer (ISO). */
  newerOnUsb: string | null;
}
