/**
 * ISO `YYYY-MM-DD` helpers for date fields.
 *
 * Parsing is done in local time on purpose. `new Date("2026-11-01")` is UTC
 * midnight, which renders as the previous day west of Greenwich; the explicit
 * year/month/day construction keeps a calendar honest.
 */

/** `YYYY-MM-DD` → local-time Date, or undefined when blank, malformed or rolled over. */
export function parseIsoDate(value: string): Date | undefined {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) return undefined;
  const [, year, month, day] = match;
  const date = new Date(Number(year), Number(month) - 1, Number(day));
  // Reject a date the calendar rolled over (e.g. 2026-02-31 → 3 March).
  if (date.getFullYear() !== Number(year) || date.getMonth() !== Number(month) - 1 || date.getDate() !== Number(day)) {
    return undefined;
  }
  return date;
}

/** Local-time Date → `YYYY-MM-DD`. */
export function toIsoDate(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}
