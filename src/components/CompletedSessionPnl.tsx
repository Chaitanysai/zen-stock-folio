import { useEffect, useState } from "react";
import { parseCanonicalDate } from "@/lib/portfolio/transactionContract";
import type { PortfolioStock } from "@/data/sampleData";
import { completedSession, settledChange, type Session } from "@/lib/completedSession";
import { fetchCandles, MarketDataApiError } from "@/lib/market-data/client";
import type { Market } from "@/lib/market-data/types";
import { candleMarket, dayPnlInr, providerMarket } from "@/lib/portfolio/valuation";

type Props = { active: PortfolioStock[]; closed: PortfolioStock[]; now: Date; usdInr: number | null };
type Result = { changes: Map<string, number>; outage: boolean };

function SessionResult({ market, session, lots, symbols, usdInr, ready }: {
  market: Market; session: Session; lots: PortfolioStock[]; symbols: string;
  usdInr: number | null; ready: boolean;
}) {
  const [result, setResult] = useState<Result | null>(null);
  const { date, previous, zone, end, open } = session;
  useEffect(() => {
    if (!ready) return;
    const controller = new AbortController();
    const { signal } = controller;
    const queue = symbols.split(",").filter(Boolean);
    const changes = new Map<string, number>();
    let outage = false;
    async function worker() {
      while (queue.length && !signal.aborted) {
        const ticker = queue.shift()!;
        try {
          const data = await fetchCandles({ market, ticker }, "1mo", { signal });
          const value = settledChange(data, { date, previous, zone, end, open }, ticker);
          if (value !== null) changes.set(ticker, value);
        } catch (error) {
          if (error instanceof MarketDataApiError && error.code === "provider_unavailable") outage = true;
        }
      }
    }
    void Promise.all([worker(), worker()]).then(() => {
      if (!signal.aborted) setResult({ changes, outage });
    });
    return () => controller.abort();
  }, [market, date, previous, zone, end, open, symbols, ready]);

  const moves = lots.map(s => dayPnlInr(s, result?.changes.get(s.ticker) ?? null, usdInr));
  const complete = moves.length > 0 && moves.every(n => n !== null && Number.isFinite(n));
  const amount = complete ? moves.reduce<number>((sum, n) => sum + n!, 0) : null;
  return <div className="zf-session">
    {market} · {open ? "Market open" : "Market closed"} <br />Last session <time dateTime={date}>{session.date.slice(8)} {new Date(date).toLocaleDateString("en-GB", {month:"short", year:"numeric", timeZone:"UTC"})}</time>
    <br />Held equity P&amp;L · {amount !== null
      ? amount.toLocaleString("en-IN", { style: "currency", currency: "INR", signDisplay: "exceptZero" })
      : !ready ? "Awaiting final closes" : !result ? "Checking closes…" : result.outage
        ? "Provider unavailable" : "Insufficient history"}
    {amount !== null && market === "US" && " · reporting FX"}
  </div>;
}

export function CompletedSessionPnl({ active, closed, now, usdInr }: Props) {
  return <>{(["NSE", "US"] as const).map(market => {
    const rows = [...active, ...closed].filter(s => providerMarket(s.market ?? "NSE") === market);
    if (!rows.length) return null;
    const session = completedSession(market, now);
    if (!session) return <div key={market} className="c2-facts">{market} · Session calendar unavailable</div>;
    // Include units sold after the measured close. Never back-project a
    // newly purchased lot or include an exit on the measured day.
    const lots = rows.filter(s => !s.exitDate || (parseCanonicalDate(s.exitDate) ?? "") > session.date);
    if (!lots.length) return null;
    const eligible = lots.every(s => (parseCanonicalDate(s.entryDate) ?? "unknown") <= session.previous && candleMarket(s, rows) === market);
    const symbols = eligible ? [...new Set(lots.map(s => s.ticker))].sort().join(",") : "";
    const ready = now.getTime() >= session.end + 30 * 60_000;
    return <SessionResult key={market + session.date + symbols} {...{ market, session, lots, symbols, usdInr, ready }} />;
  })}</>;
}
