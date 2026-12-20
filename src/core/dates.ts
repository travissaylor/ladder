/** Local-calendar date helpers. A date key is "YYYY-MM-DD" in the player's own time zone. */

/** Puzzle #1. */
export const FIRST_DATE_KEY = '2026-12-20';

const DAY_MS = 86_400_000;
const pad = (n: number) => String(n).padStart(2, '0');

export function localDateKey(now: Date): string {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export function isDateKey(text: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  if (!match) return false;
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  return date.toISOString().slice(0, 10) === text;
}

/** Days are counted on the calendar (via UTC), so daylight-saving shifts cannot skew them. */
function toUtcDay(dateKey: string): number {
  const [y, m, d] = dateKey.split('-').map(Number) as [number, number, number];
  return Math.round(Date.UTC(y, m - 1, d) / DAY_MS);
}

/** 1 for the first puzzle's date, 2 for the day after, and so on. */
export function dayNumber(dateKey: string): number {
  return toUtcDay(dateKey) - toUtcDay(FIRST_DATE_KEY) + 1;
}

export function addDays(dateKey: string, days: number): string {
  return new Date((toUtcDay(dateKey) + days) * DAY_MS).toISOString().slice(0, 10);
}

/** Milliseconds from `now` until the next local midnight. */
export function msUntilTomorrow(now: Date): number {
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  return next.getTime() - now.getTime();
}

/** "07:04:09" style countdown text. */
export function formatCountdown(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  return [Math.floor(total / 3600), Math.floor((total % 3600) / 60), total % 60].map(pad).join(':');
}

/** "Sunday 20 December" style label built from the key, independent of time zone. */
export function formatDateKey(dateKey: string, locale?: string): string {
  const [y, m, d] = dateKey.split('-').map(Number) as [number, number, number];
  return new Intl.DateTimeFormat(locale, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(y, m - 1, d)));
}
