import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { authedRequest, restoreIdentity, stubIdentity } from "../_lib/testHelpers.ts";
import { onRequestGet as listConnections, onRequestPost as createConnection } from "./connections/index.ts";
import { onRequestGet as listProviders } from "./providers.ts";
import { onRequestPost as authorize } from "./authorize.ts";
import { onRequestPost as syncConnection } from "./connections/[id]/sync.ts";
import { onRequestPost as testConnection } from "./connections/[id]/test.ts";
import { onRequestGet as syncStatus } from "./connections/[id]/sync-status.ts";
import {
  onRequestDelete as disconnectConnection,
  onRequestGet as getConnection,
  onRequestPatch as updateConnection,
} from "./connections/[id].ts";
import { encryptCredentials } from "./_lib/crypto.ts";
import { getConnectionRecord, putConnectionRecord, putCredentialEnvelope } from "./_lib/store.ts";
import { brokerEnv, connectionRecord, memoryKv } from "./_lib/testKit.ts";
import type { Env, PagesHandler } from "../_lib/types.ts";

/**
 * Fail-closed and admission guarantees for every /api/brokers route.
 *
 * None of these tests contact a real broker: provider HTTP is stubbed. They
 * prove the server refuses to act (or to report success) when configuration,
 * identity, invitation or provider data is missing or invalid.
 */

const ORIGIN = "https://zenfolio.pages.dev";
const ID = "11111111-1111-4111-8111-111111111111";

const json = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

const withKv = (over: Record<string, unknown> = {}): Env => {
  const { kv } = memoryKv();
  return brokerEnv({ BROKER_STORE: kv, ...over });
};

interface RouteCase {
  name: string;
  handler: PagesHandler;
  method: string;
  path: string;
  body?: unknown;
  params?: Record<string, string>;
}

const ROUTES: RouteCase[] = [
  { name: "providers", handler: listProviders, method: "GET", path: "/api/brokers/providers" },
  { name: "connections.list", handler: listConnections, method: "GET", path: "/api/brokers/connections" },
  {
    name: "connections.create",
    handler: createConnection,
    method: "POST",
    path: "/api/brokers/connections",
    body: { provider: "groww", method: "api_keys", apiKey: "rk_live_12345678", apiSecret: "groww-secret-12345678" },
  },
  { name: "authorize", handler: authorize, method: "POST", path: "/api/brokers/authorize", body: { connectionId: ID } },
  { name: "connections.get", handler: getConnection, method: "GET", path: `/api/brokers/connections/${ID}`, params: { id: ID } },
  {
    name: "connections.update",
    handler: updateConnection,
    method: "PATCH",
    path: `/api/brokers/connections/${ID}`,
    body: { displayName: "Renamed" },
    params: { id: ID },
  },
  {
    name: "connections.disconnect",
    handler: disconnectConnection,
    method: "DELETE",
    path: `/api/brokers/connections/${ID}`,
    params: { id: ID },
  },
  { name: "connections.test", handler: testConnection, method: "POST", path: `/api/brokers/connections/${ID}/test`, params: { id: ID } },
  { name: "connections.sync", handler: syncConnection, method: "POST", path: `/api/brokers/connections/${ID}/sync`, params: { id: ID } },
  {
    name: "connections.syncStatus",
    handler: syncStatus,
    method: "GET",
    path: `/api/brokers/connections/${ID}/sync-status`,
    params: { id: ID },
  },
];

const call = (route: RouteCase, env: Env, token: string | null = "good-token") => {
  const url = `${ORIGIN}${route.path}`;
  const request = token
    ? authedRequest(url, route.body ?? (route.method === "GET" || route.method === "DELETE" ? null : {}), token, route.method)
    : new Request(url, { method: route.method });
  return route.handler({ request, env, params: route.params ?? {} });
};

const seedConnected = async (env: Env, provider: "zerodha" | "groww" = "zerodha") => {
  const record = connectionRecord({
    id: ID,
    provider,
    method: provider === "groww" ? "api_keys" : "oauth",
    tokenExpiresAt: "2099-01-01T00:30:00.000Z",
  });
  await putConnectionRecord(env, record);
  await putCredentialEnvelope(
    env,
    record.uid,
    record.id,
    await encryptCredentials(
      env,
      { uid: record.uid, connectionId: record.id, provider },
      { apiKey: "api-key-1", apiSecret: "api-secret-1", accessToken: "provider-token" },
    ),
  );
  return record;
};

