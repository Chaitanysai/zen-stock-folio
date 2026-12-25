import { vi } from "vitest";
import { clearIdentityCache, resetVerifyFetch, setVerifyFetch } from "./auth";
import { clearRateLimits } from "./ratelimit";
import type { Env } from "./types";

/** Shared deterministic test plumbing for the Pages Function suites. */

export const makeEnv = (over: Record<string, unknown> = {}): Env =>
  ({
    FIREBASE_API_KEY: "test-api-key",
    FIREBASE_PROJECT_ID: "demo-zenfolio",
    ALLOWED_ORIGINS: "",
    // /api/health is operator-gated; the stubbed identity below is the operator.
    HEALTH_OPERATOR_UIDS: "user-1",
    ...over,
  }) as Env;

export interface StubIdentityOptions {
  email?: string;
  invited?: boolean | "inactive" | "unavailable";
}

const jsonResponse = (data: unknown, status = 200): Response =>
  new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json" } });

/**
 * Points the auth boundary's fetch at deterministic Identity Toolkit and
 * Firestore invitation stubs. `invited` controls the caller's invite document:
 * true → active invite, false / "inactive" → no or inactive document,
 * "unavailable" → Firestore outage.
 */
export const stubIdentity = (
  uid = "user-1",
  emailVerified = true,
  options: StubIdentityOptions = {},
): void => {
  const email = options.email ?? `${uid}@example.test`;
  const invited = options.invited ?? true;
  setVerifyFetch(
    (async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("/documents/invites/")) {
        if (invited === "unavailable") return jsonResponse({}, 503);
        if (invited === false || invited === "inactive") return jsonResponse({}, 404);
        return jsonResponse({ fields: { active: { booleanValue: true } } });
      }
      return jsonResponse({ users: [{ localId: uid, email, emailVerified }] });
    }) as unknown as typeof fetch,
  );
  clearIdentityCache();
  clearRateLimits();
};

export const restoreIdentity = (): void => {
  resetVerifyFetch();
};

export const authedRequest = (
  url: string,
  body: unknown,
  token = "good-token",
  method = "POST",
): Request =>
  new Request(url, {
    method,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: method === "GET" ? undefined : JSON.stringify(body),
  });

export const upstreamJson = (data: unknown, status = 200): Response =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });

export const API_ORIGIN = "https://zenfolio.pages.dev";

/** Routes stubbed upstreams by URL substring (same pattern as prices.test.ts). */
export const stubUpstreamRoutes = (
  routes: Array<{ match: string; status?: number; body?: unknown }>,
) => {
  const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input);
    for (const route of routes) {
      if (url.includes(route.match)) {
        return upstreamJson(route.body ?? {}, route.status ?? 200);
      }
    }
    return upstreamJson({}, 404);
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
};

/**
 * In-memory KV stub. A batch (array) read returns every stored entry as a
 * `Map`, as the existing batch-reading handlers expect; a single-string read
 * returns that entry's value or null, which the per-month index-history cache
 * relies on.
 */
export const kvBinding = (entries: Record<string, unknown> = {}) => ({
  get: vi.fn(async (keys: string | string[], _opts?: unknown) => {
    if (typeof keys === "string") return keys in entries ? entries[keys] : null;
    const map = new Map<string, unknown>();
    for (const [key, value] of Object.entries(entries)) {
      map.set(key, value);
    }
    return map;
  }),
  put: vi.fn(async (_key: string, _value: string, _opts?: unknown) => undefined),
});
