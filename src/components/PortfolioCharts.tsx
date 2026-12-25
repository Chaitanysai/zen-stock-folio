import {currencyOf} from "@/lib/portfolio/valuation";
import { PortfolioStock, calcInvestedValue } from "@/data/sampleData";
import {
  BarChart, Bar, Cell,
  PieChart, Pie,
  XAxis, YAxis, Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts";
import { useLivePrices } from "@/hooks/useLivePrices";
import { useMarketStatus } from "@/hooks/useMarketStatus";
import { fetchCandles } from "@/lib/market-data/client";
import { isValidPrice, candleMarket, marketOf, positionKey, quoteFor } from "@/lib/portfolio/valuation";
import type { ListingInstrument } from "@/hooks/useLivePrices";
import type { Market } from "@/lib/market-data/types";
import { useEffect, useRef, useState } from "react";
import { chartThemeOptions, useChartColors } from "@/hooks/useChartTheme";

const PALETTE = Array.from({length: 8}, (_, i) => "hsl(var(--cat-" + (i + 1) + "))");

// ── Custom Tooltip ────────────────────────────────────────────────────────────
const CustomTooltip = ({ active, payload, label, unit }: {active?:boolean; payload?: {value?:number}[]; label?:string | number; unit:string}) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-popover border border-border rounded-lg px-3 py-2 shadow-lg">
      {label && (
        <p className="text-xs text-muted-foreground mb-0.5 font-mono">{label}</p>
      )}
      <p className="text-sm font-mono font-semibold text-foreground">
        {payload[0]?.value === null || payload[0]?.value === undefined
          ? "—"
          : `${unit}${Number(payload[0].value).toLocaleString("en-IN")}`}
      </p>
    </div>
  );
};

// ── Candlestick Panel (lightweight-charts) ────────────────────────────────────
type CandleRange = "1d" | "5d" | "1mo";

interface CandlestickPanelProps {
  ticker: string;
  /** Listing to chart; the same ticker on NSE and on the NYSE are different series. */
  market: Market;
  range: CandleRange;
}

