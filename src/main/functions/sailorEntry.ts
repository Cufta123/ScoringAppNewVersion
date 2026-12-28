/**
 * Entering a sailor and her boat in an event: the one rule for the add form
 * (`enterSailorInEvent`) and the CSV import (`importSailors`).
 *
 * Identity, as everywhere in the app (one record per sailor and per boat):
 *  - a boat is her national letters + sail number. A boat already on file is
 *    reused, and she keeps her sailor; when the typed name is someone else,
 *    nothing is written until the user agrees to enter the boat under her
 *    registered sailor (`ownerConflict`). A boat no event has (her entry was
 *    removed, or taken back in the history) is nobody's: she is entered as
 *    typed, as if she had never been on file.
 *  - a sailor is her name AND club (and birthday when both have one). Two
 *    "Ivan Horvat" of different clubs are two people; matching on the name
 *    alone gave the second one the first one's club and subgroup.
 *  - a club is its name AND country.
 *
 * The caller runs `enterSailor` inside one transaction: a refusal part-way
 * (a sail number the event already has) leaves no sailor, club or boat
 * behind. The form used to make these writes one IPC call at a time, so a
 * Cancel on the "sail already registered" question left a sailor with no boat.
 */
import { db } from '../database/DBManager';
import { boatOnFile } from './boatOnFile';
import { applyToEvent } from './libraryWrite';
import { enterLate, lateEntryQuestion } from './lateEntry';
import {
  findIndistinguishableBoats,
  storedSail,
  type KeyedBoat,
} from '../../shared/boatKeys';
import readBirthday from '../../shared/birthday';
import type { EntryInput, EntryResult, RacingStarted } from '../../shared/rows';
import type { LateEntryChoice } from '../../shared/lateEntry';

// What the add form sends and gets back (IPC enterSailorInEvent).
export type { EntryInput, EntryResult };

/** Categories seeded by the schema: 3 is SENIOR. */
const DEFAULT_CATEGORY_ID = 3;
/** The club of a sailor entered without one. */
const NO_CLUB = 'Unknown';

const text = (value: unknown) => String(value ?? '').trim();
/** One way of writing a day; what cannot be read stays as it was written. */
const birthdayOf = (value: unknown) => readBirthday(value) ?? text(value);

/** Trimmed fields, country upper case, the sail number as it is stored. */
export function cleanEntry(raw: EntryInput): EntryInput {
  return {
    name: text(raw.name),
    surname: text(raw.surname),
    birthday: birthdayOf(raw.birthday),
    clubName: text(raw.clubName),
    country: text(raw.country).toUpperCase(),
    sailNumber: storedSail(raw.sailNumber),
    model: text(raw.model),
    categoryId:
      raw.categoryId == null || Number.isNaN(Number(raw.categoryId))
        ? null
        : Number(raw.categoryId),
  };
}

/**
 * The same words, however the capitals are. Compared here, not in SQL:
 * SQLite's NOCASE knows only a-z, so "LUKŠIĆ" and "Lukšić" were two people.
 */
const plain = (value: unknown) => text(value).normalize('NFC').toLowerCase();
const sameText = (a: unknown, b: unknown) => plain(a) === plain(b);

interface RegisteredBoat {
  boat_id: number;
  sailor_id: number | null;
  name: string | null;
  surname: string | null;
}

const isEntered = (boatId: number, eventId: number) =>
  Boolean(
    db
      .prepare('SELECT 1 FROM Boat_Event WHERE boat_id = ? AND event_id = ?')
      .get(boatId, eventId),
  );

/**
 * The boat on file with these national letters and sail number. An edit can
 * leave two (a number taken by another event's boat): then the one entered
 * in this event, else the one whose sailor is the typed one.
 */
export function findBoat(
  entry: Pick<EntryInput, 'sailNumber' | 'country' | 'name' | 'surname'>,
  eventId: number | null,
): RegisteredBoat | undefined {
  const boats = db
    .prepare(
      `SELECT b.boat_id, b.sailor_id, s.name, s.surname
       FROM Boats b LEFT JOIN Sailors s ON s.sailor_id = b.sailor_id
       WHERE CAST(b.sail_number AS TEXT) = ? AND UPPER(b.country) = UPPER(?)
       ORDER BY b.boat_id`,
    )
    .all(storedSail(entry.sailNumber), entry.country) as RegisteredBoat[];
  return (
    boats.find((boat) => eventId != null && isEntered(boat.boat_id, eventId)) ??
    boats.find((boat) => boat.sailor_id != null && !otherOwner(boat, entry)) ??
    boats[0]
  );
}

/** Her sailor's name on file when that is not the typed one, else null. */
function otherOwner(
  boat: RegisteredBoat,
  entry: Pick<EntryInput, 'name' | 'surname'>,
): string | null {
  const owner = `${text(boat.name)} ${text(boat.surname)}`.trim();
  if (!owner) return null;
  return sameText(boat.name, entry.name) &&
    sameText(boat.surname, entry.surname)
    ? null
    : owner;
}

