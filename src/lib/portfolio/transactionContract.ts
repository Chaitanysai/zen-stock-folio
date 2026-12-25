/**
 * Authoritative transaction status, direction, date, and chronology contract.
 *
 * Shared across CSV import, statement import, manual entry, snapshot loading,
 * reconciliation, history, UI badges, analytics, and exports. Dependency-free
 * so it runs identically in the browser, Node tests, and Pages Functions.
 */

export type TransactionDirection = "BUY" | "SELL" | "UNKNOWN";

export type TransactionLifecycle =
  | "ACTIVE"
  | "CLOSED"
  | "CANCELLED"
  | "REJECTED"
  | "REVERSED"
  | "PENDING"
  | "INVALID";

/** Supported financial statuses allowed to participate in holdings or P&L. */
export type ValidPortfolioStatus = "Active" | "Sold Profit" | "Sold Loss" | "Sold";

export interface ClassifiedStatus {
  ok: boolean;
  status: ValidPortfolioStatus | null;
  direction: TransactionDirection;
  lifecycle: TransactionLifecycle;
  raw: string;
  reason?: string;
}

const normalizeStatusToken = (raw: string): string =>
  raw
    .replace(/[\u00a0\u200b]/g, " ")
    .trim()
    .toLowerCase()
    .replace(/[-–—·•/]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const ACTIVE_TOKENS = new Set(["active", "open", "holding"]);
const SOLD_PROFIT_TOKENS = new Set(["sold profit", "closed profit", "exit profit", "exited profit"]);
const SOLD_LOSS_TOKENS = new Set(["sold loss", "closed loss", "exit loss", "exited loss"]);
const SOLD_GENERIC_TOKENS = new Set([
  "sold",
  "closed",
  "exit",
  "exited",
  "sold flat",
  "closed flat",
  "exit flat",
  "sold break even",
  "closed break even",
]);
const CANCELLED_TOKENS = new Set(["cancelled", "canceled", "order cancelled", "order canceled"]);
const REJECTED_TOKENS = new Set(["rejected", "order rejected"]);
const REVERSED_TOKENS = new Set(["reversed", "reversal", "trade reversed", "trade reversal"]);
const PENDING_TOKENS = new Set(["pending", "processing", "submitted", "in progress", "queued", "open order"]);
const VOID_TOKENS = new Set(["void", "voided", "failed", "error", "invalid"]);

/**
 * Exact token allowlist classifier. Never uses substring matching, so inputs
 * such as "not sold", "profitless", "VOID", "Cancelled", or "" can never be
 * misclassified as an active purchase or a closed sale.
 */
export function classifyTransactionStatus(value: unknown): ClassifiedStatus {
  if (typeof value !== "string") {
    const raw = value == null ? "" : String(value);
    return {
      ok: false,
      status: null,
      direction: "UNKNOWN",
      lifecycle: "INVALID",
      raw,
      reason: raw
        ? `Unsupported transaction status "${raw}". Expected Active, Sold Profit, Sold Loss, or Sold.`
        : "Missing transaction status. Expected Active, Sold Profit, Sold Loss, or Sold.",
    };
  }

  const raw = value.trim();
  const token = normalizeStatusToken(value);
  if (!token) {
    return {
      ok: false,
      status: null,
      direction: "UNKNOWN",
      lifecycle: "INVALID",
      raw,
      reason: "Blank transaction status. Expected Active, Sold Profit, Sold Loss, or Sold.",
    };
  }

  if (ACTIVE_TOKENS.has(token)) {
    return { ok: true, status: "Active", direction: "BUY", lifecycle: "ACTIVE", raw };
  }
  if (SOLD_PROFIT_TOKENS.has(token)) {
    return { ok: true, status: "Sold Profit", direction: "SELL", lifecycle: "CLOSED", raw };
  }
  if (SOLD_LOSS_TOKENS.has(token)) {
    return { ok: true, status: "Sold Loss", direction: "SELL", lifecycle: "CLOSED", raw };
  }
  if (SOLD_GENERIC_TOKENS.has(token)) {
    return { ok: true, status: "Sold", direction: "SELL", lifecycle: "CLOSED", raw };
  }
  if (CANCELLED_TOKENS.has(token)) {
    return {
      ok: false,
      status: null,
      direction: "UNKNOWN",
      lifecycle: "CANCELLED",
      raw,
      reason: `Status "${raw}" is cancelled and cannot become an active purchase or closed sale.`,
    };
  }
  if (REJECTED_TOKENS.has(token)) {
    return {
      ok: false,
      status: null,
      direction: "UNKNOWN",
      lifecycle: "REJECTED",
      raw,
      reason: `Status "${raw}" is rejected and cannot become an active purchase or closed sale.`,
    };
  }
  if (REVERSED_TOKENS.has(token)) {
    return {
      ok: false,
      status: null,
      direction: "UNKNOWN",
      lifecycle: "REVERSED",
      raw,
      reason: `Status "${raw}" is reversed and requires reconciliation instead of becoming a purchase or sale.`,
    };
  }
  if (PENDING_TOKENS.has(token)) {
    return {
      ok: false,
      status: null,
      direction: "UNKNOWN",
      lifecycle: "PENDING",
      raw,
      reason: `Status "${raw}" is pending and cannot affect confirmed holdings or realised P&L.`,
    };
  }
  if (VOID_TOKENS.has(token)) {
    return {
      ok: false,
      status: null,
      direction: "UNKNOWN",
      lifecycle: "INVALID",
      raw,
      reason: `Status "${raw}" is invalid/void and cannot become an active purchase or closed sale.`,
    };
  }

  return {
    ok: false,
    status: null,
    direction: "UNKNOWN",
    lifecycle: "INVALID",
    raw,
    reason: `Unsupported transaction status "${raw}". Expected Active, Sold Profit, Sold Loss, or Sold.`,
  };
}

export function isValidPortfolioStatus(value: unknown): value is ValidPortfolioStatus {
  return classifyTransactionStatus(value).ok;
}

/** True only when the record carries a validated open/active lifecycle. */
export function isOpenPosition(row: { status?: unknown }): boolean {
  return classifyTransactionStatus(row.status).lifecycle === "ACTIVE";
}

/** True only when the record carries a validated closed/sold lifecycle. */
export function isClosedPosition(row: { status?: unknown }): boolean {
  return classifyTransactionStatus(row.status).lifecycle === "CLOSED";
}

/** Consistent human label across Holdings, All positions, and exports. */
export function transactionStatusLabel(status: unknown): string {
  const c = classifyTransactionStatus(status);
  if (!c.ok) {
    if (c.lifecycle === "CANCELLED") return "Cancelled";
    if (c.lifecycle === "REJECTED") return "Rejected";
    if (c.lifecycle === "REVERSED") return "Reversed";
    if (c.lifecycle === "PENDING") return "Pending";
    return "Invalid status";
  }
  if (c.status === "Active") return "Open";
  if (c.status === "Sold Profit") return "Closed · profit";
  if (c.status === "Sold Loss") return "Closed · loss";
  return "Closed";
}

/**
 * Refine a generic `"Sold"` status from actual prices when both are valid.
 * Explicit closed labels are checked against known numeric economics.
 */
export function resolveClosedStatus(
  status: ValidPortfolioStatus,
  entryPrice: number | null | undefined,
  exitPrice: number | null | undefined,
): ValidPortfolioStatus {
  if (status === "Active") return status;
  if (
    typeof entryPrice === "number" &&
    Number.isFinite(entryPrice) &&
    entryPrice > 0 &&
    typeof exitPrice === "number" &&
    Number.isFinite(exitPrice) &&
    exitPrice > 0
  ) {
    // Ignore arithmetic noise within eight floating-point units at price scale.
    if (Math.abs(exitPrice-entryPrice) <= 8*Number.EPSILON*Math.max(entryPrice,exitPrice)) return "Sold";
    if (exitPrice > entryPrice) return "Sold Profit";
    if (exitPrice < entryPrice) return "Sold Loss";
  }
  return "Sold";
}

// ── Canonical date & chronology helpers ──────────────────────────────────────

const MONTHS: Record<string, number> = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6,
  jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12,
};

