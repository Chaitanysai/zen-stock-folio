import { useId, useRef, useState, useEffect } from "react";
import { PortfolioStock } from "@/data/sampleData";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AlertCircle, CheckCircle2, TrendingUp } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { currencyOf } from "@/lib/portfolio/valuation";
import { currencySymbol } from "@/lib/portfolio/display";

interface EditTransactionDialogProps {
  stock: PortfolioStock | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSave: (updated: PortfolioStock) => void;
}

const EditTransactionDialog = ({ stock, open, onOpenChange, onSave }: EditTransactionDialogProps) => {
  const fieldId = useId();
  const { toast } = useToast();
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
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<"ticker" | "stockName" | "cmp" | "quantity", string>>>({});
  const tickerRef = useRef<HTMLInputElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const cmpRef = useRef<HTMLInputElement>(null);
  const quantityRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (stock) {
      setFieldErrors({});
      setFormError(null);
      setForm({
        ticker: stock.ticker,
        stockName: stock.stockName,
        entryDate: stock.entryDate ?? "",
        entryPrice: stock.entryPrice?.toString() ?? "",
        cmp: stock.cmp.toString(),
        weekHigh52: stock.weekHigh52?.toString() ?? "",
        quantity: stock.quantity.toString(),
        exitPrice: stock.exitPrice?.toString() || "",
        exitDate: stock.exitDate || "",
        status: stock.status,
      });
    }
  }, [stock]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors: Partial<Record<"ticker" | "stockName" | "cmp" | "quantity", string>> = {};
    if (!form.ticker.trim()) nextErrors.ticker = "Ticker is required.";
    if (!form.stockName.trim()) nextErrors.stockName = "Stock name is required.";
    if (!form.cmp || !Number.isFinite(parseFloat(form.cmp))) nextErrors.cmp = "CMP is required.";
    if (!form.quantity || !Number.isFinite(parseInt(form.quantity, 10))) nextErrors.quantity = "Quantity is required.";

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      setFormError("Please fill all required fields.");
      toast({ title: "Missing fields", description: "Please fill all required fields", variant: "destructive" });
      if (nextErrors.ticker) tickerRef.current?.focus();
      else if (nextErrors.stockName) nameRef.current?.focus();
      else if (nextErrors.cmp) cmpRef.current?.focus();
      else if (nextErrors.quantity) quantityRef.current?.focus();
      return;
    }
    setFieldErrors({});
    setFormError(null);

    // The form only owns the fields below. Everything else on the row --
    // market, currency, source, fxAtCost, brokerRef -- is identity and must
    // survive an edit: dropping `market: "US"` would turn the row into
    // `NSE:<ticker>` on save and silently relabel a U.S. position as INR.
    const updated: PortfolioStock = {
      ...stock,
      ticker: form.ticker.toUpperCase(),
      stockName: form.stockName,
      // A blank cost stays unknown; it is never replaced with CMP or zero.
      entryPrice: form.entryPrice ? parseFloat(form.entryPrice) : null,
      cmp: parseFloat(form.cmp),
      // Blank means "unknown", not "equal to CMP".
      weekHigh52: parseFloat(form.weekHigh52) || null,
      quantity: parseInt(form.quantity),
      status: form.status,
    };

    // A blank date is removed rather than stored as "": the row has no known
    // entry date, and an empty string would otherwise read as a real value.
    if (form.entryDate) updated.entryDate = form.entryDate;
    else delete updated.entryDate;

    // A blank exit is *removed*, not set to `undefined`: setting `undefined`
    // would leave the key on the row, and the whole snapshot is written to
    // Firestore, which rejects documents containing `undefined` (no
    // `ignoreUndefinedProperties` is configured), failing the save silently.
    // Deleting the property also clears a stale exit that `...stock` above
    // would otherwise resurrect.
    if (form.exitPrice) updated.exitPrice = parseFloat(form.exitPrice);
    else delete updated.exitPrice;
    if (form.exitDate) updated.exitDate = form.exitDate;
    else delete updated.exitDate;

    onSave(updated);
    toast({ title: "Transaction updated", description: `${updated.ticker} has been updated` });
    onOpenChange(false);
  };

  const updateField = (field: string, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (formError) setFormError(null);
    if (field === "ticker" || field === "stockName" || field === "cmp" || field === "quantity") {
      setFieldErrors((prev) => prev[field] ? { ...prev, [field]: undefined } : prev);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="ledger-feature ledger-equity zf-dialog zf-dialog-compact bg-card border-border">
        <DialogHeader className="zf-dialog-header">
          <DialogTitle className="text-foreground">Edit Transaction — {form.ticker} ({symbol} {currency})</DialogTitle>
          <DialogDescription>
            Update trade details while preserving market and currency identity. Fields marked * are required.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="zf-dialog-form" noValidate>
          <div className="zf-dialog-body space-y-3">
            <div className="zf-edit-grid grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor={fieldId + "-ticker"} className="text-xs text-muted-foreground">Ticker *</Label>
                <Input ref={tickerRef} id={fieldId + "-ticker"} value={form.ticker} required aria-required="true" aria-invalid={fieldErrors.ticker ? true : undefined} aria-describedby={fieldErrors.ticker ? fieldId + "-ticker-err" : undefined} onChange={(e) => updateField("ticker", e.target.value)} className="bg-secondary border-border text-sm" />
                {fieldErrors.ticker && <p id={fieldId + "-ticker-err"} className="mt-1 text-xs text-loss">{fieldErrors.ticker}</p>}
              </div>
              <div>
                <Label htmlFor={fieldId + "-name"} className="text-xs text-muted-foreground">Stock Name *</Label>
                <Input ref={nameRef} id={fieldId + "-name"} value={form.stockName} required aria-required="true" aria-invalid={fieldErrors.stockName ? true : undefined} aria-describedby={fieldErrors.stockName ? fieldId + "-name-err" : undefined} onChange={(e) => updateField("stockName", e.target.value)} className="bg-secondary border-border text-sm" />
                {fieldErrors.stockName && <p id={fieldId + "-name-err"} className="mt-1 text-xs text-loss">{fieldErrors.stockName}</p>}
              </div>
            </div>
            <h3 className="ledger-divider">Position details</h3>
            <div className="zf-edit-grid grid grid-cols-3 gap-3">
              <div>
                <Label htmlFor={fieldId + "-price"} className="text-xs text-muted-foreground">Entry Price ({symbol})</Label>
                <Input id={fieldId + "-price"} type="number" step="0.01" value={form.entryPrice} onChange={(e) => updateField("entryPrice", e.target.value)} placeholder="Unknown" className="bg-secondary border-border text-sm font-mono" />
              </div>
              <div>
                <Label htmlFor={fieldId + "-cmp"} className="text-xs text-muted-foreground">CMP ({symbol}) *</Label>
                <Input ref={cmpRef} id={fieldId + "-cmp"} type="number" step="0.01" value={form.cmp} required aria-required="true" aria-invalid={fieldErrors.cmp ? true : undefined} aria-describedby={fieldErrors.cmp ? fieldId + "-cmp-err" : undefined} onChange={(e) => updateField("cmp", e.target.value)} className="bg-secondary border-border text-sm font-mono" />
                {fieldErrors.cmp && <p id={fieldId + "-cmp-err"} className="mt-1 text-xs text-loss">{fieldErrors.cmp}</p>}
              </div>
              <div>
                <Label htmlFor={fieldId + "-quantity"} className="text-xs text-muted-foreground">Quantity *</Label>
                <Input ref={quantityRef} id={fieldId + "-quantity"} type="number" value={form.quantity} required aria-required="true" aria-invalid={fieldErrors.quantity ? true : undefined} aria-describedby={fieldErrors.quantity ? fieldId + "-quantity-err" : undefined} onChange={(e) => updateField("quantity", e.target.value)} className="bg-secondary border-border text-sm font-mono" />
                {fieldErrors.quantity && <p id={fieldId + "-quantity-err"} className="mt-1 text-xs text-loss">{fieldErrors.quantity}</p>}
              </div>
            </div>
            <div className="zf-edit-grid grid grid-cols-3 gap-3">
              <div>
                <Label htmlFor={fieldId + "-date"} className="text-xs text-muted-foreground">Entry Date</Label>
                <Input id={fieldId + "-date"} value={form.entryDate} onChange={(e) => updateField("entryDate", e.target.value)} className="bg-secondary border-border text-sm" />
              </div>
              <div>
                <Label htmlFor={fieldId + "-high"} className="text-xs text-muted-foreground">52W High ({symbol})</Label>
                <Input id={fieldId + "-high"} type="number" step="0.01" value={form.weekHigh52} onChange={(e) => updateField("weekHigh52", e.target.value)} className="bg-secondary border-border text-sm font-mono" />
              </div>
              <div>
                <Label htmlFor={fieldId + "-status"} className="text-xs text-muted-foreground">Status</Label>
                <Select value={form.status} onValueChange={(v) => updateField("status", v)}>
                  <SelectTrigger id={fieldId + "-status"} className="bg-secondary border-border text-sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="ledger-menu">
                    <SelectItem value="Active"><span className="inline-flex items-center gap-2"><TrendingUp className="h-3.5 w-3.5 text-profit" aria-hidden="true" />Active (Open)</span></SelectItem>
                    <SelectItem value="Sold Profit"><span className="inline-flex items-center gap-2"><CheckCircle2 className="h-3.5 w-3.5 text-profit" aria-hidden="true" />Closed (Profit)</span></SelectItem>
                    <SelectItem value="Sold Loss"><span className="inline-flex items-center gap-2"><AlertCircle className="h-3.5 w-3.5 text-loss" aria-hidden="true" />Closed (Loss)</span></SelectItem>
                    <SelectItem value="Sold">Closed (P&amp;L unavailable)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            {form.status !== "Active" && (
              <div className="zf-edit-grid grid grid-cols-2 gap-3">
                <div>
                  <Label htmlFor={fieldId + "-exit"} className="text-xs text-muted-foreground">Exit Price ({symbol})</Label>
                  <Input id={fieldId + "-exit"} type="number" step="0.01" value={form.exitPrice} onChange={(e) => updateField("exitPrice", e.target.value)} className="bg-secondary border-border text-sm font-mono" />
                </div>
                <div>
                  <Label htmlFor={fieldId + "-sold"} className="text-xs text-muted-foreground">Exit Date</Label>
                  <Input id={fieldId + "-sold"} value={form.exitDate} onChange={(e) => updateField("exitDate", e.target.value)} className="bg-secondary border-border text-sm" />
                </div>
              </div>
            )}
            {formError && (
              <p role="alert" className="rounded-lg border border-loss/30 bg-loss/10 px-3 py-2 text-xs text-loss">
                {formError}
              </p>
            )}
          </div>
          <DialogFooter className="zf-dialog-footer">
            <Button type="submit" className="w-full">Save Changes</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default EditTransactionDialog;
