import { getExchangeStatus } from "./market/exchangeStatus";
import { addDays, getZonedParts, zonedWallClockToEpoch } from "./market/exchangeTime";
import { getSpecialSession } from "./market/nseHolidays";
import type { CandlesEnvelope, Market } from "./market-data/types";

export function completedSession(market: Market, now: Date) {
  const exchange = market === "US" ? "NYSE" : "NSE";
  const current = getExchangeStatus(exchange, now);
  const days: { date: string; end: number }[] = [];
  for (let i = 0; i < 20 && days.length < 2; i++) {
    const date = addDays(current.localDate, -i);
    const noon = zonedWallClockToEpoch(date, 720, current.timeZone);
    const status = getExchangeStatus(exchange, new Date(noon));
    if (status.phase === "unknown" || status.specialSessionNote && !status.specialSessionName) return null;
    const special = market === "NSE" && getSpecialSession(date);
    if (!special && !status.isOpen) continue;
    const end = zonedWallClockToEpoch(date, special ? special.closeMinutes : status.regularHours.closeMinutes, current.timeZone);
    if (now.getTime() >= end) days.push({ date, end });
  }
  if (days.length !== 2) return null;
  return { ...days[0], previous: days[1].date, zone: current.timeZone, open: current.isOpen };
}

export type Session = NonNullable<ReturnType<typeof completedSession>>;

export function settledChange(data: CandlesEnvelope, session: Session, ticker: string) {
  // A daily candle may still be forming. Reject cache entries populated before
  // the close and allow the delayed feed its full freshness window to settle.
  const observed = Date.parse(data.fetchedAt) - data.cacheAgeMs;
  if (data.symbol !== ticker || data.resolution !== "1d" || data.dataMode !== "eod" || data.stale !== false ||
      !Number.isFinite(observed) || data.cacheAgeMs < 0 || observed < session.end + 30 * 60_000) return null;
  const close = (date: string) => {
    const bars = data.candles.filter(c => Number.isFinite(c.time) &&
      getZonedParts(new Date(c.time * 1000), session.zone).date === date);
    return bars.length === 1 && Number.isFinite(bars[0].close) && bars[0].close > 0 ? bars[0].close : null;
  };
  const latest = close(session.date), prior = close(session.previous);
  return latest === null || prior === null ? null : latest - prior;
}
