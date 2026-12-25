/**
 * Security headers for Pages Functions responses.
 *
 * Cloudflare Pages applies `public/_headers` only to static assets. Responses
 * produced by Functions bypass it, so `functions/_middleware.ts` applies this
 * set to every `/api/*` response: success, error, redirect, preflight and the
 * operator HTML page.
 *
 * Shared values (nosniff, referrer, framing, opener, permissions, HSTS) must
 * match `public/_headers`. `securityHeaders.test.ts` enforces that.
 *
 * The content security policy differs from the SPA's. API responses are JSON
 * and never render, so they get the strictest policy. The only HTML Function
 * is the operator-gated Upstox callback, which needs one inline click handler
 * (allowed by hash) and inline styles.
 */

/** SHA-256 of the copy-button handler in `functions/api/ops/upstox-callback.ts`. */
export const OPS_COPY_HANDLER_HASH = "'sha256-qvPHl6Mr1+DCMn+ShpohWsoH9HwWfSYkBGjFHkinQDI='";

export const API_CONTENT_SECURITY_POLICY =
  "default-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";

export const HTML_CONTENT_SECURITY_POLICY = [
  "default-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
  "frame-ancestors 'none'",
  `script-src 'unsafe-hashes' ${OPS_COPY_HANDLER_HASH}`,
  "style-src 'unsafe-inline'",
].join("; ");

/** Headers whose values are shared with `public/_headers`. */
export const SHARED_SECURITY_HEADERS: Readonly<Record<string, string>> = Object.freeze({
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "X-Frame-Options": "DENY",
  "Cross-Origin-Opener-Policy": "same-origin-allow-popups",
  "Permissions-Policy": "geolocation=(), microphone=(), camera=(), payment=(), usb=(), interest-cohort=()",
  "Strict-Transport-Security": "max-age=31536000; includeSubDomains",
});

const isHtml = (headers: Headers): boolean =>
  (headers.get("Content-Type") ?? "").toLowerCase().startsWith("text/html");

/** Sets (never appends) the security headers on an existing Headers object. */
export const applySecurityHeaders = (headers: Headers): void => {
  for (const [name, value] of Object.entries(SHARED_SECURITY_HEADERS)) headers.set(name, value);
  headers.set(
    "Content-Security-Policy",
    isHtml(headers) ? HTML_CONTENT_SECURITY_POLICY : API_CONTENT_SECURITY_POLICY,
  );
};