function CandlestickPanel({ ticker, market, range }: CandlestickPanelProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<import("lightweight-charts").IChartApi>(null);
  const seriesRef = useRef<import("lightweight-charts").ISeriesApi<"Candlestick">>(null);
  const colors = useChartColors();
  // The chart is created by an async import, so the data effect would otherwise
  // run before the series exists and never be retried.
  const [attempt,retry] = useState(0);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  // Initialise chart once
  useEffect(() => {
    if (!containerRef.current) return;

    let chart: import("lightweight-charts").IChartApi;
    let observer: ResizeObserver | undefined;
    let isMounted = true;

    (async () => {
      try {
        // Dynamic import - using v5.1 API
        const { createChart, CandlestickSeries, ColorType } = await import("lightweight-charts");

        if (!isMounted) return;

        const isDark = document.documentElement.classList.contains("dark");
        const styles = getComputedStyle(document.documentElement);
        const token = (name: string) => `hsl(${styles.getPropertyValue(name).trim()})`;
        const gridColor = isDark ? "#ffffff0d" : "#0000000d";
        const borderColor = isDark ? "#ffffff14" : "#00000014";

        chart = createChart(containerRef.current!, {
          width: containerRef.current!.clientWidth,
          height: 280,
          layout: {
            textColor: token("--muted-foreground"),
            background: { type: ColorType.Solid, color: "transparent" },
          },
          grid: {
            vertLines: { color: gridColor },
            horzLines: { color: gridColor },
          },
          crosshair: { mode: 1 },
          rightPriceScale: { borderColor },
          timeScale: {
            borderColor,
            timeVisible: range === "1d",
            secondsVisible: false,
          },
          handleScroll: true,
          handleScale: true,
        });

        // Use the v5.1 API: addSeries(CandlestickSeries, options)
        const series = chart.addSeries(CandlestickSeries, {
          upColor: token("--profit"),
          downColor: token("--loss"),
          borderUpColor: token("--profit"),
          borderDownColor: token("--loss"),
          wickUpColor: token("--profit"),
          wickDownColor: token("--loss"),
        });

        if (isMounted) {
          chartRef.current = chart;
          seriesRef.current = series;
          setReady(true);

          // Resize observer
          observer = new ResizeObserver(() => {
            if (containerRef.current && chartRef.current) {
              chartRef.current.applyOptions({
                width: containerRef.current.clientWidth,
              });
            }
          });
          observer.observe(containerRef.current!);
        }
      } catch (err) {
        console.error("Chart initialization error:", err);
        if (isMounted) {
          setError(`Failed to initialize chart: ${err instanceof Error ? err.message : 'Unknown error'}`);
          setLoading(false);
        }
      }
    })();

    return () => {
      isMounted = false;
      observer?.disconnect();
      if (chartRef.current) {
        chartRef.current.remove();
        chartRef.current = null;
        seriesRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep canvas palette in sync when the user switches light/dark theme or accent (P05).
  useEffect(() => {
    if (!ready || !chartRef.current || !seriesRef.current) return;
    chartRef.current.applyOptions(chartThemeOptions(colors));
    seriesRef.current.applyOptions({
      upColor: colors.up,
      downColor: colors.down,
      borderUpColor: colors.up,
      borderDownColor: colors.down,
      wickUpColor: colors.up,
      wickDownColor: colors.down,
    });
  }, [ready, colors]);

  // Fetch OHLC data whenever ticker, market or range changes
  useEffect(() => {
    if (!ready || !seriesRef.current) return;
    setLoading(true);
    setError(null);

    // Candles come from the API, never straight from a provider: a browser
    // request to the provider is CORS-blocked and would leak the symbol list.
    // The instrument carries the market, so a U.S. row charts its own listing.
    const controller = new AbortController();
    fetchCandles({ market, ticker }, range, {signal:controller.signal,refresh:attempt > 0})
      .then((envelope) => {
        if (controller.signal.aborted) return;
        const candles = (envelope.candles ?? []).map(({ time, open, high, low, close }) => ({
          time: time as import("lightweight-charts").UTCTimestamp,
          open,
          high,
          low,
          close,
        }));

        if (candles.length === 0) {
          setError("No candle data available for this range.");
          setLoading(false);
          return;
        }

        seriesRef.current?.setData(candles);
        chartRef.current?.timeScale().fitContent();
        setLoading(false);
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        setError("Failed to fetch chart data. Check your network.");
        setLoading(false);
      });
    return () => controller.abort();
  }, [ready, ticker, market, range, attempt]);

  return (
    <div style={{ position: "relative" }}>
      {error && <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 bg-card">
        <p role="alert" className="text-xs text-muted-foreground">{error}</p>
        {ready && <button type="button" className="min-h-11 px-4 text-sm text-primary" onClick={() => {
          setError(null);
          setLoading(true);
          retry(n=>n+1);
        }}>Retry</button>}
      </div>}
      {loading && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 10,
            background: "transparent",
          }}
        >
          <span className="text-xs text-muted-foreground font-mono animate-pulse">
            Loading candles…
          </span>
        </div>
      )}
      <div ref={containerRef} style={{ width: "100%", height: 280 }} />
    </div>
  );
}

// ── Main Component ────────────────────────────────────────────────────────────
interface PortfolioChartsProps {
  stocks: PortfolioStock[];
}

import { isOpenPosition } from "@/lib/portfolio/transactionContract";

const PortfolioCharts = ({ stocks }: PortfolioChartsProps) => {
  const unit=stocks.length && currencyOf(stocks[0])==="USD"?"$":"₹";
  const instruments: ListingInstrument[] = stocks.map((s) => ({
    market: s.market ?? "NSE",
    ticker: s.ticker,
  }));
  const { prices } = useLivePrices(instruments);
  const market = useMarketStatus();

  const activeStocks = stocks.filter((s) => isOpenPosition(s));
  const chartStocks = activeStocks.length > 0 ? activeStocks : stocks;

  // The selection is a listing (`market:ticker`), not a ticker: `INFY` on NSE
  // and `INFY` on the NYSE are different series. When the selected row is gone,
  // the first remaining row is charted — never a guessed market for a deleted
  // ticker.
  const [selectedKey, setSelectedKey] = useState(
    chartStocks[0] ? positionKey(chartStocks[0]) : ""
  );
  const [candleRange, setCandleRange] = useState<CandleRange>("1d");

  const selectedStock =
    chartStocks.find((s) => positionKey(s) === selectedKey) ?? chartStocks[0] ?? null;
  const selectedKeyValue = selectedStock ? positionKey(selectedStock) : "";
  const feed = selectedStock && candleMarket(selectedStock, stocks);
  const selectedLabel = selectedStock
    ? `${selectedStock.ticker} (${marketOf(selectedStock)})`
    : null;

  // P&L per stock
  const openStocks=stocks.filter(s=>isOpenPosition(s));
  const label = (s: PortfolioStock) => openStocks.some(other =>
    s.ticker === other.ticker && marketOf(other) !== marketOf(s)) ? positionKey(s) : s.ticker;
  const plData = openStocks.map((s) => {
    const live = quoteFor(prices, s);
    const cmp = live?.price ?? s.cmp;
    const pl = isValidPrice(cmp) ? (cmp - s.entryPrice) * s.quantity : null;
    return { name: label(s), pl };
  });
  const unpricedCount = plData.filter((entry) => entry.pl === null).length;

  // Allocation
  const allocationData = openStocks.map((s) => ({
    name: label(s),
    value: calcInvestedValue(s),
  }));

  const axisStyle = {
    fill: "hsl(var(--muted-foreground))",
    fontSize: "var(--type-label)",
    fontFamily: '"Segoe UI", system-ui, sans-serif',
  };

  const RANGES: CandleRange[] = ["1d", "5d", "1mo"];
  const RANGE_LABELS: Record<CandleRange, string> = {
    "1d": "1 Day",
    "5d": "5 Days",
    "1mo": "1 Month",
  };

  return (
    <div className="flex flex-col gap-4">

      {/* ── Candlestick Chart — full width ── */}
      <div className="glass-card p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
          <div>
            <h3 className="text-sm font-semibold text-foreground">
              Candlestick{selectedLabel ? ` — ${selectedLabel}` : ""}
            </h3>
            <p className="text-xs text-muted-foreground font-mono mt-0.5">
              Historical OHLC · Yahoo Finance
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Ticker selector */}
            <select
              aria-label="Chart ticker"
              value={selectedKeyValue}
              onChange={(e) => setSelectedKey(e.target.value)}
              className="h-9 rounded-lg border border-border bg-secondary px-3 text-xs font-medium font-mono text-foreground outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring"
            >
              {chartStocks.map((s) => (
                <option key={positionKey(s)} value={positionKey(s)}>
                  {s.ticker} ({marketOf(s)})
                </option>
              ))}
            </select>

            {/* Range pills */}
            <div className="flex gap-1 rounded-lg bg-secondary/60 p-1" role="group" aria-label="Chart range">
              {RANGES.map((r) => (
                <button
                  key={r}
                  type="button"
                  aria-pressed={candleRange === r}
                  onClick={() => setCandleRange(r)}
                  className={`min-h-7 rounded-md px-2.5 py-1 text-xs font-mono transition-colors ${
                    candleRange === r
                      ? "bg-primary text-primary-foreground font-semibold shadow-sm"
                      : "text-muted-foreground hover:bg-background/70 hover:text-foreground"
                  }`}
                >
                  {RANGE_LABELS[r]}
                </button>
              ))}
            </div>

            {/* Market status badge — shared market-status service, not API state */}
            {feed === "NSE" && <span
              title={market.description}
              className={`text-xs font-mono font-semibold px-2 py-0.5 rounded-full border ${
                market.isOpen
                  ? "bg-profit/10 text-profit border-profit/20"
                  : "bg-muted text-muted-foreground border-border"
              }`}
            >
              {market.isOpen?"Market open":market.label}
            </span>}
          </div>
        </div>

        {selectedStock && !feed ? <p role="status">Chart unavailable for this listing.</p> : selectedStock && feed ? (
          <CandlestickPanel
            key={`${selectedKeyValue}-${candleRange}`}
            ticker={selectedStock.ticker}
            market={feed}
            range={candleRange}
          />
        ) : (
          <div className="flex h-[280px] items-center justify-center px-6 text-center text-sm text-muted-foreground">
            Add stocks to your portfolio to view the candlestick chart.
          </div>
        )}
      </div>

      {/* ── Bottom row: P&L bar + Allocation donut ── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">

        {/* P&L Bar Chart */}
        <div className="glass-card p-4 sm:p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-semibold text-foreground">P&L per Stock</h3>
              <p className="text-xs text-muted-foreground font-mono mt-0.5">
                Open positions · marks may be stored
              </p>
              {unpricedCount > 0 && (
                <p className="text-xs text-muted-foreground font-mono mt-0.5">
                  {unpricedCount} position{unpricedCount === 1 ? "" : "s"} without a market price {unpricedCount === 1 ? "is" : "are"} excluded from this chart.
                </p>
              )}
            </div>
          </div>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={plData} barSize={16}>
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="hsl(var(--border) / 0.55)"
                vertical={false}
              />
              <XAxis
                dataKey="name"
                tick={axisStyle}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tick={axisStyle}
                axisLine={false}
                tickLine={false}
                tickFormatter={(v) => `${unit}${Number(v).toLocaleString(unit === "₹" ? "en-IN" : "en-US", {maximumSignificantDigits: 15})}`}
                width={52}
              />
              <Tooltip content={<CustomTooltip unit={unit} />} />
              <Bar dataKey="pl" radius={[4, 4, 0, 0]}>
                {plData.map((entry, i) => (
                  <Cell
                    key={i}
                    fill={!entry.pl ? "hsl(var(--muted-foreground) / 0.35)" : entry.pl >= 0 ? "hsl(var(--profit))" : "hsl(var(--loss))"}
                    fillOpacity={0.85}
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Allocation Donut */}
        <div className="glass-card p-4 sm:p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-semibold text-foreground">Allocation</h3>
              <p className="text-xs text-muted-foreground font-mono mt-0.5">
                Open positions by invested value
              </p>
            </div>
          </div>

          <div className="flex flex-col items-center gap-5 min-[420px]:flex-row">
            <ResponsiveContainer width={130} height={130}>
              <PieChart>
                <Pie
                  data={allocationData}
                  dataKey="value"
                  nameKey="name"
                  outerRadius={58}
                  innerRadius={32}
                  strokeWidth={2}
                  stroke="hsl(var(--card))"
                >
                  {allocationData.map((_, i) => (
                    <Cell key={i} fill={PALETTE[i % PALETTE.length]} />
                  ))}
                </Pie>
                <Tooltip content={<CustomTooltip unit={unit} />} />
              </PieChart>
            </ResponsiveContainer>

            <div className="flex flex-col gap-2 flex-1 min-w-0">
              {allocationData.slice(0, 7).map((item, i) => {
                const total = allocationData.reduce((s, d) => s + d.value, 0);
                const pct =
                  total > 0 ? ((item.value / total) * 100).toFixed(1) : "0";
                return (
                  <div
                    key={item.name}
                    className="flex items-center gap-2 min-w-0"
                  >
                    <div
                      className="w-2 h-2 rounded-sm flex-shrink-0"
                      style={{ background: PALETTE[i % PALETTE.length] }}
                    />
                    <span className="text-xs text-muted-foreground font-mono truncate flex-1">
                      {item.name}
                    </span>
                    <span className="text-xs font-mono font-semibold text-foreground flex-shrink-0">
                      {pct}%
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default PortfolioCharts;
