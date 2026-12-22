import { openGross, type ContractEvidence } from "@/lib/contractEvidence";
import CompanyArtwork from "@/components/CompanyArtwork";
import { currentQuote, eligibleFx } from "@/lib/financialIntegrity";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { useTheme } from "next-themes";
import { TrendingUp, BarChart3, Zap, Sparkles, Wallet, Award, ArrowUpRight, ArrowDownRight } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { readSection, sectionParams, type Section, type TradeTab } from "@/lib/sections";
import ApplicationShell from "@/components/ApplicationShell";
import "@/styles/dashboard.css";
import "@/styles/c2.css";
import {
  PortfolioStock,
  TradeStrategy,
  WatchlistStock,
  PriceAlert, TradeJournalEntry,
  calcInvestedValue, calcFinalValue, calcProfitLoss, getSectorAllocation,
  FnOTrade, getWatchlistStatus, serializeFnO, fnoResult, fnoSummary, fnoMoney, calcFnOPnL, fmtExpiry,
} from "@/data/sampleData";
import PortfolioTable        from "@/components/PortfolioTable";
import TradeStrategyTable    from "@/components/TradeStrategyTable";
import FnOTable             from "@/components/FnOTable";
import WatchlistTable        from "@/components/WatchlistTable";
import PortfolioCharts       from "@/components/PortfolioCharts";
import RiskAnalysis          from "@/components/RiskAnalysis";
import TradeAnalytics        from "@/components/TradeAnalytics";
import TradeHistory          from "@/components/TradeHistory";
import TradeJournal          from "@/components/TradeJournal";
import SectorDiversification from "@/components/SectorDiversification";
import PriceAlerts           from "@/components/PriceAlerts";
import AIInsights            from "@/components/AIInsights";
import StockNewsFeed         from "@/components/StockNewsFeed";
import ExportPortfolio       from "@/components/ExportPortfolio";
import BrokerSyncCard        from "@/components/BrokerSyncCard";
import AuthModal             from "@/components/AuthModal";
import { useToast }          from "@/hooks/use-toast";
import { useLivePrices }     from "@/hooks/useLivePrices";
import { useMarketStatus }   from "@/hooks/useMarketStatus";
import { useFxRate }         from "@/hooks/useFxRate";
import { usePortfolioSync, displayNameKeyFor, loadDisplayNameFromServer, saveDisplayNameToServer, PortfolioSnapshot } from "@/hooks/usePortfolioSync";
import { fetchCandles } from "@/lib/market-data/client";
import type { Execution } from "@/lib/data/snapshotTypes";
import type { UTCTimestamp } from "lightweight-charts";
import { useAuth }           from "@/contexts/AuthContext";
import { buildTrendSeries, isSameTradingDay } from "@/lib/trading";
import { journalNotesPatch } from "@/lib/portfolio/snapshotUpdates";
import { evaluateAlerts } from "@/lib/portfolio/priceAlerts";
import { currencyOf, dayPnlInr, isValidPrice, portfolioTotals, positionKey, quoteFor, realisedPnlInr, toInrStocks } from "@/lib/portfolio/valuation";
import { formatNative } from "@/lib/portfolio/display";
import { candleMarket } from "@/lib/portfolio/valuation";
import type { ListingInstrument } from "@/hooks/useLivePrices";
import type { Market } from "@/lib/market-data/types";

// ─── Types ────────────────────────────────────────────────────────────────────
// ─── Helpers ──────────────────────────────────────────────────────────────────
function fmt(n: number) {
  if (Math.abs(n) >= 100000) return `₹${(n / 100000).toFixed(2)}L`;
  if (Math.abs(n) >= 1000)   return `₹${(n / 1000).toFixed(1)}K`;
  return `₹${Math.abs(n).toFixed(0)}`;
}

function sign(n: number) { return !n ? "" : n > 0 ? "+" : "−"; }

// Styles live in src/styles/dashboard.css (imported above).

// Match the chart tokens without changing slice order or weights.
const SECTOR_PALETTE = [1, 2, 3, 4, 5, 6].map(i => "hsl(var(--chart-" + i + "))");



// ─── Holdings Breakdown ───────────────────────────────────────────────────────
// Real per-holding figures only (current value, invested, unrealised P&L).
// Replaces an earlier month-by-month line that was synthesised from sine waves.
type BreakdownMetric = "compare" | "value" | "invested" | "pnl";

function HoldingsBreakdown({ stocks, metric }: { stocks: PortfolioStock[]; metric: BreakdownMetric }) {
  const items = stocks
    .filter(s => s.status === "Active" && isValidPrice(s.cmp))
    .map(s => {
      const inv = calcInvestedValue(s);
      const cur = calcFinalValue(s);
      return { key: positionKey(s), ticker: s.ticker, inv, cur, pnl: cur - inv, pct: inv > 0 ? (cur - inv) / inv * 100 : 0 };
    })
    .map(i => ({ ...i, v: metric === "compare" || metric === "value" ? i.cur : metric === "invested" ? i.inv : i.pnl }))
    .sort((a, b) => Math.abs(b.v) - Math.abs(a.v))
    .slice(0, 6);

  if (items.length === 0) {
    return <div className="zf-empty">No priced active holdings for this breakdown.</div>;
  }

  if(metric==="compare"){
    const scale=Math.max(...items.flatMap(i=>[i.inv,i.cur]))
    return <ul className="c2-columns" aria-label="Holdings breakdown">{items.map(i=>
      <li key={i.key}>
        <strong style={{color:!i.pnl?undefined:i.pnl<0?"var(--red)":"var(--green)"}}>{sign(i.pct)}{Math.abs(i.pct).toFixed(1)}%</strong>
        <span className="c2-column" data-result={i.pnl<0?"loss":i.pnl>0?"gain":"flat"} aria-hidden="true">
          <i style={{height:100*i.cur/scale+"%"}}/>
          <b style={{height:100*i.inv/scale+"%"}}/>
        </span>
        <strong>{i.ticker}</strong><span>{fmt(i.inv)} → {fmt(i.cur)}</span>
      </li>)}</ul>
  }
  const maxV = Math.max(...items.map(i => Math.abs(i.v))) || 1;

  return (
    <ul className="zf-hbar-list" aria-label="Holdings breakdown" style={{ listStyle: "none", margin: 0 }}>
      {items.map(i => {
        const pos = metric !== "pnl" || i.v >= 0;
        const fill = metric === "pnl"
          ? (!i.v ? "var(--tx-500)" : pos ? "var(--green)" : "var(--red)")
          : metric === "invested" ? "var(--accent-2)" : "var(--grad-accent)";
        return (
          <li key={i.key} className="zf-hbar">
            <span className="zf-hbar-name" title={i.ticker}>{i.ticker}</span>
            <span className="zf-hbar-track" aria-hidden="true">
              <span className="zf-hbar-fill" style={{ width: `${Math.abs(i.v) / maxV * (metric==="pnl"?50:100)}%`, marginLeft:metric==="pnl"?`${50 + Math.min(0,i.v)/maxV*50}%`:0, background: fill }} />
            </span>
            <span className="zf-hbar-val">
              {metric === "pnl" ? `${sign(i.v)}${fmt(Math.abs(i.v))}` : fmt(i.v)}
              <small style={{ color: !i.pct ? undefined : i.pct > 0 ? "var(--green)" : "var(--red)" }}>
                {sign(i.pct)}{Math.abs(i.pct).toFixed(1)}%
              </small>
            </span>
          </li>
        );
      })}
    </ul>
  );
}

