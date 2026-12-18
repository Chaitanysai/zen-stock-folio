import { z } from "zod";

/**
 * Request and value schemas for `GET /api/index-history`.
 *
 * Calendar dates are validated structurally (real date, not merely a
 * `YYYY-MM-DD`-shaped string) so an impossible date such as 2026-02-30 or a
 * non-leap 2026-02-29 is rejected at the boundary rather than flowing into
 * the provider request.
 */

/** Widest span the endpoint accepts, in days (inclusive). */
export const INDEX_HISTORY_MAX_SPAN_DAYS = 92;

export const MIN_DATE = "2000-01-01";
/** Bounds the supported window to well past any index's inception. */
export const MAX_DATE = "2100-12-31";

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/**
 * True when `value` is a real calendar date inside the supported window.
 * Uses UTC arithmetic purely as a date calculator — no timezone semantics
 * are implied, because a calendar date here is not an instant.
 */
export const isCalendarDate = (value: string): boolean => {
  if (!DATE_PATTERN.test(value)) return false;
  if (value < MIN_DATE || value > MAX_DATE) return false;
  const [year, month, day] = value.split("-").map(Number);
  const asUtc = Date.UTC(year, month - 1, day);
  const roundTrip = new Date(asUtc);
  return (
    roundTrip.getUTCFullYear() === year &&
    roundTrip.getUTCMonth() === month - 1 &&
    roundTrip.getUTCDate() === day
  );
};

const calendarDate = z.string().refine(isCalendarDate, { message: "not a valid calendar date" });

/** Days from `a` to `b`, both inclusive calendar dates. */
/** `YYYY-MM` for a calendar date. Used to key the per-month history cache. */
export const monthOf = (date: string): string => date.slice(0, 7);

export const spanInDays = (from: string, to: string): number => {
  const [fy, fm, fd] = from.split("-").map(Number);
  const [ty, tm, td] = to.split("-").map(Number);
  return Math.round((Date.UTC(ty, tm - 1, td) - Date.UTC(fy, fm - 1, fd)) / 86_400_000) + 1;
};

export const indexHistoryQuerySchema = z
  .object({
    index: z
      .string()
      .min(1)
      .max(32)
      .regex(/^[A-Z0-9]+$/),
    from: calendarDate,
    to: calendarDate,
  })
  .refine((q) => q.to >= q.from, {
    message: "`to` must not precede `from`",
    path: ["to"],
  })
  .refine((q) => spanInDays(q.from, q.to) <= INDEX_HISTORY_MAX_SPAN_DAYS, {
    message: `range must not exceed ${INDEX_HISTORY_MAX_SPAN_DAYS} days`,
    path: ["to"],
  });

/** An upstream session is usable only with a real date and a positive finite close. */
export const isValidSession = (value: unknown): boolean => {
  if (typeof value !== "object" || value === null) return false;
  const session = value as { date?: unknown; close?: unknown };
  if (typeof session.date !== "string" || !isCalendarDate(session.date)) return false;
  return (
    typeof session.close === "number" && Number.isFinite(session.close) && session.close > 0
  );
};
