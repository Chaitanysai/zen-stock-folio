import { openGross, type ContractEvidence } from "@/lib/contractEvidence";
import { PortfolioStock, FnOTrade, fnoResult, isFnOAmount } from "@/data/sampleData";
import { Button } from "@/components/ui/button";
import { csvCell, toCsv } from "@/lib/csv";
import { currencyOf, isValidPrice, rateFor } from "@/lib/portfolio/valuation";
import { Download, FileSpreadsheet, FileText } from "lucide-react";
interface ExportPortfolioProps {
  stocks: PortfolioStock[];
  fnoTrades?: FnOTrade[];
  evidence?: ContractEvidence;
  usdInr?: number | null;
}

const ExportPortfolio = ({ stocks, fnoTrades=[], evidence={}, usdInr=null }: ExportPortfolioProps) => {
  // A synced row can carry the `0` sentinel until a quote arrives; an export
  // must not turn that into a real ₹0 price, value, or −100% P&L.
  const pricedCmp = (s: PortfolioStock) => (isValidPrice(s.cmp) ? s.cmp : null);
  const exitOrCmp = (s: PortfolioStock) =>
    s.status === "Active" ? pricedCmp(s) : isValidPrice(s.exitPrice) ? s.exitPrice : null;
  const valueOf = (s: PortfolioStock) => {
    const price = exitOrCmp(s);
    return price === null ? "" : price * s.quantity;
  };
  const plOf = (s: PortfolioStock) => {
    const price = exitOrCmp(s);
    return price === null ? "" : (price - s.entryPrice) * s.quantity;
  };

  const moneyCell=(value:number|"")=>value===""||!Number.isFinite(value)?"":Number(value.toFixed(2))
  const converted = (s:PortfolioStock) => {
    const amount = valueOf(s);
    const rate = rateFor(s, usdInr);
    return amount === "" || !isValidPrice(rate) || s.status!=="Active" ? "" : moneyCell(amount*rate);
  };
  const coverage = (s:PortfolioStock) => currencyOf(s)==="Unknown" ? "Currency unknown, excluded from INR totals" : s.status!=="Active" ? "Historical, native only" :
    pricedCmp(s)===null ? "Unpriced" : converted(s)==="" ? "Native only, FX unavailable" : "INR reference value";
  const ledger = fnoTrades.map(t=>{
    const result = fnoResult(t);
    const mark = openGross(t,evidence);
    const quantity = t.lots*t.lotSize;
    return {
      Symbol:t.symbol, Instrument:t.instrumentType, Currency:"INR",
      "Entry Date":t.entryDate, "Exit Date":t.exitDate ?? "", Expiry:t.expiry,
      Strike:t.strike ?? "", Lots:t.lots, "Lot Size":t.lotSize,
      Quantity:Number.isSafeInteger(quantity) && quantity>0 ? quantity : "",
      "Entry Price":t.entryPrice, "Exit Price":t.exitPrice ?? "",
      Direction:result.side, "Reference LTP":t.status==="Open" && isValidPrice(t.ltp)?t.ltp:"",
      "Recorded charges (INR)":isFnOAmount(t.chargesInr)?t.chargesInr:"",
      "Gross realised P&L":moneyCell(result.gross), "Net realised P&L":moneyCell(result.net),
      "Unrealised P&L":moneyCell(mark), Settlement:t.settlementKind ?? (t.status==="Open"?"Open":"Unknown"),
      Status:result.status, "Recorded status":t.status, Availability:Number.isFinite(mark)?"Current contract, unrealised gross":result.availability
    };
  });
  const exportToExcel = async () => {
    // xlsx is ~400 KB minified; load it only when the user actually exports.
    const XLSX = await import("xlsx");
    const data = stocks.map(s => ({
      Ticker: s.ticker,
      Currency:currencyOf(s),
      "Stock Name": s.stockName,
      Sector: s.sector || "",
      "Entry Date": s.entryDate,
      "Entry Price": s.entryPrice,
      CMP: pricedCmp(s) ?? "",
      "52W High": isValidPrice(s.weekHigh52)?s.weekHigh52:"",
      "52W Low": isValidPrice(s.weekLow52)?s.weekLow52:"",
      Quantity: s.quantity,
      "Exit Price": s.exitPrice ?? "",
      "Exit Date": s.exitDate || "",
      Status: s.status,
      "Invested Value": moneyCell(s.entryPrice * s.quantity),
      "Current/Final Value": moneyCell(valueOf(s)),
      "P&L": moneyCell(plOf(s)),
      "Open Value INR":converted(s), Coverage:coverage(s),
    }));

    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Portfolio");
    if (ledger.length) XLSX.utils.book_append_sheet(wb,XLSX.utils.json_to_sheet(ledger),"F&O");
    XLSX.writeFile(wb, `portfolio_export_${new Date().toISOString().split("T")[0]}.xlsx`);
  };

  const exportToCSV = () => {
    const headers = ["Ticker", "Stock Name", "Sector", "Entry Date", "Entry Price", "CMP", "52W High", "52W Low", "Quantity", "Exit Price", "Exit Date", "Status","Currency","Invested Value","Current/Final Value","P&L","Open Value INR","Coverage"];
    const rows = stocks.map(s => [s.ticker, s.stockName, s.sector || "", s.entryDate, s.entryPrice, pricedCmp(s) ?? "", isValidPrice(s.weekHigh52)?s.weekHigh52:"", isValidPrice(s.weekLow52)?s.weekLow52:"", s.quantity, s.exitPrice ?? "", s.exitDate || "", s.status,currencyOf(s),moneyCell(s.entryPrice*s.quantity),moneyCell(valueOf(s)),moneyCell(plOf(s)),converted(s),coverage(s)]);
    const csv = toCsv(headers, rows) + (ledger.length ? "\r\n\r\nF&O\r\n"+[
      Object.keys(ledger[0]).map(csvCell).join(","),
      // Keep signed amounts numeric. All strings still go through the formula guard.
      ...ledger.map(row=>Object.values(row).map(value=>
        typeof value==="number" && Number.isFinite(value) ? String(value) : csvCell(value)
      ).join(","))
    ].join("\r\n") : "");
    // BOM so Excel reads the UTF-8 (₹, Indian names) correctly.
    const blob = new Blob(["\ufeff", csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `portfolio_export_${new Date().toISOString().split("T")[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const active = stocks.filter(s => s.status === "Active").length;

  return (
    <section className="glass-card overflow-hidden" aria-labelledby="zf-export-title">
      <div className="zf-panel-head">
        <div>
          <h2 id="zf-export-title" className="zf-panel-title">Export portfolio</h2>
          <p className="zf-panel-sub">
            {stocks.length} equity positions · {fnoTrades.length} F&O · {active} open · {stocks.length - active} closed
          </p>
        </div>
      </div>
      {stocks.length === 0 && !fnoTrades.length ? (
        <div className="zf-empty-state">
          <div className="zf-empty-icon" aria-hidden="true"><Download /></div>
          <h3 className="zf-empty-title">Nothing to export yet</h3>
          <p className="zf-empty-body">Add positions to your portfolio, then download them here as CSV or XLSX.</p>
        </div>
      ) : (
        <div className="grid gap-3 p-4 sm:grid-cols-2 sm:p-5">
          <div className="flex flex-col gap-3 rounded-xl border border-border p-4">
            <div className="flex items-center gap-2.5">
              <FileText className="h-4 w-4 text-primary" aria-hidden="true" />
              <h3 className="text-sm font-semibold">CSV</h3>
            </div>
            <p className="text-xs leading-5 text-muted-foreground">Plain text, opens anywhere. Core fields for each position.</p>
            <Button variant="outline" size="sm" className="mt-auto gap-1.5 self-start text-xs border-border" onClick={exportToCSV}>
              <Download className="h-3.5 w-3.5" /> Export CSV
            </Button>
          </div>
          <div className="flex flex-col gap-3 rounded-xl border border-border p-4">
            <div className="flex items-center gap-2.5">
              <FileSpreadsheet className="h-4 w-4 text-primary" aria-hidden="true" />
              <h3 className="text-sm font-semibold">Excel (XLSX)</h3>
            </div>
            <p className="text-xs leading-5 text-muted-foreground">Includes 52-week low, invested value, current value and P&amp;L.</p>
            <Button variant="outline" size="sm" className="mt-auto gap-1.5 self-start text-xs border-border" onClick={exportToExcel}>
              <Download className="h-3.5 w-3.5" /> Export XLSX
            </Button>
          </div>
        </div>
      )}
    </section>
  );
};

export default ExportPortfolio;
