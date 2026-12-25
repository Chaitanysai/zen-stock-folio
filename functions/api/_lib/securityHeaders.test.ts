// @vitest-environment node
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { onRequest } from "../../_middleware";
import { onRequestGet as accessGet } from "../access";
import { onRequestGet as opsGet } from "../ops/upstox-callback";
import { handleOptions } from "./http";
import {
  API_CONTENT_SECURITY_POLICY,
  HTML_CONTENT_SECURITY_POLICY,
  OPS_COPY_HANDLER_HASH,
  SHARED_SECURITY_HEADERS,
} from "./securityHeaders";
import { API_ORIGIN, authedRequest, makeEnv, restoreIdentity, stubIdentity } from "./testHelpers";
import { clearRateLimits } from "./ratelimit";
import type { Env } from "./types";

const run = (request: Request, next: () => Promise<Response>, env: Env = makeEnv()) =>
  onRequest({ request, env, next });

const expectSecured = (res: Response, csp = API_CONTENT_SECURITY_POLICY) => {
  for (const [name, value] of Object.entries(SHARED_SECURITY_HEADERS)) {
    expect(res.headers.get(name), name).toBe(value);
  }
  expect(res.headers.get("Content-Security-Policy")).toBe(csp);
};

beforeEach(() => stubIdentity("user-1"));
afterEach(() => {
  restoreIdentity();
  clearRateLimits();
});

describe("API security middleware", () => {
  const accessUrl = `${API_ORIGIN}/api/access`;

  it("secures a successful authenticated response and keeps its body and status", async () => {
    const env = makeEnv();
    const request = authedRequest(accessUrl, undefined, "good-token", "GET");
    const res = await run(request, () => accessGet({ request, env, params: {} }), env);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
    expect(res.headers.get("Cache-Control")).toBe("no-store, max-age=0");
    expectSecured(res);
  });

  it("secures an authentication failure", async () => {
    const env = makeEnv();
    const request = new Request(accessUrl, { method: "GET" });
    const res = await run(request, () => accessGet({ request, env, params: {} }), env);
    expect(res.status).toBe(401);
    expectSecured(res);
  });

  it("secures a 403 identity denial", async () => {
    stubIdentity("user-2", true, { invited: false });
    const env = makeEnv();
    const request = authedRequest(accessUrl, undefined, "good-token", "GET");
    const res = await run(request, () => accessGet({ request, env, params: {} }), env);
    expect(res.status).toBe(403);
    expectSecured(res);
  });

  it("secures a method error", async () => {
    const env = makeEnv();
    const request = new Request(accessUrl, { method: "DELETE" });
    const res = await run(request, () => accessGet({ request, env, params: {} }), env);
    expect(res.status).toBe(405);
    expectSecured(res);
  });

  it("secures allowed and refused CORS preflights without dropping CORS headers", async () => {
    const env = makeEnv({ ALLOWED_ORIGINS: "https://app.example" });
    const allowedReq = new Request(accessUrl, { method: "OPTIONS", headers: { Origin: "https://app.example" } });
    const allowed = await run(allowedReq, async () => handleOptions(env, allowedReq)!, env);
    expect(allowed.status).toBe(204);
    expect(allowed.headers.get("Access-Control-Allow-Origin")).toBe("https://app.example");
    expectSecured(allowed);

    const refusedReq = new Request(accessUrl, { method: "OPTIONS", headers: { Origin: "https://evil.example" } });
    const refused = await run(refusedReq, async () => handleOptions(env, refusedReq)!, env);
    expect(refused.status).toBe(403);
    expect(refused.headers.get("Access-Control-Allow-Origin")).toBeNull();
    expectSecured(refused);
  });

  it("turns an unhandled exception into a secured generic 500", async () => {
    const request = new Request(`${API_ORIGIN}/api/prices`, { method: "POST" });
    const res = await run(request, async () => {
      throw new Error("secret detail");
    });
    expect(res.status).toBe(500);
    const text = await res.text();
    expect(text).not.toContain("secret detail");
    expect(JSON.parse(text)).toEqual({ error: "Internal error" });
    expectSecured(res);
  });

  it("overrides weaker headers a handler set itself", async () => {
    const request = new Request(`${API_ORIGIN}/api/x`);
    const res = await run(request, async () =>
      new Response("{}", { headers: { "Content-Type": "application/json", "X-Frame-Options": "SAMEORIGIN" } }));
    expect(res.headers.get("X-Frame-Options")).toBe("DENY");
  });

  it("gives the operator HTML page the HTML policy", async () => {
    const env = makeEnv({ UPSTOX_OPS_KEY: "k".repeat(32) });
    const request = new Request(`${API_ORIGIN}/api/ops/upstox-callback?key=${"k".repeat(32)}`);
    const res = await run(request, () => opsGet({ request, env, params: {} }), env);
    expect(res.headers.get("Content-Type")).toMatch(/^text\/html/);
    expectSecured(res, HTML_CONTENT_SECURITY_POLICY);
  });

  it("leaves non-API paths and protocol upgrades untouched", async () => {
    const asset = await run(new Request(`${API_ORIGIN}/index.html`), async () => new Response("<html>"));
    expect(asset.headers.get("Content-Security-Policy")).toBeNull();
    const upgrade = new Response(null, { status: 200 });
    Object.defineProperty(upgrade, "status", { value: 101 });
    const res = await run(new Request(`${API_ORIGIN}/api/ws`), async () => upgrade);
    expect(res).toBe(upgrade);
  });

  it("rethrows exceptions outside /api so Pages handles them", async () => {
    await expect(run(new Request(`${API_ORIGIN}/other`), async () => { throw new Error("x"); }))
      .rejects.toThrow("x");
  });
});

describe("policy consistency", () => {
  it("shares its non-CSP values with public/_headers", () => {
    const file = readFileSync(new URL("../../../public/_headers", import.meta.url), "utf8");
    for (const [name, value] of Object.entries(SHARED_SECURITY_HEADERS)) {
      expect(file, name).toContain(`${name}: ${value}`);
    }
  });

  it("pins the hash of the operator page's only inline handler", async () => {
    const source = readFileSync(new URL("../ops/upstox-callback.ts", import.meta.url), "utf8");
    const handler = /onclick="([^"]+)"/.exec(source)?.[1];
    expect(handler).toBeDefined();
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(handler));
    const b64 = Buffer.from(digest).toString("base64");
    expect(OPS_COPY_HANDLER_HASH).toBe(`'sha256-${b64}'`);
    expect(source.match(/<script/g)).toBeNull();
  });
});
