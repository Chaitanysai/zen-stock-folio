/**
 * One trading symbol's daily closes with a separate trading-volume histogram.
 *
 * The default Overview grid renders eagerly so fresh loads, refreshes, and tab
 * switches paint all charts immediately; expanded overflow cards (`lazy`) still
 * defer chart construction until they scroll near the viewport, while keeping
 * chart creation decoupled from data/theme updates so async arrivals never leave
 * a blank canvas.
 */

import { memo, useEffect, useMemo, useRef, useState } from "react";
import {
  ColorType,
  createChart,
  HistogramSeries,
  type IChartApi,
  type ISeriesApi,
  type MouseEventParams,
  type UTCTimestamp,
} from "lightweight-charts";
import { Skeleton } from "@/components/ui/skeleton";
import { chartTimeAxisOptions } from "@/lib/charts/timeAxis";
import {
  buildCloseBars,
  buildVolumeBars,
  closeBarBase,
  formatVolume,
} from "@/lib/charts/closeBars";
import { inr, signedPct } from "@/lib/dashboard/format";
import { describeProvenance } from "@/lib/market-data/freshness";
import type { CandleRange, Market } from "@/lib/market-data/types";
import { useCandleHistory } from "@/hooks/useCandleHistory";
import { chartColorWithAlpha, chartThemeOptions, useChartColors } from "@/hooks/useChartTheme";

const CHART_HEIGHT = 144;
const VOLUME_SCALE_ID = "volume";
const VOLUME_ALPHA = 0.38;

const RANGES = ["1mo", "3mo", "6mo", "1y"] as const satisfies readonly CandleRange[];
const RANGE_LABEL: Record<(typeof RANGES)[number], string> = {
  "1mo": "1M",
  "3mo": "3M",
  "6mo": "6M",
  "1y": "1Y",
};

const DATE_FMT = new Intl.DateTimeFormat("en-IN", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  timeZone: "Asia/Kolkata",
});

export interface CloseBarCardProps {
  symbol: string;
  name: string;
  market?: Market;
  /** Defer chart canvas creation until intersecting the viewport (expanded overflow cards). */
  lazy?: boolean;
}

interface HoverPoint {
  close: number;
  volume: number | null;
}

