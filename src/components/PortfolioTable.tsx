import IssuerIcon from "./IssuerIcon";
import CompanyArtwork from "@/components/CompanyArtwork";
import { currentQuote } from "@/lib/financialIntegrity";
import {Dialog,DialogContent,DialogHeader,DialogTitle} from "@/components/ui/dialog"
import {useEffect,useRef} from "react"
import { useState } from "react";
import {
  PortfolioStock,
  calcInvestedValue,
} from "@/data/sampleData";
import {
  Table, TableBody, TableCell, TableHead,
  TableHeader, TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DropdownMenu, DropdownMenuContent,
  DropdownMenuItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { MoreHorizontal, Pencil, Trash2, Wallet } from "lucide-react";
import ImportTradesDialog from "@/components/ImportTradesDialog";
import EditTransactionDialog from "@/components/EditTransactionDialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel,
  AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useLivePrices } from "@/hooks/useLivePrices";
import { quoteFor, positionKey, currencyOf, isValidPrice, portfolioTotals, valueInr } from "@/lib/portfolio/valuation";
import { formatInr, formatNative, marketCode } from "@/lib/portfolio/display";
import type { ListingInstrument } from "@/hooks/useLivePrices";

interface PortfolioTableProps {
  lookup?: { symbol:string };
  stocks: PortfolioStock[];
  onImport: (stocks: PortfolioStock[]) => Promise<boolean>;
  onEdit: (key: string, updated: PortfolioStock) => Promise<boolean>;
  onDelete: (key: string) => void;
  /** Current USD→INR rate. `null` means a USD row's INR value is unavailable. */
  usdInr?: number | null;
}

const StatusBadge = ({ status }: { status: string }) => {
  if (status === "Active")
    return (
      <Badge
        variant="outline"
        className="border-primary/30 text-primary bg-primary/8 text-[10px] font-mono font-semibold px-2 py-0.5 rounded-full"
      >
        Open
      </Badge>
    );
  if (status === "Sold Profit")
    return (
      <Badge
        variant="outline"
        className="border-profit/30 text-profit bg-profit/8 text-[10px] font-mono font-semibold px-2 py-0.5 rounded-full"
      >
        Closed ↑
      </Badge>
    );
  return (
    <Badge
      variant="outline"
      className="border-loss/30 text-loss bg-loss/8 text-[10px] font-mono font-semibold px-2 py-0.5 rounded-full"
    >
      Closed ↓
    </Badge>
  );
};

