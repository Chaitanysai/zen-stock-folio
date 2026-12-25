/**
 * One holding's daily closes with a separate trading-volume histogram.
 *
 * Restored from the pre-release lineage (`7a39416` → `6b4b834`) and adapted to
 * C2: native-currency prices, the C2 skeleton, and only the ranges the current
 * `/api/candles` contract accepts. Every bar is a real provider close. A
 * missing range shows an empty or error state, never a substitute series.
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
import { buildCloseBars, buildVolumeBars, closeBarBase, formatVolume } from "@/lib/charts/closeBars";
import { describeProvenance } from "@/lib/market-data/freshness";
import { formatNative, type Currency } from "@/lib/portfolio/display";
import type { CandleRange, Market } from "@/lib/market-data/types";
import { useCandleHistory } from "@/hooks/useCandleHistory";
import { chartColorWithAlpha, chartThemeOptions, useChartColors } from "@/hooks/useChartTheme";

const CHART_HEIGHT = 144;
const VOLUME_SCALE_ID = "volume";
const VOLUME_ALPHA = 0.38;

const RANGES = ["1mo", "3mo", "1y"] as const satisfies readonly CandleRange[];
const RANGE_LABEL: Record<(typeof RANGES)[number], string> = { "1mo": "1M", "3mo": "3M", "1y": "1Y" };

const DATE_FMT = new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });

export interface CloseBarCardProps {
  symbol: string;
  name: string;
  market?: Market;
  currency?: Currency;
  /** Defer chart canvas creation until intersecting the viewport (expanded overflow cards). */
  lazy?: boolean;
}

interface HoverPoint {
  close: number;
  volume: number | null;
}

const signedPct = (value: number) => `${value > 0 ? "+" : value < 0 ? "−" : ""}${Math.abs(value).toFixed(2)}%`;

