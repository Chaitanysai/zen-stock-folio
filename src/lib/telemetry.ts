import { apiFetch } from "@/lib/api";

/**
 * Client-side error reporting.
 *
 * Two sinks, both best-effort and non-throwing: the browser console (for local
 * work) and `POST /api/client-error` (so a production crash reaches the server
 * log — see functions/api/client-error.ts). Reporting must never mask the
 * original failure, so every path here swallows its own errors.
 */

const MAX_MESSAGE_CHARS = 1_000;
const MAX_STACK_CHARS = 4_000;

const clip = (value: string, max: number): string =>
  value.length > max ? `${value.slice(0, max)}…` : value;

export interface ClientErrorContext {
  /** `ErrorInfo.componentStack` from the boundary. */
  componentStack?: string | null;
}

export const reportClientError = (error: unknown, context: ClientErrorContext = {}): void => {
  const message = error instanceof Error ? error.message : String(error);
  const stack = error instanceof Error && error.stack ? error.stack : undefined;

  try {
    console.error(
      JSON.stringify({
        level: "error",
        event: "client_error",
        message: clip(message, MAX_MESSAGE_CHARS),
      }),
    );
  } catch {
    // A non-serialisable error must not throw from the reporting path.
  }

  try {
    const payload = {
      message: clip(message, MAX_MESSAGE_CHARS),
      stack: stack ? clip(stack, MAX_STACK_CHARS) : undefined,
      componentStack: context.componentStack
        ? clip(context.componentStack, MAX_STACK_CHARS)
        : undefined,
      route: typeof window === "undefined" ? undefined : clip(window.location.pathname, 200),
      userAgent:
        typeof navigator === "undefined" ? undefined : clip(navigator.userAgent ?? "", 300),
    };

    // Fire and forget: a failed report (offline, 401, 429) is not itself worth
    // reporting, and `keepalive` lets the request survive a page unload.
    void apiFetch("/api/client-error", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      keepalive: true,
    }).catch(() => undefined);
  } catch {
    // Never let observability break the recovery UI.
  }
};
