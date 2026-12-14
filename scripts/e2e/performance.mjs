/**
 * Phase 10 performance harness (local, read-only against application source).
 *
 * Two independent measurements, both deterministic:
 *
 *  --runtime   Builds a production bundle with fixture overrides (auth +
 *              portfolio), serves it with `vite preview`, and records load,
 *              route-transition, theme-switch, interaction and table metrics
 *              plus Chromium Performance-domain counters. This is the number
 *              that matters: minified React production build, real chunks.
 *
 *  --renders   Serves the same fixtures through the dev server (React dev
 *              build) with a minimal __REACT_DEVTOOLS_GLOBAL_HOOK__ injected
 *              before the page loads, and counts committed React roots per
 *              interaction. React only wires that hook in development builds,
 *              which is why render counting needs its own mode.
 *
 *  --bundle    Runs a third build that pins each heavy library into its own
 *              chunk, so the dashboard chunk can be attributed to libraries
 *              ("chunk weight attribution", not per-module byte counts).
 *
 * Nothing here touches application source, Firebase config or the network
 * beyond 127.0.0.1 and canned /api fixtures.
 *
 * Usage:
 *   node scripts/e2e/performance.mjs --runtime --label before
 *   node scripts/e2e/performance.mjs --renders --label before
 *   node scripts/e2e/performance.mjs --bundle  --label before
 *
 * Results: ledger-qa.local/p10-<mode>-<label>.json (+ screenshots for runtime).
 */

import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { gzipSync } from "node:zlib";
import { chromium } from "playwright";
import { build, createServer, preview } from "vite";
import react from "@vitejs/plugin-react-swc";

const argv = process.argv.slice(2);
const flag = (name, fallback = null) => {
  const hit = argv.find((a) => a.startsWith(`${name}=`));
  if (hit) return hit.slice(name.length + 1);
  const index = argv.indexOf(name);
  return index >= 0 && argv[index + 1] && !argv[index + 1].startsWith("--") ? argv[index + 1] : fallback;
};
const label = flag("--label", "run");
const mode = argv.includes("--renders") ? "renders" : argv.includes("--bundle") ? "bundle" : "runtime";
const outDir = `dist-perf-${mode}-${label}`;
const qaDir = resolve("ledger-qa.local", `p10-${mode}-${label}`);
const port = mode === "renders" ? 5291 : 5292;

// A buildable config is required; the Firebase guard still runs and still
// rejects a blank config. These are non-secret placeholders for a local
// measurement build only — no .env file is created and no deploy uses them.
process.env.VITE_FIREBASE_API_KEY ||= "perf-harness-placeholder-key";
process.env.VITE_FIREBASE_PROJECT_ID ||= "perf-harness-placeholder-project";
process.env.VITE_FIREBASE_APP_ID ||= "1:000000000000:web:0000000000000000000000";

