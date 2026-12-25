import { afterEach, describe, expect, it, vi } from "vitest";
import { fixturePortfolioStore, getFixtureWriteLog } from "./fixtureDataStore";
import { FIXTURE_USER_ID, FIXTURE_STOCKS } from "./fixtureSnapshot";
import { installFixtureFetch, getBlockedExternalRequests, getInterceptedRequests } from "./fixtureFetch";
import { isVisualTestFixtureActive } from "./visualTestMode";

afterEach(() => {
  vi.unstubAllEnvs();
  window.history.replaceState({}, "", "/");
});

describe("visual-test activation", () => {
  it("is inert without the query flag", () => {
    window.history.replaceState({}, "", "/");
    expect(isVisualTestFixtureActive()).toBe(false);
  });

  it("requires the explicit fixture flag in DEV", () => {
    window.history.replaceState({}, "", "/?visualTest=fixture");
    expect(isVisualTestFixtureActive()).toBe(true);
  });

  it("is off when not running as DEV, even with the flag", () => {
    vi.stubEnv("DEV", false);
    window.history.replaceState({}, "", "/?visualTest=fixture");
    expect(isVisualTestFixtureActive()).toBe(false);
  });
});

describe("fixture portfolio store", () => {
  it("returns a synthetic snapshot for the fixture user", async () => {
    const result = await fixturePortfolioStore.loadSnapshot(FIXTURE_USER_ID);
    expect(result.status).toBe("ok");
    if (result.status !== "ok") return;
    expect(result.snapshot?.stocks).toHaveLength(FIXTURE_STOCKS.length);
    expect(result.snapshot?.stocks.every((s) => s.ticker.startsWith("SYN"))).toBe(true);
  });

  it("writes are no-ops that are recorded only in memory", async () => {
    const before = getFixtureWriteLog().length;
    const err = await fixturePortfolioStore.saveSnapshot(FIXTURE_USER_ID, { stocks: [], trades: [], watchlist: [], alerts: [], fnoTrades: [] });
    expect(err).toBeNull();
    expect(getFixtureWriteLog().length).toBe(before + 1);
  });

  it("never reads another user's data", async () => {
    const result = await fixturePortfolioStore.loadSnapshot("some-other-user");
    expect(result).toEqual({ status: "ok", snapshot: null });
  });
});

describe("fixture fetch guard", () => {
  it("blocks cross-origin requests and records them", async () => {
    installFixtureFetch();
    await expect(fetch("https://identitytoolkit.googleapis.com/v1/accounts:lookup")).rejects.toThrow(/Blocked/);
    expect(getBlockedExternalRequests().some((r) => r.includes("identitytoolkit"))).toBe(true);
  });

  it("answers /api/access locally without a network call", async () => {
    installFixtureFetch();
    const res = await fetch("/api/access");
    expect(res.status).toBe(200);
    expect(getInterceptedRequests().some((r) => r.path === "/api/access")).toBe(true);
  });

  it("returns fixture quotes keyed market:ticker for /api/quotes", async () => {
    installFixtureFetch();
    const res = await fetch("/api/quotes", {
      method: "POST",
      body: JSON.stringify({ instruments: [{ market: "NSE", ticker: "SYNZEN" }] }),
    });
    const body = (await res.json()) as { quotes: Record<string, { quote: { price: number } | null }> };
    expect(body.quotes["NSE:SYNZEN"]?.quote?.price).toBeGreaterThan(0);
  });
});

describe("production exclusion", () => {
  it("guards the dev seam and token stub with import.meta.env.DEV", async () => {
    const fs = await import("node:fs/promises");
    const dataIndex = await fs.readFile("src/lib/data/index.ts", "utf8");
    const token = await fs.readFile("src/lib/auth/token.ts", "utf8");
    const app = await fs.readFile("src/App.tsx", "utf8");
    // No static import of the harness from shared modules: it must be dynamic and DEV-gated.
    expect(dataIndex).not.toMatch(/^import .*\.\.\/\.\.\/dev\//m);
    expect(token).not.toMatch(/^import .*@\/dev\//m);
    expect(dataIndex).toMatch(/if \(import\.meta\.env\.DEV\) \{[\s\S]*?await import\("\.\.\/\.\.\/dev\/visualTestMode"\)/);
    expect(token).toMatch(/if \(import\.meta\.env\.DEV\) \{[\s\S]*?await import\("@\/dev\/visualTestMode"\)/);
    expect(app).toMatch(/import\.meta\.env\.DEV\s*\n?\s*\? lazy\(\(\) => import\("\.\/dev\/visualTestAuthBoundary"\)\)/);
  });
});
