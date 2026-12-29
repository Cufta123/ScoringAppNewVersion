/** @jest-environment node */
import {
  explainError,
  isTechnicalText,
  stripIpcWrapping,
} from '../shared/errors/explainError';

const { DatabaseSync } = require('node:sqlite');

/** An error shaped like better-sqlite3's SqliteError. */
class SqliteError extends Error {
  code: string;

  constructor(message: string, code: string) {
    super(message);
    this.code = code;
    this.name = 'SqliteError';
  }
}

describe('explainError: every failure in words the user can act on', () => {
  it('passes the app’s own refusals through unchanged', () => {
    const refusal = new Error(
      'This event no longer exists (it may have been deleted in the meantime). Go back to the event list.',
    );
    expect(explainError(refusal)).toEqual({
      kind: 'refusal',
      message: refusal.message,
    });
  });

  it.each([
    ['SQLITE_BUSY', 'database is locked', /open twice/],
    ['SQLITE_FULL', 'database or disk is full', /disk is full/],
    ['SQLITE_READONLY', 'attempt to write a readonly database', /read-only/],
    ['SQLITE_IOERR_WRITE', 'disk I/O error', /USB stick/],
    [
      'SQLITE_CORRUPT',
      'database disk image is malformed',
      /opens its last safety copy by itself/,
    ],
    ['SQLITE_NOTADB', 'file is not a database', /damaged/],
    [
      'SQLITE_CONSTRAINT_FOREIGNKEY',
      'FOREIGN KEY constraint failed',
      /no longer exists.*Close the app and open it again/,
    ],
    [
      'SQLITE_CONSTRAINT_UNIQUE',
      'UNIQUE constraint failed: Boat_Event.boat_id, Boat_Event.event_id',
      /already entered in this event/,
    ],
    [
      'SQLITE_CONSTRAINT_NOTNULL',
      'NOT NULL constraint failed: Boats.sail_number',
      /The sail number is missing/,
    ],
  ])('explains %s', (code, message, expected) => {
    const explained = explainError(new SqliteError(message, code), 'REF1');
    expect(explained.kind).toBe('database');
    expect(explained.message).toMatch(expected);
    expect(isTechnicalText(explained.message)).toBe(false);
  });

  it('recognises the real database’s errors, not just their codes', () => {
    const db = new DatabaseSync(':memory:');
    db.exec('PRAGMA foreign_keys = ON');
    db.exec(`CREATE TABLE Boats (boat_id INTEGER PRIMARY KEY,
                                 sail_number INTEGER NOT NULL);
             CREATE TABLE Scores (score_id INTEGER PRIMARY KEY,
                                  boat_id INTEGER REFERENCES Boats(boat_id));`);
    const failure = (sql: string) => {
      try {
        db.exec(sql);
      } catch (error) {
        return error;
      }
      throw new Error(`expected "${sql}" to fail`);
    };
    expect(
      explainError(failure('INSERT INTO Boats (sail_number) VALUES (NULL)'))
        .message,
    ).toMatch(/The sail number is missing/);
    expect(
      explainError(failure('INSERT INTO Scores (boat_id) VALUES (99)')).message,
    ).toMatch(/no longer exists/);
    db.close();
  });

  it.each([
    new TypeError("Cannot read properties of undefined (reading 'heat_id')"),
    new RangeError('Invalid array length'),
    new Error('Current result not found for race_id: 4, boat_id: 9'),
    new Error('Position must be a positive integer (received null).'),
    { weird: true },
    undefined,
  ])('calls a fault in the app unexpected, with a reference: %p', (error) => {
    const explained = explainError(error, 'K3F9QZ');
    expect(explained.kind).toBe('unexpected');
    expect(explained.ref).toBe('K3F9QZ');
    expect(explained.message).toContain('K3F9QZ');
    expect(explained.message).toMatch(/Help > Report a problem/);
    expect(isTechnicalText(explained.message)).toBe(false);
  });

  it('reads the reason out of Electron’s wrapping', () => {
    expect(
      stripIpcWrapping(
        "Error invoking remote method 'deleteEvent': Error: Event is locked.",
      ),
    ).toBe('Event is locked.');
    expect(
      explainError(
        new Error(
          "Error invoking remote method 'x': Error: The disk is full. Free some space on this computer.",
        ),
      ).kind,
    ).toBe('refusal');
  });
});

describe('explainError: a file that cannot be written or read', () => {
  it.each([
    ['EBUSY', 'resource busy or locked', /open in another program/],
    ['EPERM', 'operation not permitted', /another folder/],
    ['EACCES', 'permission denied', /another folder/],
    ['ENOSPC', 'no space left on device', /disk is full/],
    ['EIO', 'i/o error, read', /take the stick out, put it back in/],
    ['UNKNOWN', 'unknown error, read', /take the stick out, put it back in/],
    ['ENOENT', 'no such file or directory', /cannot be found/],
  ])('explains %s', (code, words, expected) => {
    const error = Object.assign(
      new Error(`${code}: ${words}, open 'C:\\Users\\Ana\\results.xlsx'`),
      { code },
    );
    const explained = explainError(error, 'REF1');
    expect(explained.kind).toBe('file');
    expect(explained.message).toMatch(expected);
    expect(explained.message).not.toContain(code);
  });
});

it('no message tells the person to reload the page: the installed app has no Reload', () => {
  const fs = require('fs');

  const path = require('path');
  const root = path.join(__dirname, '..');
  const files = fs
    .readdirSync(root, { recursive: true })
    .map(String)
    .filter(
      (file: string) => /\.tsx?$/.test(file) && !file.includes('__tests__'),
    );
  expect(files.length).toBeGreaterThan(50);
  expect(
    files.filter((file: string) =>
      /(reload|refresh) (the|this) page|page is (reload|refresh)ed/i.test(
        fs.readFileSync(path.join(root, file), 'utf8'),
      ),
    ),
  ).toEqual([]);
});

describe('failures from outside the app', () => {
  it.each([
    'Object has been destroyed',
    "Can't find end of central directory : is this a zip file ?",
    'Failed to load image',
  ])('never shows the English of a library: %s', (text) => {
    const explained = explainError(new Error(text), 'REF1');
    expect(explained.kind).toBe('unexpected');
    expect(explained.message).not.toContain(text);
  });

  it.each([
    ['ENAMETOOLONG', /does not accept this file name/],
    ['EISDIR', /is a folder, not a file/],
    ['ETIMEDOUT', /network drive does not answer/],
    ['EMFILE', /too many files open/],
  ])('explains the file problem %s', (code, expected) => {
    const error = Object.assign(new Error(`${code}: x, open 'C:\\a.pdf'`), {
      code,
    });
    expect(explainError(error).message).toMatch(expected);
  });
});
