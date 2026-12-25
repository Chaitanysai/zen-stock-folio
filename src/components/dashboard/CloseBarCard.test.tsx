import { useSyncExternalStore } from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createChart } from "lightweight-charts";
import type { CandlesEnvelope } from "@/lib/market-data/types";

const closeSeriesMock = { setData: vi.fn(), applyOptions: vi.fn() };
const volumeSeriesMock = { setData: vi.fn(), applyOptions: vi.fn() };
const rightScaleMock = { applyOptions: vi.fn() };
const volumeScaleMock = { applyOptions: vi.fn() };
const timeScaleMock = { fitContent: vi.fn() };

const chartApi = {
  addSeries: vi.fn((_seriesType: unknown, options?: { priceScaleId?: string }) =>
    options?.priceScaleId === "volume" ? volumeSeriesMock : closeSeriesMock,
  ),
  priceScale: vi.fn((id: string) => (id === "volume" ? volumeScaleMock : rightScaleMock)),
  timeScale: vi.fn(() => timeScaleMock),
  applyOptions: vi.fn(),
  subscribeCrosshairMove: vi.fn(),
  unsubscribeCrosshairMove: vi.fn(),
  remove: vi.fn(),
};

vi.mock("lightweight-charts", () => ({
  ColorType: { Solid: "solid" },
  HistogramSeries: {},
  createChart: vi.fn(() => chartApi),
}));

interface HistoryState {
  status: "idle" | "loading" | "ready" | "error";
  envelope: CandlesEnvelope | null;
  error: string | null;
  retry: () => void;
}

const history = vi.hoisted(() => {
  let state: HistoryState = { status: "loading", envelope: null, error: null, retry: vi.fn() };
  const listeners = new Set<() => void>();
  return {
    get value() { return state; },
    set value(next: HistoryState) {
      state = next;
      for (const listener of listeners) listener();
    },
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
  };
});

vi.mock("@/hooks/useCandleHistory", () => ({
  useCandleHistory: () => useSyncExternalStore(history.subscribe, () => history.value, () => history.value),
}));

let resizeCb: ResizeObserverCallback | null = null;
vi.stubGlobal(
  "ResizeObserver",
  class {
    constructor(cb: ResizeObserverCallback) { resizeCb = cb; }
    observe() {}
    unobserve() {}
    disconnect() {}
  },
);

import { CloseBarCard } from "./CloseBarCard";

const envelope = (candlesOverride?: CandlesEnvelope["candles"], unavailable: string[] = []): CandlesEnvelope => ({
  symbol: "RELIANCE",
  resolution: "1d",
  range: "1mo",
  candles: candlesOverride ?? [
    { time: 1_760_000_000, open: 100, high: 106, low: 99, close: 100, volume: 120_000 },
    { time: 1_760_086_400, open: 100, high: 107, low: 100, close: 105, volume: 0 },
    { time: 1_760_172_800, open: 105, high: 112, low: 104, close: 110, volume: 480_000 },
  ],
  provider: "yahoo",
  dataMode: "eod",
  fetchedAt: "2026-11-02T09:00:00Z",
  exchangeTimestamp: "2026-11-02T09:00:00Z",
  cached: false,
  cacheAgeMs: 0,
  stale: false,
  unavailable,
  warnings: [],
});

let ioCallback: ((entries: IntersectionObserverEntry[]) => void) | null = null;

function installIntersectionObserver() {
  ioCallback = null;
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      constructor(cb: IntersectionObserverCallback) {
        ioCallback = (entries) => cb(entries, this as unknown as IntersectionObserver);
      }
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
}

beforeEach(() => {
  history.value = { status: "loading", envelope: null, error: null, retry: vi.fn() };
  vi.mocked(createChart).mockClear();
  chartApi.addSeries.mockClear();
  chartApi.priceScale.mockClear();
  chartApi.applyOptions.mockClear();
  chartApi.remove.mockClear();
  closeSeriesMock.setData.mockClear();
  closeSeriesMock.applyOptions.mockClear();
  volumeSeriesMock.setData.mockClear();
  volumeSeriesMock.applyOptions.mockClear();
  rightScaleMock.applyOptions.mockClear();
  volumeScaleMock.applyOptions.mockClear();
  timeScaleMock.fitContent.mockClear();
  resizeCb = null;
  ioCallback = null;
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(cb: ResizeObserverCallback) { resizeCb = cb; }
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
});

