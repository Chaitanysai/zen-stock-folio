import { describe, expect, it } from "vitest";
import { dayMoveQuote } from "./financialIntegrity";
import type { QuoteEnvelope } from "./market-data/types";

// Monday 15 June 2026, 11:00 IST: NSE regular session open.
const now = Date.parse("2026-06-15T05:30:00Z");
const tenMinutesAgo = new Date(now - 10 * 60_000).toISOString();

const delayed = {
  provider: "yahoo",
  quote: { price: 1010, change: 10, previousClose: 1000 },
  dataMode: "delayed",
  exchangeTimestamp: tenMinutesAgo,
  stale: false,
  cached: false,
} as unknown as QuoteEnvelope;

const reason = (envelope: QuoteEnvelope | undefined, exchange = "NSE", at = now) => {
  const result = dayMoveQuote(envelope, exchange, at);
  return "reason" in result ? result.reason : "ok";
};

describe("dayMoveQuote (Today's P&L basis)", () => {
  it("accepts a current-session delayed quote and reports its basis", () => {
    expect(dayMoveQuote(delayed, "NSE", now)).toEqual({ ok: true, mode: "delayed", asOf: tenMinutesAgo });
  });

  it("accepts a realtime quote inside its 30-second window", () => {
    const live = { ...delayed, dataMode: "realtime", exchangeTimestamp: new Date(now - 5_000).toISOString() } as QuoteEnvelope;
    expect(dayMoveQuote(live, "NSE", now)).toMatchObject({ ok: true, mode: "realtime" });
    expect(reason({ ...live, exchangeTimestamp: new Date(now - 60_000).toISOString() })).toBe("stale");
  });

  it("rejects a delayed quote older than 30 minutes", () => {
    expect(reason({ ...delayed, exchangeTimestamp: new Date(now - 31 * 60_000).toISOString() })).toBe("stale");
    expect(reason({ ...delayed, stale: true })).toBe("stale");
  });

  it("rejects a quote from the previous session", () => {
    // Friday 12 June close carried into Monday's open.
    expect(reason({ ...delayed, exchangeTimestamp: "2026-06-12T10:00:00Z" })).toBe("previous_session");
  });

  it("rejects cached, end-of-day and unverified quotes", () => {
    expect(reason({ ...delayed, cached: true })).toBe("cached");
    expect(reason({ ...delayed, dataMode: "eod" } as QuoteEnvelope)).toBe("not_current_mode");
    expect(reason({ ...delayed, dataMode: "unknown" } as QuoteEnvelope)).toBe("not_current_mode");
  });

  it("rejects missing, invalid and future timestamps", () => {
    expect(reason({ ...delayed, exchangeTimestamp: null } as unknown as QuoteEnvelope)).toBe("missing_timestamp");
    expect(reason({ ...delayed, exchangeTimestamp: "not a date" })).toBe("invalid_timestamp");
    expect(reason({ ...delayed, exchangeTimestamp: new Date(now + 5 * 60_000).toISOString() })).toBe("future_timestamp");
  });

  it("rejects outside the session and when the calendar is unknown", () => {
    const evening = Date.parse("2026-06-15T13:00:00Z"); // 18:30 IST
    expect(reason({ ...delayed, exchangeTimestamp: new Date(evening - 60_000).toISOString() }, "NSE", evening)).toBe("session_closed");
    const uncovered = Date.parse("2031-06-16T05:30:00Z");
    expect(reason({ ...delayed, exchangeTimestamp: new Date(uncovered - 60_000).toISOString() }, "NSE", uncovered)).toBe("session_unknown");
  });

  it("rejects a quote without a usable change or price, and never treats missing as zero", () => {
    for (const change of [null, undefined, Number.NaN, Infinity]) {
      expect(reason({ ...delayed, quote: { ...delayed.quote!, change } } as unknown as QuoteEnvelope)).toBe("missing_change");
    }
    for (const price of [null, 0, -1]) {
      expect(reason({ ...delayed, quote: { ...delayed.quote!, price } } as unknown as QuoteEnvelope)).toBe("missing_quote");
    }
    expect(reason(undefined)).toBe("missing_quote");
    expect(reason({ ...delayed, quote: null })).toBe("missing_quote");
  });

  it("uses the listing's own session: BSE is unsupported, US uses New York time", () => {
    expect(reason(delayed, "BSE")).toBe("unsupported_market");
    // 11:00 IST is 01:30 New York: US closed.
    expect(reason(delayed, "NASDAQ")).toBe("session_closed");
    const nyOpen = Date.parse("2026-06-15T15:00:00Z"); // 11:00 ET
    const us = { ...delayed, exchangeTimestamp: new Date(nyOpen - 60_000).toISOString() };
    expect(reason(us, "NASDAQ", nyOpen)).toBe("ok");
  });
});

it("requires a consistent prior close even when change is finite", () => {
  for (const previousClose of [null, 0, 990]) {
    expect(reason({ ...delayed, quote: { ...delayed.quote!, previousClose } })).toBe("missing_reference");
  }
});

it("excludes pre-open ticks, future ticks and quotes after a US early close", () => {
  const check = (tick: string, at: string, market = "NSE") =>
    reason({ ...delayed, exchangeTimestamp: tick }, market, Date.parse(at));
  expect(check("2026-06-15T03:44Z", "2026-06-15T03:47Z")).toBe("stale");
  expect(check("2026-06-15T05:30:02Z", "2026-06-15T05:30Z")).toBe("future_timestamp");
  expect(check("2026-11-27T18:01Z", "2026-11-27T18:02Z", "NYSE")).toBe("session_closed");
});