// ── Fixture portfolio ────────────────────────────────────────────────────────
const base = {
  quantity: 1000, entryPrice: 1420, cmp: 1530, market: "NSE", currency: "INR",
  status: "Active", entryDate: "01-Oct-2026", sector: "Renewable energy",
  stockName: "Sample Industries Limited",
};
const rows = [];
for (let i = 0; i < 18; i += 1) {
  rows.push({
    ...base,
    ticker: `ZEN${i}`,
    stockName: `Zenfolio Holding ${i} and Engineering Services Limited`,
    quantity: 400 + i * 137,
    entryPrice: 880 + i * 61,
    cmp: 940 + i * 57,
    sector: ["Renewable energy", "Financial services", "Healthcare", "Information technology"][i % 4],
    entryDate: `${String(2 + (i % 9)).padStart(2, "0")}-Oct-2026`,
  });
}
rows.push(
  { ...base, ticker: "AURORA", stockName: "Aurora Infrastructure and Engineering Limited", quantity: 12500, entryPrice: 1480, cmp: 1530 },
  { ...base, ticker: "WEST", stockName: "West Systems", market: "US", currency: "USD", quantity: 2, entryPrice: 180, cmp: 196 },
  { ...base, ticker: "VALE", stockName: "Vale Industries", status: "Sold Loss", quantity: 700, entryPrice: 1180, cmp: 1180, exitPrice: 1100, exitDate: "21-Nov-2026" },
  { ...base, ticker: "RIVER", stockName: "River Capital", status: "Sold Profit", quantity: 500, entryPrice: 1800, cmp: 1800, exitPrice: 2520, exitDate: "25-Nov-2026" },
  { ...base, ticker: "ARCH", stockName: "Arch Systems", status: "Sold Profit", quantity: 42, entryPrice: 1400, cmp: 1400, exitPrice: 1600, exitDate: "14-Oct-2026" },
  { ...base, ticker: "NORTH", stockName: "North Labs", quantity: 1120, entryPrice: 990, cmp: 1052, sector: "Healthcare" },
  { ...base, ticker: "MERIDIAN", stockName: "Meridian Finance", quantity: 4800, entryPrice: 640, cmp: 671, sector: "Financial services" },
);
const watchlist = Array.from({ length: 6 }, (_, i) => ({
  stockName: `Watch Symbol ${i}`, sector: "Healthcare", cmp: 500 + i * 40,
  entryZoneLow: 480 + i * 40, entryZoneHigh: 520 + i * 40,
  stopLoss: 440 + i * 40, target1: 560 + i * 40, target2: 600 + i * 40, target3: 640 + i * 40,
  rsi: 54, sma50: 505, ema10: 512, ema21: 498,
}));
const alerts = [
  { id: "a1", ticker: "ZEN1", type: "target_hit", direction: "above", targetPrice: 1000, createdAt: "2026-12-01T05:00:00Z", triggered: false },
  { id: "a2", ticker: "AURORA", type: "entry_zone", direction: "below", targetPrice: 1400, createdAt: "2026-12-02T05:00:00Z", triggered: false },
];
const trades = Array.from({ length: 8 }, (_, i) => ({
  ticker: `ZEN${i}`,
  entryPrice: 900 + i * 30,
  livePrice: 940 + i * 30,
  target1: 1000 + i * 30,
  target2: 1050 + i * 30,
  target3: 1100 + i * 30,
  stopLoss: 840 + i * 30,
  trailingStopLoss: 860 + i * 30,
}));
const fnoTrades = [
  { id: "f1", symbol: "NIFTY", instrumentType: "CE", strike: 24500, expiry: "26-Dec-2026", lotSize: 75, lots: 1, entryPrice: 120, entryDate: "01-Dec-2026", status: "Open", ltp: 148, dayChange: 6, iv: 12.4, delta: 0.42 },
  { id: "f2", symbol: "BANKNIFTY", instrumentType: "FUT", expiry: "26-Dec-2026", lotSize: 15, lots: 1, entryPrice: 51200, entryDate: "01-Dec-2026", status: "Open", ltp: 50980, dayChange: -84 },
];

const authFixture = `
  export const AuthProvider = ({ children }) => children;
  const user = { id: "perf", email: "perf@example.invalid", displayName: "Perf" };
  export function useAuth() {
    const signedOut = location.search.includes("signedout");
    return {
      user: signedOut ? null : user,
      isAuthenticated: !signedOut,
      isConfigured: true,
      isLoading: false,
      loading: false,
      signOut: async () => {},
      signIn: async () => null,
      signUp: async () => null,
      resetPassword: async () => null,
      updateDisplayName: async () => null,
    };
  }`;

