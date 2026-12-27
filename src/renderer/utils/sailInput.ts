import { boatsByEntryName, normalizeEntryKey } from '../../shared/boatKeys';
import type { KeyedBoat } from '../../shared/boatKeys';
import { getHeatRoundFromName } from '../../shared/heatNames';
import type { SailNumber } from './finishOrder';

/**
 * Turn what the scorer typed ("101 205, ITA 12") into one token per boat.
 * "ITA 12" may be typed with a space, so national letters join the number
 * that follows them.
 *
 * On a number pad the space is far away, so the signs beside its digits
 * separate too ("101+205-88"). Not the dash of "ITA-12", and not inside a sail
 * number of the heat (`sails`) that has such a sign itself ("12/A").
 */
export function tokenizeSailInput(
  input: string,
  sails: SailNumber[] = [],
): string[] {
  const whole = new Set(sails.map(normalizeEntryKey));
  const tokens: string[] = [];
  input
    .split(/[\s,;]+/)
    .flatMap((token) =>
      whole.has(normalizeEntryKey(token))
        ? [token]
        : token.split(/[+*/.]+|(?<=\d)-+(?=\d)/),
    )
    .filter((token) => token.length > 0)
    .forEach((token) => {
      const previous = tokens[tokens.length - 1];
      if (previous && /^[A-Za-z]{2,3}$/.test(previous) && /^\d/.test(token)) {
        tokens[tokens.length - 1] = `${previous} ${token}`;
      } else {
        tokens.push(token);
      }
    });
  return tokens;
}

interface TypedBoat {
  boat_id: number | string;
  sail_number: SailNumber;
  country?: string | null;
  /** The name this boat is entered by in her heat (see shared/boatKeys). */
  key: string;
}

interface TypedSailResolution {
  /** Entry keys of the boats the input names, each once. */
  validKeys: string[];
  /** Numbers that name more than one boat of the heat, with the names that do. */
  ambiguous: Array<{ number: string; options: string[] }>;
  /** Names that are not boats of the heat. */
  unknown: string[];
}

/**
 * Match typed tokens against the boats of one heat. Every name that
 * identifies a boat (her sail number where it is unique, national letters +
 * number always) maps to her entry key; a number two boats share needs the
 * national letters, so it is reported as ambiguous rather than guessed.
 */
export function resolveTypedSails(
  tokens: string[],
  boats: TypedBoat[],
): TypedSailResolution {
  const byName = boatsByEntryName(boats);
  const unique = [...new Set(tokens.map(normalizeEntryKey))];
  const ambiguous: TypedSailResolution['ambiguous'] = [];
  const unknown: string[] = [];
  unique.forEach((name) => {
    if (byName.has(name)) return;
    const sharing = boats.filter(
      (boat) => normalizeEntryKey(boat.sail_number) === name,
    );
    if (sharing.length > 1) {
      ambiguous.push({ number: name, options: sharing.map((b) => b.key) });
    } else {
      unknown.push(name);
    }
  });
  const validKeys = [
    ...new Set(
      unique.filter((name) => byName.has(name)).map((n) => byName.get(n)!.key),
    ),
  ];
  return { validKeys, ambiguous, unknown };
}

/**
 * The boats of the heat typed after one that could not be used: each went in
 * a place higher than she was typed.
 */
export function typedAfterSkipped(
  tokens: string[],
  boats: TypedBoat[],
): string[] {
  const byName = boatsByEntryName(boats);
  const typed = tokens.map((token) => byName.get(normalizeEntryKey(token)));
  const skipped = typed.indexOf(undefined);
  if (skipped === -1) return [];
  return typed.slice(skipped).flatMap((boat) => (boat ? [boat.key] : []));
}

/** The boats typed once more, after they were `scored` or typed already. */
export function typedAgain(
  tokens: string[],
  boats: TypedBoat[],
  scored: ReadonlySet<string>,
): string[] {
  const byName = boatsByEntryName(boats);
  const seen = new Set(scored);
  const again = new Set<string>();
  tokens.forEach((token) => {
    const key = byName.get(normalizeEntryKey(token))?.key;
    if (key === undefined) return;
    if (seen.has(key)) again.add(key);
    seen.add(key);
  });
  return [...again];
}

interface RoundHeat {
  heat_id: number;
  heat_name: string;
  heat_type: string;
  boats: KeyedBoat[];
}

/**
 * Where the typed numbers that are not in this heat belong: "Sail 45 is in
 * Heat B1, not in Heat A1.", a heat of the same round, or nowhere in the event, which mostly means
 * that she was entered under another number.
 */
export function whereUnknown(
  unknown: string[],
  {
    heat_id: heatId,
    heat_name: name,
  }: Pick<RoundHeat, 'heat_id' | 'heat_name'>,
  heats: RoundHeat[],
): string {
  const here = heats.find((heat) => heat.heat_id === heatId);
  if (!here) {
    return `Not in ${name}: ${unknown.join(', ')}. Check the list on the left.`;
  }
  const round = getHeatRoundFromName(here.heat_name);
  const others = heats.filter(
    (heat) =>
      heat !== here &&
      heat.heat_type === here.heat_type &&
      getHeatRoundFromName(heat.heat_name) === round,
  );
  const nowhere: string[] = [];
  const found = unknown.flatMap((sail) => {
    const names = others
      .filter(({ boats }) =>
        boats.some((boat) => boatsByEntryName([boat]).has(sail)),
      )
      .map((heat) => heat.heat_name);
    if (names.length === 0) nowhere.push(sail);
    return names.length === 0
      ? []
      : [`Sail ${sail} is in ${names.join(', ')}, not in ${name}.`];
  });
  if (nowhere.length > 0) {
    found.push(
      `No boat of this event has ${nowhere.join(', ')}. If one was entered under a wrong number, correct it on the Entries page; this finish order is kept.`,
    );
  }
  return found.join(' ');
}
