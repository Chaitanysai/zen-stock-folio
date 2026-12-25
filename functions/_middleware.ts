import { applySecurityHeaders } from "./api/_lib/securityHeaders";
import { logEvent } from "./api/_lib/log";
import type { Env } from "./api/_lib/types";

/**
 * Applies the security-header policy to every Pages Functions response.
 *
 * Static assets are covered by `public/_headers`. Cloudflare does not apply
 * that file to Functions responses, so this middleware is the Functions half
 * of the policy. It is scoped to `/api/*`, the only Functions routes here.
 *
 * An exception thrown by a handler becomes a generic JSON 500 so the error
 * response carries the same headers and never leaks a stack trace.
 */

interface MiddlewareContext {
  request: Request;
  env: Env;
  next: () => Promise<Response>;
}

const internalError = (): Response =>
  new Response(JSON.stringify({ error: "Internal error" }), {
    status: 500,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store, max-age=0" },
  });

export const onRequest = async (context: MiddlewareContext): Promise<Response> => {
  const isApi = new URL(context.request.url).pathname.startsWith("/api/");
  let response: Response;
  try {
    response = await context.next();
  } catch (error) {
    if (!isApi) throw error;
    logEvent("error", { event: "unhandled_exception", path: new URL(context.request.url).pathname, error });
    response = internalError();
  }
  if (!isApi) return response;
  // 101 responses are protocol upgrades and cannot be reconstructed.
  if (response.status === 101) return response;

  const headers = new Headers(response.headers);
  applySecurityHeaders(headers);
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
};
