/**
 * Structured logging for Pages Functions.
 *
 * One JSON object per line on stdout/stderr. Cloudflare captures Function
 * output (Pages project → Logs, or Logpush), so a line like
 *   {"level":"warn","event":"request_failed","path":"/api/prices","status":429}
 * is queryable without any third-party SDK or extra dependency.
 *
 * Two rules make this safe to call from an error path:
 *  - it never throws (a logging failure must not turn a 400 into a 500);
 *  - it never records credentials. Keys matching `REDACT_KEY`, and any value
 *    passed as `authorization`, are dropped rather than serialised.
 */

export type LogLevel = "info" | "warn" | "error";

export interface LogFields {
  event: string;
  [field: string]: unknown;
}

/** Field names whose values are never written to a log line. */
const REDACT_KEY = /authorization|token|secret|password|cookie|api[-_]?key|idtoken/i;

/** Scrub common credential patterns even inside free-text error messages. */
const redactString = (input: string): string =>
  input
    .replace(/(\b(?:set-)?cookie\s*:\s*)[^\r\n]+/gi, "$1[REDACTED]")
    .replace(/Bearer\s+[A-Za-z0-9._~+/=-]+/gi, "Bearer [REDACTED]")
    .replace(/Basic\s+[A-Za-z0-9+/=]+/gi, "Basic [REDACTED]")
    .replace(/(\b(?:(?:client|api)[_-]?secret|(?:(?:access|refresh|id|auth)[_-]?)?token|api[_-]?key|secret|password|code|authorization|cookie)\b["']?\s*[:=]\s*)(?:"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|[^\s&,]+)/gi, "$1[REDACTED]")
    .replace(/\bAIza[A-Za-z0-9_-]{20,}\b/g, "[REDACTED]")
    .replace(/\b(?:gsk|sk|pk)_[A-Za-z0-9_-]{16,}\b/g, "[REDACTED]")
    .replace(/\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g, "[REDACTED]");

/** Longest string kept verbatim; longer values are clipped with an ellipsis. */
const MAX_STRING = 300;
/** Arrays are capped so one bad payload cannot flood a log line. */
const MAX_ARRAY = 20;
/** Objects are capped for the same reason. */
const MAX_OBJECT_KEYS = 30;

const clip = (value: unknown, depth = 0): unknown => {
  if (value === null || value === undefined) return value;
  if (typeof value === "string") {
    const safe = redactString(value);
    return safe.length > MAX_STRING ? `${safe.slice(0, MAX_STRING)}…` : safe;
  }
  if (typeof value === "number" || typeof value === "boolean") return value;
  if (value instanceof Error) {
    return { name: clip(value.name, depth + 1), message: clip(value.message, depth + 1) };
  }
  if (depth >= 3) return "[depth-limit]";
  if (Array.isArray(value)) {
    return value.slice(0, MAX_ARRAY).map((item) => clip(item, depth + 1));
  }
  if (typeof value === "object") {
    const out: Record<string, unknown> = {};
    let kept = 0;
    for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
      if (kept >= MAX_OBJECT_KEYS) break;
      if (REDACT_KEY.test(key)) continue;
      out[redactString(key)] = clip(item, depth + 1);
      kept += 1;
    }
    return out;
  }
  return redactString(String(value));
};

/**
 * Emit one structured line. Failures inside the logger are swallowed: logging
 * is best-effort and must never change a response.
 */
export const logEvent = (level: LogLevel, fields: LogFields): void => {
  try {
    const line = JSON.stringify({
      level,
      ts: new Date().toISOString(),
      ...(clip(fields) as Record<string, unknown>),
    });
    if (level === "error") console.error(line);
    else if (level === "warn") console.warn(line);
    else console.log(line);
  } catch {
    // Never let observability break the request path.
  }
};

/**
 * Record a failed request. Called from the single response choke point in
 * `http.ts`, so every 4xx/5xx from every endpoint is logged with the same
 * shape without each handler remembering to do it.
 */
export const logRequestFailure = (
  request: Request,
  status: number,
  message: string,
): void => {
  let path = "";
  let method = "";
  try {
    path = new URL(request.url).pathname;
    method = request.method;
  } catch {
    // Malformed request URL: still log the status.
  }
  logEvent(status >= 500 ? "error" : "warn", {
    event: "request_failed",
    method,
    path,
    status,
    message,
  });
};
