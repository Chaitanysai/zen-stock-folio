import { MemoryRouter } from "react-router-dom";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ThemeProvider } from "next-themes";
import type { PortfolioSnapshot } from "@/hooks/usePortfolioSync";
import type { PortfolioStock, WatchlistStock } from "@/data/sampleData";

// ── Mocks: no network, no auth backend, deterministic data ──────────────────
// Hook mocks return STABLE references, as the real hooks do; fresh objects per
// render would re-trigger the loader effect forever.
const save = vi.fn().mockResolvedValue(null);
let snapshot: PortfolioSnapshot;
const load = () => Promise.resolve({ status: "ready", snapshot });
const sync = { load, save };
const livePrices = { prices: {}, dataMode: "realtime", refresh: vi.fn(), error: null };
const market = { isOpen: true, label: "Open", description: "NSE open", istTime: "10:15" };
const auth = { user: { id: "u1", email: "asha@example.com" }, signOut: vi.fn(), loading: false };

vi.mock("@/lib/broker/connectionStore", () => ({
  loadBrokerConnection: async () => null,
}));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => auth }));
vi.mock("@/hooks/usePortfolioSync", () => ({
  usePortfolioSync: () => sync,
  loadDisplayNameFromServer: () => Promise.resolve(null),
  saveDisplayNameToServer: () => Promise.resolve(null),
  displayNameKeyFor: (id?: string) => `name:${id ?? "anon"}`,
}));
vi.mock("@/hooks/useLivePrices", () => ({ useLivePrices: () => livePrices }));
vi.mock("@/hooks/useMarketStatus", () => ({ useMarketStatus: () => market }));
const fxCalls: Array<{ enabled?: boolean }> = [];
const fx = {
  rate: 85 as number | null,
  asOf: "2026-11-01T00:00:00.000Z" as string | null,
  stale: false,
  loading: false,
  error: null as string | null,
  refresh: vi.fn(),
};
vi.mock("@/hooks/useFxRate", () => ({
  useFxRate: (options: { enabled?: boolean } = {}) => {
    fxCalls.push(options);
    return fx;
  },
}));
// Chart library and its OHLC fetch are not under test here.
vi.mock("lightweight-charts", () => ({
  ColorType: { Solid: "solid" },
  CandlestickSeries: {},
  createChart: () => ({
    addSeries: () => ({ setData: () => {} }),
    applyOptions: () => {},
    timeScale: () => ({ fitContent: () => {} }),
    remove: () => {},
  }),
}));
vi.stubGlobal("fetch", vi.fn(() => Promise.resolve({ json: () => Promise.resolve({}) })));

import Index from "./Index";

const stock = (ticker: string, entryPrice: number, cmp: number, quantity: number): PortfolioStock => ({
  ticker, stockName: ticker, sector: "Energy", entryPrice, cmp, quantity, status: "Active",
  entryDate: "01-Jan-2026", weekHigh52: cmp, weekLow52: entryPrice,
} as unknown as PortfolioStock);

const usStock = (overrides: Partial<PortfolioStock> = {}): PortfolioStock => ({
  ticker: "AAPL", stockName: "Apple", sector: "Technology",
  entryPrice: 100, cmp: 120, quantity: 10, status: "Active",
  entryDate: "01-Jan-2026", weekHigh52: 130, weekLow52: 90,
  market: "US", currency: "USD", fxAtCost: 80,
  ...overrides,
} as unknown as PortfolioStock);

/** Today as the dashboard's `isSameTradingDay` parses it. */
const todayIso = (): string => {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
};

const wl: WatchlistStock = {
  stockName: "TCS", cmp: 3500, entryZoneLow: 3400, entryZoneHigh: 3600, stopLoss: 3300,
  target1: 3700, target2: 3800, target3: 3900, rsi: 52, sma50: 3450, ema10: 3490, ema21: 3470,
};