const inAnyEvent = (boatId: number) =>
  Boolean(db.prepare('SELECT 1 FROM Boat_Event WHERE boat_id = ?').get(boatId));

/** The sailor she is registered to in an event, when not the typed one. */
export function ownerConflict(
  boat: RegisteredBoat,
  entry: Pick<EntryInput, 'name' | 'surname'>,
): string | null {
  return inAnyEvent(boat.boat_id) ? otherOwner(boat, entry) : null;
}

/**
 * The club with this name in this country, created when missing. "JK SPLIT"
 * in a CSV is the "JK Split" on file; written exactly alike goes first.
 */
export function resolveClub(rawName: string, country: string): number {
  const clubName = text(rawName) || NO_CLUB;
  const clubs = db
    .prepare(
      'SELECT club_id, club_name FROM Clubs WHERE country = ? ORDER BY club_id',
    )
    .all(country) as { club_id: number; club_name: string }[];
  const existing =
    clubs.find((club) => club.club_name === clubName) ??
    clubs.find((club) => sameText(club.club_name, clubName));
  if (existing) return existing.club_id;
  return Number(
    db
      .prepare('INSERT INTO Clubs (club_name, country) VALUES (?, ?)')
      .run(clubName, country).lastInsertRowid,
  );
}

/**
 * The sailor with this name in this club (and birthday, when both have one),
 * created when missing. A sailor found keeps one record; her subgroup becomes
 * the one entered now (sailors move up the age groups).
 */
function resolveSailor(
  entry: EntryInput,
  clubId: number,
): { sailorId: number; created: boolean } {
  const candidates = (
    db
      .prepare(
        `SELECT sailor_id, name, surname, birthday, category_id FROM Sailors
         WHERE club_id = ? ORDER BY sailor_id`,
      )
      .all(clubId) as {
      sailor_id: number;
      name: string;
      surname: string;
      birthday: string | null;
      category_id: number | null;
    }[]
  ).filter(
    (sailor) =>
      sameText(sailor.name, entry.name) &&
      sameText(sailor.surname, entry.surname),
  );
  const birthday = birthdayOf(entry.birthday);
  const match = candidates.find(
    (sailor) =>
      !birthday ||
      !text(sailor.birthday) ||
      birthdayOf(sailor.birthday) === birthday,
  );
  if (match) {
    const categoryId = entry.categoryId ?? match.category_id;
    if (match.category_id !== categoryId || (birthday && !match.birthday)) {
      db.prepare(
        `UPDATE Sailors SET category_id = ?, birthday = COALESCE(NULLIF(birthday, ''), ?)
         WHERE sailor_id = ?`,
      ).run(categoryId, birthday, match.sailor_id);
    }
    return { sailorId: match.sailor_id, created: false };
  }
  const result = db
    .prepare(
      'INSERT INTO Sailors (name, surname, birthday, category_id, club_id) VALUES (?, ?, ?, ?, ?)',
    )
    .run(
      entry.name,
      entry.surname,
      birthday,
      entry.categoryId ?? DEFAULT_CATEGORY_ID,
      clubId,
    );
  return { sailorId: Number(result.lastInsertRowid), created: true };
}

/**
 * Refuse a boat no screen could tell apart from one already entered (the same
 * national letters and sail number). ITA 12 and CRO 12 are fine.
 */
function refuseIndistinguishableEntry(boatId: number, eventId: number): void {
  const boat = db
    .prepare(
      'SELECT boat_id, sail_number, country FROM Boats WHERE boat_id = ?',
    )
    .get(boatId) as KeyedBoat | undefined;
  if (!boat) return;
  const entered = db
    .prepare(
      `SELECT b.boat_id, b.sail_number, b.country FROM Boats b
       JOIN Boat_Event be ON be.boat_id = b.boat_id
       WHERE be.event_id = ? AND b.boat_id <> ?`,
    )
    .all(eventId, boatId) as KeyedBoat[];
  const clash = findIndistinguishableBoats([...entered, boat]).find((group) =>
    group.boatIds.some((id) => String(id) === String(boatId)),
  );
  if (clash && clash.name !== '') {
    throw new Error(
      `Sail ${clash.name} is already entered in this event. Check the sail number and country.`,
    );
  }
}

/**
 * Enter an existing boat in the event: a boatEntered decision (regatta-core
 * refuses an entry once the Final Series has started, parity R1). A boat
 * already entered is left as she is. `late`: a race is scored already, and
 * this is what the race office chose for her; without it she is entered in no
 * heat and is DNC so far.
 */
export function enterBoat(
  boatId: number,
  eventId: number,
  late?: LateEntryChoice,
): void {
  if (isEntered(boatId, eventId)) return;
  refuseIndistinguishableEntry(boatId, eventId);
  const onFile = boatOnFile(boatId);
  if (!onFile) throw new Error('That boat is not in the app any more.');
  const boat = { id: String(boatId), ...onFile };
  applyToEvent(eventId, {
    decide: (state) =>
      late
        ? enterLate(eventId, state, boat, late)
        : [{ type: 'boatEntered', boat }],
  });
}