describe("CloseBarCard", () => {
  it("shows the symbol, latest close, daily move, and populates both close and volume histograms", () => {
    history.value = { status: "ready", envelope: envelope(), error: null, retry: vi.fn() };
    render(<CloseBarCard symbol="RELIANCE" name="Reliance Industries" />);
    expect(screen.getByText("RELIANCE")).toBeInTheDocument();
    expect(screen.getByText("Reliance Industries")).toBeInTheDocument();
    expect(screen.getByText("₹110.00")).toBeInTheDocument();
    expect(screen.getByText("+4.76%")).toBeInTheDocument();
    expect(screen.getByText(/Daily close · 3 sessions/)).toBeInTheDocument();
    expect(vi.mocked(createChart)).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ layout: expect.objectContaining({ attributionLogo: false }) }),
    );
    expect(closeSeriesMock.setData).toHaveBeenCalledWith(
      expect.arrayContaining([
        expect.objectContaining({ time: 1_760_000_000, value: 100 }),
        expect.objectContaining({ time: 1_760_086_400, value: 105 }),
        expect.objectContaining({ time: 1_760_172_800, value: 110 }),
      ]),
    );
    expect(volumeSeriesMock.setData).toHaveBeenCalledWith(
      expect.arrayContaining([
        expect.objectContaining({ time: 1_760_000_000, value: 120_000 }),
        expect.objectContaining({ time: 1_760_086_400, value: 0 }),
        expect.objectContaining({ time: 1_760_172_800, value: 480_000 }),
      ]),
    );
    expect(rightScaleMock.applyOptions).toHaveBeenCalledWith(
      expect.objectContaining({ scaleMargins: expect.objectContaining({ bottom: expect.any(Number) }) }),
    );
    expect(timeScaleMock.fitContent).toHaveBeenCalled();
  });

  it("reclaims full plot height and skips volume bars when all volumes are missing", () => {
    const noVol = [
      { time: 1_760_000_000, open: 100, high: 106, low: 99, close: 100, volume: null },
      { time: 1_760_086_400, open: 100, high: 107, low: 100, close: 105, volume: null },
    ];
    history.value = { status: "ready", envelope: envelope(noVol, ["volume"]), error: null, retry: vi.fn() };
    render(<CloseBarCard symbol="RELIANCE" name="Reliance Industries" />);
    expect(closeSeriesMock.setData).toHaveBeenCalledWith(
      expect.arrayContaining([expect.objectContaining({ value: 100 }), expect.objectContaining({ value: 105 })]),
    );
    expect(volumeSeriesMock.setData).toHaveBeenCalledWith([]);
    expect(screen.getByText(/· Volume unavailable/i)).toBeInTheDocument();
  });

  it("renders eager cards immediately even when IntersectionObserver has not fired", () => {
    installIntersectionObserver();
    history.value = { status: "ready", envelope: envelope(), error: null, retry: vi.fn() };
    const { container } = render(<CloseBarCard symbol="RELIANCE" name="Reliance Industries" />);
    expect(vi.mocked(createChart)).toHaveBeenCalledTimes(1);
    expect(closeSeriesMock.setData).toHaveBeenCalledTimes(1);
    expect(volumeSeriesMock.setData).toHaveBeenCalledTimes(1);
    expect(container.querySelector(".c2-closecard-state[role=status]")).toBeNull();
  });

  it("populates a lazy card when IntersectionObserver fires AFTER ready data is already present", () => {
    installIntersectionObserver();
    history.value = { status: "ready", envelope: envelope(), error: null, retry: vi.fn() };
    const { container } = render(<CloseBarCard lazy symbol="RELIANCE" name="Reliance Industries" />);

    // Before entering viewport: lazy card stays in skeleton without leaking a loaded header/footer over blank canvas.
    expect(vi.mocked(createChart)).not.toHaveBeenCalled();
    expect(container.querySelector(".c2-closecard-state[role=status]")).not.toBeNull();
    expect(screen.queryByText("₹110.00")).toBeNull();

    // Enters viewport later (e.g. scroll / cached tab return): chart creates AND populates both series immediately.
    act(() => {
      ioCallback?.([{ isIntersecting: true } as IntersectionObserverEntry]);
    });
    expect(vi.mocked(createChart)).toHaveBeenCalledTimes(1);
    expect(closeSeriesMock.setData).toHaveBeenCalledTimes(1);
    expect(volumeSeriesMock.setData).toHaveBeenCalledTimes(1);
    expect(timeScaleMock.fitContent).toHaveBeenCalledTimes(1);
    expect(screen.getByText("₹110.00")).toBeInTheDocument();
  });

  it("offers the three supported ranges, clears stale bars during loading, and reuses the chart instance", () => {
    history.value = { status: "ready", envelope: envelope(), error: null, retry: vi.fn() };
    render(<CloseBarCard symbol="RELIANCE" name="Reliance Industries" />);
    expect(screen.getByRole("button", { name: "1M" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getAllByRole("button", { name: /^(1M|3M|6M|1Y)$/ })).toHaveLength(3);
    expect(vi.mocked(createChart)).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: "3M" }));
    expect(screen.getByRole("button", { name: "3M" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "1M" })).toHaveAttribute("aria-pressed", "false");

    act(() => {
      history.value = { status: "loading", envelope: null, error: null, retry: vi.fn() };
    });
    expect(chartApi.remove).not.toHaveBeenCalled();
    expect(closeSeriesMock.setData).toHaveBeenLastCalledWith([]);
    expect(volumeSeriesMock.setData).toHaveBeenLastCalledWith([]);

    act(() => {
      history.value = { status: "ready", envelope: { ...envelope(), range: "3mo" }, error: null, retry: vi.fn() };
    });
    expect(vi.mocked(createChart)).toHaveBeenCalledTimes(1);
    expect(closeSeriesMock.setData).toHaveBeenLastCalledWith(
      expect.arrayContaining([expect.objectContaining({ time: 1_760_172_800, value: 110 })]),
    );
  });

  it("ignores zero-width ResizeObserver updates and refits once width becomes positive", () => {
    history.value = { status: "ready", envelope: envelope(), error: null, retry: vi.fn() };
    const { container } = render(<CloseBarCard symbol="RELIANCE" name="Reliance Industries" />);
    const host = container.querySelector(".c2-closecard-plot") as HTMLDivElement;
    timeScaleMock.fitContent.mockClear();
    chartApi.applyOptions.mockClear();

    Object.defineProperty(host, "clientWidth", { configurable: true, value: 0 });
    act(() => { resizeCb?.([], {} as ResizeObserver); });
    expect(chartApi.applyOptions).not.toHaveBeenCalled();

    Object.defineProperty(host, "clientWidth", { configurable: true, value: 312 });
    act(() => { resizeCb?.([], {} as ResizeObserver); });
    expect(chartApi.applyOptions).toHaveBeenCalledWith({ width: 312 });
    expect(timeScaleMock.fitContent).toHaveBeenCalledTimes(1);
  });

  it("shows a distinct empty state without 0 sessions footer or fake header price", () => {
    history.value = { status: "ready", envelope: envelope([]), error: null, retry: vi.fn() };
    render(<CloseBarCard symbol="RELIANCE" name="Reliance Industries" />);
    expect(screen.getByText("No daily closes for this range.")).toBeInTheDocument();
    expect(screen.queryByText(/0 sessions/)).toBeNull();
    expect(screen.getByText("—")).toBeInTheDocument();
  });

  it("shows a chart error with retry", () => {
    const retry = vi.fn();
    history.value = { status: "error", envelope: null, error: "boom", retry };
    render(<CloseBarCard symbol="RELIANCE" name="Reliance Industries" />);
    expect(screen.getByText("Chart unavailable")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(retry).toHaveBeenCalledTimes(1);
  });

  it("shows exactly one skeleton inside the canvas while loading", () => {
    const { container } = render(<CloseBarCard symbol="RELIANCE" name="Reliance Industries" />);
    const canvas = container.querySelector(".c2-closecard-canvas");
    expect(canvas).not.toBeNull();
    expect(canvas?.querySelectorAll(".bg-border")).toHaveLength(1);
  });

  it("displays exact unmodified raw volume in hover tooltip across zero, missing, and compressed spike bars", () => {
    const spikeCandles = [
      { time: 1_760_000_000, open: 100, high: 102, low: 99, close: 100, volume: 100_000 },
      { time: 1_760_086_400, open: 100, high: 103, low: 100, close: 102, volume: 200_000 },
      { time: 1_760_172_800, open: 102, high: 104, low: 101, close: 103, volume: 300_000 },
      { time: 1_760_259_200, open: 103, high: 105, low: 102, close: 104, volume: 0 },
      { time: 1_760_345_600, open: 104, high: 106, low: 103, close: 105, volume: null },
      { time: 1_760_432_000, open: 105, high: 108, low: 104, close: 107, volume: 400_000 },
      { time: 1_760_518_400, open: 107, high: 115, low: 106, close: 112, volume: 500_000 },
      { time: 1_760_604_800, open: 112, high: 120, low: 110, close: 118, volume: 50_000_000 },
    ];
    history.value = { status: "ready", envelope: envelope(spikeCandles), error: null, retry: vi.fn() };
    const { container } = render(<CloseBarCard symbol="RELIANCE" name="Reliance Industries" />);
    const onMove = chartApi.subscribeCrosshairMove.mock.calls.at(-1)?.[0] as
      | ((param: { time?: number; point?: { x: number; y: number } }) => void)
      | undefined;
    expect(onMove).toBeTypeOf("function");

    const tip = container.querySelector(".c2-closecard-tip") as HTMLDivElement;
    expect(tip).not.toBeNull();

    // Compressed spike bar (50M): plotted bar value < 50M, but tooltip displays exact raw 50.00M.
    onMove?.({ time: 1_760_604_800, point: { x: 100, y: 60 } });
    expect(tip.style.display).toBe("block");
    expect(tip.textContent).toContain("₹118.00");
    expect(tip.textContent).toContain("Vol 50.00M");

    // Zero volume bar shows Vol 0 cleanly.
    onMove?.({ time: 1_760_259_200, point: { x: 60, y: 60 } });
    expect(tip.textContent).toContain("Vol 0");

    // Missing (null) volume bar never fabricates 0.
    onMove?.({ time: 1_760_345_600, point: { x: 75, y: 60 } });
    expect(tip.textContent).toContain("Vol —");
  });
});

describe("CloseBarCard currency", () => {
  it("prices a U.S. holding in dollars, never rupees", () => {
    history.value = { status: "ready", envelope: envelope(), error: null, retry: vi.fn() };
    render(<CloseBarCard symbol="AAPL" name="Apple" market="US" currency="USD" />);
    expect(screen.getByText("$110.00")).toBeInTheDocument();
    expect(screen.queryByText(/₹/)).toBeNull();
  });
});
