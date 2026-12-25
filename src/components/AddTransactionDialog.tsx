import { useConfirmedSave } from "@/hooks/useConfirmedSave";
import { createPortal } from "react-dom";
import { useId, useState, useRef, useEffect } from "react";
import { PortfolioStock } from "@/data/sampleData";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus, Loader2, CheckCircle2, AlertCircle, TrendingUp } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { fetchQuotes } from "@/lib/market-data/client";
import { instrumentKey } from "@/lib/market-data/symbols";
import { createDefaultForm, buildDialogPosition, quoteRequestKey, isCurrentQuote, isEntryTodayOrBlank } from "./transactionForm";
import { isClosedPosition } from "@/lib/portfolio/transactionContract";
import { useFxRate } from "@/hooks/useFxRate";
import { currencySymbol, formatNative } from "@/lib/portfolio/display";

interface AddTransactionDialogProps {
  triggerTarget?: HTMLElement | null;
  onAdd: (stock: PortfolioStock) => Promise<boolean>;
}

const AddTransactionDialog = ({ onAdd, triggerTarget }: AddTransactionDialogProps) => {
  const [validation, setValidation] = useState<"missing" | "invalid" | null>(null);
  const summary = useRef<HTMLDivElement>(null);
  const [open, setOpen]     = useState(false);
  const [form, setForm]     = useState(() => createDefaultForm());
  const [fetchedCmp, setFetchedCmp]         = useState<number | null>(null);
  const [fetchedHigh, setFetchedHigh]       = useState<number | null>(null);
  const [fetchedLow, setFetchedLow]         = useState<number | null>(null);
  const [fetchedChange, setFetchedChange]   = useState<number | null>(null);
  const [priceStatus, setPriceStatus]       = useState<"idle" | "loading" | "success" | "error">("idle");
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const quoteAbortRef = useRef<AbortController | null>(null);
  const quoteKeyRef = useRef<string | null>(null);
  const formRef = useRef(form);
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

  const { rate: usdInr, loading: fxLoading, error: fxError } = useFxRate({ enabled: form.market === "US" });
  const symbol = currencySymbol(form.market === "US" ? "USD" : "INR");

  useEffect(() => {
    formRef.current = form;
  }, [form]);

  const qty = Number(form.quantity)
  const canStep = Number.isSafeInteger(qty) && qty >= 0
  const f = (field: string, value: string) => setForm(p => ({ ...p, [field]: value }));

  /** Drop the pending timer and any in-flight quote for the old instrument. */
  const cancelQuoteRequest = () => {
    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
      debounceRef.current = null;
    }
    quoteAbortRef.current?.abort();
    quoteAbortRef.current = null;
    quoteKeyRef.current = null;
  };

  // Cancel on unmount too: a late response must not write into a gone form.
  useEffect(() => () => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    quoteAbortRef.current?.abort();
  }, []);

  // Auto-fetch CMP when ticker is typed (debounced 800ms)
  const handleTickerChange = (raw: string) => {
    const val = raw.toUpperCase().trim();
    f("ticker", val);
    cancelQuoteRequest();
    setFetchedCmp(null);
    setFetchedHigh(null);
    setFetchedLow(null);
    setFetchedChange(null);
    setPriceStatus("idle");

    if (val.length < 2) return;

    // Capture the instrument at schedule time; the response is applied only if
    // this key still matches the form (market and ticker can both change first).
    const key = quoteRequestKey(form.market, val);
    const market = form.market;
    const controller = new AbortController();
    quoteKeyRef.current = key;

    debounceRef.current = setTimeout(async () => {
      debounceRef.current = null;
      quoteAbortRef.current = controller;
      setPriceStatus("loading");
      const instrument = { market, ticker: val } as const;
      try {
        // fetchQuotes goes through apiFetch, so the Firebase bearer token is
        // attached; the old raw fetch("/api/prices") always answered 401.
        const response = await fetchQuotes([instrument], { signal: controller.signal });
        if (!isCurrentQuote(key, formRef.current)) return;
        const quote = response.quotes[instrumentKey(instrument)]?.quote;
        if (quote?.price && quote.price > 0) {
          setFetchedCmp(quote.price);
          setFetchedHigh(quote.weekHigh52 ?? null);
          setFetchedLow(quote.weekLow52 ?? null);
          setFetchedChange(quote.changePercent ?? null);
          setPriceStatus("success");
        } else {
          setPriceStatus("error");
        }
      } catch {
        // An abort is a supersede, not a provider failure.
        if (controller.signal.aborted || !isCurrentQuote(key, formRef.current)) return;
        setPriceStatus("error");
      }
    }, 800);
  };

  // Focus the in-flow summary once. A second live region or toast would repeat it.
  const showValidation = (reason: "missing" | "invalid") => {
    setValidation(reason);
    requestAnimationFrame(() => {
      summary.current?.focus({ preventScroll: true });
      summary.current?.closest('[role="dialog"]')?.scrollTo(0, 0);
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const inputs = Array.from(e.currentTarget.querySelectorAll("input"));
    const issues = inputs.filter(i => !i.validity.valid || (i.required && !i.value.trim())).map(i => i.name);
    if (!Number.isSafeInteger(Number(form.quantity))) issues.push("quantity");
    setInvalid(issues);
    setError("");
    if (!form.ticker || !form.stockName || !form.entryPrice || !form.quantity) {
      showValidation("missing");
      return;
    }

    if (issues.length) return showValidation("invalid");
    const stock = buildDialogPosition(
      form,
      { cmp: fetchedCmp, high: fetchedHigh, low: fetchedLow, change: fetchedChange },
      usdInr,
    );

    if (!stock) {
      setInvalid(["ticker"]);
      showValidation("invalid");
      return;
    }

    setValidation(null);
    if (!await confirm(() => onAdd(stock))) return;
    toast({ title: "Trade added", description: `${stock.ticker} added to your portfolio.` });
    cancelQuoteRequest();
    setForm(createDefaultForm());
    setFetchedCmp(null);
    setFetchedHigh(null);
    setFetchedLow(null);
    setFetchedChange(null);
    setPriceStatus("idle");
    setOpen(false);
  };

  const isPositive = (fetchedChange ?? 0) >= 0;
  // FX P&L needs a rate at cost. A back-dated lot gets no rate (today's would
  // be wrong), and an unavailable rate is disclosed only after it has settled.
  const entryDateUnknown = form.market === "US" && form.entryDate.trim() === "";
  const entryBackDated = form.market === "US" && form.entryDate.trim() !== "" && !isEntryTodayOrBlank(form.entryDate);
  const fxUnavailable = form.market === "US" && !fxLoading && usdInr === null && fxError !== null;

  // Move only the trigger. Keep the dialog and its draft mounted on resize.
  const trigger = (
    <DialogTrigger asChild>
      <Button className="h-11 gap-2 font-semibold">
        <Plus size={18} aria-hidden /> Add Trade
      </Button>
    </DialogTrigger>
  );

  return (
    <Dialog open={open} onOpenChange={next => { if (saving) return; setError(""); setInvalid([]); setValidation(null); setOpen(next); }}>
      {triggerTarget ? createPortal(trigger, triggerTarget) : trigger}

      <DialogContent className="sm:max-w-lg bg-popover border-border p-4 sm:p-6 max-sm:top-[46%] max-sm:max-h-[82dvh] max-sm:[&_input]:text-base max-sm:[&_button]:min-h-11 max-sm:[&>button]:w-11 max-sm:[&>button]:top-1 max-sm:[&>button]:right-1 max-sm:[&_input]:h-11 max-sm:[&_[role=combobox]]:text-base max-sm:[&_label]:block max-sm:[&_label]:tracking-normal">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-foreground">
            <TrendingUp className="h-5 w-5" style={{ color: "hsl(var(--primary))" }} />
            Add New Trade
          </DialogTitle>
        </DialogHeader>

        <form noValidate onSubmit={handleSubmit} onInput={() => {setValidation(null); setInvalid([]);}} className="min-w-0 space-y-3 pt-1 sm:space-y-4">

          {validation && (
            <div
              ref={summary}
              role="group"
              tabIndex={-1}
              aria-labelledby={uid+"title"}
              aria-describedby={uid+"detail"}
              className="rounded-md border border-loss/40 bg-loss/5 px-3 py-2 text-sm text-loss focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring"
            >
              <strong id={uid+"title"}>{validation === "missing" ? "Missing fields" : "Invalid trade"}</strong>
              <p id={uid+"detail"}>
                {validation === "missing"
                  ? "Ticker, stock name, entry price and quantity are required."
                  : "Check the ticker and stock name. Enter positive prices with up to two decimals and a positive whole-number quantity. Closed trades require an exit price."}
              </p>
            </div>
          )}

          {/* Market */}
          <div className="space-y-1.5">
            <Label htmlFor={uid+"market"} className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
              Market
            </Label>
            <Select required
              value={form.market}
              onValueChange={(value) => {
                // The old market's quote must not survive the switch: cancel
                // both the pending debounce and an in-flight fetch.
                cancelQuoteRequest();
                f("market", value);
                setFetchedCmp(null);
                setFetchedHigh(null);
                setFetchedLow(null);
                setFetchedChange(null);
                setPriceStatus("idle");
              }}
            >
              <SelectTrigger id={uid+"market"} disabled={saving} aria-required="true" className="bg-card border-input text-sm">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-popover border-border">
                <SelectItem value="NSE">NSE · India (₹)</SelectItem>
                <SelectItem value="US">US · United States ($)</SelectItem>
              </SelectContent>
            </Select>
            {(entryDateUnknown || entryBackDated || fxUnavailable) && (
              <p className="text-xs text-muted-foreground" role="status">
                {entryDateUnknown
                  ? "Entry date cleared — today's USD→INR rate is not assigned to an undated trade, so FX P&L will be unavailable."
                  : entryBackDated
                  ? "Entry is back-dated — today's USD→INR rate is not the rate at cost, so FX P&L will be unavailable for this trade."
                  : "USD→INR rate unavailable — FX P&L will be unavailable for this trade."}
              </p>
            )}
          </div>

          {/* Ticker + live price fetch */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor={uid+"ticker"} className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                Ticker Symbol *
              </Label>
              <div className="relative">
                <Input {...field("ticker")}
                  placeholder="e.g. RELIANCE"
                  value={form.ticker}
                  onChange={e => handleTickerChange(e.target.value)}
                  className="bg-card border-input text-sm font-mono pr-8 uppercase"
                />
                <div className="absolute right-2.5 top-1/2 -translate-y-1/2">
                  {priceStatus === "loading" && <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground" />}
                  {priceStatus === "success" && <CheckCircle2 className="h-3.5 w-3.5 text-profit" />}
                  {priceStatus === "error"   && <AlertCircle  className="h-3.5 w-3.5 text-loss" />}
                </div>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={uid+"stockName"} className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                Stock Name *
              </Label>
              <Input {...field("stockName")}
                placeholder="e.g. Reliance Industries"
                value={form.stockName}
                onChange={e => f("stockName", e.target.value)}
                className="bg-card border-input text-sm"
              />
            </div>
          </div>

          {/* Live CMP banner — shows after fetch */}
          {priceStatus === "loading" && (
            <div className="flex items-center gap-2 px-3 py-2.5 rounded-xl text-xs"
                 style={{ background: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" }}>
              <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
              Fetching live price for <strong>{form.ticker}</strong>…
            </div>
          )}

          {priceStatus === "success" && fetchedCmp && (
            <div className="flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-medium"
                 style={{ background: "hsl(var(--profit) / 0.08)", border: "1px solid hsl(var(--profit) / 0.25)" }}>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-profit shrink-0" />
                <span className="text-muted-foreground">Live CMP fetched:</span>
                <span className="font-bold ticker text-sm" style={{ color: "hsl(var(--profit))" }}>
                  {formatNative(fetchedCmp, form.market === "US" ? "USD" : "INR", 2)}
                </span>
              </div>
              <div className="flex items-center gap-3 text-muted-foreground">
                {fetchedChange !== null && (
                  <span className={`font-semibold ticker ${isPositive ? "text-profit" : "text-loss"}`}>
                    {isPositive ? "▲" : "▼"} {Math.abs(fetchedChange).toFixed(2)}%
                  </span>
                )}
                {fetchedHigh && <span>52W H: <span className="ticker">{formatNative(fetchedHigh, form.market === "US" ? "USD" : "INR", 0)}</span></span>}
                {fetchedLow  && <span>52W L: <span className="ticker">{formatNative(fetchedLow, form.market === "US" ? "USD" : "INR", 0)}</span></span>}
              </div>
            </div>
          )}

          {priceStatus === "error" && (
            <div className="flex items-center gap-2 px-3 py-2.5 rounded-xl text-xs"
                 style={{ background: "hsl(var(--loss) / 0.08)", border: "1px solid hsl(var(--loss) / 0.2)", color: "hsl(var(--loss))" }}>
              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
              Could not fetch price for <strong>{form.ticker}</strong> — check the ticker symbol. CMP will use entry price.
            </div>
          )}

          {/* Entry Price + Qty + Date */}
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 sm:gap-3">
            <div className="space-y-1.5">
              <Label htmlFor={uid+"entryPrice"} className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                Entry Price ({symbol}) *
              </Label>
              <Input {...field("entryPrice")} min="0.01"
                aria-label="Entry price" type="number" step="0.01" placeholder={`${symbol}0.00`}
                value={form.entryPrice}
                onChange={e => f("entryPrice", e.target.value)}
                className="bg-card border-input text-sm font-mono"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={uid+"quantity"} className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Quantity *</Label>
                <div className="c2-stepper">
                  <Button type="button" variant="secondary" aria-label="Decrease quantity" disabled={!canStep||qty<=1} onClick={()=>f("quantity",String(qty-1))}>−</Button>
                  <Input {...field("quantity")} min="1" type="number" placeholder="0" value={form.quantity}
                    onChange={e=>f("quantity",e.target.value)} className="bg-card border-input text-sm font-mono" />
                  <Button type="button" variant="secondary" aria-label="Increase quantity" disabled={!canStep||qty>=Number.MAX_SAFE_INTEGER} onClick={()=>f("quantity",String(qty+1))}>+</Button>
                </div>
            </div>
            <div className="min-w-0 space-y-1.5">
              <Label htmlFor={uid+"entryDate"} className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                Entry Date
              </Label>
              <Input {...field("entryDate")}
                type="date" aria-label="Entry Date"
                value={form.entryDate}
                onChange={e => f("entryDate", e.target.value)}
                className="bg-card border-input text-sm"
              />
              <p className="text-xs text-muted-foreground">Default: today (clear if unknown).</p>
            </div>
          </div>

          {/* Status */}
          <div className="space-y-1.5">
            <Label htmlFor={uid+"status"} className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
              Trade Status
            </Label>
            <Select required value={form.status} onValueChange={v => f("status", v)}>
              <SelectTrigger id={uid+"status"} disabled={saving} aria-required="true" className="bg-card border-input text-sm">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-popover border-border">
                <SelectItem value="Active">Active — Position Open</SelectItem>
                <SelectItem value="Sold Profit">Closed — Profit</SelectItem>
                <SelectItem value="Sold Loss">Closed — Loss</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Exit fields only if closed */}
          {isClosedPosition({ status: form.status }) && (
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor={uid+"exitPrice"} className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                  Exit Price ({symbol})
                </Label>
                <Input {...field("exitPrice")} min="0.01"
                  type="number" step="0.01" placeholder={`${symbol}0.00`}
                  value={form.exitPrice}
                  onChange={e => f("exitPrice", e.target.value)}
                  className="bg-card border-input text-sm font-mono"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor={uid+"exitDate"} className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                  Exit Date
                </Label>
                <Input {...field("exitDate")}
                  type="date"
                  value={form.exitDate}
                  onChange={e => f("exitDate", e.target.value)}
                  className="bg-card border-input text-sm"
                />
              </div>
            </div>
          )}

          {error && <p role="alert" className="text-sm text-loss">{error}</p>}
          <Button disabled={saving} type="submit" className="w-full mt-1 gradient-primary border-0 text-white font-semibold gap-2">
            <TrendingUp className="h-4 w-4" />
            {saving ? "Saving…" : "Add Trade to Portfolio"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default AddTransactionDialog;
