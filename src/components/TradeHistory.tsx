import { useState } from "react";
import { PortfolioStock, calcProfitLoss, calcHoldingDays, hasKnownCost } from "@/data/sampleData";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CheckCircle2, History, XCircle } from "lucide-react";

interface TradeHistoryProps {
  stocks: PortfolioStock[];
}

type FilterPeriod = "7d" | "30d" | "all";

const TradeHistory = ({ stocks }: TradeHistoryProps) => {
  const [filter, setFilter] = useState<FilterPeriod>("all");

  const closedTrades = stocks.filter(s => s.status !== "Active");

  const parseDate = (d: string) => {
    const parts = d.split("-");
    return new Date(`${parts[1]} ${parts[0]}, ${parts[2]}`);
  };

  const filtered = closedTrades.filter(s => {
    if (filter === "all" || !s.exitDate) return true;
    const exitDate = parseDate(s.exitDate);
    const now = new Date();
    const diff = (now.getTime() - exitDate.getTime()) / (1000 * 60 * 60 * 24);
    if (filter === "7d") return diff <= 7;
    if (filter === "30d") return diff <= 30;
    return true;
  });

  return (
    <div className="ledger-report ledger-history">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border p-4 sm:px-5">
        <div className="flex items-center gap-2">
          <History className="h-4 w-4 text-primary" aria-hidden="true" />
          <div>
            <h2 className="text-lg font-semibold">Trade History</h2>
            <p className="text-xs text-muted-foreground mt-1">{filtered.length} completed trades</p>
          </div>
        </div>
        <div className="ledger-period" role="group" aria-label="History period">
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
      {filtered.length === 0 ? (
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
      <>
      <div className="overflow-x-auto zf-history-desktop-table" role="region" aria-label="Completed trades" tabIndex={0}>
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
              <TableHead className="table-header text-right">Holding Days</TableHead>
              <TableHead className="table-header">Result</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.map((stock, index) => {
                const pl = calcProfitLoss(stock);
                const plPct =
                  pl !== null && hasKnownCost(stock) && stock.exitPrice
                    ? ((stock.exitPrice - stock.entryPrice) / stock.entryPrice) * 100
                    : null;
                const days = calcHoldingDays(stock.entryDate, stock.exitDate);
                return (
                  <TableRow key={`${stock.ticker}-${index}`} className="border-border hover:bg-accent/50">
                    <TableCell className="zf-sticky-col font-mono font-semibold text-primary text-sm">{stock.ticker}</TableCell>
                    <TableCell className="text-sm ledger-company">{stock.stockName}</TableCell>
                    <TableCell className="text-right font-mono text-sm">
                      {hasKnownCost(stock) ? `₹${stock.entryPrice.toFixed(1)}` : <span className="text-muted-foreground" title="The statement only reported a market value">—</span>}
                    </TableCell>
                    <TableCell className="text-right font-mono text-sm">₹{stock.exitPrice?.toFixed(2)}</TableCell>
                    <TableCell className="text-right font-mono text-sm">{stock.quantity}</TableCell>
                    <TableCell className="text-right">
                      {pl === null ? (
                        <span className="font-mono text-sm text-muted-foreground" title="No cost basis in the statement">—</span>
                      ) : (
                        <span className={`font-mono text-sm font-medium ${pl >= 0 ? "text-profit" : "text-loss"}`}>
                          {pl >= 0 ? "+" : "−"}₹{Math.abs(pl).toLocaleString("en-IN", { maximumFractionDigits: 0 })}
                          <span className="sr-only">{pl >= 0 ? " gain" : " loss"}</span>
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      {plPct === null ? (
                        <span className="font-mono text-sm text-muted-foreground">—</span>
                      ) : (
                        <span className={`font-mono text-sm ${plPct >= 0 ? "text-profit" : "text-loss"}`}>
                          {plPct >= 0 ? "+" : "−"}{Math.abs(plPct).toFixed(2)}%
                          <span className="sr-only">{plPct >= 0 ? " gain" : " loss"}</span>
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="text-right font-mono text-sm text-muted-foreground">
                      {days === null ? "—" : `${days}d`}
                    </TableCell>
                    <TableCell>
                      {pl === null ? (
                        <Badge variant="outline" className="text-xs border-border text-muted-foreground bg-muted/40" title="Closed, but the statement had no cost or realised P&L">
                          Closed
                        </Badge>
                      ) : (
                        <Badge variant="outline" className={`text-xs ${pl >= 0 ? "border-profit text-profit bg-profit/10" : "border-loss text-loss bg-loss/10"}`}>
                          <span className="inline-flex items-center gap-1"><span aria-hidden="true">{pl >= 0 ? <CheckCircle2 size={13} /> : <XCircle size={13} />}</span>{pl >= 0 ? "Profit" : "Loss"}</span>
                        </Badge>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
          </TableBody>
        </Table>
      </div>
      <div className="zf-history-mobile-list" role="group" aria-label="Completed trade cards">
        {filtered.map((stock, index) => {
          const pl = calcProfitLoss(stock);
          const plPct = pl !== null && hasKnownCost(stock) && stock.exitPrice
            ? ((stock.exitPrice - stock.entryPrice) / stock.entryPrice) * 100
            : null;
          const days = calcHoldingDays(stock.entryDate, stock.exitDate);
          return (
            <article className="zf-history-mobile-card" key={"mobile-" + stock.ticker + "-" + index}>
              <div className="zf-history-mobile-head"><strong>{stock.ticker}</strong><span>{stock.stockName}</span></div>
              <dl>
                <div><dt>Entry</dt><dd>{hasKnownCost(stock) ? "₹" + stock.entryPrice.toFixed(1) : "—"}</dd></div>
                <div><dt>Exit</dt><dd>{stock.exitPrice === undefined ? "—" : "₹" + stock.exitPrice.toFixed(2)}</dd></div>
                <div><dt>Quantity</dt><dd>{stock.quantity}</dd></div>
                <div><dt>Holding</dt><dd>{days === null ? "—" : days + " days"}</dd></div>
                <div><dt>P&amp;L</dt><dd data-tone={pl === null ? "flat" : pl >= 0 ? "up" : "down"}>{pl === null ? "Unavailable" : (pl >= 0 ? "+" : "−") + "₹" + Math.abs(pl).toLocaleString("en-IN", { maximumFractionDigits: 0 })}{pl !== null && <span className="sr-only">{pl >= 0 ? " gain" : " loss"}</span>}</dd></div>
                <div><dt>P&amp;L %</dt><dd data-tone={plPct === null ? "flat" : plPct >= 0 ? "up" : "down"}>{plPct === null ? "—" : (plPct >= 0 ? "+" : "−") + Math.abs(plPct).toFixed(2) + "%"}{plPct !== null && <span className="sr-only">{plPct >= 0 ? " gain" : " loss"}</span>}</dd></div>
              </dl>
            </article>
          );
        })}
      </div>
      </>
      )}
    </div>
  );
};

export default TradeHistory;
