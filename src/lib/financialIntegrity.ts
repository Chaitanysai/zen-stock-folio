import { quoteIneligibility } from "./alerts/evaluator";
import { STALE_AFTER_MS } from "./market-data/freshness";
import { providerMarket } from "./portfolio/valuation";
import type { QuoteEnvelope } from "./market-data/types";
import { marketSessionState } from "./market/sessions";

export function currentQuote(envelope: QuoteEnvelope | undefined, exchange: string, now: number) {
  const market = providerMarket(exchange);
  if (!market) return false;
  if (!envelope?.exchangeTimestamp || quoteIneligibility(envelope) || envelope.dataMode !== "realtime" ||
      envelope.cached !== false || envelope.stale !== false) return false;
  const age = now - Date.parse(envelope.exchangeTimestamp);
  return age >= 0 && age <= STALE_AFTER_MS.realtime && marketSessionState(market,new Date(now)) === "open";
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

// The caller provides the reporting-currency view. Strategies are NSE-only.
export function riskWeight(book:PortfolioStock[], ticker:string) {
  const active = book.filter(s=>s.status==="Active" && s.quantity>0 && s.entryPrice>0);
  const cost = (rows:PortfolioStock[])=>rows.reduce((sum,s)=>sum+s.entryPrice*s.quantity,0);
  const size = cost(active.filter(s=>s.ticker===ticker && s.market!=="US"));
  const total = cost(active);
  return size>0 && Number.isFinite(total) ? 100*size/total : null;
}