function CloseBarCardBase({ symbol, name, market = "NSE", currency = "INR", lazy = false }: CloseBarCardProps) {
  const [range, setRange] = useState<CandleRange>("1mo");
  const { status, envelope, retry } = useCandleHistory(symbol, range, market);
  const colors = useChartColors();
  const hostRef = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(() => !lazy || typeof IntersectionObserver === "undefined");
  const chartRef = useRef<IChartApi | null>(null);
  const closeSeriesRef = useRef<ISeriesApi<"Histogram"> | null>(null);
  const volumeSeriesRef = useRef<ISeriesApi<"Histogram"> | null>(null);
  const tipRef = useRef<HTMLDivElement | null>(null);
  const colorsRef = useRef(colors);
  colorsRef.current = colors;
  const hoverPointsRef = useRef<Map<number, HoverPoint>>(new Map());
  const hasBarsRef = useRef(false);
  const destroyChartRef = useRef<(() => void) | null>(null);
  const money = (value: number) => formatNative(value, currency, 2);
  const moneyRef = useRef(money);
  moneyRef.current = money;

  const candles = useMemo(() => envelope?.candles ?? [], [envelope]);
  const closeBars = useMemo(() => buildCloseBars(candles), [candles]);
  const volumeResult = useMemo(() => buildVolumeBars(candles), [candles]);

  const showLoaded = visible && status === "ready" && candles.length > 0;
  const last = showLoaded ? candles[candles.length - 1] : undefined;
  const previous = showLoaded ? candles[candles.length - 2] : undefined;
  const changePct = last && previous && previous.close > 0 ? ((last.close - previous.close) / previous.close) * 100 : null;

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

  // Build the canvas once; range and theme changes repaint it in place.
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
      grid: { horzLines: { color: chartColorWithAlpha(initial.grid, 0.45) }, vertLines: { visible: false } },
      rightPriceScale: { borderVisible: false },
      timeScale: { ...axis.timeScale, borderVisible: false },
      localization: axis.localization,
      crosshair: { vertLine: { visible: true, labelVisible: false }, horzLine: { visible: false } },
      handleScroll: false,
      handleScale: false,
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
    chart.priceScale?.(VOLUME_SCALE_ID)?.applyOptions?.({ borderVisible: false, scaleMargins: { top: 0.75, bottom: 0 } });

    chartRef.current = chart;
    closeSeriesRef.current = closeSeries;
    volumeSeriesRef.current = volumeSeries;

    const tip = document.createElement("div");
    tip.className = "c2-closecard-tip";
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
      tip.textContent = `${DATE_FMT.format(new Date((param.time as number) * 1000))} · ${moneyRef.current(point.close)} · ${volText}`;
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
      if (hasBarsRef.current) chart.timeScale().fitContent();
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
    return () => { destroyChartRef.current?.(); };
  }, [visible]);

  useEffect(() => {
    const chart = chartRef.current;
    const closeSeries = closeSeriesRef.current;
    const volumeSeries = volumeSeriesRef.current;
    if (!visible || !chart || !closeSeries || !volumeSeries || !hostRef.current) return;

    chart.applyOptions({ ...chartThemeOptions(colors), grid: { horzLines: { color: chartColorWithAlpha(colors.grid, 0.45) }, vertLines: { visible: false } } });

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
    chart.priceScale?.(VOLUME_SCALE_ID)?.applyOptions?.({ borderVisible: false, scaleMargins: { top: 0.75, bottom: 0 } });

    closeSeries.applyOptions({ base: closeBarBase(candles) });
    closeSeries.setData(closeBars.map((bar) => ({ time: bar.time as UTCTimestamp, value: bar.value, color: bar.up ? colors.up : colors.down })));

    if (showVolumeBars) {
      const upVol = chartColorWithAlpha(colors.up, VOLUME_ALPHA);
      const downVol = chartColorWithAlpha(colors.down, VOLUME_ALPHA);
      volumeSeries.setData(volumeResult.bars.map((bar) => bar.value === null
        ? { time: bar.time as UTCTimestamp }
        : { time: bar.time as UTCTimestamp, value: bar.value, color: bar.up ? upVol : downVol }));
    } else {
      volumeSeries.setData([]);
    }

    hoverPointsRef.current = new Map(candles.map((candle) => [candle.time, { close: candle.close, volume: volumeResult.rawByTime.get(candle.time) ?? null }]));
    hasBarsRef.current = true;
    chart.timeScale().fitContent();
  }, [visible, status, envelope, candles, closeBars, volumeResult, colors]);

  const showSkeleton = !visible || status === "loading" || status === "idle";
  const showEmpty = visible && status === "ready" && candles.length === 0;
  const showError = visible && status === "error";
  const titleId = `c2-close-${market}-${symbol}`;

  return (
    <article className="c2-closecard" aria-labelledby={titleId}>
      <header className="c2-closecard-head">
        <div className="c2-closecard-id">
          <h3 id={titleId}>{symbol}</h3>
          <p>{name}</p>
        </div>
        <div className="c2-closecard-price">
          <strong>{last ? money(last.close) : "—"}</strong>
          {changePct !== null && (
            <span className={changePct >= 0 ? "up" : "down"}>
              {signedPct(changePct)}
              <span className="sr-only">{changePct >= 0 ? " gain" : " loss"} since previous close</span>
            </span>
          )}
        </div>
      </header>

      <div className="zf-seg c2-pills" role="group" aria-label={`${symbol} chart range`}>
        {RANGES.map((r) => (
          <button key={r} type="button" aria-pressed={range === r} onClick={() => setRange(r)}>{RANGE_LABEL[r]}</button>
        ))}
      </div>

      <div className="c2-closecard-canvas">
        <div className="c2-closecard-plot" ref={hostRef} data-ready={showLoaded ? "true" : "false"} aria-hidden="true" />
        {showLoaded && last && (
          <p className="sr-only">
            {symbol} daily close and volume for {RANGE_LABEL[range as (typeof RANGES)[number]]} across {candles.length} sessions.
            Latest close {money(last.close)}
            {changePct !== null ? `, ${signedPct(changePct)}` : ""}
            {volumeResult.hasAnyValidVolume ? `, latest volume ${formatVolume(volumeResult.rawByTime.get(last.time) ?? null)}` : ", trading volume unavailable"}.
          </p>
        )}
        {showSkeleton && (
          <div className="c2-closecard-state" role="status" aria-label={`Loading ${symbol} chart`}>
            <Skeleton className="h-full w-full" />
          </div>
        )}
        {showError && (
          <div className="c2-closecard-state" role="alert">
            <p>Chart unavailable</p>
            <button type="button" onClick={retry}>Retry</button>
          </div>
        )}
        {showEmpty && <p className="c2-closecard-state" role="status">No daily closes for this range.</p>}
      </div>

      {showLoaded && envelope && (
        <p className="c2-closecard-meta">
          Daily close · {candles.length} sessions{!volumeResult.hasAnyValidVolume ? " · Volume unavailable" : ""} · {describeProvenance(envelope)}
        </p>
      )}
    </article>
  );
}

/** Memoised: a card repaints only when its own symbol, series or theme changes. */
export const CloseBarCard = memo(CloseBarCardBase);
