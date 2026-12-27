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
