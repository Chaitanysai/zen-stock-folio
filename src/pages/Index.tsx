import { lazy, Suspense, useState, useEffect, useRef, useCallback, useMemo } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useTheme } from "next-themes";
import { Activity, AlertTriangle, Loader2 } from "lucide-react";
import "@/styles/dashboard.css";
import "@/styles/screens.css";
import {
  portfolioData as initialData,
  tradeStrategies as initialTrades,
  watchlistData as initialWatchlist,
  PortfolioStock, TradeStrategy, WatchlistStock, PriceAlert, TradeJournalEntry,
  FnOTrade, fnOTradesData, getSectorAllocation,
} from "@/data/sampleData";
import MarketIndexStrip      from "@/components/MarketIndexStrip";
import HealthPanel           from "@/components/HealthPanel";
import SymbolSearch          from "@/components/SymbolSearch";
import AuthModal             from "@/components/AuthModal";
import LogoMark              from "@/components/LogoMark";
import NotFound              from "@/pages/NotFound";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast }          from "@/hooks/use-toast";
import { useLivePrices }     from "@/hooks/useLivePrices";
import { useMarketStatus }   from "@/hooks/useMarketStatus";
import { useFxRate }         from "@/hooks/useFxRate";
import {
  usePortfolioSync, displayNameKeyFor, loadDisplayNameFromServer, saveDisplayNameToServer, PortfolioSnapshot,
} from "@/hooks/usePortfolioSync";
import { useBrokerConnections } from "@/hooks/useBrokerConnections";
import { visibleStockIndices } from "@/lib/brokers/visibility";
import type { Execution } from "@/lib/data/snapshotTypes";
import { useAuth }           from "@/contexts/AuthContext";
import { accountResetPatch, journalNotesPatch } from "@/lib/portfolio/snapshotUpdates";
import {
  planBrokerImport, type BrokerImportOutcome, type BrokerImportRequest,
} from "@/lib/portfolio/brokerImport";
import { evaluateAlerts } from "@/lib/portfolio/priceAlerts";
import {
  currencyOf, isValidPrice, marketOf, portfolioTotals, positionKey, quoteFor, toInrStocks,
} from "@/lib/portfolio/valuation";
import { instrumentKey } from "@/lib/market-data/symbols";
import type { Instrument, Market } from "@/lib/market-data/types";
import { bestPerformer, describeAiTeaser } from "@/lib/dashboard/presentation";
import { dataModeLabel } from "@/lib/market-data/freshness.ts";
import { computeMetrics, dailyMovers, toHoldingRow } from "@/lib/dashboard/overview";
import { buildPositions, unrealisedByHolding } from "@/lib/portfolio/positions";
import { greeting, signedPct, stagger } from "@/lib/dashboard/format";
import { MobileMenu, Rail, TopBar } from "@/components/dashboard/Shell";
import PortfolioDashboard from "@/components/dashboard/PortfolioDashboard";
import PortfolioCharts from "@/components/PortfolioCharts";
import { SectionSkeleton } from "@/components/dashboard/SectionSkeleton";
import { readBrokerCallback } from "@/lib/brokers/client";
import { useThemeReveal } from "@/hooks/useThemeReveal";
import { BalanceCard, StatGrid, UnrealisedCard } from "@/components/dashboard/Summary";
import { HoldingsCard } from "@/components/dashboard/Holdings";
import { HoldingCharts } from "@/components/dashboard/HoldingCharts";
import { FnoCard, InsightCard, PriceChartCard, SectorCard, WatchlistCard } from "@/components/dashboard/Sections";
import { NAV_ITEMS, PAGE_TITLES, navItem, type ActiveTab } from "@/components/dashboard/nav";
import { sectionFromSlug, sectionPath } from "@/lib/navigation/routes";

/**
 * Section code splitting.
 *
 * Overview is the landing section and stays in the dashboard chunk; every
 * other surface is fetched the first time it is opened. That keeps the
 * dashboard's initial download to the overview's own dependencies instead of
 * the whole app: the trade tables, analytics, journal, import/export, brokers
 * screen and the markdown renderer (AI insights, assistant) are only needed
 * after a navigation. The URL already selects the section, so the chunk a deep
 * link needs is requested on that first render, behind the same skeleton.
 *
 * The Portfolio section is deliberately NOT split: it renders recharts, which
 * the overview's own P&L chart already loads, so splitting it would add a
 * round-trip to the most-used destination to save a few kilobytes.
 *
 * The Charts section is not split either, for the same reason: its charts are
 * the section's whole content, and it shares the recharts chunk the Portfolio
 * section already needs.
 */
const TradeStrategyTable    = lazy(() => import("@/components/TradeStrategyTable"));
const FnOTable              = lazy(() => import("@/components/FnOTable"));
const WatchlistTable        = lazy(() => import("@/components/WatchlistTable"));
const TradeAnalytics        = lazy(() => import("@/components/TradeAnalytics"));
const MarketCalendarView    = lazy(() => import("@/components/market-calendar/MarketCalendarView"));
const TradeHistory          = lazy(() => import("@/components/TradeHistory"));
const TradeJournal          = lazy(() => import("@/components/TradeJournal"));
const SectorDiversification = lazy(() => import("@/components/SectorDiversification"));
const PriceAlerts           = lazy(() => import("@/components/PriceAlerts"));
const AIInsights            = lazy(() => import("@/components/AIInsights"));
const StockNewsFeed         = lazy(() => import("@/components/StockNewsFeed"));
const ExportPortfolio       = lazy(() => import("@/components/ExportPortfolio"));
const BrokerSyncCard        = lazy(() => import("@/components/BrokerSyncCard"));
const Brokers               = lazy(() => import("@/components/dashboard/Brokers"));
const AssistantRoot         = lazy(() => import("@/components/assistant/AssistantRoot"));