const syncFixture = `
  const snapshot = ${JSON.stringify({ stocks: rows, trades, watchlist, alerts, fnoTrades, executions: [] })};
  const sync = {
    load: async () => ({ status: "ready", snapshot: { ...snapshot, stocks: snapshot.stocks.map((s) => ({ ...s })) } }),
    save: async () => null,
  };
  export const usePortfolioSync = () => sync;
  export const displayNameKeyFor = () => "perf-display-name";
  export const loadDisplayNameFromServer = async () => "Perf";
  export const saveDisplayNameToServer = async () => null;
  export const clearLocalPortfolioCache = () => {};
  export const LEGACY_STORAGE_KEY = "perf";
  export const GUEST_STORAGE_KEY = "perf:guest";
  export const userStorageKey = () => "perf";
  export const storageKeyFor = () => "perf";
  export const DISPLAY_NAME_PREFIX = "perf";
  export const saveToLocal = () => {};
  export const loadFromLocal = () => null;
  export const loadFromServer = async () => ({ status: "ready", snapshot });
  export const saveToServer = async () => null;
  export const CLOUD_UNAVAILABLE_MESSAGE = "offline";
  export default {};`;

function fixturePlugin() {
  return {
    name: "perf-fixtures",
    enforce: "pre",
    load(id) {
      if (id.endsWith("/contexts/AuthContext.tsx")) return authFixture;
      if (id.endsWith("/hooks/usePortfolioSync.ts")) return syncFixture;
      return null;
    },
  };
}

const viteBase = {
  resolve: { alias: { "@": resolve("src") } },
  plugins: [fixturePlugin(), react()],
  server: { host: "127.0.0.1", port, strictPort: true, hmr: false },
  preview: { host: "127.0.0.1", port, strictPort: true },
  logLevel: "warn",
};

// ── Canned API fixtures ──────────────────────────────────────────────────────
const nowIso = () => new Date().toISOString();
const provenance = () => ({
  provider: "yahoo", dataMode: "delayed", fetchedAt: nowIso(),
  exchangeTimestamp: nowIso(), cached: false, cacheAgeMs: 0, stale: false,
  unavailable: [], warnings: [],
});
const quoteFor = (instrument, index) => {
  const price = 900 + index * 37;
  return {
    ...provenance(),
    quote: {
      symbol: instrument.ticker, market: instrument.market, price,
      change: 12.4, changePercent: 1.37, previousClose: price - 12.4,
      dayHigh: price + 20, dayLow: price - 18, weekHigh52: price * 1.3,
      weekLow52: price * 0.7, volume: 120000, currency: instrument.market === "US" ? "USD" : "INR",
      exchange: instrument.market === "US" ? "NYSE" : "NSE", name: `${instrument.ticker} Ltd`,
    },
  };
};
const candles = (symbol) => {
  const out = [];
  const start = Math.floor(Date.now() / 1000) - 30 * 86400;
  let last = 940;
  for (let i = 0; i < 30; i += 1) {
    const open = last;
    const close = open + (i % 3 === 0 ? -6 : 9) + (i % 5) * 2;
    out.push({ time: start + i * 86400, open, high: Math.max(open, close) + 7, low: Math.min(open, close) - 7, close, volume: 90000 + i * 1000 });
    last = close;
  }
  return { ...provenance(), symbol, resolution: "1d", range: "1mo", candles: out };
};
const fulfils = [
  ["/api/quotes", async (route) => {
    const body = JSON.parse(route.request().postData() || "{}");
    const quotes = {};
    (body.instruments ?? []).forEach((instrument, index) => {
      quotes[`${instrument.market}:${instrument.ticker}`] = quoteFor(instrument, index);
    });
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ quotes, fetchedAt: nowIso(), providerCounts: { yahoo: Object.keys(quotes).length }, missing: [], notes: [] }) });
  }],
  ["/api/candles", async (route) => {
    const url = new URL(route.request().url());
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(candles(url.searchParams.get("symbol") ?? "ZEN0")) });
  }],
  ["/api/market", async (route) => {
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({
      indices: [{ label: "NIFTY 50", providerSymbol: "^NSEI", price: 24500.5, change: 120.4, changePercent: 0.49, previousClose: 24380.1, exchangeTimestamp: nowIso() },
        { label: "SENSEX", providerSymbol: "^BSESN", price: 81200.2, change: -90.1, changePercent: -0.11, previousClose: 81290.3, exchangeTimestamp: nowIso() }],
      provider: "yahoo", dataMode: "delayed", fetchedAt: nowIso(), cached: false, stale: false, warnings: [],
    }) });
  }],
  ["/api/fx", async (route) => {
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ base: "USD", quote: "INR", rate: 84.21, asOf: nowIso(), stale: false, provider: "yahoo", fetchedAt: nowIso() }) });
  }],
  ["/api/health", async (route) => {
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ generatedAt: nowIso(), integrations: [], summary: "connected" }) });
  }],
  ["/api/search", async (route) => {
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ query: "", hits: [], provider: "yahoo", fetchedAt: nowIso(), notes: [] }) });
  }],
  ["/api/assistant", async (route) => {
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ messages: [], hydration: { degraded: false } }) });
  }],
  ["/api/", async (route) => {
    await route.fulfill({ status: 200, contentType: "application/json", body: "{}" });
  }],
];

