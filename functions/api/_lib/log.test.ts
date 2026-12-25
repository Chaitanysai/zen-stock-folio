import { describe, expect, it, vi } from "vitest";
import { logEvent } from "./log";

describe("logEvent redaction (S06)", () => {
  it("drops sensitive keys and scrubs bearer tokens, keys, and query secrets from Error messages", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      logEvent("error", {
        event: "upstream_failed",
        authorization: "Bearer secret-header",
        apiKey: "should-drop",
        err: new Error(
          "GET https://api.example.test?token=tok123&api_key=key456 failed with Bearer abc.def.ghi and gsk_1234567890abcdef1234",
        ),
      });
      expect(spy).toHaveBeenCalledTimes(1);
      const line = String(spy.mock.calls[0][0]);
      expect(line).not.toContain("secret-header");
      expect(line).not.toContain("should-drop");
      expect(line).not.toContain("tok123");
      expect(line).not.toContain("key456");
      expect(line).not.toContain("abc.def.ghi");
      expect(line).not.toContain("gsk_1234567890abcdef1234");
      expect(line).toContain("[REDACTED]");
    } finally {
      spy.mockRestore();
    }
  });
});

it("P102 removes nested and inline credentials before writing while preserving diagnostics", () => {
  const spy = vi.spyOn(console, "warn").mockImplementation(() => {});
  try {
    logEvent("warn", { event: "headers", detail: "Cookie: sid=syntheticHidden; session=moreHidden\nretry",
      nested: { "Bearer syntheticHidden": "client-secret=\"syntheticHidden two\"" } });
    expect(spy.mock.calls[0][0]).not.toMatch(/syntheticHidden|moreHidden| two/);
    expect(spy.mock.calls[0][0]).toContain("retry");
    for (const key of ["CLIENT-SECRET", "ApiKey", "api-SECRET", "AcCeSs-ToKeN", "Refresh-Token", "ID_TOKEN", "client_secret", "clientSecret", "api_secret", "apiSecret", "accessToken", "access_token", "refresh_token", "refreshToken", "authorization", "api-key", "password", "cookie"]) {
      logEvent("warn", { event: "retry", nested: [{ [key]: "syntheticHidden", note: key + "='syntheticHidden two'" }],
        err: new Error('timeout ?' + key + '=syntheticHidden&attempt=2 {"' + key + '": "syntheticHidden two"} ' + key + ': syntheticHidden'),
        status: 408, detail: "Authorization: Bearer syntheticHidden" });
      const line = String(spy.mock.calls.at(-1)?.[0]);
      expect(line).not.toMatch(/syntheticHidden| two/);
      expect(line).toContain("timeout");
      expect(line).toContain("attempt=2");
      expect(JSON.parse(line)).toMatchObject({ event: "retry", status: 408 });
    }
  } finally { spy.mockRestore(); }
});
