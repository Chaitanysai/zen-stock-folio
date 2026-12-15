/**
 * Candlestick chart backed by `GET /api/candles`.
 *
 * Previously each panel fetched Yahoo directly from the browser. That is
 * CORS-blocked from any origin other than Yahoo's own (verified 2026-10-27: no
 * `Access-Control-Allow-Origin` on `v8/finance/chart`), so the failure mode was
 * an opaque "Network error". Routing through our own endpoint also gives the
 * panel a provider timestamp it can label the chart with.
 *
 * The panel never invents a bar: when the server returns an empty series it
 * shows the server's own warning instead of a flat placeholder line.
 */

import { memo, useEffect, useRef, useState } from "react";
import {
  CandlestickSeries,
  ColorType,
  createChart,
  type CandlestickData,
  type IChartApi,
  type ISeriesApi,
  type UTCTimestamp,
} from "lightweight-charts";
import type { Candle, CandlesEnvelope, CandleRange, Market } from "@/lib/market-data/types.ts";
import { describeProvenance, RANGE_PRESETS } from "@/lib/market-data/freshness.ts";
import { chartTimeAxisOptions } from "@/lib/charts/timeAxis";
import { fetchCandles, MarketDataApiError } from "@/lib/market-data/client.ts";
import { candleThemeOptions, chartThemeOptions, readChartColors, useChartColors } from "@/hooks/useChartTheme";

export interface MarketCandlestickProps {
  symbol: string;
  /** Listing whose series to chart. `INFY` on NSE and on NYSE are not the same bar set. */
  market?: Market;
  range: CandleRange;
  height?: number;
  /** Hide the provenance line when the parent already renders it. */
  showProvenance?: boolean;
}

type PanelState =
  | { kind: "loading" }
  | { kind: "ready"; envelope: CandlesEnvelope }
  | { kind: "empty"; message: string }
  | { kind: "error"; message: string; retryable: boolean };

/** This chart's own bar shape, ignoring the nullable volume we do not plot. */
function toBar(candle: Candle): CandlestickData<UTCTimestamp> {
  return {
    time: candle.time as UTCTimestamp,
    open: candle.open,
    high: candle.high,
    low: candle.low,
    close: candle.close,
  };
}

/** Turn an API failure into copy a trader can act on. */
function describeFailure(error: unknown): { message: string; retryable: boolean } {
  if (error instanceof MarketDataApiError) {
    switch (error.code) {
      case "symbol_not_found":
        return { message: "This symbol is not covered by any configured provider.", retryable: false };
      case "invalid_range":
        return { message: "That chart range is not supported.", retryable: false };
      case "network_error":
        return { message: "Can't reach the price service. Check your connection.", retryable: true };
      case "rate_limited":
        return { message: "Too many chart requests. Pause a moment, then retry.", retryable: true };
      default:
        return { message: error.message, retryable: true };
    }
  }
  return { message: "Chart data could not be loaded.", retryable: true };
}