async function preparePage(browser, theme = "light") {
  const context = await browser.newContext({ colorScheme: theme, viewport: { width: 1440, height: 900 }, serviceWorkers: "block" });
  const page = await context.newPage();
  page.setDefaultTimeout(30000);
  for (const [needle, handler] of fulfils) {
    await page.route(`**${needle}*`, (route) => handler(route).catch(() => route.fulfill({ status: 200, body: "{}" })));
  }
  // Everything that is not the local preview or a canned API reply is blocked,
  // so Google Fonts and any real provider call cannot skew a run.
  await page.route("**/*", (route) => {
    const url = new URL(route.request().url());
    if (url.hostname === "127.0.0.1") return route.continue();
    return route.abort();
  });
  page.on("pageerror", (error) => {
    page.__errors = (page.__errors ?? 0) + 1;
    console.log("PAGEERROR", error.message.slice(0, 160));
  });
  return { context, page };
}

/** Metrics from the Chromium Performance domain, as a flat object. */
async function perfMetrics(cdp) {
  const { metrics } = await cdp.send("Performance.getMetrics");
  return Object.fromEntries(metrics.map((m) => [m.name, m.value]));
}
const delta = (a, b) => {
  const out = {};
  for (const key of ["TaskDuration", "LayoutCount", "RecalcStyleCount", "ScriptDuration", "LayoutDuration", "RecalcStyleDuration"]) {
    out[key] = Number(((b[key] ?? 0) - (a[key] ?? 0)).toFixed(4));
  }
  return out;
};

const INSTRUMENT = () => {
  window.__p10 = { longTasks: [], lcp: null, fcp: null, shifts: 0 };
  try {
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) window.__p10.longTasks.push({ start: entry.startTime, duration: entry.duration });
    }).observe({ entryTypes: ["longtask"] });
  } catch { /* longtask unsupported */ }
  try {
    new PerformanceObserver((list) => {
      const last = list.getEntries().at(-1);
      if (last) window.__p10.lcp = { start: last.startTime, size: last.size };
    }).observe({ type: "largest-contentful-paint", buffered: true });
  } catch { /* lcp unsupported */ }
  try {
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) if (!entry.hadRecentInput) window.__p10.shifts += entry.value;
    }).observe({ type: "layout-shift", buffered: true });
  } catch { /* cls unsupported */ }
  try {
    new PerformanceObserver((list) => {
      const first = list.getEntries().find((e) => e.name === "first-contentful-paint");
      if (first) window.__p10.fcp = first.startTime;
    }).observe({ type: "paint", buffered: true });
  } catch { /* paint unsupported */ }
};

/** Rail labels, as rendered by NAV_ITEMS (they are not the section ids). */
const RAIL_LABEL = {
  overview: "Overview", holdings: "Portfolio", trades: "Trades", history: "History", journal: "Journal",
  charts: "Charts", sector: "Sectors", analytics: "Analytics", watchlist: "Watchlist", news: "News",
  ai: "AI Insights", alerts: "Alerts", export: "Export", brokers: "Brokers",
};

