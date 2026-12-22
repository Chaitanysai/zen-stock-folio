// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { onRequestGet } from "./access";
import { API_ORIGIN, authedRequest, makeEnv, restoreIdentity, stubIdentity } from "./_lib/testHelpers";
import { clearRateLimits } from "./_lib/ratelimit";

const URL = `${API_ORIGIN}/api/access`;

const get = (token = "good-token") =>
  onRequestGet({ request: authedRequest(URL, undefined, token, "GET"), env: makeEnv(), params: {} });

beforeEach(() => stubIdentity("user-1"));
afterEach(() => {
  restoreIdentity();
  clearRateLimits();
});

describe("GET /api/access", () => {
  it("admits a verified, invited caller", async () => {
    const res = await get();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
  });

  it("requires authentication", async () => {
    const res = await onRequestGet({
      request: new Request(URL, { method: "GET" }),
      env: makeEnv(),
      params: {},
    });
    expect(res.status).toBe(401);
  });

  it("rejects an unverified identity", async () => {
    stubIdentity("user-1", false);
    const res = await get();
    expect(res.status).toBe(403);
  });

  it("rejects a verified identity that is not invited", async () => {
    stubIdentity("user-1", true, { invited: false });
    const res = await get();
    expect(res.status).toBe(403);
    expect(await res.json()).toMatchObject({ error: "Invitation required", code: "invitation_required" });
  });

  it("fails closed when the invitation lookup is unavailable", async () => {
    stubIdentity("user-1", true, { invited: "unavailable" });
    const res = await get();
    expect(res.status).toBe(503);
  });
});