function CloseBarCardBase({ symbol, name, market = "NSE", lazy = false }: CloseBarCardProps) {
  const [range, setRange] = useState<CandleRange>("1mo");
  const { status, envelope, retry } = useCandleHistory(symbol, range, market);
  const colors = useChartColors();
  const hostRef = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(() => !lazy || typeof IntersectionObserver === "undefined");
  const chartRef = useRef<IChartApi | null>(null);
  const closeSeriesRef = useRef<ISeriesApi<"Histogram"> | null>(null);
  const volumeSeriesRef = useRef<ISeriesApi<"Histogram"> | null>(null);
  const tipRef = useRef<HTMLDivElement | null>(null);
  // The chart is built once and then repainted in place across range switches
  // and theme changes, rather than destroying and rebuilding a canvas per card.
  const colorsRef = useRef(colors);
  colorsRef.current = colors;
  /** Close price and raw volume per bar time, for the hover tooltip. */
  const hoverPointsRef = useRef<Map<number, HoverPoint>>(new Map());
  /** Whether the current series has non-empty bars for safe ResizeObserver refits. */
  const hasBarsRef = useRef(false);
  /** Cleanup function stored separately so `[status]` changes never destroy the chart. */
  const destroyChartRef = useRef<(() => void) | null>(null);

  const candles = useMemo(() => envelope?.candles ?? [], [envelope]);
  const closeBars = useMemo(() => buildCloseBars(candles), [candles]);
  const volumeResult = useMemo(() => buildVolumeBars(candles), [candles]);

  const showLoaded = visible && status === "ready" && candles.length > 0;
  const last = showLoaded ? candles[candles.length - 1] : undefined;
  const previous = showLoaded ? candles[candles.length - 2] : undefined;
  const changePct =
    last && previous && previous.close > 0
      ? ((last.close - previous.close) / previous.close) * 100
      : null;

  useEffect(() => {
    if (!lazy) {
      if (!visible) setVisible(true);
      return;
    }
    const host = hostRef.current;
    if (visible || !host || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: "160px" },
    );
    observer.observe(host);
    return () => observer.disconnect();
  }, [lazy, visible]);

  // 1. Build the chart canvas and both histogram series once visible with bars.
  //    Range switches and theme changes reuse this instance cleanly without teardown.
  useEffect(() => {
    const host = hostRef.current;
    if (!host || !visible || status !== "ready" || candles.length === 0 || chartRef.current) return;

    const axis = chartTimeAxisOptions("1d");
    const initial = colorsRef.current;
    const themed = chartThemeOptions(initial);
    let lastWidth = host.clientWidth;

    const chart = createChart(host, {
      width: lastWidth > 0 ? lastWidth : 0,
      height: CHART_HEIGHT,
      ...themed,
      layout: { ...themed.layout, background: { type: ColorType.Solid, color: "transparent" }, attributionLogo: false },
      grid: { horzLines: { color: initial.grid }, vertLines: { visible: false } },
      rightPriceScale: { borderVisible: false },
      timeScale: { ...axis.timeScale, borderVisible: false },
      localization: axis.localization,
      crosshair: {
        vertLine: { visible: true, labelVisible: false },
        horzLine: { visible: false },
      },
    });

    const closeSeries = chart.addSeries(HistogramSeries, {
      priceFormat: { type: "price", precision: 2, minMove: 0.01 },
      lastValueVisible: false,
      priceLineVisible: false,
    });

    const volumeSeries = chart.addSeries(HistogramSeries, {
      priceScaleId: VOLUME_SCALE_ID,
      priceFormat: { type: "volume" },
      base: 0,
      lastValueVisible: false,
      priceLineVisible: false,
    });

    chart.priceScale?.(VOLUME_SCALE_ID)?.applyOptions?.({
      borderVisible: false,
      scaleMargins: { top: 0.75, bottom: 0 },
    });

    chartRef.current = chart;
    closeSeriesRef.current = closeSeries;
    volumeSeriesRef.current = volumeSeries;

    const tip = document.createElement("div");
    tip.className = "zf-chart-tooltip zf-closecard-tip";
    tip.style.display = "none";
    host.appendChild(tip);
    tipRef.current = tip;

    const onMove = (param: MouseEventParams) => {
      const point = param.time !== undefined ? hoverPointsRef.current.get(param.time as number) : undefined;
      if (!point || !param.point) {
        tip.style.display = "none";
        return;
      }
      const volText = point.volume === null ? "Vol —" : `Vol ${formatVolume(point.volume)}`;
      tip.textContent = `${DATE_FMT.format(new Date((param.time as number) * 1000))} · ₹${point.close.toFixed(2)} · ${volText}`;
      tip.style.display = "block";
      const tipWidth = tip.offsetWidth || 180;
      tip.style.left = `${Math.max(0, Math.min(param.point.x + 12, host.clientWidth - tipWidth - 8))}px`;
      tip.style.top = `${Math.max(2, Math.min(param.point.y - 30, CHART_HEIGHT - 28))}px`;
    };
    chart.subscribeCrosshairMove(onMove);

    const observer = new ResizeObserver(() => {
      const width = host.clientWidth;
      if (width <= 0 || width === lastWidth) return;
      lastWidth = width;
      chart.applyOptions({ width });
      if (hasBarsRef.current) {
        chart.timeScale().fitContent();
      }
    });
    observer.observe(host);

    destroyChartRef.current = () => {
      observer.disconnect();
      chart.unsubscribeCrosshairMove(onMove);
      tip.remove();
      tipRef.current = null;
      chart.remove();
      chartRef.current = null;
      closeSeriesRef.current = null;
      volumeSeriesRef.current = null;
      destroyChartRef.current = null;
    };
  }, [visible, status, candles.length]);

  useEffect(() => {
    if (!visible) {
      destroyChartRef.current?.();
      return;
    }
    return () => {
      destroyChartRef.current?.();
    };
  }, [visible]);

  // 2. Sync series data, scale margins, and theme colors whenever visibility,
  //    fetch state, candle data, or resolved palette changes.
  useEffect(() => {
    const chart = chartRef.current;
    const closeSeries = closeSeriesRef.current;
    const volumeSeries = volumeSeriesRef.current;
    const host = hostRef.current;
    if (!visible || !chart || !closeSeries || !volumeSeries || !host) return;

    const themed = chartThemeOptions(colors);
    chart.applyOptions({
      ...themed,
      grid: { horzLines: { color: colors.grid }, vertLines: { visible: false } },
    });

    if (status !== "ready" || !envelope || candles.length === 0) {
      closeSeries.setData([]);
      volumeSeries.setData([]);
      hoverPointsRef.current.clear();
      hasBarsRef.current = false;
      if (tipRef.current) tipRef.current.style.display = "none";
      return;
    }

    const showVolumeBars = volumeResult.hasPositiveVolume;
    chart.priceScale?.("right")?.applyOptions?.({
      borderVisible: false,
      scaleMargins: showVolumeBars ? { top: 0.11, bottom: 0.28 } : { top: 0.11, bottom: 0.02 },
    });
    chart.priceScale?.(VOLUME_SCALE_ID)?.applyOptions?.({
      borderVisible: false,
      scaleMargins: { top: 0.75, bottom: 0 },
    });

    closeSeries.applyOptions({ base: closeBarBase(candles) });
    closeSeries.setData(
      closeBars.map((bar) => ({
        time: bar.time as UTCTimestamp,
        value: bar.value,
        color: bar.up ? colors.up : colors.down,
      })),
    );

    if (showVolumeBars) {
      const upVol = chartColorWithAlpha(colors.up, VOLUME_ALPHA);
      const downVol = chartColorWithAlpha(colors.down, VOLUME_ALPHA);
      volumeSeries.setData(
        volumeResult.bars.map((bar) =>
          bar.value === null
            ? { time: bar.time as UTCTimestamp }
            : {
                time: bar.time as UTCTimestamp,
                value: bar.value,
                color: bar.up ? upVol : downVol,
              },
        ),
      );
    } else {
      volumeSeries.setData([]);
    }

    hoverPointsRef.current = new Map(
      candles.map((candle) => [
        candle.time,
        { close: candle.close, volume: volumeResult.rawByTime.get(candle.time) ?? null },
      ]),
    );
    hasBarsRef.current = true;
    chart.timeScale().fitContent();
  }, [visible, status, envelope, candles, closeBars, volumeResult, colors]);

  const showSkeleton = !visible || status === "loading" || status === "idle";
  const showEmpty = visible && status === "ready" && candles.length === 0;
  const showError = visible && status === "error";

  return (
    <article className="zf-closecard" aria-labelledby={`zc-${symbol}`}>
      <header className="zf-closecard-head">
        <div>
          <p className="zf-closecard-symbol" id={`zc-${symbol}`}>{symbol}</p>
          <p className="zf-closecard-name">{name}</p>
        </div>
        <div className="zf-closecard-price">
          {last ? inr(last.close) : "—"}
          {changePct !== null && (
            <span className={`zf-closecard-move ${changePct >= 0 ? "up" : "down"}`}>
              {signedPct(changePct, 2)}
              <span className="zf-sr-only">{changePct >= 0 ? " gain" : " loss"}</span>
            </span>
          )}
        </div>
      </header>

      <div className="zf-closecard-ranges" role="group" aria-label={`${symbol} chart range`}>
        {RANGES.map((r) => (
          <button key={r} type="button" aria-pressed={range === r} onClick={() => setRange(r)}>
            {RANGE_LABEL[r]}
          </button>
        ))}
      </div>

      <div className="zf-closecard-canvas">
        <div
          className="zf-closecard-plot"
          ref={hostRef}
          data-ready={showLoaded ? "true" : "false"}
          aria-hidden="true"
        />
        {showLoaded && last && (
          <p className="zf-sr-only">
            {symbol} daily close and volume histogram for {RANGE_LABEL[range]} across {candles.length} sessions.
            Latest close {inr(last.close)}
            {changePct !== null ? `, ${signedPct(changePct, 2)} (${changePct >= 0 ? "gain" : "loss"})` : ""}
            {volumeResult.hasAnyValidVolume
              ? `, latest volume ${formatVolume(volumeResult.rawByTime.get(last.time) ?? null)}`
              : ", trading volume unavailable"}
            .
          </p>
        )}
        {showSkeleton && (
          <div className="zf-closecard-skel" role="status" aria-label={`Loading ${symbol} chart`}>
            <Skeleton height="100%" radius={12} />
          </div>
        )}
        {showError && (
          <div className="zf-closecard-error" role="alert">
            <p>Chart unavailable</p>
            <button type="button" className="zf-link" onClick={retry}>Retry</button>
          </div>
        )}
        {showEmpty && (
          <p className="zf-closecard-empty" role="status">No daily closes for this range.</p>
        )}
      </div>

      {showLoaded && envelope && (
        <p className="zf-closecard-meta">
          Daily close · {candles.length} sessions
          {!volumeResult.hasAnyValidVolume ? " · Volume unavailable" : ""}
          {" · "}
          {describeProvenance(envelope)}
        </p>
      )}
    </article>
  );
}

/**
 * Memoised: a card only repaints when its own symbol, series or theme
 * changes, not when the dashboard around it re-renders for a dialog or a
 * quote refresh.
 */
export const CloseBarCard = memo(CloseBarCardBase);
