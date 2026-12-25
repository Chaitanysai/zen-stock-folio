import { describe, expect, it } from "vitest";
// Cross-boundary import on purpose: this test's whole job is to compare the
// client registry against the server one, so it must read the server module.
// `functions/` has no browser-only imports, and vitest already includes it.
import {
  INDEX_IDS,
  INDEX_REGISTRY,
  resolveIndex,
} from "../../../functions/api/_lib/indexRegistry";
import {
  DEFAULT_INDEX_ID,
  INDEX_DISPLAY,
  INDEX_DISPLAY_IDS,
  resolveIndexDisplay,
} from "./indexRegistry";

/* ── 7.1 the two registries cannot drift ────────────────────────────────── */

describe("client index registry matches the server registry", () => {
  it("registers exactly the same ids, in the same order", () => {
    expect(INDEX_DISPLAY_IDS).toEqual(INDEX_IDS);
    expect(INDEX_DISPLAY_IDS).toEqual(["NIFTY50", "SENSEX", "SP500", "NASDAQ"]);
  });

  it("agrees on the currency of every index", () => {
    for (const server of INDEX_REGISTRY) {
      const client = resolveIndexDisplay(server.id);
      expect(client, `client registry is missing ${server.id}`).not.toBeNull();
      expect(client?.currency).toBe(server.currency);
    }
  });

  it("agrees on the display name and calendar of every index", () => {
    for (const server of INDEX_REGISTRY) {
      const client = resolveIndexDisplay(server.id);
      expect(client?.name).toBe(server.name);
      // The exchange keys are the same union on both sides, so this is a
      // genuine equality check rather than a string coincidence.
      expect(client?.exchange).toBe(server.exchange);
    }
  });

  it("agrees on the formatting locale of every index", () => {
    for (const server of INDEX_REGISTRY) {
      expect(resolveIndexDisplay(server.id)?.locale).toBe(server.locale);
    }
  });

  it("has no client-only entry the server would reject", () => {
    for (const entry of INDEX_DISPLAY) {
      expect(resolveIndex(entry.id), `server registry is missing ${entry.id}`).not.toBeNull();
    }
    expect(INDEX_DISPLAY).toHaveLength(INDEX_REGISTRY.length);
  });

  it("carries a locale consistent with the currency", () => {
    // Guards against a copy-paste that gives a USD index Indian grouping.
    for (const entry of INDEX_DISPLAY) {
      expect(entry.locale.startsWith(entry.currency === "INR" ? "en-IN" : "en-US")).toBe(true);
    }
  });
});

/* ── default selection ──────────────────────────────────────────────────── */

describe("default index selection", () => {
  it("names a registered index", () => {
    expect(resolveIndexDisplay(DEFAULT_INDEX_ID)).not.toBeNull();
    expect(DEFAULT_INDEX_ID).toBe("NIFTY50");
  });
});

/* ── unknown ids ────────────────────────────────────────────────────────── */

describe("unknown index ids", () => {
  it("resolve to nothing on both sides", () => {
    for (const id of ["", "nifty50", "DOW", "^NSEI", "NIFTY 50"]) {
      expect(resolveIndexDisplay(id)).toBeNull();
      expect(resolveIndex(id)).toBeNull();
    }
    expect(resolveIndexDisplay(null)).toBeNull();
    expect(resolveIndexDisplay(undefined)).toBeNull();
  });
});
