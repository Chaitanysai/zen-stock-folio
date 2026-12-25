import { useMemo, useState } from "react";
import { openGross, type ContractEvidence } from "@/lib/contractEvidence";
import { PortfolioStock, FnOTrade, fnoResult, isFnOAmount } from "@/data/sampleData";
import { Button } from "@/components/ui/button";
import { csvCell, toCsv } from "@/lib/csv";
import { sourceLabel, sourceOf } from "@/lib/portfolio/pnlCharts";
import { project, type CountedModel } from "@/lib/portfolio/canonicalProjection";
import { currencyOf, isCostKnown, isValidPrice, marketOf, rateFor } from "@/lib/portfolio/valuation";
import { isClosedPosition, isOpenPosition, transactionStatusLabel } from "@/lib/portfolio/transactionContract";
import { Download, FileSpreadsheet, FileText } from "lucide-react";

type ExportMode = "reconciled" | "raw";

interface ExportPortfolioProps {
  model?: CountedModel;
  stocks: PortfolioStock[];
  fnoTrades?: FnOTrade[];
  evidence?: ContractEvidence;
  usdInr?: number | null;
  /** Optional exclusion reasons keyed by rowRef; when omitted, `reconcileLots` derives them. */
  excluded?: ReadonlyMap<string, string>;
}

