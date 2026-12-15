// Date helpers operating on yyyy-MM-dd strings in the user's local time zone.
// All arithmetic is done in UTC on the date string itself, so results never
// shift with the device time zone. Callers convert "now" to a local date
// string first (see localDateString).

export function parseDate(date: string): Date {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1));
}

export function formatDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function addDays(date: string, days: number): string {
  const d = parseDate(date);
  d.setUTCDate(d.getUTCDate() + days);
  return formatDate(d);
}

export function diffDays(from: string, to: string): number {
  return Math.round((parseDate(to).getTime() - parseDate(from).getTime()) / 86_400_000);
}

export function weeksBetween(from: string, to: string): number {
  return diffDays(from, to) / 7;
}

/**
 * Whole days from today until a target date (yyyy-MM-dd), never negative.
 * Build your future day by day — motivational copy counts days, not dates.
 */
export function daysUntil(today: string, targetDate: string): number {
  return Math.max(0, Math.ceil(diffDays(today, targetDate)));
}

/** Days-based goal headline, e.g. "…you'll reach your goal within 126 days." */
export function goalWithinHeadline(days: number): string {
  if (days <= 0) return "At a healthy pace, you'll reach your goal today.";
  if (days === 1) return "At a healthy pace, you'll reach your goal within 1 day.";
  return `At a healthy pace, you'll reach your goal within ${days} days.`;
}

/** Local yyyy-MM-dd for an instant in an IANA time zone (e.g. "Europe/London"). */
export function localDateString(instant: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(instant);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '';
  return `${get('year')}-${get('month')}-${get('day')}`;
}
