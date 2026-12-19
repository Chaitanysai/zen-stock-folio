import { z } from "zod";
import { requireVerifiedIdentity } from "./_lib/auth";
import { checkRateLimit, RATE_LIMITS } from "./_lib/ratelimit";
import { errorResponse, handleOptions, jsonResponse, readJsonBody, retryAfterHeader } from "./_lib/http";
import { logEvent } from "./_lib/log";
import type { PagesHandler } from "./_lib/types";

/**
 * POST /api/client-error — browser crash reports.
 *
 * The React error boundary (src/components/ErrorBoundary.tsx) posts here so a
 * render failure reaches the server log instead of dying in a user's console.
 * Before this existed, a blank screen produced no record anywhere.
 *
 * Deliberate limits, because this endpoint accepts attacker-influenced text:
 *  - verified Firebase identity required (no anonymous log injection);
 *  - 5/minute per user (a crash loop must not become a log flood);
 *  - 8 KB body cap, strict schema, every field length-bounded;
 *  - the payload is logged as structured fields, never interpolated into a
 *    message, and the log serialiser escapes it (no newline injection).
 *
 * It stores nothing and returns no diagnostic detail — it is a write-only sink
 * in front of the platform log.
 */

const MAX_MESSAGE_CHARS = 1_000;
const MAX_STACK_CHARS = 4_000;
const MAX_ROUTE_CHARS = 200;

const bodySchema = z.object({
  message: z.string().min(1).max(MAX_MESSAGE_CHARS),
  stack: z.string().max(MAX_STACK_CHARS).optional(),
  componentStack: z.string().max(MAX_STACK_CHARS).optional(),
  route: z.string().max(MAX_ROUTE_CHARS).optional(),
  userAgent: z.string().max(300).optional(),
});

export const onRequestPost: PagesHandler = async ({ request, env }) => {
  const auth = await requireVerifiedIdentity(env, request);
  if (!auth.ok) return auth.response;

  const rl = checkRateLimit(
    `${auth.identity.uid}:client-error`,
    RATE_LIMITS.clientError.limit,
    RATE_LIMITS.clientError.windowMs,
  );
  if (!rl.allowed) {
    return errorResponse(env, request, 429, "Rate limit exceeded", retryAfterHeader(rl.resetInMs));
  }

  const body = await readJsonBody(env, request, 8 * 1024);
  if (!body.ok) return body.response;

  const parsed = bodySchema.safeParse(body.data);
  if (!parsed.success) {
    return errorResponse(env, request, 400, "Invalid error report");
  }

  logEvent("error", {
    event: "client_error",
    uid: auth.identity.uid,
    message: parsed.data.message,
    route: parsed.data.route,
    componentStack: parsed.data.componentStack,
    stack: parsed.data.stack,
    userAgent: parsed.data.userAgent,
  });

  return jsonResponse(env, request, { ok: true }, 202);
};

export const onRequestOptions: PagesHandler = async ({ request, env }) =>
  handleOptions(env, request) ?? new Response(null, { status: 204 });