const ExportPortfolio = ({ model,stocks, fnoTrades=[], evidence={}, usdInr=null, excluded }: ExportPortfolioProps) => {
  const [mode, setMode] = useState<ExportMode>("reconciled");
  const projection = useMemo(()=>model??project(stocks,usdInr,undefined,excluded),[model,stocks,usdInr,excluded]);
  const preparedRows=projection.rows;

  const exportRows = mode === "reconciled"
    ? preparedRows.filter(entry => entry.counted ||
        (entry.stock.statementBasis==="summary-open-unresolved" && entry.quantities["Unresolved Quantity"] > 0))
    : preparedRows;
  const omittedCount = preparedRows.length - exportRows.length;
  const pending = exportRows.filter(entry=>entry.stock.statementBasis==="summary-open-unresolved" &&
    entry.quantities["Unresolved Quantity"] > 0).length;

  // A synced row can carry the `0` sentinel until a quote arrives; an export
  // must not turn that into a real ₹0 price, value, or −100% P&L, and an
  // unconfirmed zero cost basis must not fabricate a gain.
  const pricedCmp = (s: PortfolioStock) => (s.broker?.priceKnown !== false && isValidPrice(s.cmp) ? s.cmp : null);
  const costKnown = (s: PortfolioStock) => isCostKnown(s);
  const moneyCell=(value:number|null)=>value===null||!Number.isFinite(value)?"":Number(value.toFixed(2));
  const coverage = (s:PortfolioStock, counted: boolean, exclusion: string) => {
    if (!counted) return `Excluded: ${exclusion || "Not counted in reconciled ledger"}`;
    const base = currencyOf(s)==="Unknown" ? "Currency unknown, excluded from INR totals" : isClosedPosition(s) ? "Historical, native only" :
      !isOpenPosition(s) ? `${transactionStatusLabel(s.status)}, excluded from totals` :
      pricedCmp(s)===null ? "Unpriced" : !isValidPrice(rateFor(s,usdInr)) ? "Native only, FX unavailable" : "INR reference value";
    return costKnown(s) ? base : `${base}; cost basis unknown`;
  };
  const priceStatus = (s: PortfolioStock) => {
    if (!isOpenPosition(s)) {
      if (!isClosedPosition(s)) return "Invalid status";
      return isValidPrice(s.exitPrice) ? "Recorded exit" : "Missing exit";
    }
    return s.broker?.priceKnown === false ? "Unknown" : pricedCmp(s) === null ? "Unpriced" : "Priced";
  };
  const costStatus = (s: PortfolioStock) => (costKnown(s) ? "Known" : "Unknown");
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
  const suffix = mode === "raw" ? "_raw" : "";
  // Identical typed cells for both formats. Raw native amounts describe the
  // stored record. Only the effective projection contributes to open totals.
  const data:Record<string,string|number|undefined>[] = exportRows.map(row => {
    const {counted,exclusion,active,inclusion,quantities}=row;
    const s=mode==="raw"?row.stock:row.effective;
    const amounts=mode==="raw"?row.original:row.amounts;
    return {
      Ticker: s.ticker,
      "Stock Name": s.stockName,
      Sector: s.sector || "",
      "Entry Date": s.entryDate,
      "Entry Price": costKnown(s) ? s.entryPrice : "",
      CMP: pricedCmp(s) ?? "",
      "52W High": isValidPrice(s.weekHigh52)?s.weekHigh52:"",
      "52W Low": isValidPrice(s.weekLow52)?s.weekLow52:"",
      Quantity: s.quantity,
      "Exit Price": s.exitPrice ?? "",
      "Exit Date": s.exitDate || "",
      Status: s.status,
      Currency: currencyOf(s),
      "Invested Value": moneyCell(amounts.cost),
      "Current/Final Value": moneyCell(amounts.value),
      "P&L": moneyCell(amounts.pnl),
      "Open Value INR": moneyCell(row.openValueInr),
      Coverage: coverage(s, counted, exclusion),
      Market: marketOf(s),
      Source: sourceLabel(sourceOf(s)),
      "Trade ID": s.tradeId ?? "",
      "Execution ID": s.executionId ?? "",
      "Transaction ID": s.transactionId ?? "",
      "Broker reference": s.brokerRef ?? "",
      "Source row": s.statementRow ?? "",
      "Unresolved source evidence": s.statementEvidence ? JSON.stringify(s.statementEvidence) : "",
      "Order ID": s.orderId ?? "",
      ISIN: s.isin ?? "",
      "Statement basis": s.statementBasis ?? "",
      "Source section": s.statementSection ?? "",
      "Balance date": s.statementAsOf ?? "",
      "Reported cost": s.statementCost ?? "",
      "Reported value": s.statementValue ?? "",
      "Reported realised P&L": row.reportedRealisedPnl ?? "",
      "Conflicting reported amounts":row.reportedValues.length>1?JSON.stringify(row.reportedValues):"",
      "Reported unrealised P&L": s.statementUnrealizedPnl ?? "",
      "Source remark": s.statementRemark ?? "",
      "Calculated realised P&L": moneyCell(row.calculatedRealisedPnl),
      "Calculated unrealised P&L": moneyCell(row.unrealisedPnl),
      Counted: inclusion,
      "Exclusion Reason": exclusion,
      "Cost Status": costStatus(s),
      "Price Status": priceStatus(s),
      ...quantities,
      "Effective Open Cost (Native)": active ? moneyCell(row.acquisitionCost) : "",
      "Effective Open P&L (Native)": moneyCell(row.unrealisedPnl),
      "Amount Basis": s.statementBasis==="summary-open-unresolved" ? "Reported summary only. Excluded from confirmed totals" : mode === "raw" ? "Original record for invested, current/final and P&L" : "Reconciled record",
      "Source observations":JSON.stringify(row.evidenceRefs),
      "Quarantine evidence":"",
      "Realised validation":row.validation.pnlValidation,
      "Reported less calculated":moneyCell(row.validation.difference),
    };
  });
  for(const item of projection.quarantine){
    const values:Record<string,string|number>={Source:item.broker,"Source section":item.sheet,"Source row":item.row,
      "Source observations":item.source,"Quarantine evidence":item.fields,"Exclusion Reason":item.reason,
      Counted:"No","Reconciliation Status":"Quarantined","Effective Counted Quantity":0};
    data.push(Object.fromEntries(Object.keys(data[0]??values).map(k=>[k,values[k]??""])));
  }
  const exportToExcel = async () => {
    const XLSX = await import("xlsx");

    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, mode === "raw" ? "RawRecords" : "Portfolio");
    if (ledger.length) XLSX.utils.book_append_sheet(wb,XLSX.utils.json_to_sheet(ledger),"F&O");
    XLSX.writeFile(wb, `portfolio_export${suffix}_${new Date().toISOString().split("T")[0]}.xlsx`);
  };

  const exportToCSV = () => {
    const headers = Object.keys(data[0] ?? {});
    const rows = data.map(row => Object.values(row));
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
    a.download = `portfolio_export${suffix}_${new Date().toISOString().split("T")[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const active = exportRows.filter(({ stock: s }) => isOpenPosition(s)).length;
  const confirmed = exportRows.filter(entry => entry.active).length;
  const closedCount = exportRows.filter(({ stock: s }) => isClosedPosition(s)).length;
  const invalidCount = exportRows.length - active - closedCount;

  return (
    <section className="glass-card overflow-hidden" aria-labelledby="zf-export-title">
      <div className="zf-panel-head">
        <div>
          <h2 id="zf-export-title" className="zf-panel-title">Export portfolio</h2>
          <p className="zf-panel-sub">
            {exportRows.length} equity {mode === "raw" ? "stored records" : "reconciled positions"} · {fnoTrades.length} F&O · {confirmed} open{pending>0 && ` · ${pending} unresolved`} · {closedCount} closed{invalidCount > 0 ? ` · ${invalidCount} invalid` : ""}
            {omittedCount > 0 && mode === "reconciled" ? ` · ${omittedCount} excluded row${omittedCount === 1 ? "" : "s"} omitted` : ""}
            {projection.quarantine.length>0 && ` · ${projection.quarantine.length} quarantined`}
          </p>
        </div>
        {(stocks.length > 0 || omittedCount > 0 || projection.quarantine.length>0) && (
          <div className="zf-seg" role="group" aria-label="Export scope">
            <button type="button" aria-pressed={mode === "reconciled"} onClick={() => setMode("reconciled")}>
              Reconciled ledger
            </button>
            <button type="button" aria-pressed={mode === "raw"} onClick={() => setMode("raw")}>
              Raw stored records
            </button>
          </div>
        )}
      </div>
      {stocks.length === 0 && !fnoTrades.length && !projection.quarantine.length ? (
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
            <p className="text-xs leading-5 text-muted-foreground">
              {mode === "reconciled"
                ? "Matches the reconciled portfolio ledger, with source, exchange and cost/price status."
                : "Raw stored records including excluded and duplicate rows with exclusion reasons."}
            </p>
            <Button variant="outline" size="sm" className="mt-auto gap-1.5 self-start text-xs border-border" onClick={exportToCSV}>
              <Download className="h-3.5 w-3.5" /> Export CSV
            </Button>
          </div>
          <div className="flex flex-col gap-3 rounded-xl border border-border p-4">
            <div className="flex items-center gap-2.5">
              <FileSpreadsheet className="h-4 w-4 text-primary" aria-hidden="true" />
              <h3 className="text-sm font-semibold">Excel (XLSX)</h3>
            </div>
            <p className="text-xs leading-5 text-muted-foreground">
              {mode === "reconciled"
                ? "Reconciled ledger with 52-week low, invested value, current value, P&L and provenance."
                : "Raw stored workbook including excluded and duplicate rows with exclusion reasons."}
            </p>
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