const settle = (page) => page.evaluate(() => new Promise((done) => {
  requestAnimationFrame(() => requestAnimationFrame(() => done()));
}));

/** Measure an interaction: main-thread work the browser actually did. */
async function timed(page, cdp, action) {
  const before = await perfMetrics(cdp);
  const t0 = await page.evaluate(() => performance.now());
  await action();
  await settle(page);
  const t1 = await page.evaluate(() => performance.now());
  const after = await perfMetrics(cdp);
  return { ms: Number((t1 - t0).toFixed(1)), ...delta(before, after) };
}

async function gotoDashboard(page, url) {
  await page.goto(`${url}/dashboard`, { waitUntil: "domcontentloaded", timeout: 60000 });
  await page.locator('[data-screen="overview"]').first().waitFor();
  await page.locator(".zf-balance-val").first().waitFor();
  await page.waitForFunction(() => {
    const node = document.querySelector(".zf-balance-val");
    return node && node.textContent && node.textContent.trim() !== "";
  });
  await settle(page);
}

// ── Modes ────────────────────────────────────────────────────────────────────
async function runBundle() {
  const groups = {
    react: /node_modules[\\/](react|react-dom|scheduler)[\\/]/,
    router: /node_modules[\\/](react-router|react-router-dom|@remix-run)[\\/]/,
    recharts: /node_modules[\\/]recharts[\\/]/,
    "lightweight-charts": /node_modules[\\/]lightweight-charts[\\/]/,
    "react-markdown": /node_modules[\\/](react-markdown|micromark|mdast|remark|unified|hast|unist|vfile|property-information|space-separated-tokens|comma-separated-tokens|decode-named-character-reference|character-entities|trim-lines|devlop|bail|trough|is-plain-obj|html-url-attributes|estree|style-to-js|style-to-object|zwitch|longest-streak|ccount|markdown-table|escape-string-regexp)[\\/]/,
    radix: /node_modules[\\/]@radix-ui[\\/]/,
    firebase: /node_modules[\\/]@firebase[\\/]|node_modules[\\/]firebase[\\/]/,
    lucide: /node_modules[\\/]lucide-react[\\/]/,
    xlsx: /node_modules[\\/]xlsx[\\/]/,
    tanstack: /node_modules[\\/]@tanstack[\\/]/,
    datefns: /node_modules[\\/]date-fns[\\/]/,
  };
  const result = await build({
    ...viteBase,
    mode: "production",
    build: {
      outDir,
      manifest: true,
      emptyOutDir: true,
      rollupOptions: {
        output: {
          manualChunks(id) {
            for (const [name, pattern] of Object.entries(groups)) if (pattern.test(id)) return `lib-${name}`;
            return undefined;
          },
        },
      },
    },
  });
  const chunks = {};
  for (const output of [result].flat()) {
    for (const item of output.output ?? []) {
      if (item.type !== "chunk" || !item.fileName.endsWith(".js")) continue;
      chunks[item.fileName] = { raw: item.code.length, gzip: gzipSync(item.code).length };
    }
  }
  const total = Object.values(chunks).reduce((sum, chunk) => ({ raw: sum.raw + chunk.raw, gzip: sum.gzip + chunk.gzip }), { raw: 0, gzip: 0 });
  return { groups: Object.keys(groups), chunks, total };
}

