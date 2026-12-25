import { getExchangeStatus } from "./market/exchangeStatus";
import { quoteIneligibility } from "./alerts/evaluator";
import { STALE_AFTER_MS } from "./market-data/freshness";
import { providerMarket } from "./portfolio/valuation";
import type { QuoteEnvelope } from "./market-data/types";
import { ET_TIME_ZONE, marketSessionState } from "./market/sessions";
import { IST_TIME_ZONE } from "./market/marketStatus";

export function currentQuote(envelope: QuoteEnvelope | undefined, exchange: string, now: number) {
  const market = providerMarket(exchange);
  if (!market) return false;
  if (!envelope?.exchangeTimestamp || quoteIneligibility(envelope) || envelope.dataMode !== "realtime" ||
      envelope.cached !== false || envelope.stale !== false) return false;
  const age = now - Date.parse(envelope.exchangeTimestamp);
  return age >= 0 && age <= STALE_AFTER_MS.realtime && marketSessionState(market,new Date(now)) === "open";
}

export type DayMoveReason =
  | "unsupported_market" | "missing_quote" | "missing_timestamp" | "invalid_timestamp"
  | "session_closed" | "session_unknown" | "previous_session" | "future_timestamp"
  | "stale" | "cached" | "not_current_mode" | "missing_change" | "missing_reference";

const sessionDay = (market: "NSE" | "US", ms: number) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: market === "US" ? ET_TIME_ZONE : IST_TIME_ZONE }).format(new Date(ms));

/**
 * Eligibility of a quote for Today's P&L (owner decision, 23 Dec 2026).
 *
 * Accepts realtime or delayed quotes while the listing's session is open, when
 * the exchange timestamp falls on that session's calendar day, is not in the
 * future, is within its mode's freshness window, was not served from cache,
 * and carries a finite change against the previous close. Everything else
 * returns a reason, so the caller can disclose what was left out.
 *
 * Alerts and other realtime-only uses keep `currentQuote`.
 */
export function dayMoveQuote(
  envelope: QuoteEnvelope | undefined,
  exchange: string,
  now: number,
): { ok: true; mode: "realtime" | "delayed"; asOf: string } | { ok: false; reason: DayMoveReason } {
  const market = providerMarket(exchange);
  if (!market) return { ok: false, reason: "unsupported_market" };
  if (!envelope?.quote) return { ok: false, reason: "missing_quote" };
  if (!envelope.exchangeTimestamp) return { ok: false, reason: "missing_timestamp" };
  const stamp = Date.parse(envelope.exchangeTimestamp);
  if (!Number.isFinite(stamp)) return { ok: false, reason: "invalid_timestamp" };
  const venue = market === "US" ? "NYSE" : "NSE";
  const session = getExchangeStatus(venue, new Date(now));
  if (session.phase === "unknown" || (session.specialSessionNote && !session.specialSessionName)) return { ok: false, reason: "session_unknown" };
  if (!session.isOpen) return { ok: false, reason: "session_closed" };
  if (stamp > now) return { ok: false, reason: "future_timestamp" };
  if (sessionDay(market, stamp) !== sessionDay(market, now)) return { ok: false, reason: "previous_session" };
  if (!getExchangeStatus(venue, new Date(stamp)).isOpen) return { ok: false, reason: "stale" };
  if (envelope.dataMode !== "realtime" && envelope.dataMode !== "delayed") return { ok: false, reason: "not_current_mode" };
  if (envelope.cached !== false) return { ok: false, reason: "cached" };
  if (envelope.stale !== false || now - stamp > STALE_AFTER_MS[envelope.dataMode]) return { ok: false, reason: "stale" };
  const price = envelope.quote.price;
  if (typeof price !== "number" || !Number.isFinite(price) || price <= 0) return { ok: false, reason: "missing_quote" };
  const change = envelope.quote.change;
  if (typeof change !== "number" || !Number.isFinite(change)) return { ok: false, reason: "missing_change" };
  const previous = envelope.quote.previousClose;
  if (typeof previous !== "number" || !Number.isFinite(previous) || previous <= 0 ||
      Math.abs(price - previous - change) > 0.011) return { ok: false, reason: "missing_reference" };
  return { ok: true, mode: envelope.dataMode, asOf: envelope.exchangeTimestamp };
}

export function eligibleFx(rate:number|null, stale:boolean, asOf:string|null, now:number) {
  // Respect the provider flag first. A reporting reference cannot outlive
  // the existing end-of-day limit, even when a successful poll returns an old tick.
  const age = asOf ? now - Date.parse(asOf) : NaN;
  return stale === false && age >= 0 && age <= STALE_AFTER_MS.eod &&
    rate !== null && Number.isFinite(rate) && rate > 0 ? rate : null;
}

export function inPeriod(value:string | undefined, days:number, today = new Date()) {
  const iso = value?.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const legacy = value?.match(/^(\d{1,2})[-/]([a-z]{3}|\d{1,2})[-/](\d{4})$/i);
  if (!iso && !legacy) return false;
  const year = Number(iso?.[1] ?? legacy?.[3]);
  const month = iso ? Number(iso[2])-1 : Number(legacy![2]) ? Number(legacy![2])-1 : "jan feb mar apr may jun jul aug sep oct nov dec".split(" ").indexOf(legacy![2].toLowerCase());
  const day = Number(iso?.[3] ?? legacy?.[1]);
  const date = new Date(Date.UTC(year,month,day));
  if (date.getUTCMonth()!==month || date.getUTCDate()!==day) return false;
  const age = (Date.UTC(today.getFullYear(),today.getMonth(),today.getDate())-date.getTime())/86400000;
  return age >= 0 && age < days;
}

import type { PortfolioStock } from "@/data/sampleData";
import { isOpenPosition } from "@/lib/portfolio/transactionContract";

// The caller provides the reporting-currency view. Strategies are NSE-only.
export function riskWeight(book:PortfolioStock[], ticker:string) {
  const active = book.filter(s=>isOpenPosition(s) && s.quantity>0 && s.entryPrice>0);
  const cost = (rows:PortfolioStock[])=>rows.reduce((sum,s)=>sum+s.entryPrice*s.quantity,0);
  const size = cost(active.filter(s=>s.ticker===ticker && s.market!=="US"));
  const total = cost(active);
  return size>0 && Number.isFinite(total) ? 100*size/total : null;
}
