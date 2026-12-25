/**
 * Client transport for `/api/index-history`.
 *
 * Separate from the hook so the request shape, the auth header and the error
 * mapping are testable without mounting React, and so the hook file stays
 * concerned only with caching and state.
 *
 * Three things this module is responsible for getting right:
 *
 *  1. **The auth header.** `functions/api/index-history.ts` calls
 *     `requireVerifiedIdentity`, which fails closed with 401 without a
 *     `Authorization: Bearer <idToken>` and 403 when the account's email is
 *     unverified. Requests go through `apiFetch` (`@/lib/api`), which attaches
 *     the active Firebase ID token to the Authorization header and sends
 *     nothing else.
 *  2. **One request per (index, month).** The range sent is exactly the
 *     displayed month's inclusive bounds. The server caches per calendar month
 *     and keys off that, so a request for anything wider would waste upstream
 *     calls and a narrower one would fragment the cache.
 *  3. **No invented data.** A non-OK response becomes a thrown error carrying
 *     the server's own message; nothing is substituted, back-filled or defaulted
 *     to zero.
 */

import { apiFetch } from "@/lib/api";
import { monthBounds } from "./monthMath";

/** One session as the endpoint returns it. */
export interface IndexHistorySession {
  /** Calendar date (`YYYY-MM-DD`) in the exchange's timezone. */
  date: string;
  close: number;
}

/** The endpoint's response body. */
export interface IndexHistoryPayload {
  index: string;
  name: string;
  currency: string;
  from: string;
  to: string;
  sessions: IndexHistorySession[];
  /** True when one or more requested months were served from the server cache. */
  cached: boolean;
  /** True when any month was served from cache after an upstream failure. */
  stale: boolean;
  /** When the oldest served session set was obtained upstream (ISO). */
  fetchedAt: string;
}

export interface IndexHistoryErrorOptions {
  retryAfterSeconds?: number | null;
  cancelled?: boolean;
}

/** Raised when the endpoint answered with an error the UI must show. */
export class IndexHistoryError extends Error {
  readonly status: number;
  readonly retryAfterSeconds: number | null;
  readonly cancelled: boolean;

  constructor(message: string, status: number, options: IndexHistoryErrorOptions = {}) {
    super(message);
    this.name = "IndexHistoryError";
    this.status = status;
    this.retryAfterSeconds = options.retryAfterSeconds ?? null;
    this.cancelled = options.cancelled === true;
  }
}

/** How long a request may take before it is abandoned. */
export const INDEX_HISTORY_TIMEOUT_MS = 12_000;

/**
 * Whether a value is a usable session.
 *
 * Mirrors `functions/api/_lib/historySchema.ts#isValidSession`: a real calendar
 * date and a finite positive close. Rows failing this are dropped rather than
 * coerced, so nothing that is not a genuine close ever reaches the calculation
 * layer.
 */
const isUsableSession = (value: unknown): value is IndexHistorySession => {
  if (!value || typeof value !== "object") return false;
  const { date, close } = value as Partial<IndexHistorySession>;
  if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  return typeof close === "number" && Number.isFinite(close) && close > 0;
};

/** Normalises a response body, discarding any session that is not usable. */
export const parseIndexHistoryPayload = (value: unknown): IndexHistoryPayload => {
  const body = (value ?? {}) as Record<string, unknown>;
  const sessions = Array.isArray(body.sessions) ? body.sessions.filter(isUsableSession) : [];
  const cached =
    typeof body.cached === "boolean"
      ? body.cached
      : typeof body.cached === "number"
        ? body.cached > 0
        : false;
  return {
    index: typeof body.index === "string" ? body.index : "",
    name: typeof body.name === "string" ? body.name : "",
    currency: typeof body.currency === "string" ? body.currency : "",
    from: typeof body.from === "string" ? body.from : "",
    to: typeof body.to === "string" ? body.to : "",
    sessions,
    cached,
    stale: body.stale === true,
    fetchedAt: typeof body.fetchedAt === "string" ? body.fetchedAt : "",
  };
};

const parseRetryAfterSeconds = (response: Response): number | null => {
  const raw = response.headers?.get?.("Retry-After");
  if (!raw) return null;
  const seconds = Number(raw.trim());
  return Number.isFinite(seconds) && seconds > 0 ? Math.ceil(seconds) : null;
};

/**
 * Fetches one index's sessions for one calendar month.
 *
 * Resolves with the parsed payload; rejects with `IndexHistoryError` carrying
 * the server's message and the HTTP status, or a plain `Error` when the request
 * could not be made at all. Callers surface the message and never fall back to
 * placeholder data.
 *
 * Deliberately uses `apiFetch` rather than `fetchApi`: the shared `fetchApi`
 * helper collapses every failure into a message string and drops the status,
 * and the hook needs the status to tell a signed-out 401 apart from a genuinely
 * unavailable upstream. `apiFetch` only adds the auth header; the status, body
 * and error mapping stay here.
 */
export const fetchIndexMonth = async (
  indexId: string,
  month: string,
  signal?: AbortSignal,
): Promise<IndexHistoryPayload> => {
  const { from, to } = monthBounds(month);
  const query = new URLSearchParams({ index: indexId, from, to });
  const url = `/api/index-history?${query.toString()}`;
  const label = `Index history ${indexId} ${month}`;

  // Combine the caller's signal with a timeout by hand: AbortSignal.any() is
  // missing from jsdom and from Safari before 17.4, and the timeout must still
  // surface as a TimeoutError so it is reported as a timeout, not a cancel.
  const controller = new AbortController();
  const timer = setTimeout(
    () => controller.abort(new DOMException("The operation timed out.", "TimeoutError")),
    INDEX_HISTORY_TIMEOUT_MS,
  );
  if (signal) {
    if (signal.aborted) controller.abort(signal.reason);
    else signal.addEventListener("abort", () => controller.abort(signal.reason), { once: true });
  }
  const combined = controller.signal;

  let response: Response;
  try {
    response = await apiFetch(url, {
      method: "GET",
      signal: combined,
    });
  } catch (error) {
    clearTimeout(timer);
    if (error instanceof Error && error.name === "TimeoutError") {
      throw new IndexHistoryError("The history request timed out", 0);
    }
    if (error instanceof Error && error.name === "AbortError") {
      throw new IndexHistoryError("The history request was cancelled", 0, { cancelled: true });
    }
    console.error(`[indexHistory] network error for "${label}":`, error);
    throw new IndexHistoryError("Could not reach the history service", 0);
  }
  clearTimeout(timer);

  if (!response.ok) {
    let serverMessage = `HTTP ${response.status} ${response.statusText}`;
    try {
      const body = (await response.clone().json()) as { error?: string };
      if (typeof body?.error === "string" && body.error) serverMessage = body.error;
    } catch {
      // Body was not JSON — keep the status line.
    }
    const retryAfterSeconds = response.status === 429 ? parseRetryAfterSeconds(response) : null;
    console.error(`[indexHistory] "${label}" failed — ${serverMessage}`, {
      url,
      status: response.status,
    });
    throw new IndexHistoryError(serverMessage, response.status, { retryAfterSeconds });
  }

  let body: unknown;
  try {
    body = await response.json();
  } catch {
    throw new IndexHistoryError("Invalid JSON response from the history service", response.status);
  }
  return parseIndexHistoryPayload(body);
};
