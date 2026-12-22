import { useConfirmedSave } from "@/hooks/useConfirmedSave";
import IssuerIcon from "./IssuerIcon";
import { getWatchlistStatus } from "@/data/sampleData";
import { useEffect, useState } from "react";
import { WatchlistStock } from "@/data/sampleData";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { MoreHorizontal, Pencil, Plus, Trash2 } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { buildWatchlistStock, type WatchlistDraft } from "@/lib/portfolio/watchlist";

interface WatchlistTableProps {
  signals?: Record<string,{price:number}>;
  lookup?: {symbol:string};
  watchlist: WatchlistStock[];
  onAdd: (stock: WatchlistStock) => Promise<boolean>;
  onEdit: (originalName: string, updated: WatchlistStock) => Promise<boolean>;
  onDelete: (stockName: string) => void;
}

const EMPTY_ADD_FORM: WatchlistDraft = {
  ticker: "",
  sector: "",
  cmp: "",
  entryZoneLow: "",
  entryZoneHigh: "",
  stopLoss: "",
  target1: "",
  target2: "",
  target3: "",
  rsi: "",
  sma50: "",
  ema10: "",
  ema21: "",
};

const WatchlistTable = ({ signals, watchlist, lookup, onAdd, onEdit, onDelete }: WatchlistTableProps) => {
  const [query,setQuery]=useState(lookup?.symbol??"")
  const [filter,setFilter]=useState("All")
  const [full,setFull]=useState(false)
  useEffect(()=>{setQuery(lookup?.symbol??"");setFilter("All")},[lookup])
  const visible=watchlist.filter(w=>w.stockName.toLowerCase().includes(query.trim().toLowerCase())&&
    (filter==="All"||((Number.isFinite(w.cmp)&&w.cmp>0)===(filter==="Stored price"))))
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [editingStock, setEditingStock] = useState<WatchlistStock | null>(null);
  const [editForm, setEditForm] = useState<Record<string, string>>({});
  const [addOpen, setAddOpen] = useState(false);
  const [addForm, setAddForm] = useState<WatchlistDraft>(EMPTY_ADD_FORM);
  const [addError, setAddError] = useState<string | null>(null);

  const toggleSelect = (name: string) => {
    setSelected(prev => { const n = new Set(prev); if (n.has(name)) n.delete(name); else n.add(name); return n; });
  };
  const toggleAll = () => {
    setSelected(prev => prev.size === watchlist.length ? new Set() : new Set(watchlist.map(w => w.stockName)));
  };
  const confirmBulkDelete = () => { selected.forEach(n => onDelete(n)); setSelected(new Set()); setBulkDeleteOpen(false); };
  const confirmDelete = () => { if (deleteTarget) { onDelete(deleteTarget); setDeleteTarget(null); } };

  const [editError,setEditError]=useState("")
  const {saving,error,confirm,setError} = useConfirmedSave();
  const openEdit = (stock: WatchlistStock) => {
    setEditError("");
    setError("");
    setEditingStock(stock);
    setEditForm({
      stockName: stock.stockName,
      entryZoneLow: stock.entryZoneLow.toString(),
      entryZoneHigh: stock.entryZoneHigh.toString(),
      stopLoss: stock.stopLoss.toString(),
      target1: stock.target1.toString(),
      target2: stock.target2.toString(),
      target3: stock.target3.toString(),
      rsi: stock.rsi?.toString() ?? "",
      sma50: stock.sma50 ? stock.sma50.toString() : "",
      ema10: stock.ema10 ? stock.ema10.toString() : "",
      ema21: stock.ema21 ? stock.ema21.toString() : "",
    });
    setEditOpen(true);
  };

  const saveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingStock) return;
    const {stockName, entryZoneLow, entryZoneHigh, stopLoss, target1} = editForm;
    const result = buildWatchlistStock({
      ...editForm, ticker:stockName, entryZoneLow, entryZoneHigh, stopLoss, target1,
      cmp:String(editingStock.cmp), sector:editingStock.sector,
    }, watchlist.filter(s => s !== editingStock), editingStock);
    if (result.status === "error") return setEditError(result.error);
    setEditError("");
    if (await confirm(() => onEdit(editingStock.stockName, {...editingStock, ...result.stock}))) setEditOpen(false);
  };

  const updateField = (field: string, value: string) => setEditForm(prev => ({ ...prev, [field]: value }));

  const openAdd = () => {
    setError("");
    setAddForm(EMPTY_ADD_FORM);
    setAddError(null);
    setAddOpen(true);
  };

  const updateAddField = (field: keyof WatchlistDraft, value: string) => {
    setAddForm(prev => ({ ...prev, [field]: value }));
    if (addError) setAddError(null);
  };

  const saveAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const result = buildWatchlistStock(addForm, watchlist);
    if (result.status === "error") {
      setAddError(result.error);
      return;
    }
    if (!await confirm(() => onAdd(result.stock))) return;
    setAddOpen(false);
    setAddForm(EMPTY_ADD_FORM);
    setAddError(null);
  };

  return (
    <>
      <div className="glass-card overflow-hidden c2-watch" data-full={full}>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border p-4 sm:px-5">
          <div>
            <h2 className="text-lg font-semibold">Trade Setup Watchlist</h2>
            <p className="text-xs text-muted-foreground mt-1">Saved levels · Stored prices are not live signals</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {selected.size > 0 && (
              <Button variant="destructive" size="sm" className="gap-1.5 text-xs" onClick={() => setBulkDeleteOpen(true)}>
                <Trash2 className="h-3.5 w-3.5" /> Delete {selected.size} selected
              </Button>
            )}
            <Button size="sm" className="gap-1.5 text-xs" onClick={openAdd}>
              <Plus className="h-3.5 w-3.5" /> Add Stock
            </Button>
          </div>
        </div>
        <div className="c2-tools">
          <input type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search by symbol" aria-label="Search watchlist"/>
          <select value={filter} onChange={e=>setFilter(e.target.value)} aria-label="Filter watchlist">{["All","Stored price","No quote"].map(f=><option key={f}>{f}</option>)}</select>
          <button aria-pressed={full} onClick={()=>setFull(!full)}>{full?"Entry cards":"All indicators"}</button>
          {selected.size>0&&<span>Selection spans all filters</span>}
        </div>
        {!visible.length&&watchlist.length>0&&<p className="p-4" role="status">No matching symbols</p>}
        {watchlist.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-secondary">
              <Plus className="h-5 w-5 text-muted-foreground" />
            </div>
            <h3 className="text-sm font-semibold text-foreground">No watchlist stocks yet</h3>
            <p className="mx-auto mt-1 max-w-sm text-xs text-muted-foreground">
              Add a symbol to track its entry zone, stop loss and targets.
            </p>
            <Button size="sm" className="mt-4 gap-1.5 text-xs" onClick={openAdd}>
              <Plus className="h-3.5 w-3.5" /> Add your first stock
            </Button>
          </div>
        ) : (
        <div className="overflow-x-auto">
          <Table className="min-w-[1180px] [font-variant-numeric:tabular-nums]">
            <TableHeader>
              <TableRow className="hover:bg-transparent border-border">
                <TableHead className="table-header w-10">
                  <Checkbox checked={watchlist.length > 0 && selected.size === watchlist.length} onCheckedChange={toggleAll} aria-label="Select all" />
                </TableHead>
                <TableHead className="table-header w-8"></TableHead>
                <TableHead className="table-header zf-sticky-col">Stock</TableHead>
                <TableHead className="table-header text-right">CMP (₹)</TableHead>
                <TableHead className="table-header text-right">Entry Zone</TableHead>
                <TableHead className="table-header text-right">SL</TableHead>
                <TableHead className="table-header text-right">T1</TableHead>
                <TableHead className="table-header text-right">T2</TableHead>
                <TableHead className="table-header text-right">T3</TableHead>
                <TableHead className="table-header text-right">RSI</TableHead>
                <TableHead className="table-header text-right">SMA 50</TableHead>
                <TableHead className="table-header text-right">EMA 10/21</TableHead>
                <TableHead className="table-header">Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {visible.map((stock) => {
                const signal = signals?.["NSE:"+stock.stockName];
                const {cmp,entryZoneLow:lo,entryZoneHigh:hi}=stock
                const priced=Number.isFinite(cmp)&&cmp>0
                const valid=Number.isFinite(lo)&&Number.isFinite(hi)&&lo>0&&hi>=lo
                const min=priced?Math.min(lo,cmp):lo
                const max=priced?Math.max(hi,cmp):hi
                const at=(n:number)=>max===min?50:5+90*(n-min)/(max-min)
                return (
                  <TableRow key={stock.stockName} className={`border-border hover:bg-accent/50 ${selected.has(stock.stockName) ? "bg-accent/30" : ""}`}>
                    <TableCell className="w-10 p-2">
                      <Checkbox checked={selected.has(stock.stockName)} onCheckedChange={() => toggleSelect(stock.stockName)} aria-label={`Select ${stock.stockName}`} />
                    </TableCell>
                    <TableCell className="w-8 p-1">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" className="h-8 w-8 rounded-md" aria-label={`Actions for ${stock.stockName}`}>
                            <MoreHorizontal className="h-3.5 w-3.5 text-muted-foreground" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="start" className="bg-popover border-border">
                          <DropdownMenuItem onClick={() => openEdit(stock)} className="gap-2 text-xs cursor-pointer">
                            <Pencil className="h-3 w-3" /> Edit
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => setDeleteTarget(stock.stockName)} className="gap-2 text-xs text-loss cursor-pointer focus:text-loss">
                            <Trash2 className="h-3 w-3" /> Delete
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                    <TableCell className="zf-sticky-col font-mono font-semibold text-primary text-sm"><IssuerIcon market="NSE" ticker={stock.stockName} />{stock.stockName}</TableCell>
                    <TableCell className="text-right font-mono text-sm">{priced?"₹"+cmp+" stored":"No quote"}</TableCell>
                    <TableCell className="text-right font-mono text-sm text-muted-foreground">₹{stock.entryZoneLow}–{stock.entryZoneHigh}</TableCell>
                    <TableCell className="text-right font-mono text-sm text-loss">₹{stock.stopLoss}</TableCell>
                    <TableCell className="text-right font-mono text-sm">₹{stock.target1}</TableCell>
                    <TableCell className="text-right font-mono text-sm">₹{stock.target2}</TableCell>
                    <TableCell className="text-right font-mono text-sm">₹{stock.target3}</TableCell>
                    <TableCell className="text-right font-mono text-sm">{stock.rsi?.toFixed(1) ?? "—"}</TableCell>
                    <TableCell className="text-right font-mono text-sm text-muted-foreground">{stock.sma50.toFixed(2)}</TableCell>
                    <TableCell className="text-right font-mono text-xs text-muted-foreground">{stock.ema10} / {stock.ema21}</TableCell>
                    <TableCell>
                      {signal && <span>₹{signal.price} · {getWatchlistStatus(stock,signal.price).label}</span>}
                      {valid?<div className="c2-levels">
                        <span>Entry ₹{lo} – ₹{hi}</span>
                        <div className="c2-track" aria-hidden="true"><i style={{left:at(lo)+"%",width:hi===lo?"2px":at(hi)-at(lo)+"%"}}/>{priced&&<b style={{left:at(cmp)+"%"}}/>}</div>

                      </div>:<span>Check saved bounds</span>}
                      <button type="button" className="c2-ticker" onClick={()=>openEdit(stock)}>Edit levels</button>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
        )}
      </div>

      {/* Edit dialog */}
      <Dialog open={editOpen} onOpenChange={open=>{if(!saving)setEditOpen(open)}}>
        <DialogContent className="sm:max-w-lg bg-card border-border" aria-describedby={undefined}>
          <DialogHeader>
            <DialogTitle className="text-foreground">Edit Watchlist Entry</DialogTitle>
          </DialogHeader>
          <form onSubmit={saveEdit} className="space-y-3">
            <p className="text-xs text-muted-foreground">High may equal low. Clear RSI to remove it.</p>
            {editError && <p role="alert" id="zone-error" className="text-sm text-loss">{editError}</p>}
            <div className="space-y-1.5">
              <Label htmlFor="watchlist-edit-name" className="text-xs text-muted-foreground">Stock Name</Label>
              <Input disabled={saving} id="watchlist-edit-name" value={editForm.stockName} onChange={e => updateField("stockName", e.target.value)} className="bg-secondary border-border text-sm font-mono" />
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="watchlist-edit-entry-low" className="text-xs text-muted-foreground">Entry Zone Low (₹)</Label>
                <Input disabled={saving} id="watchlist-edit-entry-low" aria-invalid={/entry|price/i.test(editError)} aria-describedby={/entry|price/i.test(editError)?"zone-error":undefined} type="number" step="any" value={editForm.entryZoneLow} onChange={e => updateField("entryZoneLow", e.target.value)} className="bg-secondary border-border text-sm font-mono" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="watchlist-edit-entry-high" className="text-xs text-muted-foreground">Entry Zone High (₹)</Label>
                <Input disabled={saving} id="watchlist-edit-entry-high" aria-invalid={/entry|price/i.test(editError)} aria-describedby={/entry|price/i.test(editError)?"zone-error":undefined} type="number" step="any" value={editForm.entryZoneHigh} onChange={e => updateField("entryZoneHigh", e.target.value)} className="bg-secondary border-border text-sm font-mono" />
              </div>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="watchlist-edit-stop-loss" className="text-xs text-muted-foreground">Stop Loss (₹)</Label>
                <Input disabled={saving} id="watchlist-edit-stop-loss" type="number" step="0.01" value={editForm.stopLoss} onChange={e => updateField("stopLoss", e.target.value)} className="bg-secondary border-border text-sm font-mono" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="watchlist-edit-target-1" className="text-xs text-muted-foreground">Target 1 (₹)</Label>
                <Input disabled={saving} id="watchlist-edit-target-1" type="number" step="0.01" value={editForm.target1} onChange={e => updateField("target1", e.target.value)} className="bg-secondary border-border text-sm font-mono" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="watchlist-edit-target-2" className="text-xs text-muted-foreground">Target 2 (₹)</Label>
                <Input disabled={saving} id="watchlist-edit-target-2" type="number" step="0.01" value={editForm.target2} onChange={e => updateField("target2", e.target.value)} className="bg-secondary border-border text-sm font-mono" />
              </div>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="watchlist-edit-target-3" className="text-xs text-muted-foreground">Target 3 (₹)</Label>
                <Input disabled={saving} id="watchlist-edit-target-3" type="number" step="0.01" value={editForm.target3} onChange={e => updateField("target3", e.target.value)} className="bg-secondary border-border text-sm font-mono" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="watchlist-edit-rsi" className="text-xs text-muted-foreground">RSI</Label>
                <Input disabled={saving} id="watchlist-edit-rsi" aria-invalid={/RSI/.test(editError)} aria-describedby={/RSI/.test(editError)?"zone-error":undefined} type="number" step="0.1" value={editForm.rsi} onChange={e => updateField("rsi", e.target.value)} className="bg-secondary border-border text-sm font-mono" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="watchlist-edit-sma50" className="text-xs text-muted-foreground">SMA 50</Label>
                <Input disabled={saving} id="watchlist-edit-sma50" type="number" step="0.01" value={editForm.sma50} onChange={e => updateField("sma50", e.target.value)} className="bg-secondary border-border text-sm font-mono" />
              </div>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="watchlist-edit-ema10" className="text-xs text-muted-foreground">EMA 10</Label>
                <Input disabled={saving} id="watchlist-edit-ema10" type="number" step="0.01" value={editForm.ema10} onChange={e => updateField("ema10", e.target.value)} className="bg-secondary border-border text-sm font-mono" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="watchlist-edit-ema21" className="text-xs text-muted-foreground">EMA 21</Label>
                <Input disabled={saving} id="watchlist-edit-ema21" type="number" step="0.01" value={editForm.ema21} onChange={e => updateField("ema21", e.target.value)} className="bg-secondary border-border text-sm font-mono" />
              </div>
            </div>
            {error && <p role="alert">{error}</p>}
            <Button disabled={saving} type="submit" className="w-full mt-2">{saving ? "Saving…" : "Save Changes"}</Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* Add dialog */}
      <Dialog open={addOpen} onOpenChange={(open) => { if(saving)return; setAddOpen(open); if (!open) setAddError(null); }}>
        <DialogContent className="sm:max-w-lg bg-card border-border" aria-describedby={undefined}>
          <DialogHeader>
            <DialogTitle className="text-foreground">Add Watchlist Stock</DialogTitle>
          </DialogHeader>
          <form onSubmit={saveAdd} className="space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="watchlist-ticker" className="text-xs text-muted-foreground">Ticker Symbol *</Label>
                <Input disabled={saving}
                  id="watchlist-ticker"
                  placeholder="e.g. RELIANCE"
                  autoComplete="off"
                  value={addForm.ticker}
                  onChange={e => updateAddField("ticker", e.target.value.toUpperCase())}
                  className="bg-secondary border-border text-sm font-mono uppercase"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="watchlist-sector" className="text-xs text-muted-foreground">Sector</Label>
                <Input disabled={saving}
                  id="watchlist-sector"
                  placeholder="e.g. IT"
                  value={addForm.sector ?? ""}
                  onChange={e => updateAddField("sector", e.target.value)}
                  className="bg-secondary border-border text-sm"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="watchlist-cmp" className="text-xs text-muted-foreground">CMP (₹) *</Label>
                <Input disabled={saving}
                  id="watchlist-cmp"
                  type="number"
                  step="any"
                  placeholder="₹0.00"
                  value={addForm.cmp}
                  onChange={e => updateAddField("cmp", e.target.value)}
                  className="bg-secondary border-border text-sm font-mono"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="watchlist-stop-loss" className="text-xs text-muted-foreground">Stop Loss (₹) *</Label>
                <Input disabled={saving}
                  id="watchlist-stop-loss"
                  type="number"
                  step="0.01"
                  placeholder="₹0.00"
                  value={addForm.stopLoss}
                  onChange={e => updateAddField("stopLoss", e.target.value)}
                  className="bg-secondary border-border text-sm font-mono"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="watchlist-entry-low" className="text-xs text-muted-foreground">Entry Zone Low (₹) *</Label>
                <Input disabled={saving}
                  id="watchlist-entry-low"
                  type="number"
                  step="any"
                  placeholder="₹0.00"
                  value={addForm.entryZoneLow}
                  onChange={e => updateAddField("entryZoneLow", e.target.value)}
                  className="bg-secondary border-border text-sm font-mono"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="watchlist-entry-high" className="text-xs text-muted-foreground">Entry Zone High (₹) *</Label>
                <Input disabled={saving}
                  id="watchlist-entry-high"
                  type="number"
                  step="any"
                  placeholder="₹0.00"
                  value={addForm.entryZoneHigh}
                  onChange={e => updateAddField("entryZoneHigh", e.target.value)}
                  className="bg-secondary border-border text-sm font-mono"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="watchlist-target-1" className="text-xs text-muted-foreground">Target 1 (₹) *</Label>
                <Input disabled={saving}
                  id="watchlist-target-1"
                  type="number"
                  step="0.01"
                  placeholder="₹0.00"
                  value={addForm.target1}
                  onChange={e => updateAddField("target1", e.target.value)}
                  className="bg-secondary border-border text-sm font-mono"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="watchlist-target-2" className="text-xs text-muted-foreground">Target 2 (₹)</Label>
                <Input disabled={saving}
                  id="watchlist-target-2"
                  type="number"
                  step="0.01"
                  placeholder="Optional"
                  value={addForm.target2 ?? ""}
                  onChange={e => updateAddField("target2", e.target.value)}
                  className="bg-secondary border-border text-sm font-mono"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="watchlist-target-3" className="text-xs text-muted-foreground">Target 3 (₹)</Label>
                <Input disabled={saving}
                  id="watchlist-target-3"
                  type="number"
                  step="0.01"
                  placeholder="Optional"
                  value={addForm.target3 ?? ""}
                  onChange={e => updateAddField("target3", e.target.value)}
                  className="bg-secondary border-border text-sm font-mono"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="watchlist-rsi" className="text-xs text-muted-foreground">RSI</Label>
                <Input disabled={saving}
                  id="watchlist-rsi"
                  type="number"
                  step="0.1"
                  placeholder="Optional"
                  value={addForm.rsi ?? ""}
                  onChange={e => updateAddField("rsi", e.target.value)}
                  className="bg-secondary border-border text-sm font-mono"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="watchlist-sma50" className="text-xs text-muted-foreground">SMA 50</Label>
                <Input disabled={saving}
                  id="watchlist-sma50"
                  type="number"
                  step="0.01"
                  placeholder="Optional"
                  value={addForm.sma50 ?? ""}
                  onChange={e => updateAddField("sma50", e.target.value)}
                  className="bg-secondary border-border text-sm font-mono"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="watchlist-ema10" className="text-xs text-muted-foreground">EMA 10</Label>
                <Input disabled={saving}
                  id="watchlist-ema10"
                  type="number"
                  step="0.01"
                  placeholder="Optional"
                  value={addForm.ema10 ?? ""}
                  onChange={e => updateAddField("ema10", e.target.value)}
                  className="bg-secondary border-border text-sm font-mono"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="watchlist-ema21" className="text-xs text-muted-foreground">EMA 21</Label>
                <Input disabled={saving}
                  id="watchlist-ema21"
                  type="number"
                  step="0.01"
                  placeholder="Optional"
                  value={addForm.ema21 ?? ""}
                  onChange={e => updateAddField("ema21", e.target.value)}
                  className="bg-secondary border-border text-sm font-mono"
                />
              </div>
            </div>
            <p className="text-xs text-muted-foreground">High may equal low. Blank RSI defaults to 0. Blank targets use Target 1.</p>
            {addError && (
              <p role="alert" className="text-xs text-loss">{addError}</p>
            )}
            {error && <p role="alert">{error}</p>}
            <Button disabled={saving} type="submit" className="w-full mt-2">{saving ? "Saving…" : "Add to Watchlist"}</Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* Single delete */}
      <AlertDialog open={!!deleteTarget} onOpenChange={open => !open && setDeleteTarget(null)}>
        <AlertDialogContent className="bg-card border-border">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-foreground">Delete Watchlist Entry</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete <span className="font-mono font-semibold text-primary">{deleteTarget}</span>? This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="border-border">Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Bulk delete */}
      <AlertDialog open={bulkDeleteOpen} onOpenChange={setBulkDeleteOpen}>
        <AlertDialogContent className="bg-card border-border">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-foreground">Delete {selected.size} Entries</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete <span className="font-semibold text-foreground">{selected.size}</span> selected watchlist entries? This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="border-border">Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={confirmBulkDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Delete All</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};

export default WatchlistTable;