function monthOf(text: string): number | null {
  const lower = text.toLowerCase();
  return MONTHS[lower.slice(0, 4)] ?? MONTHS[lower.slice(0, 3)] ?? null;
}

function normalizeYear(year: number): number {
  if (year >= 1000) return year;
  return year < 70 ? 2000 + year : 1900 + year;
}

function formatIsoDay(year: number, month: number, day: number): string | null {
  if (year < 1990 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) return null;
  const probe = new Date(Date.UTC(year, month - 1, day));
  if (
    probe.getUTCFullYear() !== year ||
    probe.getUTCMonth() !== month - 1 ||
    probe.getUTCDate() !== day
  ) {
    return null;
  }
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

/**
 * Parse a supplied date into ISO `YYYY-MM-DD` without local timezone shifting
 * and without any `Date.parse()` fallback. Blank or invalid input returns `null`.
 */
export function parseCanonicalDate(raw: unknown): string | null {
  if (raw instanceof Date && !Number.isNaN(raw.getTime())) {
    return formatIsoDay(raw.getUTCFullYear(), raw.getUTCMonth() + 1, raw.getUTCDate());
  }
  const text = String(raw ?? "").trim();
  if (!text) return null;

  let match = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:[T\s].*)?$/.exec(text);
  if (match) return formatIsoDay(Number(match[1]), Number(match[2]), Number(match[3]));

  match = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})$/.exec(text);
  if (match) {
    return formatIsoDay(normalizeYear(Number(match[3])), Number(match[2]), Number(match[1]));
  }

  match = /^(\d{1,2})[-/ ]([A-Za-z]{3,9})[-/ ](\d{2,4})$/.exec(text);
  if (match) {
    const month = monthOf(match[2]);
    if (month) return formatIsoDay(normalizeYear(Number(match[3])), month, Number(match[1]));
  }

  match = /^([A-Za-z]{3,9})[-/ ](\d{1,2}),?[-/ ](\d{2,4})$/.exec(text);
  if (match) {
    const month = monthOf(match[1]);
    if (month) return formatIsoDay(normalizeYear(Number(match[3])), month, Number(match[2]));
  }

  // Excel serial number (days since 1899-12-30).
  if (/^\d{5}(\.\d+)?$/.test(text)) {
    const serial = Number(text);
    const ms = Math.round((serial - 25569) * 86400 * 1000);
    const date = new Date(ms);
    if (!Number.isNaN(date.getTime())) {
      return formatIsoDay(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate());
    }
  }

  return null;
}