function MarketCandlestickBase({ symbol, market = "NSE", range, height = 260, showProvenance = true }: MarketCandlestickProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const seriesRef = useRef<ISeriesApi<"Candlestick"> | null>(null);

  const [state, setState] = useState<PanelState>({ kind: "loading" });
  const [attempt, setAttempt] = useState(0);
  const colors = useChartColors();
  const initialAxis = useRef(chartTimeAxisOptions(RANGE_PRESETS[range].resolution));

  // Create the chart once per mount; data updates reuse the same series.
  useEffect(() => {
    if (!containerRef.current) return;

    const initial = readChartColors();
    const themed = chartThemeOptions(initial);
    const chart = createChart(containerRef.current, {
      width: containerRef.current.clientWidth,
      height,
      ...themed,
      layout: { ...themed.layout, background: { type: ColorType.Solid, color: "transparent" } },
      crosshair: { mode: 1 },
      timeScale: { ...themed.timeScale, ...initialAxis.current.timeScale },
      localization: initialAxis.current.localization,
    });

    const series = chart.addSeries(CandlestickSeries, candleThemeOptions(initial));

    chartRef.current = chart;
    seriesRef.current = series;

    const observer = new ResizeObserver(() => {
      if (containerRef.current) chart.applyOptions({ width: containerRef.current.clientWidth });
    });
    observer.observe(containerRef.current);

    return () => {
      observer.disconnect();
      chart.remove();
      chartRef.current = null;
      seriesRef.current = null;
    };
  }, [height]);

  // Re-theme in place when the theme class changes; data and zoom are kept.
  useEffect(() => {
    chartRef.current?.applyOptions(chartThemeOptions(colors));
    seriesRef.current?.applyOptions?.(candleThemeOptions(colors));
  }, [colors]);

  // Load candles whenever the symbol, market, range, or retry counter changes.
  useEffect(() => {
    const controller = new AbortController();
    setState({ kind: "loading" });

    void (async () => {
      try {
        const envelope = await fetchCandles({ market, ticker: symbol }, range, { signal: controller.signal });
        if (controller.signal.aborted) return;

        if (envelope.candles.length === 0) {
          setState({
            kind: "empty",
            message: envelope.warnings[0] ?? `No candles were returned for ${symbol} over ${range}.`,
          });
          return;
        }

        chartRef.current?.applyOptions(chartTimeAxisOptions(envelope.resolution));
        seriesRef.current?.setData(envelope.candles.map(toBar));
        chartRef.current?.timeScale().fitContent();
        setState({ kind: "ready", envelope });
      } catch (error) {
        if (controller.signal.aborted) return;
        if (error instanceof DOMException && error.name === "AbortError") return;
        const failure = describeFailure(error);
        setState({ kind: "error", message: failure.message, retryable: failure.retryable });
      }
    })();

    return () => controller.abort();
  }, [symbol, market, range, attempt]);

  const latestBar = state.kind === "ready" ? state.envelope.candles[state.envelope.candles.length - 1] : undefined;

  return (
    <div style={{ position: "relative", minHeight: height }}>
      {state.kind !== "ready" && (
        <div
          role={state.kind === "error" ? "alert" : "status"}
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: 6,
            zIndex: 10,
            textAlign: "center",
          }}
        >
          {state.kind === "loading" && (
            <span style={{ fontSize: 12, color: "var(--tx-400)", fontFamily: "var(--ff-mono)" }}>Loading candles…</span>
          )}
          {(state.kind === "empty" || state.kind === "error") && (
            <>
              <span style={{ fontSize: 12, color: "var(--tx-400)", fontFamily: "var(--ff-mono)", maxWidth: 320 }}>
                {state.message}
              </span>
              {state.kind === "error" && state.retryable && (
                <button
                  type="button"
                  onClick={() => setAttempt((n) => n + 1)}
                  style={{
                    fontSize: 12,
                    fontFamily: "var(--ff-mono)",
                    cursor: "pointer",
                    minHeight: 24,
                    padding: "4px 10px",
                    borderRadius: 4,
                    background: "transparent",
                    color: "hsl(var(--brand-ink))",
                    border: "1px solid var(--accent-bd)",
                  }}
                >
                  Retry
                </button>
              )}
            </>
          )}
        </div>
      )}

      <div
        ref={containerRef}
        aria-hidden="true"
        style={{
          width: "100%",
          height,
          opacity: state.kind === "ready" ? 1 : 0,
          transition: "opacity .2s",
        }}
      />
      {state.kind === "ready" && latestBar && (
        <p className="sr-only">
          {symbol} ({market}) {range} candlestick chart with {state.envelope.candles.length} bars at {state.envelope.resolution}.
          Latest close {latestBar.close.toFixed(2)}, high {latestBar.high.toFixed(2)}, low {latestBar.low.toFixed(2)}.
        </p>
      )}

      {showProvenance && state.kind === "ready" && (
        <div
          style={{
            marginTop: 6,
            fontSize: 12,
            fontFamily: "var(--ff-mono)",
            color: "var(--tx-400)",
            display: "flex",
            gap: 8,
            flexWrap: "wrap",
          }}
        >
          <span>{describeProvenance(state.envelope)}</span>
          <span>· {state.envelope.candles.length} bars @ {state.envelope.resolution}</span>
          {state.envelope.warnings.length > 0 && (
            <span title={state.envelope.warnings.join(" · ")} style={{ color: "var(--amber)" }}>
              · {state.envelope.warnings.length} warning{state.envelope.warnings.length === 1 ? "" : "s"}
            </span>
          )}
        </div>
      )}
    </div>
  );
}

export const MarketCandlestick = memo(MarketCandlestickBase);
export default MarketCandlestick;