const renderIndex = async () => {
  const result = render(
    <ThemeProvider attribute="class" defaultTheme="dark" enableSystem={false}>
      <MemoryRouter><Index /></MemoryRouter>
    </ThemeProvider>,
  );
  await act(async () => { await Promise.resolve(); });
  return result;
};

beforeEach(() => {
  vi.stubGlobal("scrollTo", vi.fn());
  localStorage.clear();
  save.mockClear();
  Object.assign(fx, { rate: 85, asOf: new Date().toISOString(), stale: false, loading: false, error: null });
  fxCalls.length = 0;
  snapshot = {
    stocks: [stock("RELIANCE", 100, 120, 10), stock("INFY", 200, 180, 5)],
    trades: [], watchlist: [wl], alerts: [], fnoTrades: [],
  };
});

describe("Index dashboard shell", () => {
  it("keeps the empty state out of the initial read and avoids empty realised zero",async()=>{
    snapshot={...snapshot,stocks:[],watchlist:[]};
    let release!:()=>void;
    const pending = new Promise<Awaited<ReturnType<typeof load>>>(resolve=>{
      release=()=>resolve({status:"ready",snapshot});
    });
    const spy=vi.spyOn(sync,"load").mockReturnValue(pending);
    try {
      await renderIndex();
      expect(screen.getByText(/Loading your portfolio/)).toBeInTheDocument();
      expect(screen.queryByRole("article",{name:/portfolio value/i})).toBeNull();
      await act(async()=>release());
      expect(screen.getByRole("article",{name:/portfolio value/i})).toHaveTextContent("No open equity");
      expect(screen.queryByText(/^[+−]₹0$/)).toBeNull();
    } finally { spy.mockRestore(); }
  });

  it("labels partial equity and preserves realised gain when the derivative is ambiguous",async()=>{
    snapshot={...snapshot,stocks:[stock("FLAT",100,100,3),{...stock("CLOSED",100,0,2),status:"Sold Profit",exitPrice:120}],
      fnoTrades:[{id:"old",symbol:"XYZ",instrumentType:"PE",lots:1,lotSize:50,entryPrice:18,entryDate:"2026-01-01",expiry:"20-Feb-2026",status:"Expired"}]};
    await renderIndex();
    expect(screen.getByText("+₹40")).toHaveStyle({color:"var(--green)"});
    expect(screen.queryByText(/^\+₹0 /)).toBeNull();
    expect(screen.getByText(/Equity realised/)).toBeInTheDocument();
  });

  it("reconciles the recorded premium loss without counting a winning trade",async()=>{
    snapshot={...snapshot,stocks:[],fnoTrades:[{
      id:"review",side:"long",chargesInr:0,settlementKind:"trade",symbol:"DEMO",instrumentType:"PE",lots:2,lotSize:25,entryPrice:18,exitPrice:12,
      entryDate:"2026-12-01",exitDate:"2026-12-15",expiry:"28-Jan-2027",status:"Closed Loss"
    }]};
    await renderIndex();
    const region=screen.getByRole("region",{name:"F&O positions"});
    expect(within(region).getByText("−₹300")).toBeInTheDocument();
    expect(within(region).getByText("0/1 profitable")).toBeInTheDocument();
    expect(within(region).getByText("0%")).toBeInTheDocument();
    expect(screen.queryByText("+₹300")).toBeNull();
  });

  it("keeps native equity results when FX is invalid and F&O has no mark",async()=>{
    Object.assign(fx,{rate:-85});
    snapshot={...snapshot,stocks:[stock("NATIVE",900,1000,100),usStock({cmp:100,quantity:10})],
      fnoTrades:[{id:"future",instrumentType:"FUT",symbol:"F",entryPrice:800,lots:1,lotSize:25,entryDate:"2026-12-01",expiry:"28-Jan-2027",status:"Open"}]};
    await renderIndex();
    const hero=screen.getByRole("article",{name:/portfolio value/i});
    expect(hero).toHaveTextContent("₹1,00,000.00");
    expect(hero).toHaveTextContent("Partial");
    expect(hero).toHaveTextContent("1 missing LTP");
    expect(hero).toHaveTextContent("$1,000.00");
    expect(hero).toHaveTextContent("+₹10.0K (+11.1%)");
  });

  it.each(["stale","cached","missing time","future","valid"])("checks %s exchange time before saving a triggered alert",async(kind)=>{
    const now=Date.parse("2026-06-15T05:30:00Z");
    const date=vi.spyOn(Date,"now").mockReturnValue(now);
    const tick=kind==="missing time"?null:new Date(now+(kind==="future"?1000:kind==="stale"?-60000:-1000)).toISOString();
    const key="NSE:TCS";
    const quote={price:3500,change:10};
    Object.assign(livePrices,{prices:{[key]:quote},envelopes:{[key]:{quote,stale:false,cached:kind==="cached",exchangeTimestamp:tick,dataMode:"realtime"}}});
    snapshot={...snapshot,alerts:[{id:"test",ticker:"TCS",type:"target_hit",direction:"above",targetPrice:3450,triggered:false,createdAt:"2026-01-06T05:00:00Z"}]};
    try {
      const view=await renderIndex();
      const watch=screen.getByRole("region",{name:"Watchlist"});
      if(kind==="valid"){
        expect(watch).toHaveTextContent("Entry Opportunity");
        expect(save).toHaveBeenCalledTimes(1);
        expect(save.mock.calls[0][0].alerts[0].triggered).toBe(true);
      }else{
        expect(watch).not.toHaveTextContent("Entry Opportunity");
        expect(save).not.toHaveBeenCalled();
      }
      view.unmount();
    } finally {
      date.mockRestore();
      Object.assign(livePrices,{prices:{},envelopes:{}});
    }
  });

  it("renders the portfolio hero from real holdings", async () => {
    await renderIndex();
    const hero = screen.getByRole("article", { name: /portfolio value/i });
    // 10×120 + 5×180 = 2100 → ₹2.1K; P&L 2100 − 2000 = +100
    expect(within(hero).getByText("Full bar = current value")).toBeInTheDocument();
    expect(within(hero).getByText("₹2,100.00")).toBeInTheDocument();
    expect(within(hero).getByText(/\+₹100 \(\+5\.0%\)/)).toBeInTheDocument();
  });

  it("keeps one trade trigger and one market refresh across sections", async () => {
    await renderIndex();
    const nav = screen.getByRole("navigation", { name: "Sections" });
    expect(within(nav).getAllByRole("button")).toHaveLength(13);
    for (const name of ["Dashboard", "Holdings", "History"]) {
      fireEvent.click(within(nav).getByRole("button", { name }));
      expect(screen.getByRole("button", { name: "Add Trade" })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Refresh prices" })).toBeInTheDocument();
    }
  });

  it("exposes primary navigation as buttons with aria-current", async () => {
    await renderIndex();
    const nav = screen.getByRole("navigation", { name: "Sections" });
    const dash = within(nav).getByRole("button", { name: "Dashboard" });
    expect(dash).toHaveAttribute("aria-current", "page");

    fireEvent.click(within(nav).getByRole("button", { name: "Watchlist" }));
    expect(within(nav).getByRole("button", { name: "Watchlist" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("heading", { level: 1, name: "Watchlist" })).toBeInTheDocument();
  });

  it("switches the holdings breakdown metric with pressed state", async () => {
    await renderIndex();
    const group = screen.getByRole("group", { name: "Breakdown metric" });
    const pnl = within(group).getByRole("button", { name: "P&L" });
    fireEvent.click(pnl);
    expect(pnl).toHaveAttribute("aria-pressed", "true");
    const list = screen.getByRole("list", { name: "Holdings breakdown" });
    expect(within(list).getByText("RELIANCE")).toBeInTheDocument();
    expect(within(list).getByText("+₹200")).toBeInTheDocument();
    expect(within(list).getByText("−₹100")).toBeInTheDocument();
  });

  it("toggles the theme through next-themes", async () => {
    await renderIndex();
    const toggle = screen.getByRole("button", { name: /switch to light theme/i });
    fireEvent.click(toggle);
    expect(await screen.findByRole("button", { name: /switch to dark theme/i })).toBeInTheDocument();
  });

  it("migrates the legacy dashboard theme flag once", async () => {
    localStorage.setItem("zf-dark", "0");
    await renderIndex();
    expect(localStorage.getItem("zf-dark")).toBeNull();
    expect(localStorage.getItem("theme")).toBe("light");
  });

  it("withholds conflicting F&O results and renders named expiry months", async () => {
    const trade = {id:"test",instrumentType:"PE" as const,symbol:"DEMO",strike:350,expiry:"28-Jan-2027",lotSize:25,lots:2,entryPrice:18,entryDate:"2026-12-01"};
    snapshot = {...snapshot,fnoTrades:[
      {...trade,status:"Closed Loss",exitPrice:24,exitDate:"2026-12-15"},
      {...trade,id:"open",instrumentType:"CE",status:"Open",ltp:21}
    ]};
    await renderIndex();
    expect(screen.getByText(/Closed F&O results unavailable/)).toBeInTheDocument();
    expect(screen.getByText("28 Jan '27")).toBeInTheDocument();
  });

  it("does not render a fabricated watchlist sparkline", async () => {
    await renderIndex();
    const card = screen.getByRole("region", { name: "Watchlist" });
    expect(within(card).getByText(/Entry ₹3,400–3,600/)).toBeInTheDocument();
    expect(within(card).getByText("Within zone")).toBeInTheDocument();
    expect(card.querySelector("polyline")).toBeNull();
  });

  it("presents USD holdings in INR totals with FX P&L called out separately", async () => {
    snapshot = {
      ...snapshot,
      stocks: [{
        ticker: "AAPL", stockName: "Apple", sector: "Technology",
        entryPrice: 100, cmp: 120, quantity: 10, status: "Active",
        entryDate: "01-Jan-2026", weekHigh52: 130, weekLow52: 90,
        market: "US", currency: "USD", fxAtCost: 80,
      } as unknown as PortfolioStock],
    };

    await renderIndex();

    const hero = screen.getByRole("article", { name: /portfolio value/i });
    // 10 × 120 × 85 = 1,02,000 → ₹1.02L; P&L 10 × 20 × 85 = ₹17.0K (+20.0%)
    expect(within(hero).getByText("₹1,02,000.00")).toBeInTheDocument();
    expect(within(hero).getByText(/\+₹17\.0K \(\+20\.0%\)/)).toBeInTheDocument();
    // 10 × 100 × (85 − 80) = ₹5.0K, reported separately from price P&L.
    expect(within(hero).getByText(/FX \+₹5\.0K/)).toBeInTheDocument();
    // A live rate is not labelled cached.
    expect(within(hero).queryByText(/cached/i)).toBeNull();
  });

  it("labels a partial FX total as an estimate", async () => {
    snapshot = {
      ...snapshot,
      stocks: [
        {
          ticker: "AAPL", stockName: "Apple", sector: "Technology",
          entryPrice: 100, cmp: 120, quantity: 10, status: "Active",
          entryDate: "01-Jan-2026", weekHigh52: 130, weekLow52: 90,
          market: "US", currency: "USD", fxAtCost: 80,
        },
        {
          ticker: "MSFT", stockName: "Microsoft", sector: "Technology",
          entryPrice: 200, cmp: 200, quantity: 5, status: "Active",
          entryDate: "01-Jan-2026", weekHigh52: 260, weekLow52: 180,
          market: "US", currency: "USD",
        },
      ] as unknown as PortfolioStock[],
    };

    await renderIndex();

    const hero = screen.getByRole("article", { name: /portfolio value/i });
    // Only AAPL's lot has a rate at cost; the total is still shown, marked partial.
    expect(within(hero).getByText(/FX \+₹5\.0K est\./)).toBeInTheDocument();
  });

  it("excludes unverified FX from INR totals", async () => {
    Object.assign(fx, { rate: 85, asOf: null, stale: true });
    snapshot = { ...snapshot, stocks: [usStock()] };

    await renderIndex();

    const hero = screen.getByRole("article", { name: /portfolio value/i });
    // A rate with no observation time is unverified, not "cached".
    expect(within(hero).getByText(/USD holdings are excluded/)).toBeInTheDocument();
    expect(
      within(hero).getByText(/Unverified FX excluded. No observation time\./),
    ).toBeInTheDocument();
    expect(within(hero).queryByText(/as of/i)).toBeNull();
  });

  it("shows the cached rate's observation date when the server supplied one", async () => {
    Object.assign(fx, { rate: 85, asOf: "2026-11-01T00:00:00.000Z", stale: true });
    snapshot = { ...snapshot, stocks: [usStock()] };

    await renderIndex();

    const hero = screen.getByRole("article", { name: /portfolio value/i });
    expect(within(hero).getByText(/Excluded cached USD→INR rate \(as of 2026-11-01\)\./)).toBeInTheDocument();
  });

  it("never values a synced row whose cmp is still the 0 sentinel", async () => {
    snapshot = {
      ...snapshot,
      stocks: [stock("RELIANCE", 100, 120, 10), stock("TCS", 200, 0, 5)],
    };

    await renderIndex();

    const hero = screen.getByRole("article", { name: /portfolio value/i });
    // Only RELIANCE is priced: 10 × 120 = ₹1.2K against ₹1.0K cost, +₹200 (20%).
    expect(within(hero).getByText("₹1,200.00")).toBeInTheDocument();
    expect(within(hero).getByText(/Unrealised on ₹1\.0K invested/)).toBeInTheDocument();
    expect(within(hero).getByText(/\+₹200 \(\+20\.0%\)/)).toBeInTheDocument();
    expect(
      within(hero).getByText(
        "1 open position has no market price and is excluded from value, cost, and P&L totals.",
      ),
    ).toBeInTheDocument();

    const card = screen.getByRole("region", { name: "Current holdings" });
    const row = within(card).getByRole("button", { name: /TCS/ });
    // The row is unpriced, not worth zero and not a −100% loss.
    expect(row).toHaveAccessibleName(/last price unavailable, P&L unavailable/);
    expect(row).not.toHaveAccessibleName(/last ₹0/);
    expect(within(row).getAllByText("—")).toHaveLength(3);
    expect(within(row).queryByText(/100\.0%/)).toBeNull();
    expect(within(row).queryByText(/₹1,000/)).toBeNull();
  });

  it("excludes USD holdings from INR totals and says so when the FX rate is unavailable", async () => {
    Object.assign(fx, { rate: null, asOf: null, stale: false });
    snapshot = {
      ...snapshot,
      stocks: [stock("RELIANCE", 100, 120, 10), usStock()],
    };

    await renderIndex();

    const hero = screen.getByRole("article", { name: /portfolio value/i });
    // Only the INR row counts: 10 × 120 = ₹1.2K. AAPL's ₹1.02L is excluded.
    expect(within(hero).getByText("₹1,200.00")).toBeInTheDocument();
    expect(within(hero).getByText(/USD holdings are excluded from INR totals/)).toBeInTheDocument();
    expect(within(hero).queryByText(/^FX /)).toBeNull();
  });

  it("includes a same-day closed USD row's converted P&L in Today's P&L", async () => {
    snapshot = {
      ...snapshot,
      stocks: [usStock({ status: "Sold Profit", exitPrice: 120, exitDate: todayIso() })],
    };

    await renderIndex();

    const card = screen.getByText("Today's P&L").closest("article") as HTMLElement;
    // (120 − 100) × 10 × 85 = ₹17,000, converted rather than added as dollars.
    expect(within(card).getByText("+₹17.0K")).toBeInTheDocument();
    expect(within(card).queryByText(/USD realised P&L excluded/)).toBeNull();
  });

  it("excludes an unconvertible same-day USD close from Today's P&L and says so", async () => {
    Object.assign(fx, { rate: null, asOf: null, stale: false });
    snapshot = {
      ...snapshot,
      stocks: [usStock({ status: "Sold Profit", exitPrice: 120, exitDate: todayIso() })],
    };

    await renderIndex();

    const card = screen.getByText("Today's P&L").closest("article") as HTMLElement;
    // The row is excluded, not counted as zero, and the exclusion is disclosed.
    expect(within(card).queryByText(/17\.0K/)).toBeNull();
    expect(within(card).getByRole("status")).toHaveTextContent(
      "USD realised P&L excluded until the USD→INR rate is available.",
    );
    // Both INR-view consumers (breakdown and sector) disclose the exclusion.
    expect(
      screen.getAllByText("U.S. holdings are excluded from this INR view until the USD→INR rate is available."),
    ).toHaveLength(2);
  });

  it("withholds the INR-view note while FX is loading and adds it to the breakdown card", async () => {
    Object.assign(fx, { rate: null, asOf: null, stale: false, loading: true });
    snapshot = { ...snapshot, stocks: [stock("RELIANCE", 100, 120, 10), usStock()] };

    const note = "U.S. holdings are excluded from this INR view until the USD→INR rate is available.";
    const first = await renderIndex();
    // Loading is not a failure: the note must not flash before the rate settles.
    expect(screen.queryByText(note)).toBeNull();
    first.unmount();

    Object.assign(fx, { loading: false });
    await renderIndex();

    const breakdown = screen.getByRole("region", { name: /Holdings breakdown/i });
    expect(within(breakdown).getByText(note)).toBeInTheDocument();
    const sector = screen.getByRole("region", { name: /Sector weights/i });
    expect(within(sector).getByText(note)).toBeInTheDocument();
  });

  it("does not request an FX rate when no USD row exists", async () => {
    await renderIndex();

    expect(fxCalls.length).toBeGreaterThan(0);
    expect(fxCalls.every((options) => options.enabled === false)).toBe(true);
  });

  it("keeps the execution ledger when the dashboard saves an unrelated change", async () => {
    snapshot = {
      ...snapshot,
      executions: [{
        id: "indmoney:1", source: "indmoney", market: "NSE", ticker: "RELIANCE",
        side: "BUY", quantity: 10, price: 100,
        executedAt: "2026-01-01T04:30:00.000Z", currency: "INR",
      }],
    };

    await renderIndex();

    // An unrelated edit: create a price alert through the real form. The saved
    // snapshot is whole, so the broker ledger must travel with it.
    const nav = screen.getByRole("navigation", { name: "Sections" });
    fireEvent.click(within(nav).getByRole("button", { name: "Alerts" }));
    fireEvent.click(screen.getByRole("button", { name: "New Alert" }));
    const dialog = screen.getByRole("dialog");
    fireEvent.change(within(dialog).getByLabelText(/^Ticker/i), { target: { value: "TCS" } });
    fireEvent.change(within(dialog).getByLabelText(/^Target Price/i), { target: { value: "4000" } });
    await act(async () => {
      fireEvent.click(within(dialog).getByRole("button", { name: "Create Alert" }));
      await Promise.resolve();
      await Promise.resolve();
    });

    const saved = save.mock.calls.at(-1)?.[0];
    expect(saved?.alerts).toHaveLength(1);
    expect(saved?.executions).toHaveLength(1);
  });
});
