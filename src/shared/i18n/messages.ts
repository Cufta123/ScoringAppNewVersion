/**
 * Croatian for a message that is already made ("Heat B3 has not raced yet."):
 * the pattern it was made from is found, what was filled in is read out of it
 * and put into the Croatian. What nobody translated stays as it was: a message
 * in English is better than none.
 */
import fill, { PLACE, type TextValues } from './fill';

interface Pattern {
  is: RegExp;
  /** The same with anything in its places; null when too little is left. */
  isRoughly: RegExp | null;
  names: string[];
  croatian: string;
}

const NUMBER = '-?\\d+(?:\\.\\d+)?';
/** "Heat A2", "Final Gold", or, as regatta-core has them, "A2" and "Gold". */
const HEAT =
  '(?:(?:Heat|Final) [A-Z][\\w-]*|(?:Final )?Fleet \\d+|[A-Z]\\d+|Gold|Silver|Bronze|Copper|Iron)';
/** A boat or a sailor: a few words, never a sentence. */
const SHORT = '[^:;\\n“”]{1,60}?';

/** "Heat A2, race 3", "A2 race 3 (no heat)", "Q3", "this race". */
const RACE = `(?:${HEAT},? race \\d+|this race|[QF]\\d+|${HEAT})(?: \\(no heat\\))?`;

/**
 * What may stand in a place, by its name; one line of any text in the others.
 * The surer these are, the less a message is taken for another one.
 */
const HOLDS: Record<string, string> = {
  ...Object.fromEntries(
    'n m k race round place points most total line'
      .split(' ')
      .map((name) => [name, NUMBER]),
  ),
  heat: HEAT,
  fleet: HEAT,
  racename: RACE,
  // "Q1" and "F1" count the races of a series
  racecode: '[QF]\\d+',
  boat: SHORT,
  sail: SHORT,
  who: SHORT,
  result: SHORT,
  was: SHORT,
  now: SHORT,
  code: '[A-Z][A-Z0-9]*(?: \\d+%)?',
  // The code of an error (newErrorRef): it may begin with a digit
  ref: '[A-Z0-9]+',
  // "3rd": Croatian writes "3."
  nth: '\\d+(?=st|nd|rd|th)',
  // These may go over several lines; a list is never a sentence
  list: '(?:(?!\\n\\n|[.?!]\\s)[\\s\\S])+?',
  reason: '(?:(?!\\n\\n)[\\s\\S])+?',
};
const AFTER: Record<string, string> = { nth: '(?:st|nd|rd|th)' };

const escaped = (text: string) => text.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');

/** So many letters of its own make a message sure, whatever is in its places. */
const SURE_LETTERS = 12;

const patternOf = (english: string, croatian: string): Pattern => {
  const names: string[] = [];
  let source = '';
  let rough = '';
  let end = 0;
  [...english.matchAll(PLACE)].forEach((place) => {
    const words = escaped(english.slice(end, place.index));
    source += words;
    rough += words;
    end = place.index + place[0].length;
    const [, name, forms] = place;
    if (forms) {
      const either = `(?:${forms.slice(1).split('|').map(escaped).join('|')})`;
      source += either;
      rough += either;
    } else if (names.includes(name)) {
      source += `\\${names.indexOf(name) + 1}`;
      rough += `\\${names.indexOf(name) + 1}`;
    } else {
      names.push(name);
      source += `(${HOLDS[name] ?? '[^\\n]+?'})${AFTER[name] ?? ''}`;
      rough += `([\\s\\S]+?)${AFTER[name] ?? ''}`;
    }
  });
  source += escaped(english.slice(end));
  rough += escaped(english.slice(end));
  const letters = english.replace(PLACE, '').replace(/\P{L}/gu, '').length;
  return {
    is: new RegExp(`^${source}$`),
    isRoughly: letters < SURE_LETTERS ? null : new RegExp(`^${rough}$`),
    names,
    croatian,
  };
};

/** Letters that are not places: the more, the surer the match. */
const weight = (english: string) => english.replace(PLACE, '').length;