async function runRenders() {
  await mkdir(qaDir, { recursive: true });
  const server = await createServer({ ...viteBase, configFile: false, cacheDir: `node_modules/.vite-p10-${port}`, mode: "development" });
  await server.listen();
  const url = `http://127.0.0.1:${port}`;
  const browser = await chromium.launch({ channel: "chrome" });
  const results = {};
  try {
    const { context, page } = await preparePage(browser);
    await page.addInitScript(() => {
      const state = { commits: 0, mounts: 0 };
      window.__COMMITS = state;
      const hook = {
        renderers: new Map(),
        supportsFiber: true,
        checkDCE() {},
        inject() { return 1; },
        onCommitFiberRoot() { state.commits += 1; },
        onCommitFiberUnmount() { state.mounts += 1; },
        onPostCommitFiberRoot() {},
        emit() {},
        sub() { return () => {}; },
        on() {},
      };
      Object.defineProperty(window, "__REACT_DEVTOOLS_GLOBAL_HOOK__", { value: hook, configurable: true });
    });
    await gotoDashboard(page, url);
    const count = (fn) => page.evaluate(fn);
    results.initialLoad = await count(() => window.__COMMITS.commits);

    const between = async (action) => {
      const before = await count(() => window.__COMMITS.commits);
      await action();
      await settle(page);
      const after = await count(() => window.__COMMITS.commits);
      return after - before;
    };

    results.themeToggle = await between(async () => {
      await page.getByRole("button", { name: "Dark theme", exact: true }).click();
      await page.waitForFunction(() => document.documentElement.classList.contains("dark"));
    });
    results.themeToggleBack = await between(async () => {
      await page.getByRole("button", { name: "Light theme", exact: true }).click();
      await page.waitForFunction(() => !document.documentElement.classList.contains("dark"));
    });
    results.searchOpen = await between(async () => {
      await page.getByRole("button", { name: "Search symbols", exact: true }).click();
      await page.locator('[role="dialog"]').first().waitFor();
    });
    results.searchClose = await between(async () => {
      await page.keyboard.press("Escape");
      await page.locator('[role="dialog"]').first().waitFor({ state: "hidden" });
    });
    results.assistantToggle = await between(async () => {
      await page.getByRole("button", { name: /AssistZF/ }).first().click();
      await settle(page);
    });
    results.railCollapse = await between(async () => {
      await page.getByRole("button", { name: "Collapse sidebar" }).click();
      await settle(page);
    });
    results.priceRefresh = await between(async () => {
      await page.getByRole("button", { name: "Refresh dashboard", exact: true }).first().click().catch(() => {});
      await page.waitForTimeout(1200);
    });
    results.routeHoldings = await between(async () => {
      await page.getByRole("button", { name: RAIL_LABEL.holdings, exact: true }).first().click();
      await page.locator('[data-screen="holdings"]').first().waitFor();
    });
    results.routeOverview = await between(async () => {
      await page.getByRole("button", { name: RAIL_LABEL.overview, exact: true }).first().click();
      await page.locator('[data-screen="overview"]').first().waitFor();
    });
    await context.close();
  } finally {
    await browser.close();
    await server.close();
  }
  return results;
}

