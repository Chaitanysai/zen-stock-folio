import { CompletedSessionPnl } from "@/components/CompletedSessionPnl";
import { openGross, type ContractEvidence } from "@/lib/contractEvidence";
import CompanyArtwork from "@/components/CompanyArtwork";
import { currentQuote, dayMoveQuote, eligibleFx, type DayMoveReason } from "@/lib/financialIntegrity";
import { formatExchangeTimestamp } from "@/lib/market-data/freshness";

const DAY_REASON_LABEL: Record<DayMoveReason | "refresh_failed", string> = {
  refresh_failed: "refresh failed",
  unsupported_market: "unsupported exchange",
  missing_quote: "no quote",
  missing_timestamp: "untimed quote",
  invalid_timestamp: "untimed quote",
  session_closed: "market closed",
  session_unknown: "session calendar unavailable",
  previous_session: "previous-session quote",
  future_timestamp: "invalid quote time",
  stale: "stale quote",
  cached: "cached quote",
  not_current_mode: "end-of-day quote",
  missing_reference: "missing or inconsistent previous close",
  missing_change: "no previous-close change",
};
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
  FnOTrade, getWatchlistStatus, serializeFnO, fnoResult, fnoSummary, fnoMoney, fmtExpiry,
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
import AssistantRoot from "@/components/assistant/AssistantRoot";
import Brokers from "@/components/dashboard/Brokers";
import { useBrokerConnections } from "@/hooks/useBrokerConnections";
import { visibleStockIndices } from "@/lib/brokers/visibility";
import BrokerSyncCard        from "@/components/BrokerSyncCard";
import AuthModal             from "@/components/AuthModal";
import { useToast }          from "@/hooks/use-toast";
import { useLivePrices }     from "@/hooks/useLivePrices";
import { useMarketStatus }   from "@/hooks/useMarketStatus";
import { isOpenPosition }     from "@/lib/portfolio/transactionContract";
import { useFxRate }         from "@/hooks/useFxRate";
import { usePortfolioSync, displayNameKeyFor, loadDisplayNameFromServer, saveDisplayNameToServer, PortfolioSnapshot } from "@/hooks/usePortfolioSync";
import { fetchCandles } from "@/lib/market-data/client";
import type { Execution } from "@/lib/data/snapshotTypes";
import { ledgerSaveError, type EvidenceLedger, type StatementEvidence } from "@/lib/data/snapshotTypes";
import { EvidenceConflictError, tryAppendStatement } from "@/lib/portfolio/headerClassification";
import type { UTCTimestamp } from "lightweight-charts";
import { useAuth }           from "@/contexts/AuthContext";
import { isSameTradingDay } from "@/lib/trading";
import { journalNotesPatch } from "@/lib/portfolio/snapshotUpdates";
import { evaluateAlerts } from "@/lib/portfolio/priceAlerts";
import { currencyOf, dayPnlInr, isCostKnown, isValidPrice, positionKey, quoteFor, rateFor, realisedPnlInr, toInrStocks } from "@/lib/portfolio/valuation";
import { exclusionReasons, findDuplicateImports } from "@/lib/portfolio/positions";
import { project } from "@/lib/portfolio/canonicalProjection";
import { findRow, rowRef } from "@/lib/portfolio/rowRef";
import PnlCharts from "@/components/dashboard/PnlCharts";
import PositionHistoryTable from "@/components/history/PositionHistoryTable";
import MarketCalendar from "@/components/market-calendar/MarketCalendar";
import "@/styles/market-calendar.css";
import SummaryTiles from "@/components/dashboard/SummaryTiles";
import { assetMix, dayMovers, returnLeaders } from "@/lib/portfolio/summaryTiles";
import { buildSectorSegments, isConcentrated } from "@/lib/portfolio/sectorMeter";
import { HoldingCharts } from "@/components/dashboard/HoldingCharts";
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
    .filter(s => isOpenPosition(s) && isValidPrice(s.cmp))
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
    <ul className="zf-hbar-list list-none m-0" aria-label="Holdings breakdown">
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
  const [assistantOpen,setAssistantOpen] = useState(false);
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
  const [holdingsView, setHoldingsView] = useState<"holdings" | "all">("holdings");
  const [alerts,    setAlerts]    = useState<PriceAlert[]>([]);
  const [evidence,setEvidence] = useState<ContractEvidence>({});
  const [fnoTrades, setFnoTrades] = useState<FnOTrade[]>([]);
  const [executions, setExecutions] = useState<Execution[]>([]);
  const [ledger, setLedger] = useState<EvidenceLedger | undefined>(undefined);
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
  const { prices, envelopes, dataMode, refresh, loading: pricesLoading, error: priceError } = useLivePrices(instruments);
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
    snapshotRef.current = {
      stocks,
      trades,
      watchlist,
      alerts,
      fnoTrades,
      executions,
      ...(ledger ? { ledger } : {}),
    };
  }, [alerts, executions, fnoTrades, ledger, stocks, trades, watchlist]);

  const applyLoadedSnapshot = useCallback((snapshot: PortfolioSnapshot | null) => {
    if (snapshot) {
      setStocks(snapshot.stocks);
      setTrades(snapshot.trades);
      setWatchlist(snapshot.watchlist);
      setAlerts(snapshot.alerts);
      setEvidence({});
      setFnoTrades(snapshot.fnoTrades);
      setExecutions(snapshot.executions ?? []);
      setLedger(snapshot.ledger);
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
    setLedger(undefined);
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
    setLedger(undefined);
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
      const capacityError=ledgerSaveError(next);
      if(capacityError){
        toast({title:capacityError,variant:"destructive"});
        return false;
      }
      const publish = () => {
        snapshotRef.current = next;
        if (partial.stocks) setStocks(partial.stocks);
        if (partial.trades) setTrades(partial.trades);
        if (partial.watchlist) setWatchlist(partial.watchlist);
        if (partial.alerts) setAlerts(partial.alerts);
        if (partial.fnoTrades) setFnoTrades(partial.fnoTrades);
        if (partial.executions) setExecutions(partial.executions);
        if ("ledger" in partial) setLedger(partial.ledger);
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
        if(next.ledger)toast({title:"Could not save evidence",description:error,variant:"destructive"});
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

  const brokerScope = loadSeqRef.current;
  const brokers = useBrokerConnections(user?.id, authLoading);
  const visibleIndices = useMemo(() => visibleStockIndices(stocks, brokers.connections), [stocks, brokers.connections]);
  const live = useMemo(() => visibleIndices.map(index => {
    const stock = stocks[index];
    const livePrice = quoteFor(prices, stock);
    return livePrice && isValidPrice(livePrice.price) ? { ...stock, ...(stock.broker && { broker: { ...stock.broker, priceKnown: true } }), cmp: livePrice.price, weekHigh52: isValidPrice(livePrice.weekHigh52) ? livePrice.weekHigh52 : stock.weekHigh52, weekLow52: isValidPrice(livePrice.weekLow52) ? livePrice.weekLow52 : stock.weekLow52, dailyChange: livePrice.change } : stock;
  }), [prices, stocks, visibleIndices]);

  const handlePortfolioAdd = (stock: PortfolioStock) =>
    applySnapshot(current => ({ stocks: [...current.stocks, stock] }));
  const handlePortfolioImport = (rows: PortfolioStock[], observation?:StatementEvidence) => {
    let skipped = 0;
    let enriched = false;
    let conflicts = 0;
    let evidenceConflict: EvidenceConflictError | null = null;
    const result = applySnapshot(current => {
      const filtered = findDuplicateImports(current.stocks, rows);
      skipped = filtered.skipped;
      conflicts = filtered.conflicts.length;
      let nextLedger = current.ledger;
      if (observation) {
        const appended = tryAppendStatement(current.ledger, observation);
        if ("error" in appended) {
          evidenceConflict = new EvidenceConflictError(appended.error);
          return null;
        }
        nextLedger = appended.ledger;
      }
      enriched = !!filtered.updatedStored || nextLedger !== current.ledger;
      return filtered.accepted.length || enriched
        ? { ...(nextLedger && { ledger: nextLedger }), stocks: [...(filtered.updatedStored ?? current.stocks), ...filtered.accepted] } : null;
    });
    return result.then(saved => {
      if (evidenceConflict) {
        toast({ title: "Conflicting source evidence", description: evidenceConflict.message, variant: "destructive" });
        throw evidenceConflict;
      }
      if (skipped > 0) toast({
        title: `${skipped} duplicate row${skipped === 1 ? "" : "s"} skipped`,
        description: "Rows already in your portfolio, or repeated in the file, were not added again.",
      });
      if (conflicts > 0) toast({
        title: `${conflicts} conflicting revision${conflicts === 1 ? "" : "s"} need review`,
        description: "Conflicting trade revisions are retained for review and excluded from confirmed holdings. Invalid statuses are blocked.",
        variant: "destructive",
      });
      // A file made only of duplicates writes nothing but is still a completed import.
      return saved || (!enriched && rows.length > 0 && skipped === rows.length && conflicts === 0);
    });
  };
  // `ref` names one stored row (see rowRef.ts). Editing or deleting by
  // instrument key used to reach every lot of that instrument at once.
  const handlePortfolioEdit   = useCallback((ref: string, updatedStock: PortfolioStock) => applySnapshot(current => {
    const visible = visibleStockIndices(current.stocks, brokers.connections);
    const index = visible[findRow(visible.map(i => current.stocks[i]), ref)] ?? -1;
    if (index < 0) return null;
    const previous = current.stocks[index];
    const nextStocks = current.stocks.map((s, i) => i === index ? updatedStock : s);
    // Trades and alerts are NSE-only, so a rename of a U.S. row must not touch
    // them even when the ticker happens to match an Indian symbol. They follow
    // a rename only when no other row still uses the old ticker.
    const renamed = previous.ticker !== updatedStock.ticker &&
      !nextStocks.some(s => s.ticker === previous.ticker && (s.market ?? "NSE") === "NSE");
    const isNse = (previous.market ?? "NSE") === "NSE" && renamed;
    const nextTrades = isNse
      ? current.trades.map((t) => t.ticker === previous.ticker ? { ...t, ticker: updatedStock.ticker, livePrice: updatedStock.cmp } : t)
      : current.trades;
    const nextAlerts = isNse
      ? current.alerts.map((a) => a.ticker === previous.ticker ? { ...a, ticker: updatedStock.ticker } : a)
      : current.alerts;
    return { stocks: nextStocks, trades: nextTrades, alerts: nextAlerts };
  }), [brokers.connections, applySnapshot]);
  const handlePortfolioDelete = useCallback((ref: string) => applySnapshot(current => {
    const visible = visibleStockIndices(current.stocks, brokers.connections);
    const index = visible[findRow(visible.map(i => current.stocks[i]), ref)] ?? -1;
    if (index < 0) return null;
    const previous = current.stocks[index];
    const key = positionKey(previous);
    const nextStocks = current.stocks.filter((_, i) => i !== index);
    // Setups and alerts belong to the instrument, so they go only with its last row.
    const lastRow = !nextStocks.some(s => positionKey(s) === key);
    const isNse = (previous.market ?? "NSE") === "NSE" && lastRow;
    const nextTrades = isNse
      ? current.trades.filter((t) => t.ticker !== previous.ticker)
      : current.trades;
    const nextAlerts = isNse
      ? current.alerts.filter((a) => a.ticker !== previous.ticker)
      : current.alerts;
    if (selectedChartKey === key && lastRow) {
      const nextActive = nextStocks.find((s) => isOpenPosition(s));
      setSelectedChartKey(nextActive ? positionKey(nextActive) : null);
    }
    return { stocks: nextStocks, trades: nextTrades, alerts: nextAlerts };
  }, "Transaction deletion"), [brokers.connections, applySnapshot, selectedChartKey]);
  // History reset (H-07): every equity lot goes, with the setups and alerts
  // that delete would remove with an instrument's last row. Watchlist and F&O
  // are kept. Acknowledged-first: nothing changes on screen unless the save lands.
  const handleHistoryReset = useCallback(() => applySnapshot(current => {
    if (current.stocks.length === 0 || visibleStockIndices(current.stocks, brokers.connections).length !== current.stocks.length) return null;
    const nse = new Set(current.stocks.filter(s => (s.market ?? "NSE") === "NSE").map(s => s.ticker));
    setSelectedChartKey(null);
    return {
      stocks: [],
      trades: current.trades.filter(t => !nse.has(t.ticker)),
      alerts: current.alerts.filter(a => !nse.has(a.ticker)),
    };
  }), [applySnapshot, brokers.connections]);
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


  // Stored rows are never rewritten. Reconciliation decides which rows count:
  // exact duplicates once, an open copy of a buy recorded as sold not at all,
  // vanished broker snapshot rows and conflicting trade-ID revisions excluded,
  // and linked partial sales reduced to their remaining quantity.
  const unknownCurrency = live.filter(s => currencyOf(s) === "Unknown").length;
  const hasUsd = live.some((s) => currencyOf(s) === "USD");
  const { rate: rawRate, stale: fxStale, asOf: fxAsOf, loading: fxLoading } = useFxRate({ enabled: hasUsd });
  const usdInr = eligibleFx(rawRate,fxStale,fxAsOf,Date.now());
  const model = useMemo(() => project(live, usdInr, ledger), [live, usdInr, ledger]);
  const {reconciliation:lotCheck,active:activePos,closed:closedPos,counted,totals,pricedSales:realisedRows,realised:realisedPnl,exclusions:excludedRefs}=model;
  const lotIssues   = lotCheck.issues.filter(i => i.kind !== "invalid-quantity");
  const excludedLots = lotIssues.filter(i =>
    i.kind === "duplicate" || i.kind === "superseded" || i.kind === "missing-from-snapshot" || i.kind === "conflicting-revision");
  const reviewLots = lotIssues.filter(i => exclusionReasons[i.kind]?.startsWith("Needs reconciliation"));
  const possibleDupLots = lotIssues.filter(i => i.kind === "possible-duplicate");
  const differences=model.rows.filter(r=>r.validation.pnlValidation==="MATERIAL_DIFFERENCE");
  const lotNotice = excludedLots.length || reviewLots.length || possibleDupLots.length || differences.length || model.quarantine.length ? (
    <p className="c2-coverage" role="status">
      {differences.length>0 && <>{[...new Set(differences.map(r=>r.stock.ticker))].join(", ")} · Reported realised P&amp;L differs from calculated gross. Only calculated results count. </>}
      {model.quarantine.length>0 && <>{model.quarantine.length} source rows quarantined. See export for evidence. </>}
      {excludedLots.length > 0 && <>{excludedLots.length} stored row{excludedLots.length===1?"":"s"} not counted: {
        [...new Set(excludedLots.map(i => `${i.ticker} (${
          i.kind === "duplicate" ? "duplicate"
          : i.kind === "superseded" ? "open copy of a sold lot"
          : i.kind === "missing-from-snapshot" ? "missing from latest broker snapshot"
          : "conflicting trade ID revision"
        })`))].join(", ")
      }. </>}
      {[...new Set(reviewLots.map(issue => issue.kind))].map(kind => {
        const group = reviewLots.filter(issue => issue.kind === kind);
        const names = [...new Set(group.map(issue => issue.ticker))].join(", ");
        const omitted = group.filter(issue => !issue.historyOnly).length;
        return <span key={kind}>{names}: {exclusionReasons[kind]}.
          {omitted > 0 && ` ${omitted} row${omitted === 1 ? "" : "s"} not counted.`}
          {omitted < group.length && " Separate sale history retained."} </span>;
      })}
      {possibleDupLots.length > 0 && <>{possibleDupLots.length} lot{possibleDupLots.length===1?"":"s"} also held under another source: {
        [...new Set(possibleDupLots.map(i => i.ticker))].join(", ")
      }, counted in each. </>}
      {(excludedLots.length>0||reviewLots.length>0||possibleDupLots.length>0) && "Review them in Holdings."}
    </p>
  ) : null;
  const closedStocks = closedPos.filter(s=>isValidPrice(s.exitPrice));

  // One USD→INR rate for every U.S. row, fetched only when one exists. The hook
  // sits above the early returns so hook order never changes. A cached rate is
  // flagged so converted totals are never mistaken for live ones.
  const fxCached = hasUsd && rawRate !== null && fxStale;
  // Only the observation date the server supplied; never invent a timestamp.
  const fxAsOfDate = fxAsOf && /^\d{4}-\d{2}-\d{2}/.test(fxAsOf) ? fxAsOf.slice(0, 10) : null;
  // `stale` is also true for a rate the server returned with no observation
  // time, so a missing date is "unverified", not "cached".
  const fxUntimed = fxCached && fxAsOfDate === null;

  // USD rows without a rate are excluded and disclosed; they are never summed
  // in as zero (see `totals.incomplete` below).

  const equityInvested   = totals.investedInr;
  const activeCurr       = totals.valueInr;
  const unrealisedPnl    = totals.pricePnlInr;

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
  const hasCostTotals  = invested !== null && pnl !== null;
  const pnlPct         = hasCostTotals && invested > 0 ? pnl / invested * 100 : 0;

  const totalRealised = realisedRows.length ? realisedPnl : null;

  const scoredClosed = closedStocks.filter(s => isCostKnown(s));
  const winners  = scoredClosed.filter(s => calcProfitLoss(s) > 0);
  const winRate  = scoredClosed.length > 0 ? winners.length / scoredClosed.length * 100 : 0;
  const today    = new Date();
  // Today's P&L basis (owner decision, 23 Dec 2026): current-session realtime
  // or delayed quotes against the previous close, with each exclusion counted.
  const refreshLabel = priceError === "Quote provider unavailable" ? priceError : "Refresh unavailable";
  const dayChecks = activePos.map(stock => priceError
    ? { ok: false as const, reason: "refresh_failed" as const }
    : dayMoveQuote(envelopes?.[positionKey(stock)], stock.market ?? "NSE", today.getTime()));
  const moves = activePos.flatMap((stock, i)=>{
    const check = dayChecks[i];
    if (!check.ok) return [];
    const day = dayPnlInr(stock,envelopes?.[positionKey(stock)]?.quote?.change ?? null,usdInr);
    return day !== null && Number.isFinite(day) ? [day] : [];
  });
  const usedChecks = dayChecks.flatMap(c => c.ok ? [c] : []);
  const dayAsOf = usedChecks.map(c => c.asOf).sort()[0] ?? null;
  const dayDelayed = usedChecks.some(c => c.mode === "delayed");
  const dayReasonCount = new Map<string, number>();
  const countReason = (label: string) => dayReasonCount.set(label, (dayReasonCount.get(label) ?? 0) + 1);
  dayChecks.forEach((c, i) => {
    if (!c.ok) countReason(DAY_REASON_LABEL[(c as { reason: DayMoveReason | "refresh_failed" }).reason]);
    // An eligible quote whose move cannot be stated in INR (no USD→INR rate).
    else if (rateFor(activePos[i], usdInr) === null) countReason("awaiting USD→INR rate");
  });
  const dayBasis = usedChecks.length === 0
    ? `0 of ${activePos.length} equities with a current-session quote`
    : `${moves.length} of ${activePos.length} equities · ${dayDelayed ? "Delayed" : "Live"} · as of ${formatExchangeTimestamp(dayAsOf!)} IST`;
  const exitsToday = closedPos.filter(s=>isSameTradingDay(s.exitDate,today));
  const equityToday = exitsToday.flatMap(stock=>{
    const pnl = realisedPnlInr(stock,usdInr);
    return pnl !== null && Number.isFinite(pnl) ? [pnl] : [];
  });
  const todayRealisedExcluded = exitsToday.some(s=>currencyOf(s)==="USD" && usdInr===null);
  const todayMissingCostOrExit = exitsToday.some(s=>currencyOf(s)!=="USD" && realisedPnlInr(s,usdInr)===null);
  if (todayMissingCostOrExit) countReason("equity exit (missing cost or exit)");
  const contractsToday = fnoClosed.filter(t=>isSameTradingDay(t.exitDate,today));
  const contractResultsToday = contractsToday.map(t => fnoResult(t));
  const fnoTodayGross = contractResultsToday.flatMap(r => Number.isFinite(r.gross) ? [r.gross] : []);
  const fnoTodayExcluded = contractResultsToday.filter(r => !Number.isFinite(r.gross));
  for (const r of fnoTodayExcluded) {
    countReason(`F&O exit (${r.availability.toLowerCase()})`);
  }
  const dayExcluded = [...dayReasonCount].map(([label, n]) => `${n} ${label}`);
  const components = [...moves,...equityToday,...fnoTodayGross];
  const dayAvailable = components.length > 0;
  // Open F&O has no day-move source, so it is disclosed separately rather than
  // forcing every day to read "partial". Unscoreable closed exits DO mark partial.
  const partialDay = moves.length < activePos.length || equityToday.length < exitsToday.length || fnoTodayExcluded.length > 0;
  if (fnoOpen.length > 0) dayExcluded.push(`${fnoOpen.length} open F&O (no day-move source)`);
  const todayPnl = components.reduce((sum,value)=>sum+value,0);

  const performers = activePos.filter(s => isCostKnown(s) && s.entryPrice > 0 && isValidPrice(s.cmp)).map(s => ({ ticker: s.ticker, pct: (s.cmp - s.entryPrice) / s.entryPrice * 100 })).sort((a, b) => b.pct - a.pct);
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
  // One daily-close chart per active instrument with a candle feed. Several
  // lots of one instrument share a chart; unsupported venues are counted.
  const chartable = [...new Map(activePos.flatMap(s => {
    const market = candleMarket(s, activePos);
    return market ? [[positionKey(s), { key: positionKey(s), symbol: s.ticker, name: s.stockName || s.ticker, market, currency: currencyOf(s) }] as const] : [];
  })).values()];
  const holdingChartSpecs = chartable;
  const unchartedHoldings = new Set(activePos.filter(s => !candleMarket(s, activePos)).map(positionKey)).size;
  const dashboardMarket = selectedChartStock && candleMarket(selectedChartStock, activePos);
  const selectedChartPrice     = selectedChartStock ? quoteFor(prices, selectedChartStock) : undefined;
  const selectedChartDayPct = selectedChartStock && !priceError &&
    currentQuote(envelopes?.[positionKey(selectedChartStock)],selectedChartStock.market ?? "NSE",Date.now())
    ? selectedChartPrice?.changePercent ?? null : null;
  const fnoMarked=fnoOpen.length>0 && Number.isFinite(fnoUnrealised)
  const hasMarkedValue=totals.pricedCount>0
  const partialValue = totals.pricedCount < activePos.length || fnoOpen.length>0;
  const inrView = toInrStocks(counted, usdInr);
  // `toInrStocks` drops USD rows when no rate exists, so every view built on it
  // must disclose the exclusion instead of presenting a partial INR picture.
  // Loading is not a failure: wait for the rate to settle null before warning.
  const inrViewIncomplete = hasUsd && !fxLoading && usdInr === null;
  const pricedUsd = activePos.filter(s=>currencyOf(s)==="USD" && isValidPrice(s.cmp));
  const nativeUsd = pricedUsd.reduce((sum,s)=>sum+s.cmp*s.quantity,0);
  const inrViewNote = inrViewIncomplete ? (
    <p className="zf-kpi-sub c2-warning" role="status">
      {fxLoading?"Loading FX. ":""}U.S. holdings are excluded from this INR view until the USD→INR rate is available.
    </p>
  ) : hasUsd && usdInr!==null ? <p className="c2-coverage">USD values including closed results translated at reporting FX, not transaction-date FX.</p> : null;
  const derivativeSummary = fnoClosed.length ? <p className="c2-coverage">
    F&amp;O realised (INR) / Gross {fnoMoney(summary.gross)} ({summary.grossCount}/{summary.closed})
    / Net {fnoMoney(summary.net)} ({summary.netCount}/{summary.closed}) / Net wins {summary.wins} of {summary.netCount} including {summary.flat} flat
  </p> : null;
  const sectors = getSectorAllocation(inrView).map(s=>({name:s.sector,val:s.value,pct:s.percentage})).sort((a,b)=>b.val-a.val)
  const SECTOR_COLORS = SECTOR_PALETTE;
  // Summary tiles (H-02/H-03/H-04/H-09). Day movers reuse the Today's P&L gate.
  const tileLeaders = returnLeaders(activePos, usdInr);
  const tileMovers = dayMovers(activePos.map((stock, i) => {
    const quote = envelopes?.[positionKey(stock)]?.quote;
    return { stock, eligible: dayChecks[i].ok, change: quote?.change ?? null, changePercent: quote?.changePercent ?? null };
  }), usdInr);
  const tileMix = assetMix({
    equityValueInr: totals.valueInr, pricedEquity: totals.pricedCount,
    activeListings: new Set(activePos.map(positionKey)).size,
    unpricedEquity: new Set(activePos.filter(s => !isValidPrice(s.cmp)).map(positionKey)).size,
    fnoOpen: fnoOpen.length, fnoPricedGross: pricedContracts, watchlist: watchlist.length,
  });
  const sectorSlices = getSectorAllocation(inrView);
  const tileSectors = buildSectorSegments(sectorSlices);
  const tileConcentrated = isConcentrated(sectorSlices);
  const tileDayBasis = usedChecks.length ? `${dayDelayed ? "Delayed" : "Live"} · as of ${formatExchangeTimestamp(dayAsOf!)} IST` : "";

  if (authLoading || (user && loadedScope !== user.id)) return (
    <div className="zf items-center justify-center"  role="status" aria-live="polite">
      <div className="text-center">
        <div className="zf-spin c2-spinner"  />
        <div className="c2-loading">Loading your portfolio…</div>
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
            <button onClick={()=>{setSettingsOpen(false);goTo("brokers")}}>Manage broker connections</button>
          </DialogContent>
        </Dialog>
        <div className="shell-trade-slot" ref={setTradeSlot} />
        <ApplicationShell assistantOpen={assistantOpen} openAssistant={()=>setAssistantOpen(true)} active={tab} navigate={goTo} market={market} refresh={refresh} refreshing={pricesLoading} refreshError={priceError}
          symbols={[
            ...live.map(s=>({label:s.ticker+" · "+(s.market ?? "NSE")+" · "+(s.stockName||"Equity")+" · Holdings",section:"holdings" as const,market:s.market ?? "NSE",symbol:s.ticker})),
            ...watchlist.map(w=>({label:w.stockName+" · Watchlist",section:"watchlist" as const,market:"NSE",symbol:w.stockName}))
          ]}
          find={(section,symbol)=>{setLookup({section,symbol});goTo(section)}}
          profile={()=>{setNameInput(displayName);setSettingsOpen(true)}}
          email={user.email ?? "Account"} signOut={signOut} onAdd={handlePortfolioAdd} triggerTarget={tradeSlot} />
        <main className="zf-content" ref={content} id="portfolio-content" tabIndex={-1}>
          <div className="c2-page" key={tab}>
            {stocks.length > live.length && <p className="c2-coverage" role="status">{stocks.length - live.length} disconnected broker rows hidden and excluded from totals. History reset is disabled while rows are hidden.</p>}
            {unknownCurrency > 0 && <p className="c2-coverage" role="status">Currency unknown on {unknownCurrency} {unknownCurrency===1?"record":"records"}. Excluded from currency totals and charts.</p>}
            {tab === "overview" && (<>

              <div className="c2-overview">
              <div className="c2-overview-notices">
              <p className="c2-coverage" role="status">{loadFailed?"Cloud load failed · local records only":priceError ? refreshLabel : quoteLabel} · Values may include stored prices.</p>
              {lotNotice}
              </div>
              <section className="zf-kpi-row" aria-label="Portfolio summary">
                <article className="zf-kpi zf-hero zf-a1" aria-labelledby="zf-kpi-value">
                  <div className="zf-kpi-lbl" id="zf-kpi-value"><Wallet size={14} aria-hidden="true" /> Portfolio value{fnoOpen.length>0 && <small>Equity only</small>}</div>
                  <div className="zf-kpi-sub">{hasMarkedValue && partialValue && "Partial · "}{totals.pricedCount} of {activePos.length} equities included · {priceError?"Stored prices":quoteLabel}</div>
                  <div className="flex items-end justify-between gap-2 flex-wrap">
                    <div className="zf-kpi-val">{hasMarkedValue?(current<0?"−":"")+formatNative(current,"INR"):"Unavailable"}</div>
                    {hasMarkedValue&&hasCostTotals&&invested>0&&<span className="zf-hero-chip" style={!pnl?{color:"inherit",background:"transparent"}:undefined}>
                      {!pnl ? null : pnl > 0 ? <ArrowUpRight size={12} aria-hidden="true" /> : <ArrowDownRight size={12} aria-hidden="true" />}
                      {sign(pnl)}{fmt(Math.abs(pnl))} ({sign(pnlPct)}{Math.abs(pnlPct).toFixed(1)}%)
                    </span>}
                    {totals.fxPnlInr !== null && (
                      <span
                        className="zf-hero-chip c2-fx"
                        title="Gain or loss from USD→INR moves, separate from price P&L"
                      >
                        FX {sign(totals.fxPnlInr)}{fmt(Math.abs(totals.fxPnlInr))}
                        {totals.fxEstimated ? " est." : ""}
                      </span>
                    )}
                  </div>
                  <div className="zf-kpi-sub">{hasMarkedValue?(hasCostTotals?<>Unrealised on {fmt(invested)} invested{totals.unknownCostCount>0&&<> · {totals.unknownCostCount} missing cost</>}</>:<>Cost basis unavailable · {totals.unknownCostCount} missing cost</>):loadFailed?"Cloud data unavailable":activePos.length===0?"No open equity":unknownCurrency?"Incomplete currency coverage":totals.incomplete?"Awaiting FX":"Awaiting prices"} · {fnoOpen.length} open F&O excluded · {fnoOpen.length-pricedContracts.length} missing LTP</div>
                  {hasMarkedValue && hasCostTotals && invested>0 && current>=0 && totals.unknownCostCount===0 && (
                    <div className="zf-hero-split">
                      <div>Priced positions · Cost vs current value</div>
                      <div className="zf-hero-split-bar" aria-hidden="true">
                        <span style={{width:100*Math.min(current,invested)/Math.max(current,invested)+"%"}} />
                        <span data-change={current>=invested?"gain":"loss"} />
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
                    <p className="zf-kpi-sub c2-warning" role="status">
                      USD holdings are excluded from INR totals until the USD→INR rate is available.
                      {pricedUsd.length>0 && <span> Priced USD subtotal {formatNative(nativeUsd,"USD")}</span>}
                    </p>
                  )}
                  {totals.unpricedCount > 0 && (
                    <p className="zf-kpi-sub c2-warning" role="status">
                      {totals.unpricedCount} open position{totals.unpricedCount === 1 ? "" : "s"}{" "}
                      {totals.unpricedCount === 1 ? "has" : "have"} no market price and{" "}
                      {totals.unpricedCount === 1 ? "is" : "are"} excluded from value, cost, and P&L totals.
                    </p>
                  )}
                  {totals.unknownCostCount > 0 && (
                    <p className="zf-kpi-sub c2-warning" role="status">
                      {totals.unknownCostCount} open position{totals.unknownCostCount === 1 ? "" : "s"}{" "}
                      {totals.unknownCostCount === 1 ? "is" : "are"} missing a known cost basis and{" "}
                      {totals.unknownCostCount === 1 ? "is" : "are"} excluded from cost and P&L totals.
                    </p>
                  )}
                  {fxCached && (
                    <p className="zf-kpi-sub mt-2" role="status">
                      {fxUntimed
                        ? "Unverified FX excluded. No observation time."
                        : `Excluded cached USD→INR rate (as of ${fxAsOfDate}).`}
                    </p>
                  )}
                </article>

                <article className="zf-kpi zf-a2" aria-labelledby="zf-kpi-today">
                  <div className="zf-kpi-lbl" id="zf-kpi-today"><Zap size={14} aria-hidden="true" /> Today's P&amp;L</div>
                  <div className="zf-kpi-val zf-kpi-val-row" style={{ color: !dayAvailable ? undefined : todayPnl > 0 ? "var(--green)" : todayPnl < 0 ? "var(--red)" : undefined }}>
                    {dayAvailable && todayPnl > 0 && <ArrowUpRight size={18} aria-hidden="true" />}
                    {dayAvailable && todayPnl < 0 && <ArrowDownRight size={18} aria-hidden="true" />}
                    {dayAvailable ? sign(todayPnl)+fmt(Math.abs(todayPnl)) : "Unavailable"}
                  </div>
                  <div className="zf-kpi-sub">
                    {priceError ? refreshLabel : quoteLabel}
                  </div><div className="c2-facts">{dayAvailable&&partialDay&&"Partial · "}{dayBasis}{contractsToday.length>0 && " · F&O before charges"}</div>
                  {dayExcluded.length>0 && <div className="c2-facts">Not included: {dayExcluded.join(" · ")}</div>}
                  <CompletedSessionPnl active={activePos} closed={closedPos} now={today} usdInr={usdInr} />
                  {todayRealisedExcluded && (
                    <p className="zf-kpi-sub c2-warning" role="status">
                      USD realised P&L excluded until the USD→INR rate is available.
                    </p>
                  )}
                </article>

                <article className="zf-kpi c2-return"><div className="zf-kpi-lbl"><TrendingUp size={14} aria-hidden="true"/> Unrealised P&amp;L</div>
                  <div className="zf-kpi-val" style={{color:!hasMarkedValue||!hasCostTotals||!pnl?undefined:pnl>0?"var(--green)":"var(--red)"}}>{hasMarkedValue&&pnl!==null?sign(pnl)+fmt(Math.abs(pnl)):"Unavailable"}</div>
                  <div className="zf-kpi-sub">{totals.unknownCostCount>0?`On ${totals.costKnownCount} of ${totals.pricedCount} with known cost`:"On priced positions"}</div>
                  {best && <div className="c2-facts">Highest · {best.ticker} {best.pct.toFixed(1)}%
                    {performers.length>1 && <div>Lowest · {worst.ticker} {worst.pct.toFixed(1)}%</div>}</div>}
                </article>
                <article className="zf-kpi zf-a3">
                  <div className="zf-kpi-lbl"><TrendingUp size={14} aria-hidden="true" /> Priced capital</div>
                  <div className="zf-kpi-val">{hasMarkedValue&&invested!==null?fmt(invested):"Unavailable"}</div>
                  <div className="zf-kpi-sub">{activePos.length} active · {closedPos.length} closed equity</div><div className="c2-facts">{totals.pricedCount} priced · {totals.unpricedCount} unpriced{totals.unknownCostCount>0?` · ${totals.unknownCostCount} unknown cost`:""}<br/>{fnoOpen.length} open F&O</div>
                </article>

                <article className="zf-kpi zf-a4">
                  <div className="zf-kpi-lbl"><Award size={14} aria-hidden="true" /> Equity win rate</div>
                  <div className="zf-kpi-val" style={{ color: scoredClosed.length === 0 ? "var(--tx-400)" : undefined }}>
                    {scoredClosed.length > 0 ? `${winRate.toFixed(0)}%` : "—"}
                  </div>
                  <div className="zf-kpi-sub">
                        Equity realised{realisedRows.length<closedPos.length && " (partial)"}{" "}
                    {totalRealised === null ? (
                      <span className="text-muted-foreground font-mono">—</span>
                    ) : (
                      <span style={{ color: !totalRealised ? undefined : totalRealised > 0 ? "var(--green)" : "var(--red)", fontWeight:650, fontFamily:"var(--ff-mono)" }}>
                        {sign(totalRealised)}{fmt(Math.abs(totalRealised))}
                      </span>
                    )}
                    {usdInr!==null && realisedRows.some(s=>currencyOf(s)==="USD") && <small> · Reporting FX, not historical FX</small>}
                    <div className="c2-facts">Equity wins {winners.length} · Losses {scoredClosed.filter(s=>calcProfitLoss(s)<0).length}{scoredClosed.length<closedPos.length && " · Partial · missing exits/cost"}</div>
                  </div>
                </article>
              </section>


              {/* Mid Row: Holdings breakdown + Sector */}
              <SummaryTiles leaders={tileLeaders} movers={tileMovers} dayBasis={tileDayBasis} mix={tileMix} sectors={tileSectors} concentrated={tileConcentrated} navigate={goTo} />
              <div className="zf-mid-row zf-a5">
                <section className="zf-card" aria-labelledby="zf-breakdown-title">
                  <div className="zf-card-head">
                    <div>
                      <h2 className="zf-card-title" id="zf-breakdown-title">Holdings breakdown</h2>
                      <div className="text-xs text-muted-foreground mt-1">{breakdownMetric==="compare"?"Largest priced equities · Outline = cost · Fill = value":"Top positions by "+(breakdownMetric === "value" ? "current value" : breakdownMetric === "invested" ? "amount invested" : "unrealised P&L")}</div>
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
                    ) : activePos.slice(0, 7).map((s, index) => {
                      const priced = isValidPrice(s.cmp);
                      const costKnown = isCostKnown(s);
                      const pl    = priced && costKnown && s.entryPrice > 0 ? (s.cmp - s.entryPrice) / s.entryPrice * 100 : null;
                      const plAmt = priced && costKnown ? (s.cmp - s.entryPrice) * s.quantity : null;
                      const pos   = (plAmt ?? 0) >= 0;
                      const initials = <CompanyArtwork length={2} market={s.market ?? "NSE"} ticker={s.ticker} />;
                      const selected = selectedChartStock !== null && positionKey(selectedChartStock) === positionKey(s);
                      const priceUnavailable = plAmt === null || pl === null;
                      return (
                        <button key={positionKey(s) + ":" + index} type="button" className={`zf-trow${selected ? " selected" : ""}`}
                          aria-pressed={selected}
                          aria-label={priceUnavailable
                            ? `${s.stockName ?? s.ticker}: ${s.quantity} shares, average ${costKnown?formatNative(s.entryPrice,currencyOf(s),2):"unknown"}, ${priced?`last ${formatNative(s.cmp,currencyOf(s),2)}`:"last price unavailable"}, P&L unavailable. Show in price chart`
                            : `${s.stockName ?? s.ticker}: ${s.quantity} shares, average ${formatNative(s.entryPrice,currencyOf(s),2)}, last ${formatNative(s.cmp,currencyOf(s),2)}, ${plAmt===0?"flat":pos ? "gain" : "loss"} ${Math.abs(pl ?? 0).toFixed(1)} percent. Show in price chart`}
                          onClick={() => setSelectedChartKey(positionKey(s))}>
                          <span className="zf-stock-cell">
                            <span className="zf-logo-wrap" aria-hidden="true">
                              {initials}
                            </span>
                            <span className="min-w-0">
                              <span className="zf-ticker-name block">{s.stockName ?? s.ticker}</span>
                              <span className="zf-sector-tag">{s.ticker}</span>
                            </span>
                          </span>
                          <span className="zf-td r">{s.quantity.toLocaleString("en-IN", { maximumFractionDigits: 20 })}</span>
                          <span className="zf-td r">{costKnown ? formatNative(s.entryPrice,currencyOf(s),2) : "—"}</span>
                          <span className="zf-td r">{priced ? `${formatNative(s.cmp,currencyOf(s),2)}` : "—"}</span>
                          <span className="text-right">
                            {plAmt === null ? (
                              <span className="zf-pl block text-muted-foreground">—</span>
                            ) : (
                              <span className="zf-pl" style={{ display:"block", color:!plAmt?undefined:pos?"var(--green)":"var(--red)" }}>
                                {sign(plAmt)}{formatNative(Math.abs(plAmt),currencyOf(s),2)}
                              </span>
                            )}
                            {pl === null ? (
                              <span className="zf-pl-sub block text-muted-foreground">—</span>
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

                <div className="c2-overview-rail">
                  <section className="zf-card" aria-labelledby="zf-wl-title">
                    <div className="zf-card-head">
                      <h2 className="zf-card-title" id="zf-wl-title">Watchlist</h2>
                      <button type="button" className="zf-card-link" onClick={() => goTo("watchlist")}>
                        {watchlist.length > 0 ? "Manage" : "+ Add"}
                      </button>
                    </div>
                    <p className="c2-caption">Stored prices are historical · Only current quotes can trigger signals</p>
                    <div className="zf-card-body flex-1">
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
                            <span className="flex items-center gap-2 min-w-0">
                              <span aria-hidden="true" className="zf-logo-wrap size-9">
                                <CompanyArtwork market="NSE" ticker={w.stockName} length={3} />
                              </span>
                              <span className="min-w-0">
                                <strong className="zf-wl-name">{w.stockName}</strong>
                                <span className="zf-wl-sub block">{company || w.sector || "NSE"}</span>
                              </span></span>
                            <span className="zf-wl-zone" data-missing={!isValidPrice(w.cmp)}>
                              Entry ₹{low.toLocaleString("en-IN")}–{high.toLocaleString("en-IN")}
                              <small>{distance}</small>
                            </span>

                            <span className="text-right">
                              <span className="zf-wl-price block">{mark}
                              </span>
                            </span>
                          </button>
                        );
                      })}

                    </div>
                  </section>
                  <button type="button" className="zf-card zf-ai-teaser" onClick={() => goTo("ai")}>
                    <span className="flex items-center gap-2 mb-2">
                      <Sparkles size={13} color="var(--action-ink)" aria-hidden="true" />
                      <span className="zf-card-title">AI insights</span>
                    </span>
                    <span className="block text-muted-foreground">
                      {activePos.length > 0 && best
                        ? <>Ask for a review of your positions. Highest recorded return: <strong className="text-foreground font-mono">{best.ticker} {sign(best.pct)}{Math.abs(best.pct).toFixed(1)}%</strong>.</>
                        : <>Add holdings to get an AI review of risk and allocation.</>
                      }
                    </span>
                    <span className="inline-block mt-2 text-xs font-semibold text-primary">Review observations</span>
                  </button>
                  <button className="zf-card c2-rule" onClick={()=>goTo("alerts")}><span className="zf-card-title">Price alerts · {alerts.length} saved</span>
                    {alerts.slice(0,2).map(a=><span key={a.id}>{a.ticker} · {a.direction} {formatNative(a.targetPrice,"INR")}</span>)}
                  </button>
                </div>
              </div>

              </div>
              <HoldingCharts holdings={holdingChartSpecs} unsupported={unchartedHoldings} />

              {/* Price chart */}
              <section className="zf-card zf-a6" aria-labelledby="zf-candle-title">
                <div className="zf-card-head">
                  <div className="min-w-0">
                    <h2 className="zf-card-title" id="zf-candle-title">
                      {selectedChartStock ? `${selectedChartStock.ticker} · Price` : "Price chart"}
                    </h2>
                    {activePos.length > 0 && (
                      <div className="flex gap-2 mt-2 flex-wrap" role="group" aria-label="Chart symbol">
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
                  <div className="flex items-center gap-2 flex-wrap">
                    {selectedChartStock && (
                      <div className="text-right">
                        <div className="font-mono text-lg font-semibold text-foreground tabular-nums">{isValidPrice(selectedChartStock.cmp) ? formatNative(selectedChartStock.cmp, selectedChartStock.currency, 2) : "—"}</div>
                        <div className="text-xs font-semibold font-mono" style={{ color:!selectedChartDayPct ? "var(--muted-foreground)" : selectedChartDayPct >= 0 ? "var(--green)" : "var(--red)" }}>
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
                <div className="c2-candle-body">
                  {selectedChartStock && !dashboardMarket ? <p>Chart unavailable for this listing.</p> : selectedChartStock && dashboardMarket
                    ? <DashboardCandlestick key={darkMode ? "dark" : "light"} ticker={selectedChartStock.ticker} market={dashboardMarket} range={dashboardCandleRange} />
                    : <div className="zf-empty c2-candle-empty">Add an active position to view its price chart.</div>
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
                    {lotNotice}
                    <div className="c2-scope"><strong>Portfolio-wide</strong><span>Active equities in INR. Broker filters apply only to the positions table.</span></div>
                    <section className="c2-balances" aria-label="Portfolio-wide active equity in INR">
                      {[
                        ["Equity value",totals.valueInr],
                        ["Priced capital",totals.investedInr],
                        ["Unrealised P&L",totals.pricePnlInr],
                      ].map(([label,n])=><article key={label}><span>{label}</span><strong>{totals.pricedCount&&n!==null?(Number(n)<0?"−":"")+formatNative(Number(n),"INR",2):"Unavailable"}</strong></article>)}
                      <article><span>{priceError?"Refresh unavailable":quoteLabel}</span><strong>{totals.pricedCount} of {activePos.length} priced{totals.unknownCostCount>0?` · ${totals.unknownCostCount} missing cost`:""}{totals.incomplete && (unknownCurrency ? " · Partial" : " · Partial · USD excluded")}</strong></article>
                    </section>
                    <div className="zf-seg c2-pills c2-holdings-view" role="group" aria-label="Holdings view">
                      <button type="button" aria-pressed={holdingsView==="holdings"} onClick={()=>setHoldingsView("holdings")}>Holdings</button>
                      <button type="button" aria-pressed={holdingsView==="all"} onClick={()=>setHoldingsView("all")}>All positions</button>
                    </div>
                    {holdingsView === "all" ? (
                      <PositionHistoryTable stocks={live} excluded={excludedRefs} effectiveQuantities={lotCheck.effectiveQuantities} usdInr={usdInr}
                        onEdit={handlePortfolioEdit} onDelete={handlePortfolioDelete} resetBlocked={live.length !== stocks.length} onReset={handleHistoryReset} />
                    ) : (
                    <PortfolioTable lookup={lookup.section==="holdings"?lookup:undefined}
                      stocks={live}
                      usdInr={usdInr}
                      quotes={{ prices, envelopes, error: priceError }}
                      excluded={excludedRefs}
                      effectiveQuantities={lotCheck.effectiveQuantities}
                      onImport={handlePortfolioImport}
                      onEdit={handlePortfolioEdit}
                      onDelete={handlePortfolioDelete}
                    />
                    )}

                  </div>
                )}
                {tab === "trades" && (
                  <div className="flex flex-col h-full">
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
                    <div id="zf-trades-panel" role="tabpanel" aria-labelledby={`zf-subtab-${tradesSubTab}`} className="flex-1 overflow-auto min-h-0">
                      {tradesSubTab === "equity" && <TradeStrategyTable onCreate={handleCreateSetup} signals={signals} trades={trades} onEdit={handleTradeEdit} onDelete={handleTradeDelete} />}
                      {tradesSubTab === "fno"    && <FnOTable evidence={evidence} onEvidence={setEvidence} trades={fnoTrades} onUpdate={handleFnoTradesUpdate} />}
                    </div>
                  </div>
                )}
                {tab === "watchlist" && <WatchlistTable signals={signals} lookup={lookup.section==="watchlist"?lookup:undefined} watchlist={watchlist} onAdd={handleWatchlistAdd} onEdit={handleWatchlistEdit} onDelete={handleWatchlistDelete} />}
                {tab === "news"      && <StockNewsFeed stocks={live} />}
                {tab === "charts"    && <>{hasUsd&&<label className="c2-filter">Chart currency <select value={chartCurrency} onChange={e=>setChartCurrency(e.target.value==="USD"?"USD":"INR")}><option>INR</option><option>USD</option></select></label>}
              <PnlCharts review={reviewLots.filter(i => !i.historyOnly)} active={activePos} closed={closedPos} usdInr={usdInr} />
                  <PortfolioCharts key={chartCurrency} stocks={counted.filter(s=>currencyOf(s)===(hasUsd?chartCurrency:"INR"))} /></>}
                {tab === "analytics" && <>{inrViewNote}{derivativeSummary}{fnoOpen.length>0 && <p className="c2-coverage">F&amp;O open gross {fnoMoney(fnoUnrealised)} ({pricedContracts.length}/{fnoOpen.length} priced). Equity risk metrics exclude derivatives.</p>}<TradeAnalytics stocks={inrView} /><RiskAnalysis stocks={inrView} trades={trades} onEditTrade={handleTradeEdit}/></>}
                {tab === "history"   && <>{inrViewNote}<TradeHistory stocks={inrView} derivatives={fnoClosed} /></>}
                {tab === "journal"   && <TradeJournal stocks={stocks} onUpdateNotes={handleJournalNotesUpdate} />}
                {tab === "sector"    && <>{inrViewNote}<p className="c2-coverage">Active equity at invested cost · Other includes unclassified positions · {totals.unpricedCount} without a price</p><SectorDiversification stocks={inrView} /></>}
                {tab === "alerts"    && <PriceAlerts onEditAlert={handleAlertEdit} alerts={alerts} onAddAlert={handleAlertAdd} onDeleteAlert={handleAlertDelete} onDismissAlert={handleAlertDismiss} />}
                {tab === "brokers" && user && <>
                  <Brokers key={user.id} onConnectionsChanged={brokers.refresh}
                    onImportStocks={merge => applySnapshot(current => loadedScope === user.id && !loadFailed && brokerScope === loadSeqRef.current
                      ? { stocks: merge(current.stocks) } : null)} />
                  <BrokerSyncCard userId={user.id} onApplied={reloadPortfolio} />
                </>}
                {tab === "calendar"  && <MarketCalendar />}
                {tab === "ai" && <>
                  <section className="c2-observations">
                    <div><h2>Portfolio observations</h2>
                    <p>INR reporting view · {totals.pricedCount} of {activePos.length} open equities valued after price and FX checks
                    {sectors.length>0 && <> · {sectors[0].name} accounts for {sectors[0].pct.toFixed(1)}% of invested equity in this INR view</>}</p>
                    {inrViewNote}</div>
                    <button type="button" onClick={()=>goTo("sector")}>View exposure</button>
                  </section>
                  {hasUsd&&<p role="status">Analysis covers INR positions only. USD positions are excluded.</p>}<AIInsights stocks={counted} reportingFx={usdInr} /></>}
                {/* Export keeps native rows so a CSV never mixes currencies silently; reconciled ledger is default. */}
                {tab === "export"    && <ExportPortfolio model={model} evidence={evidence} stocks={live} excluded={excludedRefs} fnoTrades={fnoTrades} usdInr={usdInr} />}
              </div>
            )}
        </div></main>
      </div>

      <AssistantRoot open={assistantOpen} onOpenChange={setAssistantOpen} key={user.id} chartEntity={selectedChartStock && dashboardMarket ? { ticker: selectedChartStock.ticker, market: dashboardMarket } : null} />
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
    <div className="c2-candle" aria-busy={status === "loading"}>
      {status === "loading" && (
        <div className="absolute inset-0 flex flex-col justify-end gap-2 px-1 py-3 z-10" role="status">
          <span className="zf-sr-only">Loading price chart</span>
          <div className="c2-placeholder-bars" aria-hidden="true">
            {[52, 68, 44, 80, 62, 90, 74, 58, 84, 70, 96, 66].map((h, i) => (
              <div key={i} className="zf-skeleton" style={{ flex:1, height:`${h}%` }} />
            ))}
          </div>
          <div className="zf-skeleton h-2 w-full"  aria-hidden="true" />
        </div>
      )}
      {status === "error" && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 z-10" role="alert">
          <BarChart3 size={20} color="var(--tx-400)" aria-hidden="true" />
          <span className="text-xs text-muted-foreground font-mono text-center max-w-xs">{errMsg}</span>
        </div>
      )}
      <div ref={containerRef} style={{ width:"100%", height:220, opacity: status === "ok" ? 1 : 0, transition:"opacity .2s" }} />
    </div>
  );
}