/**
 * What to ask before a boat on file is entered (`lateEntryQuestion`); null
 * when there is nothing to ask. A boat that cannot be entered is refused
 * before anything is asked about her.
 */
export function questionForBoat(boatId: number, eventId: number) {
  if (isEntered(boatId, eventId)) return null;
  refuseIndistinguishableEntry(boatId, eventId);
  return lateEntryQuestion(eventId);
}

interface EnterOptions {
  useRegisteredSailor?: boolean;
  /** Keep the sailor on file also for a boat no event has (a backup file). */
  keepOnFile?: boolean;
  /** Not the boat on file with her letters and number: one more (as an edit
   *  can leave two). */
  anotherBoat?: boolean;
  /** What the race office chose for a boat entered after a race. */
  late?: LateEntryChoice;
}

/** Why a boat on file is not entered as typed; null: she can be. */
function notEntered(
  boat: RegisteredBoat,
  entry: Pick<EntryInput, 'name' | 'surname'>,
  eventId: number | null,
  { useRegisteredSailor, keepOnFile }: EnterOptions,
): Extract<EntryResult, { status: 'ownerConflict' | 'alreadyEntered' }> | null {
  const ownerName = otherOwner(boat, entry);
  const free = !keepOnFile && !inAnyEvent(boat.boat_id);
  if (ownerName && !free && !useRegisteredSailor) {
    return { status: 'ownerConflict', boatId: boat.boat_id, ownerName };
  }
  if (eventId != null && isEntered(boat.boat_id, eventId)) {
    return { status: 'alreadyEntered', boatId: boat.boat_id };
  }
  return null;
}

/**
 * What to ask before `enterSailor` enters this one; null when there is
 * nothing to ask, or she would not be entered anyway.
 */
export function questionForEntry(
  raw: EntryInput,
  eventId: number,
  options: EnterOptions,
) {
  const entry = cleanEntry(raw);
  const boat = findBoat(entry, eventId);
  if (boat && notEntered(boat, entry, eventId, options)) return null;
  return lateEntryQuestion(eventId);
}

/**
 * Enter one sailor and boat (see the module comment). `eventId` null only
 * stores her (an import with no event). Run inside a transaction.
 */
export function enterSailor(
  raw: EntryInput,
  eventId: number | null,
  {
    useRegisteredSailor = false,
    keepOnFile = false,
    anotherBoat = false,
    late = undefined,
  }: EnterOptions = {},
): Exclude<EntryResult, RacingStarted> {
  const entry = cleanEntry(raw);
  const boat = anotherBoat ? undefined : findBoat(entry, eventId);

  if (boat) {
    const refused = notEntered(boat, entry, eventId, {
      useRegisteredSailor,
      keepOnFile,
    });
    if (refused) return refused;
    const ownerName = otherOwner(boat, entry);
    const free = !keepOnFile && !inAnyEvent(boat.boat_id);
    let sailorId = boat.sailor_id;
    if (sailorId == null || (ownerName && free)) {
      // Nobody's boat: she becomes the typed sailor's.
      const clubId = resolveClub(entry.clubName, entry.country);
      sailorId = resolveSailor(entry, clubId).sailorId;
      db.prepare('UPDATE Boats SET sailor_id = ? WHERE boat_id = ?').run(
        sailorId,
        boat.boat_id,
      );
    }
    // Entered first: what is changed on file next is then in this event's
    // history, and goes back with it.
    if (eventId != null) enterBoat(boat.boat_id, eventId, late);
    if (!ownerName || free) {
      // Her own boat: what was entered now (club, subgroup, model) is her
      // record; what was left out stays as it was.
      if (entry.clubName) {
        db.prepare('UPDATE Sailors SET club_id = ? WHERE sailor_id = ?').run(
          resolveClub(entry.clubName, entry.country),
          sailorId,
        );
      }
      if (entry.categoryId != null) {
        db.prepare(
          'UPDATE Sailors SET category_id = ? WHERE sailor_id = ?',
        ).run(entry.categoryId, sailorId);
      }
      if (entry.model) {
        db.prepare('UPDATE Boats SET model = ? WHERE boat_id = ?').run(
          entry.model,
          boat.boat_id,
        );
      }
    }
    return {
      status: 'entered',
      boatId: boat.boat_id,
      sailorId: Number(sailorId),
      createdBoat: false,
      createdSailor: false,
    };
  }

  const clubId = resolveClub(entry.clubName, entry.country);
  const sailor = resolveSailor(entry, clubId);
  const boatId = Number(
    db
      .prepare(
        'INSERT INTO Boats (sail_number, country, model, sailor_id) VALUES (?, ?, ?, ?)',
      )
      .run(entry.sailNumber, entry.country, entry.model ?? '', sailor.sailorId)
      .lastInsertRowid,
  );
  if (eventId != null) enterBoat(boatId, eventId, late);
  return {
    status: 'entered',
    boatId,
    sailorId: sailor.sailorId,
    createdBoat: true,
    createdSailor: sailor.created,
  };
}