/** Where a message may be cut: lines, sentences, after a colon. */
const CUT = /(\n+|(?<=[.?!:;][)”"]?) +)/;
/** "standard;" is "standard" and its mark. */
const ENDS_WITH_MARK = /^([\s\S]*[^:;,.])([:;,.])$/;

const isPattern = (english: string) => /\{\w/.test(english);

interface Translator {
  (message: string): string;
  /** Whether every sentence of it is one of the app's messages. */
  knows: (message: string) => boolean;
}

/**
 * `known` are the messages with their Croatian; `alsoWhole` are texts looked
 * up only when they are the whole message (the names of buttons), never
 * inside one, where the same word may be the name of an event.
 */
export default function makeTranslator(
  known: Record<string, string>,
  alsoWhole: Record<string, string> = {},
): Translator {
  let patterns: Pattern[] | null = null;
  const said = new Map<string, string>();
  const has = (texts: Record<string, string>, text: string) =>
    Object.prototype.hasOwnProperty.call(texts, text);

  const find = (message: string, roughly = false): string | null => {
    if (has(known, message)) return known[message];
    patterns ??= Object.entries(known)
      .filter(([english]) => isPattern(english))
      .sort(([a], [b]) => weight(b) - weight(a))
      .map(([english, croatian]) => patternOf(english, croatian));
    // eslint-disable-next-line no-restricted-syntax -- the first one is enough
    for (const { is, isRoughly, names, croatian } of patterns) {
      const match = (roughly ? isRoughly : is)?.exec(message);
      if (match) {
        const values: TextValues = {};
        names.forEach((name, index) => {
          // eslint-disable-next-line no-use-before-define
          values[name] = translate(match[index + 1]);
        });
        return fill(croatian, values, 'hr');
      }
    }
    return null;
  };

  /** The longest runs of sentences that are known, one after the other. */
  const inPieces = (message: string): string => {
    const pieces = message.split(CUT);
    if (pieces.length === 1) {
      const marked = ENDS_WITH_MARK.exec(message);
      // eslint-disable-next-line no-use-before-define
      return marked ? translate(marked[1]) + marked[2] : message;
    }
    let words = '';
    let at = 0;
    while (at < pieces.length) {
      let end = pieces.length - (at === 0 ? 1 : 0);
      let run: string | null = null;
      for (; end > at + 1 && run === null; end -= 1) {
        if (pieces[end - 1].trim()) run = find(pieces.slice(at, end).join(''));
      }
      if (run === null) {
        const piece = pieces[at];
        // eslint-disable-next-line no-use-before-define
        words += piece.trim() ? translate(piece) : piece;
        at += 1;
      } else {
        words += run;
        at = end + 1;
      }
    }
    return words;
  };

  const translate = (message: string): string => {
    const before = said.get(message);
    if (before !== undefined) return before;
    const words = find(message) ?? inPieces(message);
    // Names and numbers make endless messages; a day's worth is kept.
    if (said.size > 5000) said.clear();
    said.set(message, words);
    return words;
  };

  const knows = (message: string): boolean => {
    if (find(message) !== null) return true;
    const pieces = message.split(CUT);
    if (pieces.length === 1) {
      const marked = ENDS_WITH_MARK.exec(message);
      return marked !== null && knows(marked[1]);
    }
    let at = 0;
    while (at < pieces.length) {
      let end = pieces.length - (at === 0 ? 1 : 0);
      while (
        end > at + 1 &&
        !(
          pieces[end - 1].trim() &&
          find(pieces.slice(at, end).join('')) !== null
        )
      ) {
        end -= 1;
      }
      if (end === at + 1 && pieces[at].trim() && !knows(pieces[at])) {
        return false;
      }
      at = end === at + 1 ? at + 1 : end + 1;
    }
    return true;
  };

  // A name nobody thought of (a very long one, one with a colon) must not
  // leave the whole message in English. Kept, as the history asks for the same
  // hundreds of lines each time it is drawn.
  const whole = new Map<string, string>();
  const say = (message: string) => {
    if (has(alsoWhole, message) && !has(known, message)) {
      return alsoWhole[message];
    }
    let words = whole.get(message);
    if (words === undefined) {
      words = knows(message)
        ? translate(message)
        : (find(message, true) ?? translate(message));
      if (whole.size > 5000) whole.clear();
      whole.set(message, words);
    }
    return words;
  };
  return Object.assign(say, {
    knows: (message: string) => knows(message) || find(message, true) !== null,
  });
}