const PortfolioTable = ({ stocks, lookup, onImport, onEdit, onDelete, usdInr = null }: PortfolioTableProps) => {
  const [query,setQuery]=useState(lookup?.symbol??"")
  const [status,setStatus]=useState("All")
  const [order,setOrder]=useState("Original")
  const [expanded,expand]=useState(false)
  const [detail,setDetail]=useState("")
  const [inspectorOpen,setInspectorOpen]=useState(false)
  const opener=useRef<HTMLButtonElement|null>(null)
  useEffect(()=>{setQuery(lookup?.symbol??"");setStatus("All")},[lookup])
  const [editingStock, setEditingStock] = useState<PortfolioStock | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);

  // Selection and edit/delete identity are `market:ticker`, so a U.S. row and
  // an NSE row with the same ticker are two different positions.
  const instruments: ListingInstrument[] = stocks.map((s) => ({
    market: s.market ?? "NSE",
    ticker: s.ticker,
  }));
  const { prices, envelopes, error:quoteError } = useLivePrices(instruments);
  const visible=stocks.filter(s=>
    (s.ticker+" "+(s.stockName??"")).toLowerCase().includes(query.toLowerCase()) &&
    (status==="All" || (status==="Active"?s.status==="Active":s.status!=="Active")))
  if(order==="Symbol")visible.sort((a,b)=>a.ticker.localeCompare(b.ticker))
  if(order==="Quantity")visible.sort((a,b)=>b.quantity-a.quantity)
  const inspected=stocks.find(s=>positionKey(s)===detail)
  const quote=inspected&&quoteFor(prices,inspected)
  const total = portfolioTotals(stocks.filter(s=>s.status==="Active").map(stock=>({
    stock, cmp:quoteFor(prices,stock)?.price ?? stock.cmp
  })),usdInr).valueInr
  const mark = inspected?.status==="Active" ? valueInr(inspected,quote?.price??inspected.cmp,usdInr) : null
  const deleteTargetStock = deleteTarget
    ? stocks.find((s) => positionKey(s) === deleteTarget)
    : undefined;

  const handleEdit = (stock: PortfolioStock) => {
    setEditingStock(stock);
    setEditOpen(true);
  };

  const handleSaveEdit = (updated: PortfolioStock) => {
    return editingStock ? onEdit(positionKey(editingStock), updated) : Promise.resolve(false);
  };

  const confirmDelete = () => {
    if (deleteTarget) {
      onDelete(deleteTarget);
      setDeleteTarget(null);
    }
  };

  const toggleSelect = (key: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const toggleAll = () => {
    setSelected(
      selected.size === stocks.length ? new Set() : new Set(stocks.map(positionKey))
    );
  };

  const confirmBulkDelete = () => {
    selected.forEach((key) => onDelete(key));
    setSelected(new Set());
    setBulkDeleteOpen(false);
  };

  return (
    <>
      <Dialog open={inspectorOpen && !!inspected} onOpenChange={setInspectorOpen}>
        {inspected&&<DialogContent className="c2-inspector" onCloseAutoFocus={e=>{setDetail("");if(opener.current?.isConnected){e.preventDefault();opener.current.focus()}}}>
          <DialogHeader><DialogTitle><IssuerIcon market={inspected.market ?? "NSE"} ticker={inspected.ticker} />{inspected.ticker} · {marketCode(inspected)}</DialogTitle></DialogHeader>
          <p>{inspected.stockName}</p>
          <dl>{[
            ["Status",inspected.status],["Sector",inspected.sector||"Unclassified"],["Quantity",inspected.quantity],
            ["Entry price",formatNative(inspected.entryPrice,currencyOf(inspected),2)],
            [quote?"Provider mark":"Stored price",isValidPrice(quote?.price??inspected.cmp)?formatNative(quote?.price??inspected.cmp,currencyOf(inspected),2):"Unavailable"],
            ["Entry date",inspected.entryDate]
          ].map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
          {mark!==null && total>0 && <label>Share of priced equity · {(100*mark/total).toFixed(1)}%<progress className="block w-full accent-primary" max={total} value={mark} /></label>}
          <Button onClick={()=>{setInspectorOpen(false);setDetail("");handleEdit(inspected)}}>Edit position</Button>
        </DialogContent>}
      </Dialog>
      <div className="glass-card overflow-hidden c2-positions" data-expanded={expanded}>
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-4 border-b border-border sm:px-5">
          <div>
            <h2 className="text-base font-semibold text-foreground tracking-tight">
              Portfolio Holdings
            </h2>
            <p className="text-[11px] text-muted-foreground font-mono mt-0.5">
              {stocks.length} positions · INR values · marks may be stored
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {selected.size > 0 && (
              <Button
                variant="destructive"
                size="sm"
                className="h-8 gap-1.5 text-xs font-mono"
                onClick={() => setBulkDeleteOpen(true)}
              >
                <Trash2 className="h-3 w-3" />
                Delete {selected.size}
              </Button>
            )}
            <ImportTradesDialog onImport={onImport} />
          </div>
        </div>

        <div className="c2-tools">
          <input type="search" aria-label="Find holding" placeholder="Name or symbol" value={query} onChange={e=>setQuery(e.target.value)}/>
          <select aria-label="Holding status" value={status} onChange={e=>setStatus(e.target.value)}>{["All","Active","Closed"].map(v=><option key={v}>{v}</option>)}</select>
          <select aria-label="Sort holdings" value={order} onChange={e=>setOrder(e.target.value)}>{["Original","Symbol","Quantity"].map(v=><option key={v}>{v}</option>)}</select>
          <button aria-pressed={expanded} onClick={()=>expand(!expanded)}>{expanded?"Compact columns":"All columns"}</button>
          {selected.size>0&&<span>Selection spans all filters</span>}
        </div>
        {!visible.length&&stocks.length>0&&<p className="p-4" role="status">No matching positions</p>}
        {stocks.length === 0 ? (
          <div className="zf-empty-state">
            <div className="zf-empty-icon" aria-hidden="true"><Wallet /></div>
            <h3 className="zf-empty-title">No positions yet</h3>
            <p className="zf-empty-body">
              Add a trade or import your history from a CSV or XLSX file. Live prices and P&amp;L show up here once you do.
            </p>
          </div>
        ) : (
        <div className="overflow-x-auto">
          <Table className="min-w-[1320px] [font-variant-numeric:tabular-nums]">
            <TableHeader>
              <TableRow className="border-border hover:bg-transparent">
                <TableHead className="w-10 pl-5">
                  <Checkbox
                    checked={stocks.length > 0 && selected.size === stocks.length}
                    onCheckedChange={toggleAll}
                    aria-label="Select all positions"
                  />
                </TableHead>
                <TableHead className="w-8" />
                <TableHead className="zf-sticky-col">Ticker</TableHead>
                <TableHead>Name</TableHead>
                <TableHead>Entry Date</TableHead>
                <TableHead className="text-right">Avg Cost</TableHead>
                <TableHead className="text-right">Mark / exit</TableHead>
                <TableHead className="text-right">52W High</TableHead>
                <TableHead className="text-right">Qty</TableHead>
                <TableHead className="text-right">Invested</TableHead>
                <TableHead className="text-right">Day %</TableHead>
                <TableHead className="text-right">Exit</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">P&L</TableHead>
                <TableHead className="text-right pr-5">Value</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {visible.map((stock) => {
                const live = quoteFor(prices, stock);
                const cmp = stock.status==='Active' ? live?.price ?? stock.cmp : stock.exitPrice ?? NaN;
                const priced = isValidPrice(cmp);
                // Each row is priced and P&L'd in its own currency; only the
                // Value column is converted, and only when the rate is known.
                const currency = currencyOf(stock);
                const inrValue = valueInr(stock, cmp, usdInr);
                const changePct = stock.status==='Active' && !quoteError &&
                  currentQuote(envelopes?.[positionKey(stock)],stock.market ?? "NSE",Date.now())
                  ? live?.changePercent ?? null : null;
                const invested = stock.entryPrice * stock.quantity;
                const currentValue = cmp * stock.quantity;
                const pl = currentValue - invested;
                const isPos = pl >= 0;

                return (
                  <TableRow
                    key={positionKey(stock)}
                    className={`border-border transition-colors ${
                      selected.has(positionKey(stock)) ? "bg-accent/50" : ""
                    }`}
                  >
                    <TableCell className="w-10 pl-5">
                      <Checkbox
                        checked={selected.has(positionKey(stock))}
                        onCheckedChange={() => toggleSelect(positionKey(stock))}
                        aria-label={`Select ${stock.ticker}`}
                      />
                    </TableCell>
                    <TableCell className="w-8 p-1">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" className="h-8 w-8 rounded-md" onPointerDownCapture={e=>{opener.current=e.currentTarget}} onFocus={e=>{opener.current=e.currentTarget}} aria-label={`Actions for ${stock.ticker}`}>
                            <MoreHorizontal className="h-3.5 w-3.5 text-muted-foreground" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="start" className="text-xs">
                          <DropdownMenuItem onClick={() => handleEdit(stock)} className="gap-2 text-xs">
                            <Pencil className="h-3 w-3" /> Edit
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onClick={() => setDeleteTarget(positionKey(stock))}
                            className="gap-2 text-xs text-loss focus:text-loss"
                          >
                            <Trash2 className="h-3 w-3" /> Delete
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>

                    <TableCell className="zf-sticky-col">
                      <div className="flex items-center gap-1.5">
                        <span className="zf-logo-wrap hidden lg:grid" aria-hidden="true"><CompanyArtwork market={stock.market ?? "NSE"} ticker={stock.ticker} /></span>
                        <button className="c2-ticker" aria-label={"Inspect "+stock.ticker} onClick={e=>{opener.current=e.currentTarget;setDetail(positionKey(stock));setInspectorOpen(true)}}>{stock.ticker}</button>
                        <Badge variant="outline" className="min-h-4 shrink-0 whitespace-nowrap px-1 text-[9px] font-mono">
                          {marketCode(stock)} · {currency}
                        </Badge>
                      </div>
                    </TableCell>
                    <TableCell>
                      <span className="text-[13px] text-foreground font-medium max-w-[150px] block truncate">
                        {stock.stockName}
                      </span>
                    </TableCell>
                    <TableCell>
                      <span className="text-[11px] text-muted-foreground font-mono">
                        {stock.entryDate}
                      </span>
                    </TableCell>
                    <TableCell className="text-right font-mono text-[12px] text-foreground">
                      {formatNative(stock.entryPrice, currency, 2)}
                    </TableCell>
                    <TableCell className="text-right font-mono text-[12px] font-medium text-foreground">
                      {priced ? formatNative(cmp, currency, 2) : "—"}
                    </TableCell>
                    <TableCell className="text-right font-mono text-[12px] text-muted-foreground">
                      {formatNative(live?.weekHigh52 ?? stock.weekHigh52, currency, 1)}
                    </TableCell>
                    <TableCell className="text-right font-mono text-[12px] text-foreground">
                      {stock.quantity}
                    </TableCell>
                    <TableCell className="text-right font-mono text-[12px] text-foreground">
                      {formatNative(invested, currency, 0)}
                    </TableCell>
                    <TableCell className="text-right">
                      {changePct === null ? (
                        <span className="font-mono text-[12px] text-muted-foreground">—</span>
                      ) : (
                        <span
                          className={`font-mono text-[12px] font-semibold ${
                            !changePct ? "" : changePct > 0 ? "text-profit" : "text-loss"
                          }`}
                        >
                          {!changePct ? "" : changePct > 0 ? "+" : "−"}{Math.abs(changePct).toFixed(2)}%
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="text-right font-mono text-[12px] text-muted-foreground">
                      {stock.exitPrice ? formatNative(stock.exitPrice, currency, 2) : "—"}
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={stock.status} />
                    </TableCell>
                    <TableCell className="text-right">
                      {!priced ? (
                        <div className="text-right font-mono text-[12px] text-muted-foreground">—</div>
                      ) : (
                        <div className={`font-mono text-[12px] font-semibold ${!pl ? "" : isPos ? "text-profit" : "text-loss"}`}>
                          {!pl ? "" : isPos ? "+" : "−"}{formatNative(Math.abs(pl), currency, 0)}
                        </div>
                      )}
                    </TableCell>
                    <TableCell className="text-right font-mono text-[12px] text-foreground pr-5">
                      {inrValue === null || !priced
                        ? <span title={currency==="Unknown" ? "Currency unknown" : priced ? "USD→INR rate unavailable" : "No market price"}>—</span>
                        : formatInr(inrValue)}
                      {stock.status==="Active" && priced && inrValue!==null && total>0 &&
                        <span className="c2-weight"><progress aria-label={stock.ticker+" share of priced equity"} value={inrValue} max={total} />{(100*inrValue/total).toFixed(1)}%</span>}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
        )}
      </div>

      {/* Dialogs */}
      <EditTransactionDialog
        stock={editingStock} open={editOpen}
        returnFocus={() => opener.current?.focus()}
        onOpenChange={setEditOpen} onSave={handleSaveEdit}
      />

      <AlertDialog open={!!deleteTarget} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete position</AlertDialogTitle>
            <AlertDialogDescription>
              Remove{" "}
              <span className="font-mono font-semibold text-primary">{deleteTargetStock?.ticker ?? deleteTarget}</span>{" "}
              from your portfolio? This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDelete} className="bg-destructive text-destructive-foreground">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={bulkDeleteOpen} onOpenChange={setBulkDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {selected.size} positions</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently remove all selected positions.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={confirmBulkDelete} className="bg-destructive text-destructive-foreground">
              Delete All
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};

export default PortfolioTable;