// ════════════════════════════════════════════════════════════════════════════
export default function Index() {
  const params = useParams();
  const navigate = useNavigate();

  // The URL selects the section. `undefined` (bare /dashboard) -> default
  // section; an unknown segment -> null, which renders Not Found below.
  const sectionId = sectionFromSlug(params.section);
  // A safe value for hooks that must run unconditionally; the body gates the
  // actual render on `sectionId`, so this fallback is never displayed.
  const tab: ActiveTab = sectionId ?? "overview";

  const renderedTab = tab;
  const [chartScrollSignal, setChartScrollSignal] = useState(0);
  const [mobileNav, setMobileNav] = useState(false);

  // One theme source: next-themes (App.tsx), persisted under localStorage "theme".
  // The old dashboard-only "zf-dark" flag is migrated once so a previous
  // light/dark choice is preserved.
  const { resolvedTheme, setTheme } = useTheme();
  const switchTheme = useThemeReveal();
  const theme = resolvedTheme === "light" ? "light" : "dark";
  useEffect(() => {
    try {
      const legacy = localStorage.getItem("zf-dark");
      if (legacy === null) return;
      if (localStorage.getItem("theme") === null) setTheme(legacy === "1" ? "dark" : "light");
      localStorage.removeItem("zf-dark");
    } catch { /* storage unavailable: keep the provider default */ }
  }, [setTheme]);

  // Render directly from the URL. CSS handles entrance without queuing stale tabs.
  const goTo = useCallback((id: ActiveTab) => {
    setMobileNav(false);
    navigate(sectionPath(id));
  }, [navigate]);



  // A broker callback lands on the callback route with a short status query
  // string; open the Brokers section so the result is visible, then the section
  // clears the URL.
  useEffect(() => {
    if (readBrokerCallback()) goTo("brokers");
  }, [goTo]);

  const { user, signOut, loading: authLoading } = useAuth();
  // Mobile utilities replace the navigation sheet, so its original item unmounts.
  const restoreUtilityFocus = (selector: string) => (event: Event) => {
    const target = [selector, ".zf-menu-btn"]
      .map(query => document.querySelector<HTMLElement>(query))
      .find(element => element?.getClientRects().length);
    if (target) {
      event.preventDefault();
      target.focus({ preventScroll: true });
    }
  };
  const [showAuth,   setShowAuth]   = useState(false);
  const [helpOpen,   setHelpOpen]   = useState(false);
  const [infoOpen,   setInfoOpen]   = useState(false);
  const searchOrigin = useRef<HTMLElement | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [nameOpen,   setNameOpen]   = useState(false);
  const [displayName,  setDisplayName]  = useState("");
  const [nameInput,    setNameInput]    = useState("");
  const [nameSaving,   setNameSaving]   = useState(false);

  const { toast } = useToast();

  const handleSaveDisplayName = async () => {
    const name = nameInput.trim();
    if (!name) return;
    setNameSaving(true);
    try {
      // Save to this account's own scope (never a shared global key) first so
      // the change survives a failed cloud write.
      localStorage.setItem(displayNameKeyFor(user?.id), name);
      setDisplayName(name);
      // Persist through the neutral data-store abstraction (users/{uid}).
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
      setNameOpen(false);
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

  // Per-account data is never seeded from a shared/global cache. State starts
  // empty and is filled by the scoped loader effect below once the session is
  // known, so one account can never render another's rows.
  const [stocks,    setStocks]    = useState<PortfolioStock[]>([]);
  const [trades,    setTrades]    = useState<TradeStrategy[]>([]);
  const [watchlist, setWatchlist] = useState<WatchlistStock[]>([]);
  const [alerts,    setAlerts]    = useState<PriceAlert[]>([]);
  const [fnoTrades, setFnoTrades] = useState<FnOTrade[]>([]);
  const [executions, setExecutions] = useState<Execution[]>([]);
  const [selectedChartKey, setSelectedChartKey] = useState<string | null>(null);
  const [searchedSymbol, setSearchedSymbol] = useState<string | null>(null);

  // A disconnected broker's rows stay in the snapshot but stop being presented
  // as live portfolio data; this list decides which rows those are.
  const { connections: brokerConnections, refresh: refreshBrokerConnections } =
    useBrokerConnections(user?.id, authLoading);
  const [tradesSubTab, setTradesSubTab] = useState<"equity"|"fno">("equity");
  const [chartRange, setChartRange] = useState<"1d"|"5d"|"1mo">("1d");
  const [ready, setReady] = useState(false);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);

  const { load, save }    = usePortfolioSync(user?.id);
  // Instruments, not bare symbols: `INFY` on NSE and `INFY` on the NYSE are
  // different listings. Prices must also cover alert-only tickers, because a
  // price alert on a symbol that is not held has no row in `stocks`.
  const instruments: Instrument[] = useMemo(() => {
    const seen = new Set<string>();
    const list: Instrument[] = [];
    const add = (instrument: Instrument) => {
      const key = instrumentKey(instrument);
      if (seen.has(key)) return;
      seen.add(key);
      list.push(instrument);
    };
    for (const stock of stocks) add({ market: stock.market ?? "NSE", ticker: stock.ticker });
    for (const alert of alerts) {
      if (!alert.triggered && !alert.dismissedAt) add({ market: "NSE", ticker: alert.ticker });
    }
    return list;
  }, [stocks, alerts]);
  // Alerts are NSE-only by construction; the set must cover holdings and
  // pending alert tickers so a watch-only alert is still evaluated.
  const alertEligibleTickers = useMemo(() => {
    const set = new Set<string>();
    for (const stock of stocks) if ((stock.market ?? "NSE") === "NSE") set.add(stock.ticker);
    for (const alert of alerts) if (!alert.triggered && !alert.dismissedAt) set.add(alert.ticker);
    return set;
  }, [stocks, alerts]);
  const { prices, dataMode, sourceLabel, refresh, error: priceError, loading: pricesLoading, lastUpdated } = useLivePrices(instruments);
  // Exchange status: clock + NSE calendar only (Asia/Kolkata). Data/API
  // availability is a separate signal: a successful price response must never
  // make the exchange look live after 15:30 IST.
  const market = useMarketStatus();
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
      setFnoTrades(snapshot.fnoTrades);
      setExecutions(snapshot.executions ?? []);
      snapshotRef.current = snapshot;
      return;
    }

    // Signed-out demo view only. Sample data is never seeded into an account.
    if (user?.id) return;

    const demo: PortfolioSnapshot = {
      stocks: initialData,
      trades: initialTrades,
      watchlist: initialWatchlist,
      alerts: [],
      fnoTrades: fnOTradesData,
      executions: [],
    };
    setStocks(demo.stocks);
    setTrades(demo.trades);
    setWatchlist(demo.watchlist);
    setAlerts(demo.alerts);
    setFnoTrades(demo.fnoTrades);
    setExecutions([]);
    snapshotRef.current = demo;
    const firstActive = initialData.find((stock) => stock.status === "Active");
    setSelectedChartKey(firstActive ? positionKey(firstActive) : null);
  }, [user?.id]);

  /**
   * Re-reads the caller's snapshot. Each load carries a sequence number, so a
   * slow reply from an earlier scope can never overwrite the current account.
   */
  const reloadPortfolio = useCallback(async (): Promise<void> => {
    const seq = ++loadSeqRef.current;
    const result = await load();
    if (seq !== loadSeqRef.current) return;
    if (result.status === "degraded") {
      setSyncNotice(result.error ?? "Cloud sync is unavailable right now. Showing and saving on this device only.");
    }
    applyLoadedSnapshot(result.snapshot);
  }, [applyLoadedSnapshot, load]);

  useEffect(() => {
    // Wait until the session is resolved so we never load the wrong scope.
    if (authLoading) return;

    let cancelled = false;
    const empty: PortfolioSnapshot = {
      stocks: [], trades: [], watchlist: [], alerts: [], fnoTrades: [], executions: [],
    };

    // Hard reset first: on sign-out or account switch the previous account's
    // rows must disappear even when the new scope has nothing to load.
    setReady(false);
    setSyncNotice(null);
    setStocks([]);
    setTrades([]);
    setWatchlist([]);
    setAlerts([]);
    setFnoTrades([]);
    setExecutions([]);
    setSelectedChartKey(null);
    setSearchedSymbol(null);
    snapshotRef.current = empty;

    void reloadPortfolio()
      .then(() => { if (!cancelled) setReady(true); })
      .catch(() => {
        if (cancelled) return;
        setSyncNotice("Your saved portfolio could not be loaded. Check your connection and reload.");
        setReady(true);
      });

    return () => {
      cancelled = true;
      // Invalidate any read started for this scope.
      loadSeqRef.current += 1;
    };
  }, [reloadPortfolio, authLoading, user?.id]);

  const persistSnapshot = useCallback(async (nextSnapshot: PortfolioSnapshot, actionLabel?: string) => {
    const error = await save(nextSnapshot);
    if (error) {
      toast({ title: `${actionLabel ?? "Changes"} saved locally`, description: "Cloud sync could not be completed.", variant: "destructive" });
    }
  }, [save, toast]);

  const applySnapshot = useCallback(async (partial: Partial<PortfolioSnapshot>, actionLabel?: string) => {
    const nextSnapshot: PortfolioSnapshot = { ...snapshotRef.current, ...partial };
    snapshotRef.current = nextSnapshot;
    if (partial.stocks)    setStocks(partial.stocks);
    if (partial.trades)    setTrades(partial.trades);
    if (partial.watchlist) setWatchlist(partial.watchlist);
    if (partial.alerts)    setAlerts(partial.alerts);
    if (partial.fnoTrades) setFnoTrades(partial.fnoTrades);
    if (partial.executions) setExecutions(partial.executions);
    await persistSnapshot(nextSnapshot, actionLabel);
  }, [persistSnapshot]);

  const live = useMemo(() => stocks.map((stock) => {
    const livePrice = quoteFor(prices, stock);
    return livePrice?.price
      ? {
          ...stock,
          cmp: livePrice.price,
          weekHigh52: isValidPrice(livePrice.weekHigh52) ? livePrice.weekHigh52 : stock.weekHigh52,
          weekLow52: isValidPrice(livePrice.weekLow52) ? livePrice.weekLow52 : stock.weekLow52,
          dailyChange: livePrice.change,
        }
      : stock;
  }), [prices, stocks]);

  // Disconnecting a broker hides its rows rather than deleting them, so the
  // stored snapshot keeps every historical row. `visibleIndices` is the map back
  // to the stored rows: `live` stays index-aligned with `stocks` because the lot
  // editor addresses a saved row by position, and only the display copies below
  // drop the disconnected account's rows.
  const visibleIndices = useMemo(
    () => visibleStockIndices(stocks, brokerConnections),
    [stocks, brokerConnections],
  );
  const visibleLive = useMemo(
    () => visibleIndices.map((index) => live[index]),
    [visibleIndices, live],
  );
  const visibleStocks = useMemo(
    () => visibleIndices.map((index) => stocks[index]),
    [visibleIndices, stocks],
  );

  const handlePortfolioAdd    = useCallback((stock: PortfolioStock) => { void applySnapshot({ stocks: [...snapshotRef.current.stocks, stock] }, "Portfolio update"); }, [applySnapshot]);
  /**
   * Broker statements are authoritative for their own rows only. The plan
   * removes/replaces previous rows of the same broker and keeps every manual,
   * INDmoney and other-broker row untouched. The whole snapshot is persisted
   * with one write; a cloud failure leaves the complete local copy intact and
   * is reported back to the dialog instead of losing the replacement.
   */
  const handlePortfolioImport = useCallback(async (request: BrokerImportRequest): Promise<BrokerImportOutcome> => {
    const plan = planBrokerImport(snapshotRef.current.stocks, request);
    if (plan.error) {
      return {
        ok: false, added: 0, replaced: 0, retained: 0, excluded: plan.excluded, message: plan.error,
      };
    }

    const nextSnapshot: PortfolioSnapshot = { ...snapshotRef.current, stocks: plan.nextStocks };
    // Persist before committing the UI so the screen never claims a replacement
    // the store did not accept. `save` writes the local cache first.
    const persistenceError = await save(nextSnapshot);
    snapshotRef.current = nextSnapshot;
    setStocks(plan.nextStocks);

    return {
      ok: true,
      source: request.source ?? "manual",
      added: plan.added,
      replaced: plan.replaced,
      retained: plan.retained,
      excluded: plan.excluded,
      persistenceError,
    };
  }, [save]);
  // `live` is a map of `stocks`, so an index into `live` names the same stored
  // row in the snapshot. Lot-level edit/delete must use that index: two lots of
  // one ticker share a `positionKey`, so a key would hit both.
  const handleLotEdit = useCallback((index: number, updatedStock: PortfolioStock) => {
    const previous = snapshotRef.current.stocks[index];
    if (!previous) return;
    const nextStocks = [...snapshotRef.current.stocks];
    nextStocks[index] = updatedStock;
    // Trades and alerts are NSE-only, so renaming a U.S. row must not touch
    // them even when the ticker happens to match an Indian symbol.
    const isNse = (previous.market ?? "NSE") === "NSE";
    const nextTrades = isNse
      ? snapshotRef.current.trades.map((t) => t.ticker === previous.ticker ? { ...t, ticker: updatedStock.ticker, livePrice: updatedStock.cmp } : t)
      : snapshotRef.current.trades;
    const nextAlerts = isNse
      ? snapshotRef.current.alerts.map((a) => a.ticker === previous.ticker ? { ...a, ticker: updatedStock.ticker } : a)
      : snapshotRef.current.alerts;
    void applySnapshot({ stocks: nextStocks, trades: nextTrades, alerts: nextAlerts }, "Transaction update");
  }, [applySnapshot]);
  const handleLotDelete = useCallback((index: number) => {
    const previous = snapshotRef.current.stocks[index];
    if (!previous) return;
    const nextStocks = snapshotRef.current.stocks.filter((_, i) => i !== index);
    const isNse = (previous.market ?? "NSE") === "NSE";
    const nextTrades = isNse
      ? snapshotRef.current.trades.filter((t) => t.ticker !== previous.ticker)
      : snapshotRef.current.trades;
    const nextAlerts = isNse
      ? snapshotRef.current.alerts.filter((a) => a.ticker !== previous.ticker)
      : snapshotRef.current.alerts;
    if (selectedChartKey === positionKey(previous)) {
      const nextActive = nextStocks.find((s) => s.status === "Active");
      setSelectedChartKey(nextActive ? positionKey(nextActive) : null);
    }
    void applySnapshot({ stocks: nextStocks, trades: nextTrades, alerts: nextAlerts }, "Transaction deletion");
  }, [applySnapshot, selectedChartKey]);
  // The table sees the filtered rows, so its lot index is a position in that
  // view. Translate it back to the stored row before editing or deleting.
  const handleVisibleLotEdit = useCallback((visibleIndex: number, updated: PortfolioStock) => {
    const storedIndex = visibleIndices[visibleIndex];
    if (storedIndex === undefined) return;
    handleLotEdit(storedIndex, updated);
  }, [visibleIndices, handleLotEdit]);
  const handleVisibleLotDelete = useCallback((visibleIndex: number) => {
    const storedIndex = visibleIndices[visibleIndex];
    if (storedIndex === undefined) return;
    handleLotDelete(storedIndex);
  }, [visibleIndices, handleLotDelete]);
  const handleAccountReset   = useCallback(() => {
    setSelectedChartKey(null);
    void applySnapshot(accountResetPatch(), "Account reset");
  }, [applySnapshot]);
  const handleTradeEdit       = useCallback((originalTicker: string, updatedTrade: TradeStrategy) => { void applySnapshot({ trades: snapshotRef.current.trades.map((t) => t.ticker === originalTicker ? updatedTrade : t) }, "Trade update"); }, [applySnapshot]);
  const handleTradeDelete     = useCallback((ticker: string) => { void applySnapshot({ trades: snapshotRef.current.trades.filter((t) => t.ticker !== ticker) }, "Trade deletion"); }, [applySnapshot]);
  const handleWatchlistAdd    = useCallback((stock: WatchlistStock) => { void applySnapshot({ watchlist: [...snapshotRef.current.watchlist, stock] }, "Watchlist update"); }, [applySnapshot]);
  const handleWatchlistEdit   = useCallback((originalName: string, updatedStock: WatchlistStock) => { void applySnapshot({ watchlist: snapshotRef.current.watchlist.map((s) => s.stockName === originalName ? updatedStock : s) }, "Watchlist update"); }, [applySnapshot]);
  const handleWatchlistDelete = useCallback((stockName: string) => { void applySnapshot({ watchlist: snapshotRef.current.watchlist.filter((s) => s.stockName !== stockName) }, "Watchlist deletion"); }, [applySnapshot]);
  const handleBrokerImport = useCallback((nextStocks: PortfolioStock[], label: string) => {
    void applySnapshot({ stocks: nextStocks }, label);
  }, [applySnapshot]);
  const handleJournalNotesUpdate = useCallback((ticker: string, notes: TradeJournalEntry) => {
    void applySnapshot(journalNotesPatch(snapshotRef.current, ticker, notes), "Journal update");
  }, [applySnapshot]);
  const handleAlertAdd        = useCallback((alert: PriceAlert) => { void applySnapshot({ alerts: [...snapshotRef.current.alerts, alert] }, "Alert update"); }, [applySnapshot]);
  const handleAlertDelete     = useCallback((id: string) => { void applySnapshot({ alerts: snapshotRef.current.alerts.filter((a) => a.id !== id) }, "Alert update"); }, [applySnapshot]);
  const handleAlertDismiss    = useCallback((id: string) => {
    const dismissedAt = new Date().toISOString();
    void applySnapshot({ alerts: snapshotRef.current.alerts.map((a) => a.id === id ? { ...a, dismissedAt } : a) }, "Alert update");
  }, [applySnapshot]);
  const handleFnoTradesUpdate = useCallback((nextTrades: FnOTrade[]) => {
    const sanitize = (t: FnOTrade) => { const { ltp, dayChange, iv, delta, ...rest } = t; return rest; };
    const prev = JSON.stringify(snapshotRef.current.fnoTrades.map(sanitize));
    const next = JSON.stringify(nextTrades.map(sanitize));
    if (prev === next) { snapshotRef.current = { ...snapshotRef.current, fnoTrades: nextTrades }; setFnoTrades(nextTrades); return; }
    void applySnapshot({ fnoTrades: nextTrades }, "F&O update");
  }, [applySnapshot]);

  // Alerts are evaluated only while this app is open, against quotes the
  // dashboard already polls. A quote must be a recent, timestamped observation
  // of a still-tracked symbol that postdates the alert; a failed refresh
  // invalidates the whole pass. Triggered and dismissed alerts are terminal,
  // so a repeated price refresh cannot notify twice.
  useEffect(() => {
    const { alerts: nextAlerts, newlyTriggered } = evaluateAlerts(
      snapshotRef.current.alerts,
      prices,
      {
        refreshFailed: priceError !== null,
        activeTickers: alertEligibleTickers,
      },
    );
    if (newlyTriggered.length === 0) return;

    void applySnapshot({ alerts: nextAlerts }, "Alert trigger");
    toast({
      title: newlyTriggered.length === 1 ? "Price alert triggered" : `${newlyTriggered.length} price alerts triggered`,
      description: newlyTriggered
        .map((a) => `${a.ticker} ${a.direction === "above" ? "≥" : "≤"} ₹${a.targetPrice}`)
        .join(" · "),
    });
  }, [prices, alerts, applySnapshot, toast, priceError, alertEligibleTickers]);

  // ── Derived, display-only values ──────────────────────────────────────────
  // One USD→INR rate for every U.S. row, fetched only when one exists. The hook
  // sits above the early returns so hook order never changes.
  const hasUsd = visibleLive.some((stock) => currencyOf(stock) === "USD");
  const { rate: usdInr, stale: fxStale, asOf: fxAsOf, loading: fxLoading } = useFxRate({ enabled: hasUsd });
  const fxCached = hasUsd && usdInr !== null && fxStale;
  // Only the observation date the server supplied; never invent a timestamp.
  const fxAsOfDate = fxAsOf && /^\d{4}-\d{2}-\d{2}/.test(fxAsOf) ? fxAsOf.slice(0, 10) : null;
  // `stale` is also true for a rate returned with no observation time, so a
  // missing date reads as unverified rather than cached.
  const fxUntimed = fxCached && fxAsOfDate === null;
  const fxNote = fxCached ? (fxUntimed ? "unverified FX" : "cached FX") : null;

  const m = useMemo(
    () => computeMetrics(visibleLive, fnoTrades, prices, new Date(), usdInr),
    [visibleLive, fnoTrades, prices, usdInr],
  );
  const movers = useMemo(() => dailyMovers(visibleLive, prices, usdInr), [visibleLive, prices, usdInr]);
  const dayLabel = market.isOpen ? "Today" : "Last session";
  const totals = useMemo(
    () => portfolioTotals(m.active.map((stock) => ({ stock, cmp: stock.cmp })), usdInr),
    [m.active, usdInr],
  );
  // Every aggregate widget below reads INR rows. `toInrStocks` drops USD rows
  // when no rate exists, so each widget that consumes it is given the note.
  const inrView = useMemo(() => toInrStocks(visibleLive, usdInr), [visibleLive, usdInr]);
  const inrViewIncomplete = hasUsd && !fxLoading && usdInr === null;
  const inrViewNote = inrViewIncomplete
    ? "U.S. holdings are excluded from this INR view until the USD→INR rate is available."
    : null;
  const homePositions = useMemo(() => buildPositions(inrView).positions, [inrView]);
  const homeUnrealised = useMemo(
    () => unrealisedByHolding(homePositions, usdInr),
    [homePositions, usdInr],
  );
  const holdingRows = useMemo(
    () => inrView.filter((stock) => stock.status === "Active").map(toHoldingRow),
    [inrView],
  );
  // The chart grid only needs three fields per holding. Deriving it once keeps
  // a new array from being handed to the memoised grid on every unrelated
  // render (a dialog opening, the assistant toggling, a quote arriving).
  const holdingChartSpecs = useMemo(
    () => holdingRows.map((row) => ({ symbol: row.ticker, name: row.name, market: row.market })),
    [holdingRows],
  );
  const sectors = useMemo(() => getSectorAllocation(inrView), [inrView]);
  const chartInstruments = useMemo(
    () => m.active.map((stock) => ({ key: positionKey(stock), ticker: stock.ticker })),
    [m.active],
  );

  // Keep the chart on a held position when the held set changes.
  useEffect(() => {
    const keys = m.active.map(positionKey);
    const next = selectedChartKey && keys.includes(selectedChartKey) ? selectedChartKey : keys[0] ?? null;
    if (next !== selectedChartKey) setSelectedChartKey(next);
  }, [m.active, selectedChartKey]);

  const chartHeld = !searchedSymbol
    ? m.active.find((stock) => positionKey(stock) === selectedChartKey) ?? m.active[0] ?? null
    : null;
  const chartSymbol = searchedSymbol ?? chartHeld?.ticker ?? null;
  const chartMarket: Market = chartHeld ? marketOf(chartHeld) : "NSE";
  const chartSelectedKey = searchedSymbol ? null : chartHeld ? positionKey(chartHeld) : null;
  const chartQuote = useMemo(
    () => (chartHeld && isValidPrice(chartHeld.cmp)
      ? {
          price: chartHeld.cmp,
          pct: quoteFor(prices, chartHeld)?.changePercent ?? null,
          currency: currencyOf(chartHeld),
        }
      : null),
    [chartHeld, prices],
  );
  const inrNotice = inrViewNote ? (
    <div className="zf-notice" role="status" style={{ marginBottom: 12 }}>
      <AlertTriangle aria-hidden="true" />
      <span>{inrViewNote}</span>
    </div>
  ) : null;
  const userEmail = user?.email ?? "";
  const userName = displayName || userEmail.split("@")[0] || "Trader";
  const openFno = useCallback(() => { setTradesSubTab("fno"); goTo("trades"); }, [goTo]);
  const triggeredAlerts = useMemo(() => alerts.filter((a) => a.triggered && !a.dismissedAt), [alerts]);
  // One handler for both chart pickers: selecting a held row clears any
  // searched symbol, so the two controls must agree on that.
  const selectChartPosition = useCallback((key: string) => {
    setSearchedSymbol(null);
    setSelectedChartKey(key);
  }, []);

  const handleSearchSelect = useCallback((hit: { symbol: string }) => {
    setSearchedSymbol(hit.symbol.replace(/\.(NS|BO)$/i, "").toUpperCase());
    setSearchOpen(false);
    setChartScrollSignal((n) => n + 1);
    goTo("overview");
  }, [goTo]);

  // Scroll after the selected chart has mounted.
  useEffect(() => {
    if (chartScrollSignal === 0 || renderedTab !== "overview") return;
    const raf = requestAnimationFrame(() =>
      document.getElementById("zf-chart-title")?.scrollIntoView?.({ block: "center" }),
    );
    return () => cancelAnimationFrame(raf);
  }, [chartScrollSignal, renderedTab]);

  const refreshStatus = priceError ? "Price refresh failed" : pricesLoading ? "Refreshing prices" : lastUpdated ? "Prices updated" : "";
  const istClock = useMemo(
    () => new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Kolkata",
      hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
    }),
    [],
  );
  const priceBadge = priceError
    ? "Prices unavailable"
    : pricesLoading
      ? "Refreshing prices"
      : sourceLabel
        ? `${sourceLabel} prices`
        : "Prices";

  if (authLoading) return (
    <div className="zf" style={{ alignItems: "center", justifyContent: "center" }} role="status" aria-live="polite">
      <div className="zf-empty-state">
        <Loader2 className="zf-spin" size={26} aria-hidden="true" />
        <p className="zf-empty-body">Loading your portfolio…</p>
      </div>
    </div>
  );

  if (!user) return (
    <>
      <div className="zf" style={{ alignItems: "center", justifyContent: "center" }}>
        <main className="zf-card" style={{ maxWidth: 440, padding: 12 }}>
          <div className="zf-empty-state">
            <LogoMark size={44} />
            <h1 className="zf-card-title" style={{ fontSize: 22, marginTop: 8 }}>Sign in to ZenFolio</h1>
            <p className="zf-empty-body">Your portfolio, trades and watchlist are private to your account.</p>
            <div className="zf-empty-actions">
              <button type="button" className="zf-btn zf-btn-primary" onClick={() => setShowAuth(true)}>Sign in</button>
            </div>
          </div>
        </main>
      </div>
      <AuthModal open={showAuth} onOpenChange={setShowAuth} />
    </>
  );

  // An unknown section under /dashboard/… is a real 404, not a silent fallback
  // to Overview, so a mistyped or stale bookmark says so.
  if (sectionId === null) return <NotFound />;

  const loading = !ready;
  const pnlSentence = m.active.length > 0 || m.fnoOpen.length > 0
    ? <>Open positions are <strong>{m.pnl >= 0 ? "up" : "down"} {signedPct(m.pnlPct)}</strong> against cost.</>
    : "Add your first trade to start tracking performance.";

  return (
    <TooltipProvider delayDuration={150}>
      <div data-screen={renderedTab} className={`zf${renderedTab === "overview" ? " zf-home" : ""}`}>
        <a className="zf-skip" href="#zf-main">Skip to content</a>

        <Rail
          tab={tab}
          onSelect={goTo}
          onHelp={() => setHelpOpen(true)}
          onSignOut={() => { void signOut(); }}
        />

        <div className="zf-stage" data-festival-scope>
          <TopBar
            tab={tab}
            onSelect={goTo}
            onMenu={() => setMobileNav(true)}
            theme={theme}
            onTheme={switchTheme}
            onAssistant={() => setAssistantOpen((open) => !open)}
            assistantOpen={assistantOpen}
            onRefresh={refresh}
            refreshing={Boolean(pricesLoading)}
            refreshStatus={refreshStatus}
            onSearch={() => {
              searchOrigin.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
              setSearchOpen(true);
            }}
            triggeredAlerts={triggeredAlerts}
            onDismissAlert={handleAlertDismiss}
            onManageAlerts={() => goTo("alerts")}
            onInfo={() => setInfoOpen(true)}
            userName={userName}
            userEmail={userEmail}
            onDisplayName={() => { setNameInput(displayName); setNameOpen(true); }}
            onSignOut={() => { void signOut(); }}
          />

          <main id="zf-main" className="zf-main" tabIndex={-1}>
          <span className="zf-sr-only" role="status" aria-live="polite">
            {renderedTab === "overview" ? "Viewing Overview" : `Viewing ${PAGE_TITLES[renderedTab]}`}
          </span>
          <div className="zf-section-body">
            <div className="zf-page-head">
              <div>
                {renderedTab === "overview" ? (
                  <h1 className="zf-h1">{greeting()}, <span>{userName}</span></h1>
                ) : (
                  <h1 className="zf-h1 zf-h1-plain">{PAGE_TITLES[renderedTab]}</h1>
                )}
                <p className="zf-sub">{renderedTab === "overview" ? pnlSentence : navItem(renderedTab).hint}</p>
              </div>
              <div className="zf-fest-cluster">
                {renderedTab === "overview" && (
                  <div
                    className="zf-price-clock"
                    title={priceError ?? (market.isOpen
                      ? "Prices refresh automatically while the NSE session is running."
                      : "Prices refresh at a slower cadence while the market is closed.")}
                  >
                    <i aria-hidden="true" data-live={market.isOpen ? "1" : "0"} />
                    <span>{priceBadge}</span>
                    {lastUpdated && <b>{istClock.format(new Date(lastUpdated))} IST</b>}
                  </div>
                )}
              </div>
            </div>

            {syncNotice && (
              <div className="zf-notice" role="status">
                <AlertTriangle aria-hidden="true" />
                <span>{syncNotice}</span>
              </div>
            )}
            {priceError && (
              <div className="zf-notice" role="alert">
                <AlertTriangle aria-hidden="true" />
                <span>Live prices could not be refreshed. Values may be out of date.</span>
                <button type="button" className="zf-btn zf-btn-outline zf-btn-sm" onClick={refresh}>Try again</button>
              </div>
            )}

            {renderedTab === "overview" && (
              <div className="zf-section-overview">
                <div className="zf-row1">
                  <BalanceCard
                    loading={loading} m={m} watchCount={watchlist.length}
                    onAdd={handlePortfolioAdd} onImport={handlePortfolioImport} existingStocks={stocks}
                    goTo={goTo} openFno={openFno}
                    fxPnl={totals.fxPnlInr} fxEstimated={totals.fxEstimated} fxNote={fxNote}
                  />
                  <StatGrid
                    loading={loading} m={m} movers={movers}
                    dayLabel={dayLabel} priceMode={sourceLabel}
                    quotesPending={Boolean(pricesLoading) && !priceError}
                  />
                  <UnrealisedCard
                    loading={loading} holdings={homeUnrealised.holdings} excluded={homeUnrealised.excluded}
                    onAdd={handlePortfolioAdd} onImport={handlePortfolioImport} existingStocks={stocks}
                    note={inrViewNote}
                  />
                </div>

                <div className="zf-row2">
                  <SectorCard sectors={sectors} loading={loading} goTo={goTo} note={inrViewNote} />
                  <HoldingsCard
                    rows={holdingRows} loading={loading}
                    selected={chartSelectedKey}
                    onSelect={selectChartPosition}
                    openPortfolio={() => goTo("holdings")}
                    onAdd={handlePortfolioAdd} onImport={handlePortfolioImport} existingStocks={stocks}
                    convertedToInr={hasUsd}
                    note={inrViewNote}
                  />
                </div>

                <HoldingCharts holdings={holdingChartSpecs} />

                <div className="zf-row3">
                  <PriceChartCard
                    instruments={chartInstruments}
                    selected={chartSelectedKey}
                    symbol={chartSymbol}
                    market={chartMarket}
                    onSelect={selectChartPosition}
                    range={chartRange}
                    onRange={setChartRange}
                    quote={chartQuote}
                  />
                  <WatchlistCard watchlist={watchlist} loading={loading} onRemove={handleWatchlistDelete} goTo={goTo} />
                  <div className="zf-stack">
                    <InsightCard text={describeAiTeaser(m.active.length, bestPerformer(visibleLive))} goTo={goTo} />
                    <FnoCard m={m} loading={loading} openFno={openFno} />
                  </div>
                  <section className="zf-card zf-strip zf-pulse zf-in" style={stagger(10)} aria-labelledby="zf-pulse-title">
                    <div className="zf-card-head">
                      <h2 className="zf-card-title" id="zf-pulse-title">Market pulse</h2>
                      <span className="zf-chip-ico" aria-hidden="true"><Activity /></span>
                    </div>
                    <div className="zf-card-body">
                      <MarketIndexStrip />
                    </div>
                  </section>
                </div>
              </div>
            )}

            {renderedTab !== "overview" && (
              <Suspense fallback={<SectionSkeleton label={PAGE_TITLES[renderedTab]} />}>
              <div key={renderedTab} className="zf-tab-panel">
                {renderedTab === "holdings" && (
                  <div className="zf-tab-stack">
                    <PortfolioDashboard
                      stocks={visibleLive}
                      usdInr={usdInr}
                      loading={loading}
                      onAdd={handlePortfolioAdd}
                      onImport={handlePortfolioImport}
                      existingStocks={stocks}
                      onEditLot={handleVisibleLotEdit}
                      onDeleteLot={handleVisibleLotDelete}
                      onResetAll={handleAccountReset}
                    />
                    {/* Its own boundary: this card is a secondary panel, so its
                        chunk must never hold the portfolio itself off screen. */}
                    {user && (
                      <Suspense fallback={null}>
                        <BrokerSyncCard userId={user.id} onApplied={reloadPortfolio} />
                      </Suspense>
                    )}
                  </div>
                )}
                {renderedTab === "trades" && (
                  <div style={{ display: "flex", flexDirection: "column", height: "100%" }}>
                    <div className="zf-subtabs" role="tablist" aria-label="Trade type">
                      {([
                        { id: "equity", label: "Equity trades", count: visibleLive.length },
                        { id: "fno",    label: "F&O positions", count: fnoTrades.length },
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
                    <div id="zf-trades-panel" role="tabpanel" aria-labelledby={`zf-subtab-${tradesSubTab}`} style={{ flex: 1, overflow: "auto", minHeight: 0 }}>
                      {tradesSubTab === "equity" && <TradeStrategyTable trades={trades} onEdit={handleTradeEdit} onDelete={handleTradeDelete} />}
                      {tradesSubTab === "fno"    && <FnOTable trades={fnoTrades} onUpdate={handleFnoTradesUpdate} />}
                    </div>
                  </div>
                )}
                {renderedTab === "watchlist" && <WatchlistTable watchlist={watchlist} onAdd={handleWatchlistAdd} onEdit={handleWatchlistEdit} onDelete={handleWatchlistDelete} />}
                {renderedTab === "news"      && <StockNewsFeed stocks={visibleLive} />}
                {renderedTab === "charts"    && <PortfolioCharts stocks={visibleLive} />}
                {renderedTab === "analytics" && <>{inrNotice}<TradeAnalytics stocks={inrView} /></>}
                {renderedTab === "calendar"  && <MarketCalendarView />}
                {renderedTab === "history"   && <>{inrNotice}<TradeHistory stocks={inrView} /></>}
                {renderedTab === "journal"   && <TradeJournal stocks={visibleStocks} onUpdateNotes={handleJournalNotesUpdate} />}
                {renderedTab === "sector"    && <>{inrNotice}<SectorDiversification stocks={inrView} /></>}
                {renderedTab === "alerts"    && <PriceAlerts alerts={alerts} onAddAlert={handleAlertAdd} onDeleteAlert={handleAlertDelete} onDismissAlert={handleAlertDismiss} />}
                {renderedTab === "ai"        && <AIInsights stocks={visibleLive} />}
                {renderedTab === "export"    && <ExportPortfolio stocks={visibleLive} />}
                {renderedTab === "brokers"   && (
                  <Brokers
                    stocks={stocks}
                    onImportStocks={handleBrokerImport}
                    onConnectionsChanged={refreshBrokerConnections}
                  />
                )}
              </div>
              </Suspense>
            )}
          </div>
          </main>
        </div>
      </div>

      {/* Assistant: read-only in this phase. Mounted inside the authenticated
          shell so it only exists for a signed-in user. */}
      <Suspense fallback={null}>
        <AssistantRoot
          open={assistantOpen}
          onOpenChange={setAssistantOpen}
          chartEntity={
            sectionId === "charts" && chartSymbol
              ? { ticker: chartSymbol, market: chartMarket }
              : null
          }
        />
      </Suspense>

      <MobileMenu
        open={mobileNav}
        onOpenChange={setMobileNav}
        tab={tab}
        onSelect={goTo}
        theme={theme}
        onTheme={switchTheme}
        userName={userName}
        userEmail={userEmail}
        onDisplayName={() => { setNameInput(displayName); setNameOpen(true); }}
        onHelp={() => setHelpOpen(true)}
        onInfo={() => setInfoOpen(true)}
        onSignOut={() => { void signOut(); }}
      />

      {/* Symbol search */}
      <Dialog open={searchOpen} onOpenChange={setSearchOpen}>
        <DialogContent className="zf-pop ledger-search-dialog sm:max-w-lg"
          onCloseAutoFocus={(event) => {
            const origin = searchOrigin.current;
            if (origin?.isConnected && origin !== document.body) {
              event.preventDefault();
              origin.focus();
            }
          }}>
          <DialogHeader>
            <DialogTitle>Search symbols</DialogTitle>
            <DialogDescription>Pick a symbol to see its price chart on the overview.</DialogDescription>
          </DialogHeader>
          <div>
            <SymbolSearch onSelect={handleSearchSelect} placeholder="Search by name or ticker" />
          </div>
        </DialogContent>
      </Dialog>

      {/* Display name */}
      <Dialog open={nameOpen} onOpenChange={setNameOpen}>
        <DialogContent className="zf-pop ledger-utility sm:max-w-sm" onCloseAutoFocus={restoreUtilityFocus(".zf-user")}>
          <DialogHeader>
            <DialogTitle>Display name</DialogTitle>
            <DialogDescription>Shown in your greeting and account menu.</DialogDescription>
          </DialogHeader>
          <form
            className="zf-form-row"
            onSubmit={(e) => { e.preventDefault(); void handleSaveDisplayName(); }}
          >
            <label className="zf-label" htmlFor="zf-name-input">Name</label>
            <input
              id="zf-name-input" className="zf-input" value={nameInput} maxLength={40} autoFocus
              onChange={(e) => setNameInput(e.target.value)} placeholder={userEmail.split("@")[0] || "Your name"}
            />
            <button type="submit" className="zf-btn zf-btn-primary" disabled={nameSaving || !nameInput.trim()}>
              {nameSaving ? "Saving…" : "Save name"}
            </button>
          </form>
        </DialogContent>
      </Dialog>

      {/* Help */}
      <Dialog open={helpOpen} onOpenChange={setHelpOpen}>
        <DialogContent className="zf-pop ledger-utility sm:max-w-lg" onCloseAutoFocus={restoreUtilityFocus(".zf-rail-footer [aria-label=\"Help and guide\"]")}>
          <DialogHeader>
            <DialogTitle>Where things are</DialogTitle>
            <DialogDescription>Choose a section from the sidebar or open the menu on smaller screens.</DialogDescription>
          </DialogHeader>
          <ul className="zf-guide">
            {NAV_ITEMS.map(({ id, label, icon: Icon, hint }) => (
              <li key={id}>
                <Icon aria-hidden="true" />
                <div><b>{label}</b><span>{hint}</span></div>
              </li>
            ))}
          </ul>
        </DialogContent>
      </Dialog>

      {/* Data + integrations */}
      <Dialog open={infoOpen} onOpenChange={setInfoOpen}>
        <DialogContent className="zf-pop ledger-utility sm:max-w-2xl max-h-[85vh] overflow-y-auto" onCloseAutoFocus={restoreUtilityFocus(".zf-top [aria-label=\"Data and integrations\"]")}>
          <DialogHeader>
            <DialogTitle>Data and integrations</DialogTitle>
            <DialogDescription>How fresh your prices are and which providers are connected.</DialogDescription>
          </DialogHeader>
          <dl className="zf-status-list">
            <div><dt>Exchange</dt><dd>NSE {market.label} · {market.istTime} IST</dd></div>
            <div><dt>Price data</dt><dd>{dataMode === "unknown" ? "Not verified yet" : dataModeLabel(dataMode)}</dd></div>
            <div><dt>Symbols tracked</dt><dd>{instruments.length}</dd></div>
            {hasUsd && (
              <div>
                <dt>USD→INR</dt>
                <dd>
                  {usdInr === null
                    ? (fxLoading ? "Loading" : "Unavailable")
                    : fxCached
                      ? (fxAsOfDate ? `Cached · as of ${fxAsOfDate}` : "Cached · no observation time")
                      : `Live · ₹${usdInr.toFixed(2)}`}
                </dd>
              </div>
            )}
          </dl>
          <HealthPanel />
        </DialogContent>
      </Dialog>
    </TooltipProvider>
  );
}
