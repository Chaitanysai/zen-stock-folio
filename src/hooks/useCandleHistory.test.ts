import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fetchCandles } from "@/lib/market-data/client";
import type { CandlesEnvelope } from "@/lib/market-data/types";
import { useCandleHistory } from "./useCandleHistory";

const makeEnvelope = (symbol: string, range: CandlesEnvelope["range"] = "6mo"): CandlesEnvelope => ({
  symbol,
  range,
  resolution: "1d",
  candles: [],
  provider: "yahoo",
  dataMode: "eod",
  fetchedAt: "",
  exchangeTimestamp: null,
  cached: false,
  cacheAgeMs: 0,
  stale: false,
  unavailable: [],
  warnings: [],
});

vi.mock("@/lib/market-data/client", () => ({
  fetchCandles: vi.fn(async (_inst, range) => makeEnvelope("RELIANCE", range)),
}));

beforeEach(() => {
  vi.mocked(fetchCandles).mockClear();
  vi.mocked(fetchCandles).mockImplementation(async (inst, range) => makeEnvelope(inst.ticker, range));
});

describe("useCandleHistory", () => {
  it("loads a symbol and caches it across remounts without a loading flash", async () => {
    const first = renderHook(() => useCandleHistory("RELIANCE", "6mo"));
    await waitFor(() => expect(first.result.current.status).toBe("ready"));
    expect(first.result.current.envelope?.range).toBe("6mo");
    expect(vi.mocked(fetchCandles)).toHaveBeenCalledTimes(1);
    first.unmount();

    const remount = renderHook(() => useCandleHistory("RELIANCE", "6mo"));
    // Cached remount must be ready synchronously on initial render (no loading flash or refetch).
    expect(remount.result.current.status).toBe("ready");
    expect(remount.result.current.envelope?.range).toBe("6mo");
    expect(vi.mocked(fetchCandles)).toHaveBeenCalledTimes(1);
  });

  it("does nothing without a symbol and resets to idle when symbol becomes null", async () => {
    const { result, rerender } = renderHook(
      ({ sym }: { sym: string | null }) => useCandleHistory(sym, "1mo"),
      { initialProps: { sym: null as string | null } },
    );
    expect(result.current.status).toBe("idle");

    rerender({ sym: "TCS" });
    await waitFor(() => expect(result.current.status).toBe("ready"));
    rerender({ sym: null });
    expect(result.current.status).toBe("idle");
    expect(result.current.envelope).toBeNull();
  });

  it("surfaces errors and recovers cleanly on retry", async () => {
    vi.mocked(fetchCandles)
      .mockRejectedValueOnce(new Error("Upstream outage"))
      .mockResolvedValueOnce(makeEnvelope("INFY", "1mo"));

    const { result } = renderHook(() => useCandleHistory("INFY", "1mo"));
    await waitFor(() => expect(result.current.status).toBe("error"));
    expect(result.current.error).toBe("Upstream outage");

    act(() => { result.current.retry(); });
    await waitFor(() => expect(result.current.status).toBe("ready"));
    expect(result.current.envelope?.symbol).toBe("INFY");
  });
});
