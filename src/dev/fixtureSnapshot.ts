/**
 * SYNTHETIC visual-test fixture. Not real holdings, not real prices.
 *
 * Every company name carries "Synthetic" and every ticker uses the SYN prefix so
 * no screenshot or log can be mistaken for a real account. Prices are invented
 * and fixed so layout and P&L colouring are deterministic between runs.
 */
import type { PortfolioSnapshot } from "@/lib/data/snapshotTypes";
import type { PortfolioStock } from "@/data/sampleData";

export const FIXTURE_USER_ID = "visual-test-fixture-user";
export const FIXTURE_EMAIL = "visual-test@example.invalid";
export const FIXTURE_DISPLAY_NAME = "Visual Test Fixture";
export const FIXTURE_FETCHED_AT = "2026-12-24T10:00:00.000Z";

const stock = (s: Partial<PortfolioStock> & Pick<PortfolioStock, "ticker" | "stockName" | "entryPrice" | "cmp" | "quantity">): PortfolioStock => ({
  status: "Active",
  market: "NSE",
  currency: "INR",
  entryDate: "2025-03-10",
  source: "manual",
  ...s,
});

export const FIXTURE_STOCKS: PortfolioStock[] = [
  stock({ ticker: "SYNZEN", stockName: "Synthetic Zenith Alloys", sector: "Metals", entryPrice: 412.5, cmp: 468.2, quantity: 120, dailyChange: 1.84 }),
  stock({ ticker: "SYNMRP", stockName: "Synthetic Meridian Power", sector: "Utilities", entryPrice: 96.4, cmp: 88.15, quantity: 300, entryDate: "2025-06-02", dailyChange: -0.92 }),
  stock({ ticker: "SYNCRS", stockName: "Synthetic Crestline Pharma", sector: "Healthcare", entryPrice: 1820, cmp: 2014.75, quantity: 45, entryDate: "2024-11-18", dailyChange: 0.37 }),
  stock({ ticker: "SYNTDW", stockName: "Synthetic Tidewater Logistics", sector: "Industrials", entryPrice: 215, cmp: 201.6, quantity: 210, entryDate: "2025-09-21", dailyChange: -1.27 }),
  stock({ ticker: "SYNAUR", stockName: "Synthetic Aurora Textiles", sector: "Consumer", entryPrice: 633.25, cmp: 701.1, quantity: 80, entryDate: "2025-01-14", dailyChange: 2.05 }),
  stock({ ticker: "SYNKST", stockName: "Synthetic Kestrel Software", sector: "IT", entryPrice: 2475, cmp: 2390.4, quantity: 60, entryDate: "2025-04-30", dailyChange: -0.58 }),
  stock({
    ticker: "SYNBRN",
    stockName: "Synthetic Brightwater Foods",
    sector: "Consumer",
    entryPrice: 150,
    cmp: 178,
    exitPrice: 178,
    exitDate: "2026-06-14",
    quantity: 100,
    status: "Sold Profit",
    entryDate: "2025-02-03",
  }),
  stock({
    ticker: "SYNOPL",
    stockName: "Synthetic Ostrava Retail",
    sector: "Consumer",
    entryPrice: 340,
    cmp: 298,
    exitPrice: 298,
    exitDate: "2026-08-02",
    quantity: 40,
    status: "Sold Loss",
    entryDate: "2025-05-27",
  }),
  stock({ ticker: "SYNNFD", stockName: "Synthetic Northfield Dynamics", sector: "Technology", market: "US", currency: "USD", entryPrice: 118.4, cmp: 131.9, quantity: 25, fxAtCost: 83.1, entryDate: "2025-07-08", dailyChange: 0.66 }),
  stock({ ticker: "SYNHLX", stockName: "Synthetic Helix Robotics", sector: "Technology", market: "US", currency: "USD", entryPrice: 260, cmp: 231.25, quantity: 15, fxAtCost: 82.75, entryDate: "2025-10-16", dailyChange: -1.1 }),
];

