import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { clearIdentityCache, requireIdentity, requireVerifiedIdentity, resetVerifyFetch, setVerifyFetch } from "./auth";
import { API_ORIGIN, authedRequest, makeEnv, restoreIdentity, stubIdentity } from "./testHelpers";

describe("auth boundary (Identity Toolkit lookup)", () => {
  afterEach(() => restoreIdentity());

  it("passes the caller's own token through for downstream REST calls and never drops it", async () => {
    stubIdentity("user-42", true);
    const result = await requireIdentity(makeEnv(), authedRequest(`${API_ORIGIN}/api/anything`, {}, "token-42"));
    expect(result.ok && result.identity.uid).toBe("user-42");
    expect(result.ok && result.identity.token).toBe("token-42");
    expect(result.ok && result.identity.email).toBe("user-42@example.test");
  });
});

describe("invitation gate", () => {
  beforeEach(() => clearIdentityCache());
  afterEach(() => {
    restoreIdentity();
    resetVerifyFetch();
  });

  const request = (token = "invite-token") => authedRequest(`${API_ORIGIN}/api/any`, {}, token);

  it("admits a verified identity with an active invitation", async () => {
    stubIdentity("user-1", true, { email: "Invitee@Example.com", invited: true });
    const result = await requireVerifiedIdentity(makeEnv(), request());
    expect(result.ok).toBe(true);
  });

  it("denies a verified identity without an invitation", async () => {
    stubIdentity("user-2", true, { invited: false });
    const result = await requireVerifiedIdentity(makeEnv(), request());
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.response.status).toBe(403);
      const body = (await result.response.json()) as { error: string; code?: string };
      expect(body.error).toBe("Invitation required");
      expect(body.code).toBe("invitation_required");
    }
  });

  it("denies an inactive invitation document", async () => {
    stubIdentity("user-3", true, { invited: "inactive" });
    const result = await requireVerifiedIdentity(makeEnv(), request());
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.response.status).toBe(403);
  });

  it("denies an active invitation whose stored email does not match the caller", async () => {
    stubIdentity("user-4", true, { email: "a@example.com" });
    setVerifyFetch((async (input: RequestInfo | URL) => {
      if (String(input).includes("/documents/invites/")) {
        return new Response(JSON.stringify({ fields: { active: { booleanValue: true }, email: { stringValue: "other@example.com" } } }), { status: 200 });
      }
      return new Response(JSON.stringify({ users: [{ localId: "user-4", email: "a@example.com", emailVerified: true }] }), { status: 200 });
    }) as unknown as typeof fetch);
    const result = await requireVerifiedIdentity(makeEnv(), request());
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.response.status).toBe(403);
  });

  it("denies an identity with no email without querying Firestore", async () => {
    let inviteCalls = 0;
    setVerifyFetch((async (input: RequestInfo | URL) => {
      if (String(input).includes("/documents/invites/")) inviteCalls += 1;
      return new Response(JSON.stringify({ users: [{ localId: "user-5", emailVerified: true }] }), { status: 200 });
    }) as unknown as typeof fetch);
    const result = await requireVerifiedIdentity(makeEnv(), request());
    expect(result.ok).toBe(false);
    expect(inviteCalls).toBe(0);
    if (!result.ok) expect(result.response.status).toBe(403);
  });

  it("queries the caller's own normalized invite document with their token", async () => {
    const calls: Array<{ url: string; auth: string | null }> = [];
    setVerifyFetch((async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      calls.push({ url, auth: new Headers(init?.headers).get("Authorization") });
      if (url.includes("/documents/invites/")) {
        return new Response(JSON.stringify({ fields: { active: { booleanValue: true } } }), { status: 200 });
      }
      return new Response(JSON.stringify({ users: [{ localId: "user-6", email: "MixedCase@Example.com", emailVerified: true }] }), { status: 200 });
    }) as unknown as typeof fetch);
    const result = await requireVerifiedIdentity(makeEnv(), request("caller-token"));
    expect(result.ok).toBe(true);
    const inviteCall = calls.find((c) => c.url.includes("/documents/invites/"));
    expect(inviteCall?.url).toContain("/projects/demo-zenfolio/databases/(default)/documents/invites/mixedcase%40example.com");
    expect(inviteCall?.auth).toBe("Bearer caller-token");
  });

  it("fails closed as 503 when Firestore is unavailable", async () => {
    stubIdentity("user-7", true, { invited: "unavailable" });
    const result = await requireVerifiedIdentity(makeEnv(), request());
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.response.status).toBe(503);
  });

  it("fails closed as 503 when the project id is missing", async () => {
    stubIdentity("user-8", true, { invited: true });
    const result = await requireVerifiedIdentity(makeEnv({ FIREBASE_PROJECT_ID: undefined }), request());
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.response.status).toBe(503);
  });

  it("checks the invitation again on every request so revocation is prompt", async () => {
    let inviteActive = true;
    setVerifyFetch((async (input: RequestInfo | URL) => {
      if (String(input).includes("/documents/invites/")) {
        return inviteActive
          ? new Response(JSON.stringify({ fields: { active: { booleanValue: true } } }), { status: 200 })
          : new Response("{}", { status: 404 });
      }
      return new Response(JSON.stringify({ users: [{ localId: "user-9", email: "u9@example.test", emailVerified: true }] }), { status: 200 });
    }) as unknown as typeof fetch);
    expect((await requireVerifiedIdentity(makeEnv(), request("tok-9"))).ok).toBe(true);
    inviteActive = false;
    const revoked = await requireVerifiedIdentity(makeEnv(), request("tok-9"));
    expect(revoked.ok).toBe(false);
    if (!revoked.ok) expect(revoked.response.status).toBe(403);
  });
});