// ════════════════════════════════════════════════════════════════════════════
export default function Index() {
  const [params, setParams] = useSearchParams();
  const { section: { id: tab }, subtab: tradesSubTab } = readSection(params);
  const [tradeSlot, setTradeSlot] = useState<HTMLDivElement | null>(null);
  const goTo = (id: Section, subtab?: TradeTab) => {
    const next = sectionParams(params, id, subtab);
    if (next.toString() !== params.toString()) setParams(next);
  };
  const setTradesSubTab = (subtab: TradeTab) => goTo("trades", subtab);
  const [lookup,setLookup]=useState({section:tab,symbol:""})
  const [chartCurrency,setChartCurrency]=useState<"INR"|"USD">("INR")
  const [loadedScope,setLoadedScope] = useState<string | null>(null);
  const content=useRef<HTMLElement>(null)
  useEffect(()=>{
    if(content.current)content.current.scrollTop=0
    document.getElementById("section-title")?.focus({preventScroll:true})
  },[tab,tradesSubTab])
  const [breakdownMetric, setBreakdownMetric] = useState<BreakdownMetric>("compare");

  // One theme source: next-themes (App.tsx). The old dashboard-only "zf-dark"
  // flag is migrated once so an existing light/dark choice is preserved.
  const { resolvedTheme, setTheme } = useTheme();
  const darkMode = resolvedTheme !== "light";
  useEffect(() => {
    try {
      const legacy = localStorage.getItem("zf-dark");
      if (legacy === null) return;
      if (localStorage.getItem("theme") === null) setTheme(legacy === "1" ? "dark" : "light");
      localStorage.removeItem("zf-dark");
    } catch { /* storage unavailable: keep the provider default */ }
  }, [setTheme]);

  const { user, signOut, loading: authLoading } = useAuth();

  useEffect(()=>{
    const node=content.current
    if(!node)return
    const warning=document.querySelector(".firebase-emulator-warning")
    const measure=()=>{
      node.style.setProperty("--gutter",(node.offsetWidth-node.clientWidth)+"px")
      document.body.style.setProperty("--local-warning",(warning?.getBoundingClientRect().height??0)+"px")
    }
    measure()
    if(typeof ResizeObserver==="undefined")return
    const observer=new ResizeObserver(measure)
    observer.observe(node)
    if(warning)observer.observe(warning)
    return ()=>{observer.disconnect();document.body.style.removeProperty("--local-warning")}
  },[user,authLoading,loadedScope])

  const handleSaveDisplayName = async () => {
    const name = nameInput.trim();
    if (!name) return;
    setNameSaving(true);
    try {
      // Save to this account's own scope (never a shared global key) first so
      // the change survives a failed cloud write.
      localStorage.setItem(displayNameKeyFor(user?.id), name);
      setDisplayName(name);
      // Persist through the neutral data-store abstraction, which writes
      // users/{uid} in Firestore.
      if (user?.id) {
        const error = await saveDisplayNameToServer(user.id, name);
        if (error) {
          toast({
            title: "Name saved on this device",
            description: "Profile sync could not be completed.",
            variant: "destructive",
          });
        }
      }
      setSettingsOpen(false);
      setNameInput("");
    } finally {
      setNameSaving(false);
    }
  };

  // Load display name for the current account only.
  useEffect(() => {
    let cancelled = false;
    const userId = user?.id;

    try {
      setDisplayName(localStorage.getItem(displayNameKeyFor(userId)) ?? "");
    } catch {
      setDisplayName("");
    }
    if (!userId) return;

    loadDisplayNameFromServer(userId)
      .then((remoteName) => {
        // An empty/missing cloud value never erases a valid local name, and a
        // reply for a previous account is dropped.
        if (cancelled || !remoteName) return;
        setDisplayName(remoteName);
        try {
          localStorage.setItem(displayNameKeyFor(userId), remoteName);
        } catch {
          // storage disabled - the in-memory name is still correct
        }
      })
      .catch(() => {
        // Offline or provider unavailable: the locally cached name stands.
      });

    return () => { cancelled = true; };
  }, [user?.id]);

  const [showAuth,  setShowAuth]  = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [displayName,  setDisplayName]  = useState("");
  const [nameInput,    setNameInput]    = useState("");
  const [nameSaving,   setNameSaving]   = useState(false);


  // Per-account data is never seeded from a shared/global cache. State starts
  // empty and is filled by the scoped loader effect below once the Firebase
  // session is known, so one account can never render another's rows.
  const [stocks,    setStocks]    = useState<PortfolioStock[]>([]);
  const [trades,    setTrades]    = useState<TradeStrategy[]>([]);
  const [watchlist, setWatchlist] = useState<WatchlistStock[]>([]);
  const [alerts,    setAlerts]    = useState<PriceAlert[]>([]);
  const [evidence,setEvidence] = useState<ContractEvidence>({});
  const [fnoTrades, setFnoTrades] = useState<FnOTrade[]>([]);
  const [executions, setExecutions] = useState<Execution[]>([]);
  const [selectedChartKey, setSelectedChartKey] = useState<string | null>(null);
  const [dashboardCandleRange, setDashboardCandleRange] = useState<"1d"|"5d"|"1mo">("1d");

  const { toast }         = useToast();
  const { load, save }    = usePortfolioSync(user?.id);
  // Prices must cover alert-only tickers too: a price alert on a symbol that is
  // not held has no row in `stocks`, so a stocks-only list would silently never
  // evaluate it. Alerts are NSE-only by construction.
  const instruments: ListingInstrument[] = useMemo(() => {
    const seen = new Set<string>();
    const list: ListingInstrument[] = [];
    const add = (instrument: ListingInstrument) => {
      const key = positionKey(instrument);
      if (seen.has(key)) return;
      seen.add(key);
      list.push(instrument);
    };
    for (const row of watchlist) add({market:"NSE",ticker:row.stockName});
    for (const row of trades) add({market:"NSE",ticker:row.ticker});
    for (const stock of stocks) add({ market: stock.market ?? "NSE", ticker: stock.ticker });
    for (const alert of alerts) {
      if (!alert.triggered && !alert.dismissedAt) add({ market: "NSE", ticker: alert.ticker });
    }
    return list;
  }, [stocks, alerts, watchlist, trades]);
  const nseTickers = useMemo(
    () => stocks.filter((s) => (s.market ?? "NSE") === "NSE").map((s) => s.ticker),
    [stocks],
  );
  const alertTickers = useMemo(
    () => alerts.filter((a) => !a.triggered && !a.dismissedAt).map((a) => a.ticker),
    [alerts],
  );
  // Must cover both NSE holdings and pending alert tickers: `evaluateAlerts`
  // ignores quotes for tickers outside this set, and a watch-only alert on an
  // unheld symbol must still be evaluated.
  const activeTickers = useMemo(
    () => new Set([...nseTickers, ...alertTickers]),
    [nseTickers, alertTickers],
  );
  const { prices, envelopes, dataMode, refresh, error: priceError } = useLivePrices(instruments);
  // Exchange status: clock + NSE calendar only (Asia/Kolkata). Shared by every
  // market indicator in the app.
  const market = useMarketStatus();
  const [clock,setClock] = useState(Date.now);
  useEffect(()=>{
    const timer = setInterval(()=>setClock(Date.now()),5000);
    return ()=>clearInterval(timer);
  },[]);
  const signals = useMemo(()=>{
    const now = Math.max(clock,Date.now());
    return Object.fromEntries(Object.entries(envelopes ?? {}).flatMap(([key,e]) =>
      !priceError && market.isOpen && key.startsWith("NSE:") && currentQuote(e,"NSE",now)
        ? [[key,{price:e.quote!.price!,asOf:e.exchangeTimestamp!}] as const] : []));
  },[clock,envelopes,market.isOpen,priceError]);
  // Data/API availability is deliberately a SEPARATE signal — a successful
  // price response must never make the exchange look live after 15:30 IST.
  const quoteLabel = Object.values(envelopes ?? {}).some(e=>e.stale || e.cached) ? "Stale reference quotes" :
    dataMode==="realtime" && !Object.keys(signals).length ? "Unverified reference quotes" : { unknown: "Awaiting quotes", realtime: "Real-time quotes", delayed: "Delayed quotes", eod: "End-of-day quotes" }[dataMode];
  const snapshotRef = useRef<PortfolioSnapshot>({ stocks, trades, watchlist, alerts, fnoTrades, executions });
  const loadSeqRef = useRef(0);

  useEffect(() => {
    snapshotRef.current = { stocks, trades, watchlist, alerts, fnoTrades, executions };
  }, [alerts, executions, fnoTrades, stocks, trades, watchlist]);

  const applyLoadedSnapshot = useCallback((snapshot: PortfolioSnapshot | null) => {
    if (snapshot) {
      setStocks(snapshot.stocks);
      setTrades(snapshot.trades);
      setWatchlist(snapshot.watchlist);
      setAlerts(snapshot.alerts);
      setEvidence({});
      setFnoTrades(snapshot.fnoTrades);
      setExecutions(snapshot.executions ?? []);
      snapshotRef.current = snapshot;
      return;
    }

    if (user?.id) return;
    setStocks([]);
    setTrades([]);
    setWatchlist([]);
    setAlerts([]);
    setEvidence({});
    setFnoTrades([]);
    setExecutions([]);
    snapshotRef.current = { stocks: [], trades: [], watchlist: [], alerts: [], fnoTrades: [], executions: [] };
    setSelectedChartKey(null);
  }, [user?.id]);

  /**
   * Re-reads the caller's snapshot. Each load carries a sequence number, so a
   * slow reply from an earlier scope can never overwrite the current account.
   */
  const [loadFailed,setLoadFailed] = useState(false);
  const reloadPortfolio = useCallback(async (): Promise<void> => {
    const seq = ++loadSeqRef.current;
    const result = await load().catch(() => ({snapshot:null,status:"degraded"}));
    if (seq !== loadSeqRef.current) return;
    applyLoadedSnapshot(result.snapshot);
    setLoadFailed(result.status === "degraded");
    setLoadedScope(user?.id ?? "guest");
  }, [applyLoadedSnapshot, load, user?.id]);

  useEffect(() => {
    // Wait until the Firebase session is resolved so we never load the wrong scope.
    if (authLoading) return;

    // Hard reset first: on sign-out or account switch the previous account's
    // rows must disappear even when the new scope has nothing to load.
    const empty: PortfolioSnapshot = {
      stocks: [], trades: [], watchlist: [], alerts: [], fnoTrades: [], executions: [],
    };
    setStocks([]);
    setTrades([]);
    setWatchlist([]);
    setAlerts([]);
    setEvidence({});
    setFnoTrades([]);
    setExecutions([]);
    setSelectedChartKey(null);
    snapshotRef.current = empty;

    setLoadedScope(null);
    void reloadPortfolio();

    return () => {
      // Invalidate any read started for this scope.
      loadSeqRef.current += 1;
    };
  }, [reloadPortfolio, authLoading, user?.id]);

  // Serialize whole-document writes. Build each patch against the last accepted
  // snapshot so an alert arriving during an edit cannot overwrite that edit.
  const writes = useRef<Promise<boolean> | null>(null);
  const applySnapshot = useCallback((
    change: (current: PortfolioSnapshot) => Partial<PortfolioSnapshot> | null,
    localAction?: string,
  ) => {
    const scope = loadSeqRef.current;
    const run = async () => {
      if (scope !== loadSeqRef.current) return false;
      const current = snapshotRef.current;
      const partial = change(current);
      if (!partial) return false;
      const next = { ...current, ...partial };
      const publish = () => {
        snapshotRef.current = next;
        if (partial.stocks) setStocks(partial.stocks);
        if (partial.trades) setTrades(partial.trades);
        if (partial.watchlist) setWatchlist(partial.watchlist);
        if (partial.alerts) setAlerts(partial.alerts);
        if (partial.fnoTrades) setFnoTrades(partial.fnoTrades);
        if (partial.executions) setExecutions(partial.executions);
      };
      // Only existing local-first operations (alerts and deletions) opt in.
      if (localAction) publish();
      try {
        const error = await save({...next, fnoTrades:serializeFnO(next.fnoTrades)}, !localAction);
        if (scope !== loadSeqRef.current) return false;
        if (!error) {
          if (!localAction) publish();
          return true;
        }
      } catch {
        // A rejected transport is also an unacknowledged write.
      }
      if (localAction && scope === loadSeqRef.current) {
        toast({title: localAction + " pending cloud sync", description: "Cloud sync could not be completed.", variant:"destructive"});
      }
      return false;
    };
    const result = writes.current ? writes.current.then(run, run) : run();
    writes.current = result;
    const clear = () => { if (writes.current === result) writes.current = null; };
    void result.then(clear, clear);
    return result;
  }, [save, toast]);

  const live = useMemo(() => stocks.map((stock) => {
    const livePrice = quoteFor(prices, stock);
    return livePrice && isValidPrice(livePrice.price) ? { ...stock, cmp: livePrice.price, weekHigh52: isValidPrice(livePrice.weekHigh52) ? livePrice.weekHigh52 : stock.weekHigh52, weekLow52: isValidPrice(livePrice.weekLow52) ? livePrice.weekLow52 : stock.weekLow52, dailyChange: livePrice.change } : stock;
  }), [prices, stocks]);

  const handlePortfolioAdd = (stock: PortfolioStock) =>
    applySnapshot(current => ({ stocks: [...current.stocks, stock] }));
  const handlePortfolioImport = (rows: PortfolioStock[]) =>
    applySnapshot(current => ({ stocks: [...current.stocks, ...rows] }));
  const handlePortfolioEdit   = useCallback((key: string, updatedStock: PortfolioStock) => applySnapshot(current => {
    const previous = current.stocks.find((s) => positionKey(s) === key);
    if (!previous) return null;
    const nextStocks = current.stocks.map((s) => positionKey(s) === key ? updatedStock : s);
    // Trades and alerts are NSE-only, so a rename of a U.S. row must not touch
    // them even when the ticker happens to match an Indian symbol.
    const isNse = (previous?.market ?? "NSE") === "NSE";
    const nextTrades = isNse
      ? current.trades.map((t) => t.ticker === previous?.ticker ? { ...t, ticker: updatedStock.ticker, livePrice: updatedStock.cmp } : t)
      : current.trades;
    const nextAlerts = isNse
      ? current.alerts.map((a) => a.ticker === previous?.ticker ? { ...a, ticker: updatedStock.ticker } : a)
      : current.alerts;
    return { stocks: nextStocks, trades: nextTrades, alerts: nextAlerts };
  }), [applySnapshot]);
  const handlePortfolioDelete = useCallback((key: string) => applySnapshot(current => {
    const previous = current.stocks.find((s) => positionKey(s) === key);
    if (!previous) return null;
    const nextStocks = current.stocks.filter((s) => positionKey(s) !== key);
    const isNse = (previous?.market ?? "NSE") === "NSE";
    const nextTrades = isNse
      ? current.trades.filter((t) => t.ticker !== previous?.ticker)
      : current.trades;
    const nextAlerts = isNse
      ? current.alerts.filter((a) => a.ticker !== previous?.ticker)
      : current.alerts;
    if (selectedChartKey === key) {
      const nextActive = nextStocks.find((s) => s.status === "Active");
      setSelectedChartKey(nextActive ? positionKey(nextActive) : null);
    }
    return { stocks: nextStocks, trades: nextTrades, alerts: nextAlerts };
  }, "Transaction deletion"), [applySnapshot, selectedChartKey]);
  const handleCreateSetup = (setup: TradeStrategy) => applySnapshot(current =>
    current.trades.some(t => t.ticker.toUpperCase() === setup.ticker) ? null : {trades:[...current.trades, setup]});
  const handleTradeEdit = (ticker: string, updated: TradeStrategy) => applySnapshot(current =>
    current.trades.some(t => t.ticker === ticker) ? {trades:current.trades.map(t => t.ticker === ticker ? updated : t)} : null);
  const handleTradeDelete = (ticker: string) => applySnapshot(current =>
    ({trades:current.trades.filter(t => t.ticker !== ticker)}), "Trade deletion");
  const handleWatchlistAdd = (stock: WatchlistStock) => applySnapshot(current =>
    ({watchlist:[...current.watchlist, stock]}));
  const handleWatchlistEdit = (name: string, updated: WatchlistStock) => applySnapshot(current =>
    ({watchlist:current.watchlist.map(s => s.stockName === name ? updated : s)}));
  const handleWatchlistDelete = (name: string) => applySnapshot(current =>
    ({watchlist:current.watchlist.filter(s => s.stockName !== name)}), "Watchlist deletion");
  const handleJournalNotesUpdate = (ticker: string, notes: TradeJournalEntry) => {
    const key = ticker.includes(":") ? ticker : "NSE:" + ticker;
    return applySnapshot(current => current.stocks.some(s => positionKey(s) === key)
      ? journalNotesPatch(current, key, notes) : null);
  };
  const handleAlertAdd = (alert: PriceAlert) => applySnapshot(current =>
    ({alerts:[...current.alerts, alert]}));
  const handleAlertEdit = (alert: PriceAlert) => applySnapshot(current =>
    ({alerts:current.alerts.map(a => a.id === alert.id ? alert : a)}));
  const handleAlertDelete = (id: string) => applySnapshot(current =>
    ({alerts:current.alerts.filter(a => a.id !== id)}), "Alert update");
  const handleAlertDismiss = (id: string) => {
    const dismissedAt = new Date().toISOString();
    void applySnapshot(current => ({alerts:current.alerts.map(a => a.id === id ? {...a, dismissedAt} : a)}), "Alert update");
  };
  const fnoSaving = useRef(false);
  const handleFnoTradesUpdate = useCallback(async (nextTrades: FnOTrade[]) => {
    if (fnoSaving.current) return false;
    const previous = snapshotRef.current;
    const clean = serializeFnO(nextTrades);
    if (JSON.stringify(serializeFnO(previous.fnoTrades)) === JSON.stringify(clean)) {
      if (JSON.stringify(previous.fnoTrades) !== JSON.stringify(nextTrades)) setFnoTrades(nextTrades);
      return true;
    }
    fnoSaving.current = true;
    try {
      if (!await applySnapshot(() => ({fnoTrades:nextTrades}))) throw new Error("Write not acknowledged");
      return true;
    } catch {
      toast({title:"F&O changes not confirmed",description:"Check your connection and retry.",variant:"destructive"});
      return false;
    } finally {
      fnoSaving.current = false;
    }
  }, [applySnapshot,toast]);

  // Alerts are evaluated only while this app is open, against quotes the
  // dashboard already polls. A quote must be a recent, timestamped observation
  // of a still-tracked symbol that postdates the alert; a failed refresh
  // invalidates the whole pass. Triggered and dismissed alerts are terminal,
  // so a repeated price refresh cannot notify twice.
  useEffect(() => {
    if (loadFailed || loadedScope !== user?.id) return;
    const { alerts: nextAlerts, newlyTriggered } = evaluateAlerts(
      snapshotRef.current.alerts,
      signals,
      {
        refreshFailed: priceError !== null,
        activeTickers,
      },
    );
    if (newlyTriggered.length === 0) return;

    void applySnapshot(current => ({alerts:current.alerts.map(alert => {
      const triggered = nextAlerts.find(a => a.id === alert.id && a.triggered);
      return triggered && !alert.dismissedAt ? {...triggered, ticker:alert.ticker} : alert;
    })}), "Alert trigger");
    toast({
      title: newlyTriggered.length === 1 ? "Price alert triggered" : `${newlyTriggered.length} price alerts triggered`,
      description: newlyTriggered
        .map((a) => `${a.ticker} ${a.direction === "above" ? "≥" : "≤"} ₹${a.targetPrice}`)
        .join(" · "),
    });
  }, [signals, alerts, applySnapshot, toast, priceError, activeTickers,loadFailed,loadedScope,user?.id]);


  const activePos   = live.filter(s => s.status === "Active");
  const closedPos   = live.filter(s => s.status !== "Active");
  const closedStocks = closedPos.filter(s=>isValidPrice(s.exitPrice));

  // One USD→INR rate for every U.S. row, fetched only when one exists. The hook
  // sits above the early returns so hook order never changes. A cached rate is
  // flagged so converted totals are never mistaken for live ones.
  const unknownCurrency = live.filter(s => currencyOf(s) === "Unknown").length;
  const hasUsd = live.some((s) => currencyOf(s) === "USD");
  const { rate: rawRate, stale: fxStale, asOf: fxAsOf, loading: fxLoading } = useFxRate({ enabled: hasUsd });
  const usdInr = eligibleFx(rawRate,fxStale,fxAsOf,Date.now());
  const fxCached = hasUsd && rawRate !== null && fxStale;
  // Only the observation date the server supplied; never invent a timestamp.
  const fxAsOfDate = fxAsOf && /^\d{4}-\d{2}-\d{2}/.test(fxAsOf) ? fxAsOf.slice(0, 10) : null;
  // `stale` is also true for a rate the server returned with no observation
  // time, so a missing date is "unverified", not "cached".
  const fxUntimed = fxCached && fxAsOfDate === null;

  // USD rows without a rate are excluded and disclosed; they are never summed
  // in as zero (see `totals.incomplete` below).
  const totals = portfolioTotals(activePos.map((stock) => ({ stock, cmp: stock.cmp })), usdInr);

  const equityInvested   = totals.investedInr;
  const activeCurr       = totals.valueInr;
  const unrealisedPnl    = totals.pricePnlInr;
  const realisedRows = closedStocks.filter(s=>realisedPnlInr(s,usdInr)!==null);
  const realisedPnl = realisedRows.reduce((sum, stock) => {
    const pnl = realisedPnlInr(stock, usdInr);
    return pnl === null ? sum : sum + pnl;
  }, 0);

  const fnoOpen        = fnoTrades.filter(t => t.status === "Open");
  const fnoClosed      = fnoTrades.filter(t => t.status !== "Open");
  const summary = fnoSummary(fnoTrades);
  // The endpoint can return underlying spot without exchange time.
  const pricedContracts = fnoOpen.map(t=>openGross(t,evidence)).filter(Number.isFinite);
  const fnoUnrealised = pricedContracts.length ? pricedContracts.reduce((sum,v)=>sum+v,0) : NaN;
  const fnoRealised = summary.gross;
  const invested = equityInvested;
  const current = activeCurr;
  const pnl = unrealisedPnl;
  const pnlPct         = invested > 0 ? pnl / invested * 100 : 0;

  const totalRealised = realisedRows.length ? realisedPnl : null;


  const winners  = closedStocks.filter(s => calcProfitLoss(s) > 0);
  const winRate  = closedStocks.length > 0 ? winners.length / closedStocks.length * 100 : 0;
  const today    = new Date();
  // Only exchange-timed moves and recorded same-day exits contribute.
  // Keep a partial sum when another asset class or currency is unavailable.
  const moves = activePos.flatMap(stock=>{
    const envelope = envelopes?.[positionKey(stock)];
    if (priceError || !currentQuote(envelope,stock.market ?? "NSE",today.getTime())) return [];
    const day = dayPnlInr(stock,envelope.quote?.change ?? null,usdInr);
    return day !== null && Number.isFinite(day) ? [day] : [];
  });
  const exitsToday = closedPos.filter(s=>isSameTradingDay(s.exitDate,today));
  const equityToday = exitsToday.flatMap(stock=>{
    const pnl = realisedPnlInr(stock,usdInr);
    return pnl !== null && Number.isFinite(pnl) ? [pnl] : [];
  });
  const todayRealisedExcluded = exitsToday.some(s=>currencyOf(s)==="USD" && usdInr===null);
  const contractsToday = fnoClosed.filter(t=>isSameTradingDay(t.exitDate,today));
  const components = [...moves,...equityToday,...contractsToday.map(t=>calcFnOPnL(t)).filter(Number.isFinite)];
  const dayAvailable = components.length > 0;
  const partialDay = components.length < activePos.length+exitsToday.length+contractsToday.length+fnoOpen.length;
  const todayPnl = components.reduce((sum,value)=>sum+value,0);

  const performers = activePos.filter(s => s.entryPrice > 0 && isValidPrice(s.cmp)).map(s => ({ ticker: s.ticker, pct: (s.cmp - s.entryPrice) / s.entryPrice * 100 })).sort((a, b) => b.pct - a.pct);
  const best  = performers[0];
  const worst = performers[performers.length - 1];

  useEffect(() => {
    const nextKey = selectedChartKey && activePos.some((s) => positionKey(s) === selectedChartKey)
      ? selectedChartKey
      : activePos[0]
        ? positionKey(activePos[0])
        : null;
    if (nextKey !== selectedChartKey) setSelectedChartKey(nextKey);
  }, [activePos, selectedChartKey]);

  const selectedChartStock     = activePos.find((s) => positionKey(s) === selectedChartKey) ?? activePos[0] ?? null;
  const dashboardMarket = selectedChartStock && candleMarket(selectedChartStock, activePos);
  const selectedChartPrice     = selectedChartStock ? quoteFor(prices, selectedChartStock) : undefined;
  const selectedChartDayPct = selectedChartStock && !priceError &&
    currentQuote(envelopes?.[positionKey(selectedChartStock)],selectedChartStock.market ?? "NSE",Date.now())
    ? selectedChartPrice?.changePercent ?? null : null;
  const fnoMarked=fnoOpen.length>0 && Number.isFinite(fnoUnrealised)
  const hasMarkedValue=totals.pricedCount>0
  const partialValue = totals.pricedCount < activePos.length || fnoOpen.length>0;
  const inrView = toInrStocks(live, usdInr);
  // `toInrStocks` drops USD rows when no rate exists, so every view built on it
  // must disclose the exclusion instead of presenting a partial INR picture.
  // Loading is not a failure: wait for the rate to settle null before warning.
  const inrViewIncomplete = hasUsd && !fxLoading && usdInr === null;
  const pricedUsd = activePos.filter(s=>currencyOf(s)==="USD" && isValidPrice(s.cmp));
  const nativeUsd = pricedUsd.reduce((sum,s)=>sum+s.cmp*s.quantity,0);
  const inrViewNote = inrViewIncomplete ? (
    <p className="zf-kpi-sub" role="status" style={{ color: "var(--amber)", marginTop: 6 }}>
      {fxLoading?"Loading FX. ":""}U.S. holdings are excluded from this INR view until the USD→INR rate is available.
    </p>
  ) : hasUsd && usdInr!==null ? <p className="c2-coverage">USD values including closed results translated at reporting FX, not transaction-date FX.</p> : null;
  const derivativeSummary = fnoClosed.length ? <p className="c2-coverage">
    F&amp;O realised (INR) / Gross {fnoMoney(summary.gross)} ({summary.grossCount}/{summary.closed})
    / Net {fnoMoney(summary.net)} ({summary.netCount}/{summary.closed}) / Net wins {summary.wins} of {summary.netCount} including {summary.flat} flat
  </p> : null;
  const sectors = getSectorAllocation(inrView).map(s=>({name:s.sector,val:s.value,pct:s.percentage})).sort((a,b)=>b.val-a.val)
  const SECTOR_COLORS = SECTOR_PALETTE;

  if (authLoading || (user && loadedScope !== user.id)) return (
    <div className="zf" style={{ alignItems:"center", justifyContent:"center" }} role="status" aria-live="polite">
      <div style={{ textAlign:"center" }}>
        <div className="zf-spin" style={{ width:32, height:32, border:"2.5px solid var(--bd-100)", borderTopColor:"var(--action-ink)", borderRadius:"50%", margin:"0 auto 12px" }} />
        <div style={{ fontSize:12, color:"var(--tx-400)", fontFamily:"var(--ff-mono)" }}>Loading your portfolio…</div>
      </div>
    </div>
  );

  if (!user) return (
    <>
      <style>{`
        .lp { min-height:100vh; background:hsl(220 16% 97%); font-family:var(--font-ui); display:flex; flex-direction:column; }
        .lp-nav { background:#fff; border-bottom:1px solid hsl(220 14% 89%); padding:0 40px; height:60px; display:flex; align-items:center; justify-content:space-between; }
        .lp-brand { display:flex; align-items:center; gap:10px; }
        .lp-logo { width:30px; height:30px; background:hsl(220 85% 48%); border-radius:8px; display:flex; align-items:center; justify-content:center; }
        .lp-name { font-size:16px; font-weight:700; color:hsl(220 25% 10%); letter-spacing:-.3px; }
        .lp-signin-btn { background:hsl(220 85% 48%); color:white; border:none; padding:8px 20px; border-radius:8px; font-size:13px; font-weight:600; cursor:pointer; font-family:inherit; transition:background .15s; }
        .lp-signin-btn:hover { background:hsl(220 85% 42%); }
        .lp-hero { flex:1; display:flex; flex-direction:column; align-items:center; justify-content:center; padding:60px 24px; text-align:center; }
        .lp-hero-badge { display:inline-flex; align-items:center; gap:6px; background:hsl(220 85% 48% / .08); color:hsl(220 85% 48%); border:1px solid hsl(220 85% 48% / .2); border-radius:20px; padding:5px 14px; font-size:11px; font-weight:700; text-transform:uppercase; letter-spacing:.08em; margin-bottom:24px; }
        .lp-hero-dot { width:5px; height:5px; border-radius:50%; background:hsl(152 70% 38%); }
        .lp-h1 { font-size:clamp(32px,5vw,52px); font-weight:800; color:hsl(220 25% 10%); line-height:1.1; letter-spacing:-1.5px; max-width:680px; margin-bottom:18px; }
        .lp-h1 span { color:hsl(220 85% 48%); }
        .lp-sub { font-size:16px; color:hsl(220 12% 52%); max-width:500px; line-height:1.6; margin-bottom:36px; }
        .lp-cta-row { display:flex; gap:10px; justify-content:center; flex-wrap:wrap; }
        .lp-cta-primary { background:hsl(220 85% 48%); color:white; border:none; padding:12px 30px; border-radius:9px; font-size:14px; font-weight:700; cursor:pointer; font-family:inherit; transition:all .15s; }
        .lp-cta-primary:hover { background:hsl(220 85% 42%); transform:translateY(-1px); }
        .lp-cta-ghost { background:transparent; color:hsl(220 85% 48%); border:1.5px solid hsl(220 14% 89%); padding:12px 30px; border-radius:9px; font-size:14px; font-weight:600; cursor:pointer; font-family:inherit; transition:all .15s; }
        .lp-cta-ghost:hover { background:hsl(220 85% 48% / .05); border-color:hsl(220 85% 48% / .3); }
        .lp-features { display:grid; grid-template-columns:repeat(3,1fr); gap:18px; max-width:840px; width:100%; margin-top:60px; }
        .lp-feat { background:#fff; border:1px solid hsl(220 14% 89%); border-radius:12px; padding:24px 20px; text-align:left; }
        .lp-feat-icon { width:38px; height:38px; border-radius:9px; background:hsl(220 85% 48% / .08); border:1px solid hsl(220 85% 48% / .18); display:flex; align-items:center; justify-content:center; margin-bottom:12px; font-size:18px; }
        .lp-feat-title { font-size:13.5px; font-weight:700; color:hsl(220 25% 10%); margin-bottom:6px; }
        .lp-feat-desc { font-size:12px; color:hsl(220 12% 52%); line-height:1.6; }
        @media(max-width:640px){ .lp-features{grid-template-columns:1fr;} .lp-h1{font-size:30px;} }
      `}</style>
      <div className="lp">
        <nav className="lp-nav">
          <div className="lp-brand">
            <div className="lp-logo">
              <svg width="14" height="14" viewBox="0 0 16 16" fill="none"><path d="M2 13L5.5 4.5L10 9L12 6.5L14 13H2Z" fill="white" /></svg>
            </div>
            <span className="lp-name">ZenFolio</span>
          </div>
          <button className="lp-signin-btn" onClick={() => setShowAuth(true)}>Sign in</button>
        </nav>
        <div className="lp-hero">
          <div className="lp-hero-badge"><div className="lp-hero-dot" />NSE Live Prices · AI-Powered</div>
          <h1 className="lp-h1">Track your <span>Indian stocks</span> like a pro trader</h1>
          <p className="lp-sub">Real-time portfolio tracking, AI-powered insights, trade journal, and sector analysis — built for NSE/BSE investors.</p>
          <div className="lp-cta-row">
            <button className="lp-cta-primary" onClick={() => setShowAuth(true)}>Get started free →</button>
            <button className="lp-cta-ghost" onClick={() => setShowAuth(true)}>Sign in to your account</button>
          </div>
          <div className="lp-features">
            {[
              { icon:"📊", title:"Live Portfolio Tracker", desc:"Real-time NSE prices via Upstox with 5-tier fallback. Watch your P&L update every 60 seconds during market hours." },
              { icon:"🤖", title:"AI Portfolio Analyst", desc:"Powered by Groq's Llama 3.3 70B. Get instant analysis, risk assessment, and actionable trade recommendations." },
              { icon:"📈", title:"Trade Journal & Analytics", desc:"Track every trade with entry/exit, win rate, sector allocation, and performance charts. Know what's working." },
            ].map(f => (
              <div key={f.title} className="lp-feat">
                <div className="lp-feat-icon">{f.icon}</div>
                <div className="lp-feat-title">{f.title}</div>
                <div className="lp-feat-desc">{f.desc}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
      <AuthModal open={showAuth} onOpenChange={setShowAuth} />
    </>
  );

  return (
    <>
      <div className="zf shell" data-section={tab}>
        <Dialog open={settingsOpen} onOpenChange={setSettingsOpen}>
          <DialogContent>
            <DialogHeader><DialogTitle>Account settings</DialogTitle></DialogHeader>
            <form className="c2-fields" onSubmit={e=>{e.preventDefault();void handleSaveDisplayName()}}>
              <label>Display name<input value={nameInput} maxLength={60} required onChange={e=>setNameInput(e.target.value)}/></label>
              <button disabled={nameSaving||!nameInput.trim()}>{nameSaving?"Saving…":"Save name"}</button>
            </form>
            <button onClick={()=>{setSettingsOpen(false);goTo("holdings")}}>Manage broker connections</button>
          </DialogContent>
        </Dialog>
        <div className="shell-trade-slot" ref={setTradeSlot} />
        <ApplicationShell active={tab} navigate={goTo} market={market} refresh={refresh}
          symbols={[
            ...live.map(s=>({label:s.ticker+" · "+(s.market ?? "NSE")+" · "+(s.stockName||"Equity")+" · Holdings",section:"holdings" as const,market:s.market ?? "NSE",symbol:s.ticker})),
            ...watchlist.map(w=>({label:w.stockName+" · Watchlist",section:"watchlist" as const,market:"NSE",symbol:w.stockName}))
          ]}
          find={(section,symbol)=>{setLookup({section,symbol});goTo(section)}}
          profile={()=>{setNameInput(displayName);setSettingsOpen(true)}}
          email={user.email ?? "Account"} signOut={signOut} onAdd={handlePortfolioAdd} triggerTarget={tradeSlot} />
        <main className="zf-content" ref={content} id="portfolio-content" tabIndex={-1}>
          <div className="c2-page" key={tab}>
            {unknownCurrency > 0 && <p className="c2-coverage" role="status">Currency unknown on {unknownCurrency} {unknownCurrency===1?"record":"records"}. Excluded from currency totals and charts.</p>}
            {tab === "overview" && (<>

              <div className="c2-overview">
              <p className="c2-coverage" role="status">{loadFailed?"Cloud load failed · local records only":priceError?"Refresh unavailable":quoteLabel} · Values may include stored prices.</p>
              <section className="zf-kpi-row" aria-label="Portfolio summary">
                <article className="zf-kpi zf-hero zf-a1" aria-labelledby="zf-kpi-value">
                  <div className="zf-kpi-lbl" id="zf-kpi-value"><Wallet size={14} aria-hidden="true" /> Portfolio value{fnoOpen.length>0 && <small>Equity only</small>}</div>
                  <div className="zf-kpi-sub">{hasMarkedValue && partialValue && "Partial · "}{totals.pricedCount} of {activePos.length} equities included · {priceError?"Stored prices":quoteLabel}</div>
                  <div style={{ display:"flex", alignItems:"flex-end", justifyContent:"space-between", gap:12, flexWrap:"wrap" }}>
                    <div className="zf-kpi-val">{hasMarkedValue?(current<0?"−":"")+formatNative(current,"INR"):"Unavailable"}</div>
                    {hasMarkedValue&&invested>0&&<span className="zf-hero-chip" style={!pnl?{color:"inherit",background:"transparent"}:undefined}>
                      {!pnl ? null : pnl > 0 ? <ArrowUpRight size={12} aria-hidden="true" /> : <ArrowDownRight size={12} aria-hidden="true" />}
                      {sign(pnl)}{fmt(Math.abs(pnl))} ({sign(pnlPct)}{Math.abs(pnlPct).toFixed(1)}%)
                    </span>}
                    {totals.fxPnlInr !== null && (
                      <span
                        className="zf-hero-chip"
                        title="Gain or loss from USD→INR moves, separate from price P&L"
                        style={{ background: "hsl(0 0% 100% / .14)" }}
                      >
                        FX {sign(totals.fxPnlInr)}{fmt(Math.abs(totals.fxPnlInr))}
                        {totals.fxEstimated ? " est." : ""}
                      </span>
                    )}
                  </div>
                  <div className="zf-kpi-sub">{hasMarkedValue?<>Unrealised on {fmt(invested)} invested</>:loadFailed?"Cloud data unavailable":activePos.length===0?"No open equity":unknownCurrency?"Incomplete currency coverage":totals.incomplete?"Awaiting FX":"Awaiting prices"} · {fnoOpen.length} open F&O excluded · {fnoOpen.length-pricedContracts.length} missing LTP</div>
                  {hasMarkedValue && invested>0 && current>=0 && (
                    <div className="zf-hero-split">
                      <div>Priced positions · Cost vs current value</div>
                      <div className="zf-hero-split-bar" aria-hidden="true">
                        <span style={{width:100*Math.min(current,invested)/Math.max(current,invested)+"%"}} />
                        <span style={{flex:1,background:current>=invested?"#56dfa6":"#ff9d99"}} />
                      </div>
                      <div className="zf-hero-split-legend">
                        <span>Cost {formatNative(invested,"INR",0)}</span>
                        <span>{current===invested?"Flat":current>invested?"Gain":"Loss"} {formatNative(current-invested,"INR",0)}</span>
                      </div>
                      <small>Full bar = {current>=invested?"current value":"cost before loss"}</small>
                    </div>
                  )}
                  <div className="c2-assets">
                    <span>Equity · INR<b>{totals.pricedCount?fmt(activeCurr):"—"}</b></span>
                    <span>F&O gross · INR ({pricedContracts.length}/{fnoOpen.length})<b>{fnoMarked?fmt(fnoUnrealised):"—"}</b></span>
                    <span>Today{dayAvailable&&partialDay?" (partial)":""}<b>{dayAvailable?sign(todayPnl)+fmt(Math.abs(todayPnl)):"Unavailable"}</b></span>
                  </div>
                  {inrViewIncomplete && (
                    <p className="zf-kpi-sub" role="status" style={{ color: "var(--amber)", marginTop: 6 }}>
                      USD holdings are excluded from INR totals until the USD→INR rate is available.
                      {pricedUsd.length>0 && <span> Priced USD subtotal {formatNative(nativeUsd,"USD")}</span>}
                    </p>
                  )}
                  {totals.unpricedCount > 0 && (
                    <p className="zf-kpi-sub" role="status" style={{ color: "var(--amber)", marginTop: 6 }}>
                      {totals.unpricedCount} open position{totals.unpricedCount === 1 ? "" : "s"}{" "}
                      {totals.unpricedCount === 1 ? "has" : "have"} no market price and{" "}
                      {totals.unpricedCount === 1 ? "is" : "are"} excluded from value, cost, and P&L totals.
                    </p>
                  )}
                  {fxCached && (
                    <p className="zf-kpi-sub" role="status" style={{ marginTop: 6 }}>
                      {fxUntimed
                        ? "Unverified FX excluded. No observation time."
                        : `Excluded cached USD→INR rate (as of ${fxAsOfDate}).`}
                    </p>
                  )}
                </article>

                <article className="zf-kpi zf-a2">
                  <div className="zf-kpi-lbl"><Zap size={14} aria-hidden="true" /> Today's P&amp;L</div>
                  <div className="zf-kpi-val zf-kpi-val-row" style={{ color: !dayAvailable ? undefined : todayPnl > 0 ? "var(--green)" : todayPnl < 0 ? "var(--red)" : undefined }}>
                    {dayAvailable && todayPnl > 0 && <ArrowUpRight size={18} aria-hidden="true" />}
                    {dayAvailable && todayPnl < 0 && <ArrowDownRight size={18} aria-hidden="true" />}
                    {dayAvailable ? sign(todayPnl)+fmt(Math.abs(todayPnl)) : "Unavailable"}
                  </div>
                  <div className="zf-kpi-sub">
                    {priceError?"Refresh unavailable":quoteLabel}
                  </div><div className="c2-facts">{dayAvailable&&partialDay&&"Partial · "}{moves.length} of {activePos.length} equities with daily changes{contractsToday.length>0 && " / F&O before charges"}</div>
                  {todayRealisedExcluded && (
                    <p className="zf-kpi-sub" role="status" style={{ color: "var(--amber)", marginTop: 6 }}>
                      USD realised P&L excluded until the USD→INR rate is available.
                    </p>
                  )}
                </article>

                <article className="zf-kpi c2-return"><div className="zf-kpi-lbl"><TrendingUp size={14} aria-hidden="true"/> Unrealised P&amp;L</div>
                  <div className="zf-kpi-val" style={{color:!hasMarkedValue||!pnl?undefined:pnl>0?"var(--green)":"var(--red)"}}>{hasMarkedValue?sign(pnl)+fmt(Math.abs(pnl)):"Unavailable"}</div>
                  <div className="zf-kpi-sub">On priced positions</div>
                  {best && <div className="c2-facts">Highest · {best.ticker} {best.pct.toFixed(1)}%
                    {performers.length>1 && <div>Lowest · {worst.ticker} {worst.pct.toFixed(1)}%</div>}</div>}
                </article>
                <article className="zf-kpi zf-a3">
                  <div className="zf-kpi-lbl"><TrendingUp size={14} aria-hidden="true" /> Priced capital</div>
                  <div className="zf-kpi-val">{hasMarkedValue?fmt(invested):"Unavailable"}</div>
                  <div className="zf-kpi-sub">{activePos.length} active · {closedPos.length} closed equity</div><div className="c2-facts">{totals.pricedCount} priced · {totals.unpricedCount} unpriced<br/>{fnoOpen.length} open F&O</div>
                </article>

                <article className="zf-kpi zf-a4">
                  <div className="zf-kpi-lbl"><Award size={14} aria-hidden="true" /> Equity win rate</div>
                  <div className="zf-kpi-val" style={{ color: closedStocks.length === 0 ? "var(--tx-400)" : undefined }}>
                    {closedStocks.length > 0 ? `${winRate.toFixed(0)}%` : "—"}
                  </div>
                  <div className="zf-kpi-sub">
                        Equity realised{realisedRows.length<closedPos.length && " (partial)"}{" "}
                    {totalRealised === null ? (
                      <span style={{ color: "var(--tx-400)", fontFamily: "var(--ff-mono)" }}>—</span>
                    ) : (
                      <span style={{ color: !totalRealised ? undefined : totalRealised > 0 ? "var(--green)" : "var(--red)", fontWeight:650, fontFamily:"var(--ff-mono)" }}>
                        {sign(totalRealised)}{fmt(Math.abs(totalRealised))}
                      </span>
                    )}
                    {usdInr!==null && realisedRows.some(s=>currencyOf(s)==="USD") && <small> · Reporting FX, not historical FX</small>}
                    <div className="c2-facts">Equity wins {winners.length} · Losses {closedStocks.filter(s=>calcProfitLoss(s)<0).length}{closedStocks.length<closedPos.length && " · Partial · missing exits"}</div>
                  </div>
                </article>
              </section>


              {/* Mid Row: Holdings breakdown + Sector */}
              <div className="zf-mid-row zf-a5">
                <section className="zf-card" aria-labelledby="zf-breakdown-title">
                  <div className="zf-card-head">
                    <div>
                      <h2 className="zf-card-title" id="zf-breakdown-title">Holdings breakdown</h2>
                      <div style={{ fontSize:11.5, color:"var(--tx-400)", marginTop:3 }}>{breakdownMetric==="compare"?"Largest priced equities · Outline = cost · Fill = value":"Top positions by "+(breakdownMetric === "value" ? "current value" : breakdownMetric === "invested" ? "amount invested" : "unrealised P&L")}</div>
                    </div>
                    <div className="zf-seg" role="group" aria-label="Breakdown metric">
                      {([["compare","Compare"],["value","Value"],["invested","Invested"],["pnl","P&L"]] as const).map(([id, label]) => (
                        <button key={id} type="button" aria-pressed={breakdownMetric === id} onClick={() => setBreakdownMetric(id)}>{label}</button>
                      ))}
                    </div>
                  </div>
                  {inrViewNote}
                  <HoldingsBreakdown stocks={inrView} metric={breakdownMetric} />
                </section>

                <section className="zf-card zf-sector-side" aria-labelledby="zf-sector-title">
                  <div className="zf-card-head">
                    <h2 className="zf-card-title" id="zf-sector-title">Sector weights</h2>
                    <button type="button" className="zf-card-link" onClick={() => goTo("sector")}>Details</button>
                  </div>
                  {inrViewNote}
                  {sectors.length === 0 ? (
                    <div className="zf-empty">No sector exposure yet.</div>
                  ) : (
                    <>
                      <p className="c2-caption">Active equity · Invested cost in INR · Includes holdings without quotes. F&O excluded.</p>
                      <div className="zf-sector-list">
                        {sectors.map((s, i) => (
                          <div key={s.name} className="zf-sector-item">
                            <div className="zf-sector-row">
                              <span className="zf-sector-name">{s.name==="Other"?"Other / unclassified":s.name}</span>
                              <span className="zf-sector-pct">{fmt(s.val)} · {s.pct.toFixed(1)}%</span>
                            </div>
                            <div className="zf-sector-bar" aria-hidden="true">
                              <div className="zf-sector-fill" style={{ width:`${s.pct}%`, background:SECTOR_COLORS[i % SECTOR_COLORS.length] }} />
                            </div>
                          </div>
                        ))}
                      </div>
                    </>
                  )}
                </section>
              </div>

              {/* Bot Row: Holdings + Watchlist */}
              <div className="zf-bot-row zf-a6">
                <section className="zf-card" aria-labelledby="zf-holdings-title">
                  <div className="zf-card-head">
                    <h2 className="zf-card-title" id="zf-holdings-title">Current holdings</h2>
                    <button type="button" className="zf-card-link" onClick={() => goTo("holdings")}>View all</button>
                  </div>
                  <div className="zf-card-body">
                    <div className="zf-tbl-head" aria-hidden="true">
                      <span className="zf-th">Asset</span>
                      <span className="zf-th r">Qty</span>
                      <span className="zf-th r">Avg</span>
                      <span className="zf-th r">Mark</span>
                      <span className="zf-th r">P&amp;L</span>
                    </div>
                    {activePos.length === 0 ? (
                      <div className="zf-empty">
                        No active holdings.{" "}
                        <button type="button" className="zf-link-btn" onClick={() => goTo("holdings")}>Add a position</button>
                      </div>
                    ) : activePos.slice(0, 7).map((s) => {
                      const priced = isValidPrice(s.cmp);
                      const pl    = priced && s.entryPrice > 0 ? (s.cmp - s.entryPrice) / s.entryPrice * 100 : null;
                      const plAmt = priced ? (s.cmp - s.entryPrice) * s.quantity : null;
                      const pos   = (plAmt ?? 0) >= 0;
                      const initials = <CompanyArtwork market={s.market ?? "NSE"} ticker={s.ticker} />;
                      const selected = selectedChartStock !== null && positionKey(selectedChartStock) === positionKey(s);
                      const priceUnavailable = plAmt === null || pl === null;
                      return (
                        <button key={positionKey(s)} type="button" className={`zf-trow${selected ? " selected" : ""}`}
                          aria-pressed={selected}
                          aria-label={priceUnavailable
                            ? `${s.stockName ?? s.ticker}: ${s.quantity} shares, average ${formatNative(s.entryPrice,currencyOf(s),2)}, last price unavailable, P&L unavailable. Show in price chart`
                            : `${s.stockName ?? s.ticker}: ${s.quantity} shares, average ${formatNative(s.entryPrice,currencyOf(s),2)}, last ${formatNative(s.cmp,currencyOf(s),2)}, ${plAmt===0?"flat":pos ? "gain" : "loss"} ${Math.abs(pl ?? 0).toFixed(1)} percent. Show in price chart`}
                          onClick={() => setSelectedChartKey(positionKey(s))}>
                          <span className="zf-stock-cell">
                            <span className="zf-logo-wrap" aria-hidden="true">
                              {initials}
                            </span>
                            <span style={{ minWidth:0 }}>
                              <span className="zf-ticker-name" style={{ display:"block" }}>{s.stockName ?? s.ticker}</span>
                              <span className="zf-sector-tag">{s.sector}</span>
                            </span>
                          </span>
                          <span className="zf-td r">{s.quantity}</span>
                          <span className="zf-td r">{formatNative(s.entryPrice,currencyOf(s),2)}</span>
                          <span className="zf-td r">{priced ? `${formatNative(s.cmp,currencyOf(s),2)}` : "—"}</span>
                          <span style={{ textAlign:"right" }}>
                            {plAmt === null ? (
                              <span className="zf-pl" style={{ display:"block", color:"var(--muted-foreground)" }}>—</span>
                            ) : (
                              <span className="zf-pl" style={{ display:"block", color:!plAmt?undefined:pos?"var(--green)":"var(--red)" }}>
                                {sign(plAmt)}{formatNative(Math.abs(plAmt),currencyOf(s),2)}
                              </span>
                            )}
                            {pl === null ? (
                              <span className="zf-pl-sub" style={{ display:"block", color:"var(--muted-foreground)" }}>—</span>
                            ) : (
                              <span className="zf-pl-sub" style={{ display:"block", color:!plAmt?undefined:pos?"var(--green)":"var(--red)" }}>
                                {sign(pl)}{Math.abs(pl).toFixed(1)}%
                              </span>
                            )}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </section>

                <section className="zf-card" aria-labelledby="zf-wl-title">
                  <div className="zf-card-head">
                    <h2 className="zf-card-title" id="zf-wl-title">Watchlist</h2>
                    <button type="button" className="zf-card-link" onClick={() => goTo("watchlist")}>
                      {watchlist.length > 0 ? "Manage" : "+ Add"}
                    </button>
                  </div>
                  <p className="c2-caption">Stored prices are historical · Only current quotes can trigger signals</p>
                  <div className="zf-card-body" style={{ flex:1 }}>
                    {watchlist.length === 0 ? (
                      <div className="zf-empty">
                        Nothing on your watchlist yet.{" "}
                        <button type="button" className="zf-link-btn" onClick={() => goTo("watchlist")}>Add a symbol</button>
                      </div>
                    ) : watchlist.slice(0, 5).map((w) => {
                      const {entryZoneLow:low,entryZoneHigh:high}=w
                      const company=activePos.find(s=>s.ticker===w.stockName && (s.market ?? "NSE")==="NSE")?.stockName
                      const currentPrice = signals["NSE:"+w.stockName]?.price;
                      const mark = currentPrice ? formatNative(currentPrice,"INR",2)+" current" : isValidPrice(w.cmp) ? formatNative(w.cmp,"INR",2)+" stored" : "No quote"
                      const distance=currentPrice ? getWatchlistStatus(w,currentPrice).label : !isValidPrice(w.cmp) ? "Awaiting quote"
                        : !isValidPrice(low)||!isValidPrice(high)||high<low ? "Zone unavailable"
                        : w.cmp<low ? formatNative(low-w.cmp,"INR")+" below"
                        : w.cmp>high ? formatNative(w.cmp-high,"INR")+" above" : "Within zone"
                      return (
                        <button key={w.stockName} type="button" className="zf-wl-row"
                          aria-label={w.stockName+", "+mark+". "+distance+". Open watchlist"}
                          onClick={()=>goTo("watchlist")}>
                          <span style={{ display:"flex", alignItems:"center", gap:10, minWidth:0 }}>
                            <span aria-hidden="true" className="zf-logo-wrap" style={{ width:34, height:34 }}>
                              <CompanyArtwork market="NSE" ticker={w.stockName} length={3} />
                            </span>
                            <span style={{ minWidth:0 }}>
                              <strong className="zf-wl-name">{w.stockName}</strong>
                              <span className="zf-wl-sub" style={{ display:"block" }}>{company || w.sector || "NSE"}</span>
                            </span></span>
                          <span className="zf-wl-zone" data-missing={!isValidPrice(w.cmp)}>
                            Entry ₹{low.toLocaleString("en-IN")}–{high.toLocaleString("en-IN")}
                            <small>{distance}</small>
                          </span>

                          <span style={{ textAlign:"right" }}>
                            <span className="zf-wl-price" style={{ display:"block" }}>{mark}
                            </span>
                          </span>
                        </button>
                      );
                    })}

                    <button type="button" className="zf-ai-teaser" onClick={() => goTo("ai")}>
                      <span style={{ display:"flex", alignItems:"center", gap:6, marginBottom:6 }}>
                        <Sparkles size={13} color="var(--action-ink)" aria-hidden="true" />
                        <span style={{ fontSize:11.5, fontWeight:650, color:"var(--tx-900)" }}>AI insights</span>
                      </span>
                      <span style={{ display:"block", fontSize:12, lineHeight:1.55, color:"var(--tx-500)" }}>
                        {activePos.length > 0 && best
                          ? <>Ask for a review of your positions. Highest recorded return: <strong style={{ color:"var(--tx-900)", fontFamily:"var(--ff-mono)" }}>{best.ticker} {sign(best.pct)}{Math.abs(best.pct).toFixed(1)}%</strong>.</>
                          : <>Add holdings to get an AI review of risk and allocation.</>
                        }
                      </span>
                      <span style={{ display:"inline-block", marginTop:8, fontSize:11.5, fontWeight:650, color:"var(--action-ink)" }}>Review observations</span>
                    </button>
                    <button className="c2-rule" onClick={()=>goTo("alerts")}>Price alerts · {alerts.length} saved
                      {alerts.slice(0,2).map(a=><span key={a.id}>{a.ticker} · {a.direction} {formatNative(a.targetPrice,"INR")}</span>)}
                    </button>
                  </div>
                </section>
              </div>

              </div>
              {/* F&O Positions */}
              <section className="zf-card zf-a6" aria-labelledby="zf-fno-title">
                <div className="zf-card-head">
                  <div style={{ display:"flex", alignItems:"center", gap:9 }}>
                    <h2 className="zf-card-title" id="zf-fno-title">F&amp;O positions</h2>
                    <span className="zf-card-badge">{fnoOpen.length} open</span>
                    {fnoClosed.length > 0 && <span style={{ fontSize:11.5, color:"var(--tx-400)", fontFamily:"var(--ff-mono)" }}>· {fnoClosed.length} closed</span>}
                  </div>
                  <div className="zf-card-meta">
                    <button type="button" className="zf-card-link" onClick={() => { goTo("trades", "fno"); }}>
                      {fnoOpen.length > 0 ? "Manage F&O →" : "+ Add F&O trade"}
                    </button>
                  </div>
                </div>
                  {!summary.grossCount && summary.closed>0 && <p role="status" className="c2-caption">Closed F&amp;O results unavailable. Check direction and settlement.</p>}
                  {summary.closed>0 && <p className="c2-caption">Net realised {fnoMoney(summary.net)} ({summary.netCount}/{summary.closed}). Net win rate includes flat trades and excludes unknown results.</p>}
                <div className="zf-fno-metrics">
                  {([
                    { lbl:"Open positions", val:String(fnoOpen.length), sub:"Gross before charges", clr:"var(--tx-900)" },
                    { lbl:"Unrealised P&L", val:fnoMarked?`${sign(fnoUnrealised)}${fmt(Math.abs(fnoUnrealised))}`:"Unavailable", sub:`${pricedContracts.length}/${fnoOpen.length} priced · gross`, clr:!fnoUnrealised?"var(--tx-500)":fnoUnrealised>0?"var(--green)":"var(--red)" },
                    { lbl:"Gross realised P&L", val:fnoMoney(fnoRealised), sub:summary.grossCount+"/"+summary.closed+" closed", clr:!fnoRealised?"var(--tx-500)":fnoRealised>0?"var(--green)":"var(--red)" },
                    { lbl:"Net win rate", val:summary.winRate, sub:summary.netCount?summary.wins+"/"+summary.netCount+" profitable":"No verified net", clr:"var(--tx-900)" },
                  ] as const).map((m) => (
                    <div key={m.lbl} className="zf-fno-metric">
                      <div className="zf-fno-lbl">{m.lbl}</div>
                      <div className="zf-fno-val" style={{ color:m.clr }}>{m.val}</div>
                      <div className="zf-fno-sub">{m.sub}</div>
                    </div>
                  ))}
                </div>
                {fnoOpen.length === 0 ? (
                  <div style={{ padding:"18px 20px", display:"flex", alignItems:"center", justifyContent:"space-between", gap:14, flexWrap:"wrap" }}>
                    <div>
                      <div style={{ fontSize:13, fontWeight:600, color:"var(--tx-700)", marginBottom:2 }}>No open F&amp;O positions</div>
                      <div style={{ fontSize:12, color:"var(--tx-400)" }}>Futures and options you add under Trades → F&amp;O appear here.</div>
                    </div>
                    <button type="button" className="zf-btn-primary" onClick={() => { goTo("trades", "fno"); }}>
                      + Add F&amp;O trade
                    </button>
                  </div>
                ) : (
                  <div style={{ overflowX:"auto" }}>
                    <table className="zf-fno-tbl">
                      <caption className="zf-sr-only">Open F&amp;O positions</caption>
                      <thead>
                        <tr>
                          {(["Instrument","Type","Strike","Expiry","Lots×Size","Entry","LTP","P&L","Status"] as const).map(h => (
                            <th key={h} scope="col" style={{
                              textAlign: (["Entry","LTP","P&L"] as string[]).includes(h) ? "right" : (["Type","Status"] as string[]).includes(h) ? "center" : "left",
                            }}>{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {fnoOpen.map(t => {
                          const marked = Number.isFinite(openGross(t,evidence));
                          const fPnl = openGross(t,evidence);
                          const pct  = t.entryPrice > 0 ? fPnl/(t.entryPrice*t.lots*t.lotSize)*100 : 0;
                          const pos  = fPnl >= 0;
                          const typeTone = t.instrumentType === "CE" ? "green" : t.instrumentType === "PE" ? "red" : "blue";
                          const ed = fmtExpiry(t.expiry);
                          return (
                            <tr key={t.id} tabIndex={0}
                              aria-label={`${t.symbol} ${t.instrumentType}, open. Manage in Trades`}
                              onClick={() => { goTo("trades", "fno"); }}
                              onKeyDown={e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); goTo("trades", "fno"); } }}>
                              <td>
                                <div style={{ fontSize:12.5, fontWeight:700, color:"var(--tx-900)" }}>{t.symbol} / {fnoResult(t).side}</div>
                                {t.notes && <div style={{ fontSize:10.5, color:"var(--tx-400)", marginTop:1, maxWidth:150, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{t.notes}</div>}
                              </td>
                              <td style={{ textAlign:"center" }}>
                                <span className={`zf-tag zf-chip-${typeTone}`}>{t.instrumentType}</span>
                              </td>
                              <td style={{ fontFamily:"var(--ff-mono)", fontSize:12, color:"var(--tx-500)" }}>{t.strike ? `₹${t.strike.toLocaleString("en-IN")}` : "—"}</td>
                              <td style={{ fontSize:12, fontWeight:600, color:"var(--tx-700)", whiteSpace:"nowrap" }}>{ed}</td>
                              <td style={{ fontFamily:"var(--ff-mono)", fontSize:12, color:"var(--tx-500)" }}>{t.lots} × {t.lotSize.toLocaleString("en-IN")}</td>
                              <td style={{ fontFamily:"var(--ff-mono)", fontSize:12, color:"var(--tx-500)", textAlign:"right" }}>₹{t.entryPrice.toFixed(2)}</td>
                              <td style={{ textAlign:"right" }}>
                                <div style={{ fontFamily:"var(--ff-mono)", fontSize:12, fontWeight:600, color:"var(--tx-900)", display:"flex", alignItems:"center", justifyContent:"flex-end", gap:4, fontVariantNumeric:"tabular-nums" }}>
                                  {isValidPrice(t.ltp) ? formatNative(t.ltp, "INR", 2)+" ref." : "Unavailable"}
                                </div>
                              </td>
                              <td style={{ textAlign:"right" }}>
                                <div style={{ fontFamily:"var(--ff-mono)", fontSize:12.5, fontWeight:700, color:!marked||fPnl===0?undefined:pos?"var(--green)":"var(--red)" }}>{marked ? sign(fPnl)+fmt(Math.abs(fPnl)) : "—"}</div>
                                <div style={{ fontFamily:"var(--ff-mono)", fontSize:10.5, color:!marked||fPnl===0?undefined:pos?"var(--green)":"var(--red)" }}>{marked && <>{sign(pct)}{Math.abs(pct).toFixed(1)}%</>}</div>
                              </td>
                              <td style={{ textAlign:"center" }}>
                                <span className="zf-tag zf-tag-pill zf-chip-blue">Open</span>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>

              {/* Price chart */}
              <section className="zf-card zf-a6" aria-labelledby="zf-candle-title">
                <div className="zf-card-head">
                  <div style={{ minWidth:0 }}>
                    <h2 className="zf-card-title" id="zf-candle-title">
                      {selectedChartStock ? `${selectedChartStock.ticker} · Price` : "Price chart"}
                    </h2>
                    {activePos.length > 0 && (
                      <div style={{ display:"flex", gap:6, marginTop:8, flexWrap:"wrap" }} role="group" aria-label="Chart symbol">
                        {activePos.slice(0, 8).map((stock) => (
                          <button key={positionKey(stock)} type="button" className="zf-chip-btn"
                            aria-pressed={selectedChartKey !== null && positionKey(stock) === selectedChartKey}
                            onClick={() => setSelectedChartKey(positionKey(stock))}>
                            {stock.ticker}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                  <div style={{ display:"flex", alignItems:"center", gap:12, flexWrap:"wrap" }}>
                    {selectedChartStock && (
                      <div style={{ textAlign:"right" }}>
                        <div style={{ fontFamily:"var(--ff-mono)", fontSize:18, fontWeight:600, color:"var(--tx-900)", fontVariantNumeric:"tabular-nums" }}>{isValidPrice(selectedChartStock.cmp) ? formatNative(selectedChartStock.cmp, selectedChartStock.currency, 2) : "—"}</div>
                        <div style={{ fontSize:11, fontWeight:600, fontFamily:"var(--ff-mono)", color:!selectedChartDayPct ? "var(--muted-foreground)" : selectedChartDayPct >= 0 ? "var(--green)" : "var(--red)" }}>
                          {selectedChartDayPct === null
                            ? "— today"
                            : `${sign(selectedChartDayPct)}${Math.abs(selectedChartDayPct).toFixed(2)}% today`}
                        </div>
                      </div>
                    )}
                    <div className="zf-seg mono" role="group" aria-label="Chart range">
                      {(["1d","5d","1mo"] as const).map((r) => (
                        <button key={r} type="button" aria-pressed={dashboardCandleRange === r} onClick={() => setDashboardCandleRange(r)}>{r}</button>
                      ))}
                    </div>
                  </div>
                </div>
                <div style={{ padding:"10px 16px 14px" }}>
                  {selectedChartStock && !dashboardMarket ? <p>Chart unavailable for this listing.</p> : selectedChartStock && dashboardMarket
                    ? <DashboardCandlestick key={darkMode ? "dark" : "light"} ticker={selectedChartStock.ticker} market={dashboardMarket} range={dashboardCandleRange} />
                    : <div className="zf-empty" style={{ height:220, display:"flex", alignItems:"center", justifyContent:"center" }}>Add an active position to view its price chart.</div>
                  }
                </div>
              </section>
            </>)}

            {/* ══════════ OTHER TABS ══════════ */}
            {tab !== "overview" && (
              <div key={tab} className="zf-tab-panel" >
                {tab === "holdings" && (
                  <div className="zf-tab-stack">
                    {inrViewNote}
                    <section className="c2-balances" aria-label="Active equity in INR">
                      {[
                        ["Equity value",totals.valueInr],
                        ["Priced capital",totals.investedInr],
                        ["Unrealised P&L",totals.pricePnlInr],
                      ].map(([label,n])=><article key={label}><span>{label}</span><strong>{totals.pricedCount?(Number(n)<0?"−":"")+formatNative(Number(n),"INR",2):"Unavailable"}</strong></article>)}
                      <article><span>{priceError?"Refresh unavailable":quoteLabel}</span><strong>{totals.pricedCount} of {activePos.length} priced{totals.incomplete && (unknownCurrency ? " · Partial" : " · Partial · USD excluded")}</strong></article>
                    </section>
                    <PortfolioTable lookup={lookup.section==="holdings"?lookup:undefined}
                      stocks={live}
                      usdInr={usdInr}
                      onImport={handlePortfolioImport}
                      onEdit={handlePortfolioEdit}
                      onDelete={handlePortfolioDelete}
                    />
                    {user && <BrokerSyncCard userId={user.id} onApplied={reloadPortfolio} />}
                  </div>
                )}
                {tab === "trades" && (
                  <div style={{ display:"flex", flexDirection:"column", height:"100%" }}>
                    <div className="zf-subtabs" role="tablist" aria-label="Trade type">
                      {([
                        { id:"equity", label:"Equity trades", count: trades.length },
                        { id:"fno",    label:"F&O positions", count: fnoTrades.length },
                      ] as const).map(st => (
                        <button key={st.id} type="button" role="tab" id={`zf-subtab-${st.id}`}
                          className="zf-subtab"
                          aria-selected={tradesSubTab === st.id}
                          aria-controls="zf-trades-panel"
                          tabIndex={tradesSubTab === st.id ? 0 : -1}
                          onClick={() => setTradesSubTab(st.id)}
                          onKeyDown={e => {
                            if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
                              e.preventDefault();
                              const next = st.id === "equity" ? "fno" : "equity";
                              setTradesSubTab(next);
                              document.getElementById(`zf-subtab-${next}`)?.focus();
                            }
                          }}>
                          {st.label}
                          <span className="zf-subtab-count">{st.count}</span>
                        </button>
                      ))}
                    </div>
                    <div id="zf-trades-panel" role="tabpanel" aria-labelledby={`zf-subtab-${tradesSubTab}`} style={{ flex:1, overflow:"auto", minHeight:0 }}>
                      {tradesSubTab === "equity" && <TradeStrategyTable onCreate={handleCreateSetup} signals={signals} trades={trades} onEdit={handleTradeEdit} onDelete={handleTradeDelete} />}
                      {tradesSubTab === "fno"    && <FnOTable evidence={evidence} onEvidence={setEvidence} trades={fnoTrades} onUpdate={handleFnoTradesUpdate} />}
                    </div>
                  </div>
                )}
                {tab === "watchlist" && <WatchlistTable signals={signals} lookup={lookup.section==="watchlist"?lookup:undefined} watchlist={watchlist} onAdd={handleWatchlistAdd} onEdit={handleWatchlistEdit} onDelete={handleWatchlistDelete} />}
                {tab === "news"      && <StockNewsFeed stocks={live} />}
                {tab === "charts"    && <>{hasUsd&&<label className="c2-filter">Chart currency <select value={chartCurrency} onChange={e=>setChartCurrency(e.target.value==="USD"?"USD":"INR")}><option>INR</option><option>USD</option></select></label>}
              <PortfolioCharts key={chartCurrency} stocks={live.filter(s=>currencyOf(s)===(hasUsd?chartCurrency:"INR"))} /></>}
                {tab === "analytics" && <>{inrViewNote}{derivativeSummary}{fnoOpen.length>0 && <p className="c2-coverage">F&amp;O open gross {fnoMoney(fnoUnrealised)} ({pricedContracts.length}/{fnoOpen.length} priced). Equity risk metrics exclude derivatives.</p>}<TradeAnalytics stocks={inrView} /><RiskAnalysis stocks={inrView} trades={trades} onEditTrade={handleTradeEdit}/></>}
                {tab === "history"   && <>{inrViewNote}<TradeHistory stocks={inrView} derivatives={fnoClosed} /></>}
                {tab === "journal"   && <TradeJournal stocks={stocks} onUpdateNotes={handleJournalNotesUpdate} />}
                {tab === "sector"    && <>{inrViewNote}<p className="c2-coverage">Active equity at invested cost · Other includes unclassified positions · {totals.unpricedCount} without a price</p><SectorDiversification stocks={inrView} /></>}
                {tab === "alerts"    && <PriceAlerts onEditAlert={handleAlertEdit} alerts={alerts} onAddAlert={handleAlertAdd} onDeleteAlert={handleAlertDelete} onDismissAlert={handleAlertDismiss} />}
                {tab === "ai" && <>
                  <section className="c2-observations">
                    <div><h2>Portfolio observations</h2>
                    <p>INR reporting view · {totals.pricedCount} of {activePos.length} open equities valued after price and FX checks
                    {sectors.length>0 && <> · {sectors[0].name} accounts for {sectors[0].pct.toFixed(1)}% of invested equity in this INR view</>}</p>
                    {inrViewNote}</div>
                    <button type="button" onClick={()=>goTo("sector")}>View exposure</button>
                  </section>
                  {hasUsd&&<p role="status">Analysis covers INR positions only. USD positions are excluded.</p>}<AIInsights stocks={live} reportingFx={usdInr} /></>}
                {/* Export keeps native rows so a CSV never mixes currencies silently. */}
                {tab === "export"    && <ExportPortfolio evidence={evidence} stocks={live} fnoTrades={fnoTrades} usdInr={usdInr} />}
              </div>
            )}
        </div></main>
      </div>

      <AuthModal open={showAuth} onOpenChange={setShowAuth} />
    </>
  );
}

// ─── Chart colours ────────────────────────────────────────────────────────────
// lightweight-charts draws on canvas and needs concrete colour strings, so the
// .zf tokens are resolved at chart creation. Fallbacks mirror those tokens for
// environments without the stylesheet (e.g. tests).
const CHART_FALLBACK = {
  light: { up: "hsl(156 72% 27%)", down: "hsl(356 70% 44%)", text: "hsl(230 11% 43%)", grid: "hsl(230 24% 93%)", border: "hsl(230 24% 89%)" },
  dark:  { up: "hsl(152 62% 56%)", down: "hsl(356 86% 68%)", text: "hsl(228 12% 60%)", grid: "hsl(230 22% 100% / .05)", border: "hsl(230 22% 100% / .08)" },
} as const;

function readChartColors(el: HTMLElement) {
  const scope = el.closest(".zf") ?? document.documentElement;
  const css = getComputedStyle(scope);
  const fb = document.documentElement.classList.contains("dark") ? CHART_FALLBACK.dark : CHART_FALLBACK.light;
  const v = (name: string, fallback: string) => css.getPropertyValue(name).trim() || fallback;
  return {
    up: v("--green", fb.up),
    down: v("--red", fb.down),
    text: v("--tx-400", fb.text),
    grid: v("--bd-50", fb.grid),
    border: v("--bd-100", fb.border),
  };
}

// ─── Dashboard Candlestick (lightweight-charts v5.1) ───────────────────────────────
function DashboardCandlestick({ ticker, market = "NSE", range }: { ticker: string; market?: Market; range: "1d"|"5d"|"1mo" }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<import("lightweight-charts").IChartApi>(null);
  const seriesRef = useRef<import("lightweight-charts").ISeriesApi<"Candlestick">>(null);
  const [status, setStatus] = useState<"loading"|"ok"|"error">("loading");
  const [errMsg, setErrMsg] = useState("");
  // The chart is created asynchronously; the data effect waits for it so the
  // first ticker/range load is not skipped.
  const [ready, setReady] = useState(false);

  // Init chart once
  useEffect(() => {
    if (!containerRef.current) return;
    let destroyed = false;
    let isMounted = true;

    (async () => {
      try {
        // Dynamic import with validation
        const lwc = await import("lightweight-charts");

        if (destroyed || !isMounted) return;

        const createChart = lwc.createChart;
        const ColorType = lwc.ColorType;
        const CandlestickSeries = lwc.CandlestickSeries;

        // Validate exports
        if (!createChart || !ColorType) {
          console.error("Missing exports from lightweight-charts:", { createChart, ColorType });
          setStatus("error");
          setErrMsg("lightweight-charts module missing exports. Check console.");
          return;
        }

        if (typeof createChart !== 'function') {
          console.error("createChart is not a function:", typeof createChart);
          setStatus("error");
          setErrMsg("createChart is not a function");
          return;
        }

        // Colours come from the .zf tokens in src/styles/dashboard.css, so the
        // chart always matches the active theme (it is re-created on theme
        // change via its `key`). up = --green, down = --red.
        const c = readChartColors(containerRef.current!);
        const chart = createChart(containerRef.current!, {
          width: containerRef.current!.clientWidth,
          height: 220,
          layout: {
            background: { type: ColorType.Solid, color: "transparent" },
            textColor: c.text,
            fontFamily: '"Segoe UI", system-ui, sans-serif',
          },
          grid: {
            vertLines: { visible: false },
            horzLines: { color: c.grid },
          },
          crosshair: { mode: 1 },
          rightPriceScale: { borderColor: c.border },
          timeScale: {
            borderColor: c.border,
            timeVisible: range === "1d",
            secondsVisible: false,
          },
          handleScroll: true,
          handleScale: true,
        });

        // Use the v5.1 API: addSeries(CandlestickSeries, options)
        const { up, down } = c;
        const series = chart.addSeries(CandlestickSeries, {
          upColor: up, downColor: down,
          borderUpColor: up, borderDownColor: down,
          wickUpColor: up, wickDownColor: down,
        });

        if (isMounted && !destroyed) {
          chartRef.current = chart;
          seriesRef.current = series;
          setReady(true);

          if(typeof ResizeObserver==="undefined")return
          const ro = new ResizeObserver(() => {
            if (containerRef.current && chartRef.current && !destroyed) {
              chartRef.current.applyOptions({ width: containerRef.current.clientWidth });
            }
          });
          ro.observe(containerRef.current!);

          return () => { destroyed = true; ro.disconnect(); };
        }
      } catch (e) {
        console.error("Dashboard candlestick error:", e);
        if (isMounted) {
          setStatus("error");
          setErrMsg(`Error: ${e instanceof Error ? e.message : 'Failed to load chart'}`);
        }
      }
    })();

    return () => {
      destroyed = true;
      isMounted = false;
      if (chartRef.current) { chartRef.current.remove(); chartRef.current = null; seriesRef.current = null; }
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Fetch OHLC on ticker/range change.
  // Routed through the authenticated /api/candles endpoint rather than calling
  // Yahoo from the browser: the provider URL would otherwise carry the user's
  // holdings symbol in a third-party request, and the ticker is user-supplied
  // so it must not be interpolated into a URL unencoded.
  useEffect(() => {
    if (!ready || !seriesRef.current) return;
    setStatus("loading");

    let cancelled = false;
    fetchCandles({ market, ticker }, range)
      .then(envelope => {
        if (cancelled) return;
        const candles = envelope.candles
          .map(c => ({ time: c.time as UTCTimestamp, open: c.open, high: c.high, low: c.low, close: c.close }))
          .filter(c => c.open > 0 && c.close > 0)
          .filter((c, i, a) => i === 0 || c.time > a[i-1].time);
        if (!candles.length) { setStatus("error"); setErrMsg(envelope.warnings[0] ?? "Empty candle data for this range."); return; }
        seriesRef.current?.setData(candles);
        chartRef.current?.timeScale().fitContent();
        setStatus("ok");
      })
      .catch(() => { if (!cancelled) { setStatus("error"); setErrMsg("Network error fetching chart data."); } });

    return () => { cancelled = true; };
  }, [ticker, market, range, ready]);

  return (
    <div style={{ position:"relative", minHeight:220 }} aria-busy={status === "loading"}>
      {status === "loading" && (
        <div style={{ position:"absolute", inset:0, display:"flex", flexDirection:"column", justifyContent:"flex-end", gap:8, padding:"12px 4px", zIndex:10 }} role="status">
          <span className="zf-sr-only">Loading price chart</span>
          <div style={{ display:"flex", alignItems:"flex-end", gap:6, height:150 }} aria-hidden="true">
            {[52, 68, 44, 80, 62, 90, 74, 58, 84, 70, 96, 66].map((h, i) => (
              <div key={i} className="zf-skeleton" style={{ flex:1, height:`${h}%` }} />
            ))}
          </div>
          <div className="zf-skeleton" style={{ height:8, width:"100%" }} aria-hidden="true" />
        </div>
      )}
      {status === "error" && (
        <div style={{ position:"absolute", inset:0, display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", gap:6, zIndex:10 }} role="alert">
          <BarChart3 size={20} color="var(--tx-400)" aria-hidden="true" />
          <span style={{ fontSize:12, color:"var(--tx-400)", fontFamily:"var(--ff-mono)", textAlign:"center", maxWidth:300 }}>{errMsg}</span>
        </div>
      )}
      <div ref={containerRef} style={{ width:"100%", height:220, opacity: status === "ok" ? 1 : 0, transition:"opacity .2s" }} />
    </div>
  );
}


function StockLineChartWidget({ stock, dayChangePercent }: { stock: PortfolioStock | null; dayChangePercent: number; }) {
  const W = 500, H = 150;
  const pad = { l: 16, r: 16, t: 10, b: 24 };

  const series = useMemo(() => {
    if (!stock) return [];
    return buildTrendSeries(stock.cmp || stock.entryPrice, dayChangePercent, stock.ticker, 28);
  }, [dayChangePercent, stock]);

  if (!stock || series.length === 0) {
    return (<div style={{ height:150, display:"flex", alignItems:"center", justifyContent:"center", color:"var(--tx-300)", fontSize:12 }}>Select a stock to view its chart</div>);
  }

  const values = series.map((p) => p.price);
  const minV = Math.min(...values) * 0.995;
  const maxV = Math.max(...values) * 1.005;
  const range = maxV - minV || 1;
  const xStep = (W - pad.l - pad.r) / Math.max(series.length - 1, 1);
  const yOf = (v: number) => pad.t + (1 - (v - minV) / range) * (H - pad.t - pad.b);
  const xOf = (i: number) => pad.l + i * xStep;
  const line = series.map((p, i) => `${xOf(i).toFixed(1)},${yOf(p.price).toFixed(1)}`).join(" ");
  const area = `M${xOf(0).toFixed(1)},${yOf(series[0].price).toFixed(1)} ` +
    series.slice(1).map((p, i) => `L${xOf(i + 1).toFixed(1)},${yOf(p.price).toFixed(1)}`).join(" ") +
    ` L${xOf(series.length - 1).toFixed(1)},${(H - pad.b).toFixed(1)} L${xOf(0).toFixed(1)},${(H - pad.b).toFixed(1)} Z`;
  const positive = dayChangePercent >= 0;
  const stroke   = positive ? "var(--green)" : "var(--red)";

  return (
    <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid meet" style={{ width:"100%", height:150 }}>
      <defs>
        <linearGradient id="zfStockArea" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%"   stopColor={positive ? "hsl(152 70% 38%)" : "hsl(4 84% 52%)"} stopOpacity=".18" />
          <stop offset="100%" stopColor={positive ? "hsl(152 70% 38%)" : "hsl(4 84% 52%)"} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={area} fill="url(#zfStockArea)" />
      <polyline points={line} fill="none" stroke={stroke} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      {["Open","Mid","Now"].map((label, index) => {
        const pointIndex = index === 0 ? 0 : index === 1 ? Math.floor((series.length - 1) / 2) : series.length - 1;
        return (
          <text key={label} x={xOf(pointIndex).toFixed(1)} y={H - 7} textAnchor="middle" fontSize="9" fill="var(--tx-400)" fontFamily="var(--ff-mono)">{label}</text>
        );
      })}
      <circle cx={xOf(series.length - 1).toFixed(1)} cy={yOf(series[series.length - 1].price).toFixed(1)} r="3.5" fill="var(--bg-card)" stroke={stroke} strokeWidth="2" />
    </svg>
  );
}