beforeEach(() => stubIdentity("user-1"));
afterEach(() => {
  restoreIdentity();
  vi.unstubAllGlobals();
});

describe("broker admission on every route", () => {
  it.each(ROUTES)("$name answers 401 without a token", async (route) => {
    const res = await call(route, withKv(), null);
    expect(res.status).toBe(401);
  });

  it.each(ROUTES)("$name answers 403 for an unverified email", async (route) => {
    stubIdentity("user-1", false);
    const res = await call(route, withKv());
    expect(res.status).toBe(403);
  });

  it.each(ROUTES)("$name answers 403 invitation_required for an uninvited account", async (route) => {
    stubIdentity("user-1", true, { invited: false });
    const res = await call(route, withKv());
    expect(res.status).toBe(403);
    expect(await res.json()).toMatchObject({ code: "invitation_required" });
  });

  it.each(ROUTES)("$name answers 503 when the invitation check is unavailable", async (route) => {
    stubIdentity("user-1", true, { invited: "unavailable" });
    const res = await call(route, withKv());
    expect(res.status).toBe(503);
  });
});

describe("broker routes fail closed without configuration", () => {
  const DATA_ROUTES = ROUTES.filter((route) => route.name !== "providers");
  const MISSING: Array<[string, Record<string, unknown>]> = [
    ["the KV binding", { BROKER_STORE: undefined }],
    ["the encryption key set", { BROKER_CREDENTIALS_KEYS: undefined }],
    ["a valid encryption key", { BROKER_CREDENTIALS_KEYS: JSON.stringify({ "1": "too-short" }) }],
    ["the active key version", { BROKER_CREDENTIALS_ACTIVE_KEY_VERSION: "9" }],
    ["the public origin", { BROKER_PUBLIC_ORIGIN: undefined }],
    ["an HTTPS public origin", { BROKER_PUBLIC_ORIGIN: "http://zenfolio.example" }],
  ];

  for (const [label, over] of MISSING) {
    it.each(DATA_ROUTES)(`$name returns setup_required without ${label}`, async (route) => {
      const fetchMock = vi.fn();
      vi.stubGlobal("fetch", fetchMock);
      const env = withKv(over);
      const res = await call(route, env);
      expect(res.status).toBe(503);
      const body = (await res.json()) as { code: string; error: string };
      expect(body.code).toBe("setup_required");
      // The response names no configuration value and carries no success shape.
      expect(JSON.stringify(body)).not.toMatch(/connections|report|authorizationUrl/);
      expect(fetchMock).not.toHaveBeenCalled();
    });
  }

  it("lists every provider as unavailable with a plain reason when setup is missing", async () => {
    const res = await call(ROUTES[0], brokerEnv({ BROKER_STORE: undefined }));
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      providers: Array<{ enabled: boolean; availability: string; unavailableReason: string | null }>;
    };
    for (const provider of body.providers) {
      expect(provider.enabled).toBe(false);
      expect(provider.availability).toBe("setup_required");
      expect(provider.unavailableReason).toMatch(/not configured/);
    }
  });
});

