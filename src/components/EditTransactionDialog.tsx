import { useConfirmedSave } from "@/hooks/useConfirmedSave";
import { useId, useState, useEffect } from "react";
import { PortfolioStock } from "@/data/sampleData";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { normalizeSymbol } from "@/lib/market-data/symbols";
import { currencyOf, marketOf, providerMarket } from "@/lib/portfolio/valuation";
import { currencySymbol } from "@/lib/portfolio/display";
import { classifyTransactionStatus, isChronologyValid, isClosedPosition, isOpenPosition } from "@/lib/portfolio/transactionContract";

interface EditTransactionDialogProps {
  stock: PortfolioStock | null;
  returnFocus?: () => void;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSave: (updated: PortfolioStock) => Promise<boolean>;
}

const EditTransactionDialog = ({ stock, open, onOpenChange, onSave, returnFocus }: EditTransactionDialogProps) => {
  const { toast } = useToast();
  const uid = useId();
  const {saving, error, setError, confirm} = useConfirmedSave();
  const [invalid, setInvalid] = useState<string[]>([]);
  const field = (name: string) => ({
    id: uid + name, name, disabled:saving,
    required:["ticker","stockName","entryPrice","quantity","cmp","exitPrice"].includes(name),
    "aria-invalid":invalid.includes(name),
    "aria-describedby":invalid.includes(name) ? uid + "detail" : undefined,
  });
  // Labels follow the row's native currency. This is derived presentation, not
  // form state: the submit path must not rewrite `market`/`currency`.
  const currency = currencyOf(stock ?? {});
  const symbol = currencySymbol(currency);
  const [form, setForm] = useState({
    ticker: "",
    stockName: "",
    entryDate: "",
    entryPrice: "",
    cmp: "",
    weekHigh52: "",
    quantity: "",
    exitPrice: "",
    exitDate: "",
    status: "Active" as PortfolioStock["status"],
  });

  useEffect(() => {
    if (stock && open) {
      setInvalid([]);
      setError("");
      setForm({
        ticker: stock.ticker,
        stockName: stock.stockName,
        entryDate: stock.entryDate ?? "",
        entryPrice: stock.entryPrice.toString(),
        cmp: stock.cmp.toString(),
        weekHigh52: stock.weekHigh52?.toString() ?? "",
        quantity: stock.quantity.toString(),
        exitPrice: stock.exitPrice?.toString() || "",
        exitDate: stock.exitDate || "",
        status: stock.status,
      });
    }
  }, [stock,open,setError]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const inputs = Array.from(e.currentTarget.querySelectorAll("input"));
    const issues = inputs.filter(i => !i.validity.valid || (i.required && !i.value.trim())).map(i => i.name);
    if (!Number.isSafeInteger(Number(form.quantity))) issues.push("quantity");
    const statusCheck = classifyTransactionStatus(form.status);
    if (!statusCheck.ok) issues.push("status");
    if (statusCheck.ok && statusCheck.lifecycle === "CLOSED" && !isChronologyValid(form.entryDate, form.exitDate)) {
      issues.push("exitDate");
    }
    const market = stock && providerMarket(marketOf(stock));
    if (market ? !normalizeSymbol(form.ticker, market) : /(^\.|\.\.|\.$)/.test(form.ticker.trim())) issues.push("ticker");
    setInvalid(issues);
    setError("");
    if (issues.length || !stock) {
      inputs.find(i => issues.includes(i.name))?.focus();
      return;
    }

    // The form only owns the fields below. Everything else on the row --
    // market, currency, source, fxAtCost, brokerRef -- is identity and must
    // survive an edit: dropping `market: "US"` would turn the row into
    // `NSE:<ticker>` on save and silently relabel a U.S. position as INR.
    const isClosed = isClosedPosition({ status: form.status });
    const trimmedEntry = form.entryDate.trim();
    const updated: PortfolioStock = {
      ...stock,
      ticker: form.ticker.trim().toUpperCase(),
      stockName: form.stockName,
      entryDate: trimmedEntry,
      acquisitionDateKnown: Boolean(trimmedEntry),
      entryPrice: parseFloat(form.entryPrice),
      cmp: parseFloat(form.cmp),
      // Blank means "unknown", not "equal to CMP".
      weekHigh52: parseFloat(form.weekHigh52) || null,
      quantity: parseInt(form.quantity),
      status: form.status,
    };
    if (classifyTransactionStatus(form.status).ok) delete updated.rawStatus;

    // A blank exit is *removed*, not set to `undefined`: setting `undefined`
    // would leave the key on the row, and the whole snapshot is written to
    // Firestore, which rejects documents containing `undefined` (no
    // `ignoreUndefinedProperties` is configured), failing the save silently.
    // Deleting the property also clears a stale exit that `...stock` above
    // would otherwise resurrect.
    if (isClosed && form.exitPrice) updated.exitPrice = parseFloat(form.exitPrice);
    else delete updated.exitPrice;
    if (isClosed && form.exitDate) updated.exitDate = form.exitDate;
    else delete updated.exitDate;

    if (!await confirm(() => onSave(updated))) return;
    toast({ title: "Transaction updated", description: `${updated.ticker} has been updated` });
    onOpenChange(false);
  };

  const updateField = (field: string, value: string) => setForm((prev) => ({ ...prev, [field]: value }));

  return (
    <Dialog open={open} onOpenChange={value => {if (!saving) onOpenChange(value)}}>
      <DialogContent onCloseAutoFocus={event => { if (returnFocus) {event.preventDefault(); returnFocus();} }} className="sm:max-w-lg bg-card border-border">
        <DialogHeader>
          <DialogTitle className="text-foreground">Edit Transaction — {form.ticker} ({symbol} {currency})</DialogTitle>
        </DialogHeader>
        <form onInput={() => setInvalid([])} noValidate onSubmit={handleSubmit} className="space-y-3">
          {invalid.length > 0 && <p id={uid+"detail"} role="alert" className="text-sm text-loss">
            {invalid.includes("ticker") && "Enter a valid ticker for the listing. "}
            Fill required fields. Use positive prices with up to two decimals and a positive whole-number quantity. Closed trades require an exit price.
          </p>}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor={uid+"ticker"} className="text-xs text-muted-foreground">Ticker *</Label>
              <Input {...field("ticker")} value={form.ticker} onChange={(e) => updateField("ticker", e.target.value)} className="bg-secondary border-border text-sm" />
            </div>
            <div>
              <Label htmlFor={uid+"stockName"} className="text-xs text-muted-foreground">Stock Name *</Label>
              <Input {...field("stockName")} value={form.stockName} onChange={(e) => updateField("stockName", e.target.value)} className="bg-secondary border-border text-sm" />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <Label htmlFor={uid+"entryPrice"} className="text-xs text-muted-foreground">Entry Price ({symbol}) *</Label>
              <Input {...field("entryPrice")} min="0.01" type="number" step="0.01" value={form.entryPrice} onChange={(e) => updateField("entryPrice", e.target.value)} className="bg-secondary border-border text-sm font-mono" />
            </div>
            <div>
              <Label htmlFor={uid+"cmp"} className="text-xs text-muted-foreground">CMP ({symbol}) *</Label>
              <Input {...field("cmp")} min="0.01" type="number" step="0.01" value={form.cmp} onChange={(e) => updateField("cmp", e.target.value)} className="bg-secondary border-border text-sm font-mono" />
            </div>
            <div>
              <Label htmlFor={uid+"quantity"} className="text-xs text-muted-foreground">Quantity *</Label>
              <Input {...field("quantity")} min="1" type="number" value={form.quantity} onChange={(e) => updateField("quantity", e.target.value)} className="bg-secondary border-border text-sm font-mono" />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <Label htmlFor={uid+"entryDate"} className="text-xs text-muted-foreground">Entry Date</Label>
              <Input {...field("entryDate")} value={form.entryDate} onChange={(e) => updateField("entryDate", e.target.value)} className="bg-secondary border-border text-sm" />
            </div>
            <div>
              <Label htmlFor={uid+"weekHigh52"} className="text-xs text-muted-foreground">52W High ({symbol})</Label>
              <Input {...field("weekHigh52")} min="0.01" type="number" step="0.01" value={form.weekHigh52} onChange={(e) => updateField("weekHigh52", e.target.value)} className="bg-secondary border-border text-sm font-mono" />
            </div>
            <div>
              <Label htmlFor={uid+"status"} className="text-xs text-muted-foreground">Status</Label>
              <Select required value={form.status} onValueChange={(v) => updateField("status", v)}>
                <SelectTrigger id={uid+"status"} disabled={saving} aria-required="true" className="bg-secondary border-border text-sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-popover border-border">
                  <SelectItem value="Active">Active (Open)</SelectItem>
                  <SelectItem value="Sold Profit">Closed (Profit)</SelectItem>
                  <SelectItem value="Sold Loss">Closed (Loss)</SelectItem>
                  <SelectItem value="Sold">Closed (P&amp;L unavailable)</SelectItem>
                </SelectContent>
              </Select>
              {!classifyTransactionStatus(form.status).ok && (
                <p className="text-xs text-loss mt-1">Current status &ldquo;{String(form.status)}&rdquo; is invalid. Select a valid status to save.</p>
              )}
            </div>
          </div>
          {!isOpenPosition({ status: form.status }) && isClosedPosition({ status: form.status }) && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor={uid+"exitPrice"} className="text-xs text-muted-foreground">Exit Price ({symbol})</Label>
                <Input {...field("exitPrice")} min="0.01" type="number" step="0.01" value={form.exitPrice} onChange={(e) => updateField("exitPrice", e.target.value)} className="bg-secondary border-border text-sm font-mono" />
              </div>
              <div>
                <Label htmlFor={uid+"exitDate"} className="text-xs text-muted-foreground">Exit Date</Label>
                <Input {...field("exitDate")} value={form.exitDate} onChange={(e) => updateField("exitDate", e.target.value)} className="bg-secondary border-border text-sm" />
              </div>
            </div>
          )}
          {error && <p role="alert" className="text-sm text-loss">{error}</p>}
          <Button disabled={saving} type="submit" className="w-full mt-2">{saving ? "Saving…" : "Save Changes"}</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default EditTransactionDialog;
