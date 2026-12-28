import type { EventRow } from '../types';

const two = (value: number): string => String(value).padStart(2, '0');

/**
 * Whether the event is being sailed today, by its dates and the computer's own
 * day (not UTC's, which is yesterday's until 01:00 or 02:00 in Croatia).
 */
export default function isOnToday(
  event: Pick<EventRow, 'start_date' | 'end_date'>,
  now = new Date(),
): boolean {
  const today = `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
  const day = (value: string | null | undefined): string =>
    (value ?? '').slice(0, 10);
  return day(event.start_date) <= today && today <= day(event.end_date);
}