/** Live-quote price per listing, keyed `market:ticker` to match `positionKey`. */
export const FIXTURE_QUOTE_PRICES: Record<string, { price: number; previousClose: number; currency: "INR" | "USD"; exchange: string; name: string }> = {
  "NSE:SYNZEN": { price: 474.9, previousClose: 466.3, currency: "INR", exchange: "NSE", name: "Synthetic Zenith Alloys" },
  "NSE:SYNMRP": { price: 86.7, previousClose: 87.5, currency: "INR", exchange: "NSE", name: "Synthetic Meridian Power" },
  "NSE:SYNCRS": { price: 2022.4, previousClose: 2015.0, currency: "INR", exchange: "NSE", name: "Synthetic Crestline Pharma" },
  "NSE:SYNTDW": { price: 199.3, previousClose: 203.9, currency: "INR", exchange: "NSE", name: "Synthetic Tidewater Logistics" },
  "NSE:SYNAUR": { price: 712.85, previousClose: 686.8, currency: "INR", exchange: "NSE", name: "Synthetic Aurora Textiles" },
  "NSE:SYNKST": { price: 2381.1, previousClose: 2404.3, currency: "INR", exchange: "NSE", name: "Synthetic Kestrel Software" },
  "US:SYNNFD": { price: 134.6, previousClose: 131.0, currency: "USD", exchange: "NYSE", name: "Synthetic Northfield Dynamics" },
  "US:SYNHLX": { price: 229.8, previousClose: 232.1, currency: "USD", exchange: "NYSE", name: "Synthetic Helix Robotics" },
};

export const FIXTURE_FX_RATE = 83.6;

/** Loss variant: each active holding is priced at this share of its entry price. */
const LOSS_PRICE_RATIO = 0.85;

const lossPrice = (entryPrice: number) => Math.round(entryPrice * LOSS_PRICE_RATIO * 100) / 100;

/** Stocks for a variant. The loss variant re-prices active holdings below cost; sold rows are untouched. */
export const fixtureStocks = (variant: "base" | "loss"): PortfolioStock[] =>
  FIXTURE_STOCKS.map((s) => (variant === "loss" && s.status === "Active" ? { ...s, cmp: lossPrice(s.entryPrice) } : { ...s }));

/** Quote prices for a variant, keyed `market:ticker`. */
export const fixtureQuotePrices = (variant: "base" | "loss") => {
  if (variant === "base") return FIXTURE_QUOTE_PRICES;
  const out: typeof FIXTURE_QUOTE_PRICES = { ...FIXTURE_QUOTE_PRICES };
  for (const s of FIXTURE_STOCKS) {
    const key = `${s.market}:${s.ticker}`;
    const q = FIXTURE_QUOTE_PRICES[key];
    if (s.status === "Active" && q) out[key] = { ...q, price: lossPrice(s.entryPrice) };
  }
  return out;
};

export const buildFixtureSnapshot = (variant: "base" | "loss" = "base"): PortfolioSnapshot => ({
  stocks: fixtureStocks(variant),
  trades: [],
  watchlist: [],
  alerts: [],
  fnoTrades: [],
});

/** Deterministic daily bars (epoch seconds, UTC) for the candles endpoint. */
export const buildFixtureCandles = (count: number, basePrice: number) => {
  const start = 1735689600; // 2025-01-01T00:00:00Z
  return Array.from({ length: count }, (_, i) => {
    const drift = Math.sin(i / 4) * basePrice * 0.02 + i * basePrice * 0.0008;
    const open = basePrice + drift;
    const close = open + Math.sin(i / 2) * basePrice * 0.01;
    return {
      time: start + i * 86400,
      open,
      high: Math.max(open, close) + basePrice * 0.005,
      low: Math.min(open, close) - basePrice * 0.005,
      close,
      volume: 100000 + i * 137,
    };
  });
};
