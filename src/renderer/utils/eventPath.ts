/**
 * The address of an event's screens. Events are addressed by name, and a name
 * is free text: "Zimski kup 2026/27" put in as it is made an address with one
 * part too many, which no route matches (a blank page), and "#" or "?" cut
 * the name short. The router decodes the name again (`useParams`).
 */
export type EventScreen = 'heat-race' | 'leaderboard';

export default function eventPath(
  eventName: string,
  screen?: EventScreen,
): string {
  const base = `/event/${encodeURIComponent(eventName)}`;
  return screen ? `${base}/${screen}` : base;
}

/**
 * Whether the text can name an event. The name is its address, so one of
 * spaces only, or "." or "..", would make an event nobody can open; the
 * browser's own "required" takes spaces for a name.
 */
export const isEventName = (typed: string): boolean =>
  /[\p{L}\p{N}]/u.test(typed);

/** What to say when it cannot, next to the message's title. */
export const EVENT_NAME_NEEDED =
  'Give the event a name with at least one letter or number.';