async function runRuntime() {
  await mkdir(qaDir, { recursive: true });
  // `--dist=<dir>` re-measures an existing production build instead of making
  // a new one, so two configurations can be measured alternately on the same
  // machine without rebuilding between runs.
  const dist = flag("--dist", null) ?? outDir;
  if (!flag("--dist", null)) {
    await build({ ...viteBase, configFile: false, mode: "production", build: { outDir, emptyOutDir: true } });
  }
  const server = await preview({ ...viteBase, configFile: false, mode: "production", build: { outDir: dist } });
  const url = server.resolvedUrls.local[0].replace(/\/$/, "");
  const browser = await chromium.launch({ channel: "chrome" });
  const report = { url, label, dist, theme: {}, routes: [], routesWarm: [], interactions: {}, screenshots: [] };
  try {
    for (const theme of ["light", "dark"]) {
      const { context, page } = await preparePage(browser, theme);
      await page.addInitScript(INSTRUMENT);
      const cdp = await context.newCDPSession(page);
      await cdp.send("Performance.enable");

      // Cold load of the authenticated dashboard (empty cache, fresh context).
      const loadStart = Date.now();
      await gotoDashboard(page, url);
      const loadWall = Date.now() - loadStart;
      await page.waitForTimeout(900);
      const nav = await page.evaluate(() => {
        const entry = performance.getEntriesByType("navigation")[0];
        return {
          ttfb: entry.responseStart, dcl: entry.domContentLoadedEventEnd, loaded: entry.loadEventEnd,
          transfer: entry.transferSize, decoded: entry.decodedBodySize,
        };
      });
      const paint = await page.evaluate(() => ({ fcp: window.__p10.fcp, lcp: window.__p10.lcp, shifts: window.__p10.shifts }));
      const metrics = await perfMetrics(cdp);
      const resources = await page.evaluate(() => performance.getEntriesByType("resource")
        .filter((entry) => entry.name.includes("/assets/"))
        .map((entry) => ({ name: entry.name.split("/").pop(), ms: Math.round(entry.duration), bytes: entry.transferSize })));
      report.theme[theme] = {
        loadWallMs: loadWall,
        ...Object.fromEntries(Object.entries(nav).map(([k, v]) => [`nav_${k}`, Number(v.toFixed ? v.toFixed(1) : v)])),
        fcp: paint.fcp && Number(paint.fcp.toFixed(1)),
        lcp: paint.lcp && Number(paint.lcp.start.toFixed(1)),
        cls: Number(paint.shifts.toFixed(4)),
        heapMB: Number(((metrics.JSHeapUsedSize ?? 0) / 1048576).toFixed(1)),
        nodes: metrics.Nodes,
        styleRecalcs: metrics.RecalcStyleCount,
        layouts: metrics.LayoutCount,
        taskDurationMs: Number(((metrics.TaskDuration ?? 0) * 1000).toFixed(0)),
        longTasks: await page.evaluate(() => window.__p10.longTasks.map((t) => Math.round(t.duration))),
        assets: resources,
      };

      // Section route transitions, measured against the same page.
      if (theme === "light") {
        const sections = ["holdings", "trades", "watchlist", "charts", "analytics", "history", "journal", "sector", "alerts", "ai", "export", "brokers", "news", "overview"];
        
        for (const section of sections) {
          const errorsBefore = page.__errors ?? 0;
          try {
            const timing = await timed(page, cdp, async () => {
              await page.getByRole("button", { name: RAIL_LABEL[section], exact: true }).first().click();
              await page.locator(`[data-screen="${section}"]`).first().waitFor();
              await page.waitForTimeout(120);
            });
            const nodes = await page.evaluate(() => document.querySelectorAll(".zf-main *").length);
            report.routes.push({ section, ...timing, nodes });
          } catch (error) {
            report.routes.push({ section, error: String(error.message).slice(0, 120) });
          }
          // A section that throws unmounts the tree; restart from the dashboard
          // so one bad fixture cannot silently drop every later measurement.
          if ((page.__errors ?? 0) > errorsBefore) await gotoDashboard(page, url);
        }
        // The same sections again, now that every chunk is in memory: this is
        // the steady-state render cost, without the one-off fetch.
        for (const section of sections) {
          if (section === "overview") continue;
          const errorsBefore = page.__errors ?? 0;
          try {
            // Leave the section first so the measured click is a real mount.
            await page.getByRole("button", { name: RAIL_LABEL.overview, exact: true }).first().click();
            await page.locator('[data-screen="overview"]').first().waitFor();
            await page.waitForTimeout(120);
            const timing = await timed(page, cdp, async () => {
              await page.getByRole("button", { name: RAIL_LABEL[section], exact: true }).first().click();
              await page.locator(`[data-screen="${section}"]`).first().waitFor();
              await page.waitForTimeout(120);
            });
            report.routesWarm.push({ section, ...timing });
          } catch (error) {
            report.routesWarm.push({ section, error: String(error.message).slice(0, 120) });
          }
          if ((page.__errors ?? 0) > errorsBefore) await gotoDashboard(page, url);
        }

        // Theme switching with every chart already mounted.
        report.interactions.themeToDark = await timed(page, cdp, async () => {
          await page.getByRole("button", { name: "Dark theme", exact: true }).click();
          await page.waitForFunction(() => document.documentElement.classList.contains("dark"));
          await page.waitForTimeout(220);
        });
        await page.screenshot({ path: resolve(qaDir, `overview-dark-1440.jpg`), quality: 82, animations: "disabled" });
        report.interactions.themeToLight = await timed(page, cdp, async () => {
          await page.getByRole("button", { name: "Light theme", exact: true }).click();
          await page.waitForFunction(() => !document.documentElement.classList.contains("dark"));
          await page.waitForTimeout(220);
        });

        report.interactions.searchOpen = await timed(page, cdp, async () => {
          await page.getByRole("button", { name: "Search symbols", exact: true }).click();
          await page.locator('[role="dialog"]').first().waitFor();
        });
        report.interactions.searchClose = await timed(page, cdp, async () => {
          await page.keyboard.press("Escape");
          await page.locator('[role="dialog"]').first().waitFor({ state: "hidden" });
        });
        report.interactions.railCollapse = await timed(page, cdp, async () => {
          await page.getByRole("button", { name: "Collapse sidebar" }).click();
          await page.waitForTimeout(160);
        });

        // Holdings table: the largest list in the app.
        await page.getByRole("button", { name: RAIL_LABEL.holdings, exact: true }).first().click();
        await page.locator('[data-screen="holdings"]').first().waitFor();
        await page.locator(".zf-portfolio").first().waitFor();
        await page.waitForTimeout(300);
        report.interactions.holdingsTableScroll = await timed(page, cdp, async () => {
          await page.evaluate(() => {
            const scroller = [...document.querySelectorAll(".zf-portfolio, .zf-tab-panel, main")]
              .find((node) => node.scrollHeight > node.clientHeight + 40);
            if (scroller) scroller.scrollTop = scroller.scrollHeight;
            window.scrollTo(0, document.body.scrollHeight);
          });
          await page.waitForTimeout(320);
        });

        // Applying a fresh quote set is what every poll costs.
        report.interactions.priceRefresh = await timed(page, cdp, async () => {
          const button = page.getByRole("button", { name: "Refresh dashboard", exact: true }).first();
          await button.click().catch(() => {});
          await page.waitForTimeout(1100);
        });

        // Representative surfaces for the review gallery.
        const shots = ["overview", "holdings", "trades", "charts", "analytics", "ai", "brokers"];
        for (const name of shots) {
          await page.getByRole("button", { name: RAIL_LABEL[name], exact: true }).first().click();
          await page.locator(`[data-screen="${name}"]`).first().waitFor();
          await page.waitForTimeout(500);
          await page.screenshot({ path: resolve(qaDir, `${name}-light-1440.jpg`), quality: 82, animations: "disabled" });
          report.screenshots.push(`${name}-light-1440.jpg`);
          await page.getByRole("button", { name: "Dark theme", exact: true }).click();
          await page.waitForTimeout(260);
          await page.screenshot({ path: resolve(qaDir, `${name}-dark-1440.jpg`), quality: 82, animations: "disabled" });
          report.screenshots.push(`${name}-dark-1440.jpg`);
          await page.getByRole("button", { name: "Light theme", exact: true }).click();
          await page.waitForTimeout(160);
        }
        await page.setViewportSize({ width: 390, height: 844 });
        await page.getByRole("button", { name: RAIL_LABEL.overview, exact: true }).first().click().catch(() => {});
        await page.waitForTimeout(500);
        await page.screenshot({ path: resolve(qaDir, "overview-light-390.jpg"), quality: 82, animations: "disabled" });
        report.screenshots.push("overview-light-390.jpg");
      }
      await context.close();
    }
  } finally {
    await browser.close();
    await new Promise((done) => server.httpServer.close(done));
  }
  return report;
}

// ── Entry point ──────────────────────────────────────────────────────────────
const result = mode === "bundle" ? await runBundle() : mode === "renders" ? await runRenders() : await runRuntime();
await mkdir(resolve("ledger-qa.local"), { recursive: true });
const file = resolve("ledger-qa.local", `p10-${mode}-${label}.json`);
await writeFile(file, JSON.stringify(result, null, 2));
console.log(JSON.stringify(result, null, 2));
assert.ok(result, "measurement produced a result");
console.log(`\nwrote ${file}`);
