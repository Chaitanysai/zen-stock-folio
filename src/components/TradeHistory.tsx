import IssuerIcon from "./IssuerIcon";
import { inPeriod } from "@/lib/financialIntegrity";
import { toIsoDay } from "./history/positionHistory";
import { classifyTradingDay } from "@/lib/market/tradingCalendar";
import { parseIsoDate } from "@/lib/isoDate";
import { isCostKnown, isValidPrice, positionKey } from "@/lib/portfolio/valuation";
import { isClosedPosition } from "@/lib/portfolio/transactionContract";
import { useState } from "react";
import { FnOTrade, fnoResult, fnoMoney, PortfolioStock, calcProfitLoss } from "@/data/sampleData";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { History } from "lucide-react";

interface TradeHistoryProps {
  stocks: PortfolioStock[];
  derivatives?: FnOTrade[];
}

type FilterPeriod = "7d" | "30d" | "all";

// Exclude entry and include exit. Never extrapolate outside calendar coverage.
function holdingSessions(stock: PortfolioStock): string {
  const venue = stock.market === "US" ? "NYSE" : stock.market ?? "NSE";
  if (venue !== "NSE" && venue !== "BSE" && venue !== "NYSE" && venue !== "NASDAQ") return "—";
  const first = toIsoDay(stock.entryDate);
  const last = toIsoDay(stock.exitDate);
  if (!first || !last || last < first) return "—";
  for (const date of [stock.entryDate, stock.exitDate]) {
    if (date && /^\d{4}-\d{2}-\d{2}$/.test(date) && !parseIsoDate(date)) return "—";
  }
  let count = 0;
  let provisional = false;
  const start = Date.parse(first), end = Date.parse(last);
  for (let t = start; t <= end; t += 86400000) {
    const day = classifyTradingDay(venue, new Date(t).toISOString().slice(0, 10));
    if (day.coverage === "missing") return "—";
    if (day.coverage === "provisional") provisional = true;
    if (t !== start && day.trading) count++;
  }
  return count + (provisional ? " (provisional)" : "");
}

