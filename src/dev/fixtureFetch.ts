/**
 * DEV-only fetch guard for the visual-test harness.
 *
 * Answers every same-origin `/api/*` request from synthetic fixtures and records
 * it. Any other cross-origin request is rejected before it leaves the browser,
 * so the harness cannot reach Firebase, Firestore, market APIs or staging.
 * Installed only when `import.meta.env.DEV && isVisualTestFixtureActive()`.
 */
import { FIXTURE_EMAIL, FIXTURE_FETCHED_AT, FIXTURE_FX_RATE, buildFixtureCandles, fixtureQuotePrices } from "./fixtureSnapshot";
import { getVisualTestVariant } from "./visualTestMode";

const activePrices = () => fixtureQuotePrices(getVisualTestVariant() === "loss" ? "loss" : "base");

export interface InterceptedRequest {
  method: string;
  path: string;
  status: number;
}

const intercepted: InterceptedRequest[] = [];
const blockedExternal: string[] = [];
let installed = false;

export const getInterceptedRequests = (): readonly InterceptedRequest[] => intercepted;
export const getBlockedExternalRequests = (): readonly string[] => blockedExternal;

const json = (status: number, body: unknown): Response =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

const provenance = (warning: string) => ({
  provider: "cache" as const,
  dataMode: "unknown" as const,
  fetchedAt: FIXTURE_FETCHED_AT,
  exchangeTimestamp: null,
  cached: true,
  cacheAgeMs: 0,
  stale: false,
  unavailable: [] as string[],
  warnings: [warning],
});

const WARNING = "SYNTHETIC visual-test fixture data";

const quotesResponse = (body: string | undefined) => {
  let requested: Array<{ market: string; ticker: string }> = [];
  try {
    const parsed = JSON.parse(body ?? "{}") as { instruments?: Array<{ market: string; ticker: string }> };
    requested = parsed.instruments ?? [];
  } catch {
    requested = [];
  }
  const quotes: Record<string, unknown> = {};
  const missing: string[] = [];
  for (const { market, ticker } of requested) {
    const key = `${market}:${ticker}`;
    const f = activePrices()[key];
    if (!f) {
      missing.push(key);
      continue;
    }
    const change = f.price - f.previousClose;
    quotes[key] = {
      ...provenance(WARNING),
      quote: {
        symbol: ticker,
        market,
        price: f.price,
        change,
        changePercent: (change / f.previousClose) * 100,
        previousClose: f.previousClose,
        dayHigh: Math.max(f.price, f.previousClose) * 1.005,
        dayLow: Math.min(f.price, f.previousClose) * 0.995,
        weekHigh52: f.price * 1.25,
        weekLow52: f.price * 0.72,
        volume: 250000,
        currency: f.currency,
        exchange: f.exchange,
        name: f.name,
      },
    };
  }
  return { quotes, fetchedAt: FIXTURE_FETCHED_AT, providerCounts: { cache: Object.keys(quotes).length }, missing, notes: [WARNING] };
};

const candlesResponse = (url: URL) => {
  const symbol = url.searchParams.get("symbol") ?? "SYNUNKNOWN";
  const range = url.searchParams.get("range") ?? "1mo";
  const prices = activePrices();
  const base = prices[`NSE:${symbol}`]?.price ?? prices[`US:${symbol}`]?.price ?? 100;
  return {
    ...provenance(WARNING),
    symbol,
    resolution: "1d",
    range,
    candles: buildFixtureCandles(60, base),
  };
};

/** Synthetic, dev-only AI response. Never calls /api/ai; the fixture answers locally. */
const AI_ANALYSIS = [
  "**Concentration.** The largest holding carries a disproportionate share of portfolio value; trimming toward a 15% single-name cap would reduce drawdown exposure.",
  "**Return profile.** Overall position is at a loss versus cost basis. Recovery depends on the price path of the two largest positions.",
  "**Diversification.** Sector spread is reasonable, but two sectors account for most of the exposure.",
].join("\n\n");

const aiResponse = (body: string | undefined): { response: string } => {
  let type = "analysis";
  try {
    const parsed = body ? (JSON.parse(body) as { type?: string }) : {};
    if (parsed.type === "chat") type = "chat";
  } catch {
    // Malformed body: fall back to the analysis fixture.
  }
  if (type === "chat") {
    return { response: "Synthetic fixture reply: the largest holding drives most of the portfolio's movement. Review its weight against your sizing rule." };
  }
  return { response: AI_ANALYSIS };
};

const route = async (method: string, url: URL, init?: RequestInit): Promise<Response> => {
  const path = url.pathname;
  if (path === "/api/access") return json(200, { ok: true, email: FIXTURE_EMAIL });
  if (path === "/api/quotes" && method === "POST") return json(200, quotesResponse(typeof init?.body === "string" ? init.body : undefined));
  if (path === "/api/fx") {
    return json(200, { base: "USD", quote: "INR", rate: FIXTURE_FX_RATE, asOf: FIXTURE_FETCHED_AT, stale: false, provider: "cache", fetchedAt: FIXTURE_FETCHED_AT });
  }
  if (path === "/api/candles") return json(200, candlesResponse(url));
  if (path === "/api/brokers/providers") {
    return json(200, { providers: [], storeReady: true, setupIssues: [], callbackOrigin: null });
  }
  if (path === "/api/news") return json(200, { items: [] });
  if (path === "/api/index-history") {
    const { searchParams } = url;
    return json(200, {
      index: searchParams.get("index"), name: "Synthetic index", currency: "INR",
      from: searchParams.get("from"), to: searchParams.get("to"),
      sessions: [], cached: true, stale: false, fetchedAt: FIXTURE_FETCHED_AT,
    });
  }
  if (path === "/api/brokers/connections") return json(200, { connections: [], storeReady: true, setupIssues: [] });
  if (path === "/api/assistant/chat") return json(503, { error: "Assistant is disabled in the visual-test fixture." });
  if (path === "/api/ai" && method === "POST") {
    const state = new URLSearchParams(window.location.search).get("aiState");
    if (state === "loading") await new Promise(resolve => window.setTimeout(resolve, 2500));
    if (state === "error") return json(503, { error: "Synthetic AI service unavailable." });
    return json(200, aiResponse(typeof init?.body === "string" ? init.body : undefined));
  }
  return json(404, { error: "Not mocked by the visual-test fixture." });
};

/** Replaces `window.fetch` once. Safe to call repeatedly. */
export const installFixtureFetch = (): void => {
  if (installed || typeof window === "undefined") return;
  installed = true;
  const realFetch = window.fetch.bind(window);
  const origin = window.location.origin;

  window.fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const raw = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    const url = new URL(raw, origin);
    const method = (init?.method ?? (typeof input === "object" && "method" in input ? input.method : "GET")).toUpperCase();

    if (url.origin !== origin) {
      blockedExternal.push(`${method} ${url.origin}${url.pathname}`);
      throw new TypeError("Blocked by visual-test fixture: external request");
    }
    if (!url.pathname.startsWith("/api/")) return realFetch(input, init);

    const response = await route(method, url, init);
    intercepted.push({ method, path: url.pathname, status: response.status });
    return response;
  };
};

export const FIXTURE_AUTH_EMAIL = FIXTURE_EMAIL;