describe("provider enablement is opt-in", () => {
  const withoutFlags = () =>
    withKv({ BROKER_ZERODHA_ENABLED: undefined, BROKER_GROWW_ENABLED: undefined, BROKER_UPSTOX_ENABLED: undefined });

  it("reports an unflagged provider as not enabled, naming the flag", async () => {
    const env = withKv({ BROKER_GROWW_ENABLED: undefined, BROKER_UPSTOX_ENABLED: "yes" });
    const res = await call(ROUTES[0], env);
    const body = (await res.json()) as {
      providers: Array<{ id: string; enabled: boolean; availability: string; unavailableReason: string | null }>;
    };
    const byId = Object.fromEntries(body.providers.map((provider) => [provider.id, provider]));
    expect(byId.zerodha).toMatchObject({ enabled: true, availability: "available", unavailableReason: null });
    expect(byId.groww).toMatchObject({ enabled: false, availability: "not_enabled" });
    expect(byId.groww.unavailableReason).toContain("BROKER_GROWW_ENABLED");
    // Only the literal "true" opts in.
    expect(byId.upstox).toMatchObject({ enabled: false, availability: "not_enabled" });
  });

  it("refuses to create a connection for an unflagged provider without calling it", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const env = withoutFlags();
    const res = await call(ROUTES[2], env);
    expect(res.status).toBe(503);
    expect(await res.json()).toMatchObject({ code: "provider_disabled" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("refuses test and sync for a provider disabled after connecting, but still allows disconnect", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const env = withKv();
    await seedConnected(env);
    const disabled = { ...env, BROKER_ZERODHA_ENABLED: "false" } as Env;

    for (const route of [ROUTES[7], ROUTES[8]]) {
      const res = await call(route, disabled);
      expect(res.status).toBe(503);
      expect(await res.json()).toMatchObject({ code: "provider_disabled" });
    }
    expect(fetchMock).not.toHaveBeenCalled();

    const gone = await call(ROUTES[6], disabled);
    expect(gone.status).toBe(200);
    expect((await getConnectionRecord(env, "user-1", ID))?.status).toBe("disconnected");
  });
});

describe("a sync never reports success without validated provider data", () => {
  const stubKite = (routes: Record<string, { body: unknown; status?: number }>) =>
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        const match = Object.keys(routes).find((path) => url.includes(path));
        const route = match ? routes[match] : { body: {}, status: 404 };
        return json(route.body, route.status ?? 200);
      }),
    );

  it("fails the sync (not 200) when every category returns an unrecognised payload", async () => {
    const env = withKv();
    await seedConnected(env);
    stubKite({
      "/portfolio/holdings": { body: { unexpected: true } },
      "/portfolio/positions": { body: { unexpected: true } },
      "/orders": { body: { unexpected: true } },
      "/trades": { body: { unexpected: true } },
    });

    const res = await call(ROUTES[8], env);
    expect(res.status).not.toBe(200);
    expect(await res.json()).toMatchObject({ code: "unsupported_endpoint" });
    const record = await getConnectionRecord(env, "user-1", ID);
    expect(record?.lastSuccessfulSyncAt).toBeNull();
    expect(record?.status).toBe("error");
    expect(record?.syncLockUntil).toBeNull();
  });

  it("fails the sync when every category fails at the provider", async () => {
    const env = withKv();
    await seedConnected(env);
    stubKite({
      "/portfolio/holdings": { body: { message: "bad" }, status: 400 },
      "/portfolio/positions": { body: { message: "bad" }, status: 400 },
      "/orders": { body: { message: "bad" }, status: 400 },
    });
    const res = await call(ROUTES[8], env);
    expect(res.status).toBe(502);
    expect(await res.json()).toMatchObject({ code: "provider_error" });
    expect((await getConnectionRecord(env, "user-1", ID))?.lastSuccessfulSyncAt).toBeNull();
  });

  it("marks a category partial, not ok, when rows fail field validation", async () => {
    const env = withKv();
    await seedConnected(env);
    stubKite({
      "/portfolio/holdings": {
        body: {
          data: [
            { tradingsymbol: "INFY", exchange: "NSE", quantity: 4, average_price: 1500 },
            { tradingsymbol: "BROKEN", quantity: "n/a" },
          ],
        },
      },
      "/portfolio/positions": { body: { data: { net: [], day: [] } } },
      "/orders": { body: { data: [] } },
      "/trades": { body: { data: [] } },
    });

    const res = await call(ROUTES[8], env);
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      report: {
        status: string;
        safeErrorCode: string | null;
        categories: { holdings: { status: string; count: number; note: string } };
        records: { holdings: unknown[] };
      };
    };
    expect(body.report.status).toBe("partial");
    expect(body.report.categories.holdings).toMatchObject({ status: "partial", count: 1 });
    expect(body.report.categories.holdings.note).toMatch(/1 row\(s\)/);
    expect(body.report.safeErrorCode).toBe("unsupported_endpoint");
    expect(body.report.records.holdings).toHaveLength(1);
  });

  it("keeps a provider error body and token out of the response", async () => {
    const env = withKv();
    await seedConnected(env);
    stubKite({ "/portfolio/holdings": { body: { error: "UPSTREAM-INTERNAL-DETAIL" }, status: 401 } });
    const res = await call(ROUTES[8], env);
    const text = await res.text();
    expect(res.status).toBe(401);
    expect(text).not.toContain("UPSTREAM-INTERNAL-DETAIL");
    expect(text).not.toContain("provider-token");
    expect(text).not.toContain("api-secret-1");
  });
});