const TradeHistory = ({ stocks, derivatives=[] }: TradeHistoryProps) => {
  const [filter, setFilter] = useState<FilterPeriod>("all");

  const closedTrades = stocks.filter(s => isClosedPosition(s));

  const contracts = derivatives.filter(t=>t.status!=="Open" && (filter==="all" || inPeriod(t.exitDate,filter==="7d"?7:30)));
  const filtered = closedTrades.filter(s => filter === "all" || inPeriod(s.exitDate, filter === "7d" ? 7 : 30));

  return (
    <div className="glass-card overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border p-4 sm:px-5">
        <div className="flex items-center gap-2">
          <History className="h-4 w-4 text-primary" />
          <div>
            <h2 className="text-lg font-semibold">Trade History</h2>
            <p className="text-xs text-muted-foreground mt-1">{filtered.length+contracts.length} completed trades</p>
          </div>
        </div>
        <div className="flex gap-1">
          {(["7d", "30d", "all"] as FilterPeriod[]).map(p => (
            <Button
              key={p}
              variant={filter === p ? "default" : "ghost"}
              size="sm"
              className="text-xs h-8 px-2.5"
              aria-pressed={filter === p}
              onClick={() => setFilter(p)}
            >
              {p === "7d" ? "7 Days" : p === "30d" ? "30 Days" : "All Time"}
            </Button>
          ))}
        </div>
      </div>
      {contracts.map(t=>{
        const result = fnoResult(t);
        return <p className="px-4 py-2 text-sm" key={t.id}>{t.symbol} / {t.instrumentType} / {result.side} / {t.exitDate || "Exit date unavailable"} / {t.settlementKind || "Settlement unknown"} / Gross {fnoMoney(result.gross)} / Net {fnoMoney(result.net)} / {result.status} / {result.availability}</p>;
      })}
      {filtered.length === 0 ? contracts.length ? null : (
        <div className="zf-empty-state">
          <div className="zf-empty-icon" aria-hidden="true"><History /></div>
          <h3 className="zf-empty-title">No completed trades in this period</h3>
          <p className="zf-empty-body">
            {closedTrades.length === 0
              ? "Closed positions appear here with their realised P&L and holding time."
              : "Try a longer period to see earlier closed trades."}
          </p>
        </div>
      ) : (
      <div className="overflow-x-auto">
        <Table className="min-w-[860px] [font-variant-numeric:tabular-nums]">
          <TableHeader>
            <TableRow className="hover:bg-transparent border-border">
              <TableHead className="table-header zf-sticky-col">Ticker</TableHead>
              <TableHead className="table-header">Stock Name</TableHead>
              <TableHead className="table-header text-right">Entry (₹)</TableHead>
              <TableHead className="table-header text-right">Exit (₹)</TableHead>
              <TableHead className="table-header text-right">Qty</TableHead>
              <TableHead className="table-header text-right">P&L (₹)</TableHead>
              <TableHead className="table-header text-right">P&L %</TableHead>
              <TableHead className="table-header text-right">Trading days held</TableHead>
              <TableHead className="table-header">Result</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.map(stock => {
                const priced = Number.isFinite(stock.exitPrice) && stock.exitPrice! > 0;
                const costKnown = isCostKnown(stock);
                const pl = priced && costKnown ? calcProfitLoss(stock) : NaN;
                const plPct = !priced || !costKnown || stock.entryPrice <= 0 ? NaN : ((stock.exitPrice! - stock.entryPrice) / stock.entryPrice) * 100;
                const days = holdingSessions(stock);
                return (
                  <TableRow key={positionKey(stock)+":"+stock.entryDate+":"+stock.exitDate} className="border-border hover:bg-accent/50">
                    <TableCell className="zf-sticky-col font-mono font-semibold text-primary text-sm"><IssuerIcon market={stock.market ?? "NSE"} ticker={stock.ticker} />{stock.ticker}</TableCell>
                    <TableCell className="text-sm whitespace-normal [overflow-wrap:anywhere] min-w-[120px] max-w-[140px]">{stock.stockName}</TableCell>
                    <TableCell className="text-right font-mono text-sm">{costKnown ? "₹" + stock.entryPrice.toFixed(1) : "No cost basis"}</TableCell>
                    <TableCell className="text-right font-mono text-sm">{priced ? "₹"+stock.exitPrice!.toFixed(2) : "—"}</TableCell>
                    <TableCell className="text-right font-mono text-sm">{stock.quantity}</TableCell>
                    <TableCell className="text-right">
                      <span className={`font-mono text-sm font-medium ${!pl ? "" : pl > 0 ? "text-profit" : "text-loss"}`}>
                        {Number.isFinite(pl) ? pl.toLocaleString("en-IN",{style:"currency",currency:"INR",signDisplay:"exceptZero"}) : "Unavailable"}
                      </span>
                    </TableCell>
                    <TableCell className="text-right">
                      <span className={`font-mono text-sm ${!plPct ? "" : plPct > 0 ? "text-profit" : "text-loss"}`}>
                        {Number.isFinite(plPct) ? (plPct>0?"+":"")+plPct.toFixed(2)+"%" : "—"}
                      </span>
                    </TableCell>
                    <TableCell className="text-right font-mono text-sm text-muted-foreground">{days}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className={`text-xs ${!pl ? "" : pl > 0 ? "border-profit text-profit bg-profit/10" : "border-loss text-loss bg-loss/10"}`}>
                        {!costKnown ? "Unknown" : !priced ? "Check exit" : pl === 0 ? "Flat" : pl > 0 ? "✅ Profit" : "❌ Loss"}
                      </Badge>
                    </TableCell>
                  </TableRow>
                );
              })}
          </TableBody>
        </Table>
      </div>
      )}
    </div>
  );
};

export default TradeHistory;