/** Return trimmed non-empty text or undefined; never fabricates a timestamp. */
export function normalizeOptionalDate(raw: unknown): string | undefined {
  if (typeof raw !== "string") return undefined;
  const trimmed = raw.trim();
  return trimmed ? trimmed : undefined;
}

/**
 * Compare two transaction dates. Returns -1, 0, or 1 when both parse cleanly
 * to canonical ISO dates; returns `null` when either is missing or unparseable.
 */
export function compareTransactionDates(
  left?: string | null,
  right?: string | null,
): -1 | 0 | 1 | null {
  const a = parseCanonicalDate(left);
  const b = parseCanonicalDate(right);
  if (!a || !b) return null;
  return a < b ? -1 : a > b ? 1 : 0;
}

/**
 * True when chronology is not contradicted:
 * - Missing/blank entry OR exit date cannot prove inversion -> true.
 * - Unparseable non-empty entry OR exit date -> false.
 * - Both valid -> exitDate >= entryDate (same-day trade is valid).
 */
export function isChronologyValid(
  entryDate?: string | null,
  exitDate?: string | null,
): boolean {
  const hasEntry = Boolean(entryDate?.trim());
  const hasExit = Boolean(exitDate?.trim());
  if (!hasEntry || !hasExit) return true;
  const cmp = compareTransactionDates(entryDate, exitDate);
  if (cmp === null) return false;
  return cmp <= 0;
}

/** Local calendar day `YYYY-MM-DD`, intended strictly for visible Add Trade UI defaults. */
export function todayLocalIso(now: Date = new Date()): string {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}
