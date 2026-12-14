import { useId, useState, useRef, useEffect, type ReactNode } from "react";
import type { PortfolioStock } from "@/data/sampleData";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DateField } from "@/components/ui/date-field";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus, Loader2, CheckCircle2, AlertCircle, TrendingUp } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { fetchQuotes } from "@/lib/market-data/client";
import { instrumentKey } from "@/lib/market-data/symbols";
import { useFxRate } from "@/hooks/useFxRate";
import { currencySymbol, formatNative } from "@/lib/portfolio/display";
import {
  EMPTY_FORM,
  buildDialogPosition,
  isCurrentQuote,
  isEntryTodayOrBlank,
  quoteRequestKey,
} from "./addTransactionDialogModel";

interface AddTransactionDialogProps {
  onAdd: (stock: PortfolioStock) => void;
  /** Custom opener (rendered inside `DialogTrigger asChild`). Defaults to the standard button. */
  trigger?: ReactNode;
}

const AddTransactionDialog = ({ onAdd, trigger }: AddTransactionDialogProps) => {
  const fieldId = useId();
  const [open, setOpen]     = useState(false);
  const [form, setForm]     = useState(EMPTY_FORM);
  const [fetchedCmp, setFetchedCmp]         = useState<number | null>(null);
  const [fetchedHigh, setFetchedHigh]       = useState<number | null>(null);
  const [fetchedLow, setFetchedLow]         = useState<number | null>(null);
  const [fetchedChange, setFetchedChange]   = useState<number | null>(null);
  const [priceStatus, setPriceStatus]       = useState<"idle" | "loading" | "success" | "error">("idle");
  const [formError, setFormError]           = useState<string | null>(null);
  const [fieldErrors, setFieldErrors]       = useState<Partial<Record<"ticker" | "stockName" | "entryPrice" | "quantity", string>>>({});
  const tickerRef = useRef<HTMLInputElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const priceRef = useRef<HTMLInputElement>(null);
  const quantityRef = useRef<HTMLInputElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const quoteAbortRef = useRef<AbortController | null>(null);
  const quoteKeyRef = useRef<string | null>(null);
  const formRef = useRef(form);
  const { toast } = useToast();

  const { rate: usdInr, loading: fxLoading, error: fxError } = useFxRate({ enabled: form.market === "US" });
  const symbol = currencySymbol(form.market === "US" ? "USD" : "INR");

  useEffect(() => {
    formRef.current = form;
  }, [form]);

  const f = (field: string, value: string) => {
    setForm(p => ({ ...p, [field]: value }));
    if (formError) setFormError(null);
    if (field === "ticker" || field === "stockName" || field === "entryPrice" || field === "quantity") {
      setFieldErrors(prev => prev[field] ? { ...prev, [field]: undefined } : prev);
    }
  };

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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors: Partial<Record<"ticker" | "stockName" | "entryPrice" | "quantity", string>> = {};
    if (!form.ticker.trim()) nextErrors.ticker = "Enter a ticker symbol.";
    if (!form.stockName.trim()) nextErrors.stockName = "Enter a stock name.";
    const entryNum = Number(form.entryPrice);
    if (!form.entryPrice || !Number.isFinite(entryNum) || entryNum <= 0) nextErrors.entryPrice = "Enter a valid entry price.";
    const qtyNum = Number(form.quantity);
    if (!form.quantity || !Number.isInteger(qtyNum) || qtyNum <= 0) nextErrors.quantity = "Enter a whole-number quantity.";

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      setFormError("Ticker, stock name, entry price and whole-number quantity are required.");
      toast({ title: "Missing fields", description: "Ticker, stock name, entry price and quantity are required.", variant: "destructive" });
      if (nextErrors.ticker) tickerRef.current?.focus();
      else if (nextErrors.stockName) nameRef.current?.focus();
      else if (nextErrors.entryPrice) priceRef.current?.focus();
      else if (nextErrors.quantity) quantityRef.current?.focus();
      return;
    }

    const stock = buildDialogPosition(
      form,
      { cmp: fetchedCmp, high: fetchedHigh, low: fetchedLow, change: fetchedChange },
      usdInr,
    );

    if (!stock) {
      setFormError("Check the ticker symbol, entry price, and whole-number quantity.");
      toast({
        title: "Invalid trade",
        description: "Check the ticker symbol, entry price, and whole-number quantity.",
        variant: "destructive",
      });
      tickerRef.current?.focus();
      return;
    }

    setFieldErrors({});
    setFormError(null);
    onAdd(stock);
    toast({ title: "Trade added", description: `${stock.ticker} added to your portfolio.` });
    cancelQuoteRequest();
    setForm(EMPTY_FORM);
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
  const entryBackDated = form.market === "US" && !isEntryTodayOrBlank(form.entryDate);
  const fxUnavailable = form.market === "US" && !fxLoading && usdInr === null && fxError !== null;

  return (
    <Dialog open={open} onOpenChange={(nextOpen) => {
      setOpen(nextOpen);
      if (!nextOpen) {
        setFieldErrors({});
        setFormError(null);
      }
    }}>
      <DialogTrigger asChild>
        {trigger ?? (
          <Button size="sm" className="gap-1.5 text-xs border-0 font-semibold">
            <Plus className="h-3.5 w-3.5" aria-hidden="true" /> Add Trade
          </Button>
        )}
      </DialogTrigger>

      <DialogContent className="ledger-feature ledger-equity sm:max-w-lg bg-card border-border">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-foreground">
            <TrendingUp className="h-5 w-5" style={{ color: "hsl(var(--primary))" }} aria-hidden="true" />
            Add New Trade
          </DialogTitle>
          <DialogDescription>
            Record an equity position with market, entry cost, quantity and status. Fields marked * are required.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 pt-1" noValidate>

          {/* Market */}
          <div className="space-y-1.5">
            <Label htmlFor={fieldId + "-market"} className="text-xs font-semibold text-muted-foreground ">
              Market
            </Label>
            <Select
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
              <SelectTrigger id={fieldId + "-market"} className="bg-secondary border-input text-sm">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-popover border-border">
                <SelectItem value="NSE">NSE · India (₹)</SelectItem>
                <SelectItem value="US">US · United States ($)</SelectItem>
              </SelectContent>
            </Select>
            {(entryBackDated || fxUnavailable) && (
              <p className="text-xs text-muted-foreground" role="status">
                {entryBackDated
                  ? "Entry is back-dated — today's USD→INR rate is not the rate at cost, so FX P&L will be unavailable for this trade."
                  : "USD→INR rate unavailable — FX P&L will be unavailable for this trade."}
              </p>
            )}
          </div>

          {/* Ticker + live price fetch */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor={fieldId + "-ticker"} className="text-xs font-semibold text-muted-foreground ">
                Ticker Symbol *
              </Label>
              <div className="relative">
                <Input ref={tickerRef} id={fieldId + "-ticker"}
                  placeholder="e.g. RELIANCE"
                  value={form.ticker}
                  required
                  aria-required="true"
                  aria-invalid={fieldErrors.ticker ? true : undefined}
                  aria-describedby={fieldErrors.ticker ? fieldId + "-ticker-err" : undefined}
                  onChange={e => handleTickerChange(e.target.value)}
                  className="bg-secondary border-input text-sm font-mono pr-8 uppercase"
                />
                <div className="absolute right-2.5 top-1/2 -translate-y-1/2" aria-hidden="true">
                  {priceStatus === "loading" && <Loader2 className="h-3.5 w-3.5 motion-safe:animate-spin text-muted-foreground" />}
                  {priceStatus === "success" && <CheckCircle2 className="h-3.5 w-3.5 text-profit" />}
                  {priceStatus === "error"   && <AlertCircle  className="h-3.5 w-3.5 text-loss" />}
                </div>
              </div>
              {fieldErrors.ticker && <p id={fieldId + "-ticker-err"} className="text-xs text-loss">{fieldErrors.ticker}</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={fieldId + "-name"} className="text-xs font-semibold text-muted-foreground ">
                Stock Name *
              </Label>
              <Input ref={nameRef} id={fieldId + "-name"}
                placeholder="e.g. Reliance Industries"
                value={form.stockName}
                required
                aria-required="true"
                aria-invalid={fieldErrors.stockName ? true : undefined}
                aria-describedby={fieldErrors.stockName ? fieldId + "-name-err" : undefined}
                onChange={e => f("stockName", e.target.value)}
                className="bg-secondary border-input text-sm"
              />
              {fieldErrors.stockName && <p id={fieldId + "-name-err"} className="text-xs text-loss">{fieldErrors.stockName}</p>}
            </div>
          </div>

          {/* Live CMP banner — shows after fetch */}
          <div aria-live="polite">
          {priceStatus === "loading" && (
            <div role="status" className="flex items-center gap-2 px-3 py-2.5 rounded-xl text-xs"
                 style={{ background: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" }}>
              <Loader2 className="h-3.5 w-3.5 motion-safe:animate-spin shrink-0" aria-hidden="true" />
              Fetching live price for <strong>{form.ticker}</strong>…
            </div>
          )}

          {priceStatus === "success" && fetchedCmp && (
            <div role="status" className="flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-medium"
                 style={{ background: "hsl(var(--profit) / 0.08)", border: "1px solid hsl(var(--profit) / 0.25)" }}>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-profit shrink-0" aria-hidden="true" />
                <span className="text-muted-foreground">Live CMP fetched:</span>
                <span className="font-bold ticker text-sm" style={{ color: "hsl(var(--profit))" }}>
                  {formatNative(fetchedCmp, form.market === "US" ? "USD" : "INR", 2)}
                </span>
              </div>
              <div className="flex items-center gap-3 text-muted-foreground">
                {fetchedChange !== null && (
                  <span className={`font-semibold ticker ${isPositive ? "text-profit" : "text-loss"}`}>
                    {isPositive ? "▲" : "▼"} {Math.abs(fetchedChange).toFixed(2)}%
                    <span className="sr-only">{isPositive ? " gain" : " loss"}</span>
                  </span>
                )}
                {fetchedHigh && <span>52W H: <span className="ticker">{formatNative(fetchedHigh, form.market === "US" ? "USD" : "INR", 0)}</span></span>}
                {fetchedLow  && <span>52W L: <span className="ticker">{formatNative(fetchedLow, form.market === "US" ? "USD" : "INR", 0)}</span></span>}
              </div>
            </div>
          )}

          {priceStatus === "error" && (
            <div role="status" className="flex items-center gap-2 px-3 py-2.5 rounded-xl text-xs"
                 style={{ background: "hsl(var(--loss) / 0.08)", border: "1px solid hsl(var(--loss) / 0.2)", color: "hsl(var(--loss))" }}>
              <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              Could not fetch price for <strong>{form.ticker}</strong> — check the ticker symbol. CMP will use entry price.
            </div>
          )}
          </div>

          <h3 className="ledger-divider">Entry details</h3>
          <div className="ledger-entry grid grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor={fieldId + "-price"} className="text-xs font-semibold text-muted-foreground ">
                Entry Price ({symbol}) *
              </Label>
              <Input ref={priceRef} id={fieldId + "-price"}
                type="number" step="0.01" placeholder={`${symbol}0.00`}
                value={form.entryPrice}
                required
                aria-required="true"
                aria-invalid={fieldErrors.entryPrice ? true : undefined}
                aria-describedby={fieldErrors.entryPrice ? fieldId + "-price-err" : undefined}
                onChange={e => f("entryPrice", e.target.value)}
                className="bg-secondary border-input text-sm font-mono"
              />
              {fieldErrors.entryPrice && <p id={fieldId + "-price-err"} className="text-xs text-loss">{fieldErrors.entryPrice}</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={fieldId + "-quantity"} className="text-xs font-semibold text-muted-foreground ">
                Quantity *
              </Label>
              <Input ref={quantityRef} id={fieldId + "-quantity"}
                type="number" placeholder="0"
                value={form.quantity}
                required
                aria-required="true"
                aria-invalid={fieldErrors.quantity ? true : undefined}
                aria-describedby={fieldErrors.quantity ? fieldId + "-quantity-err" : undefined}
                onChange={e => f("quantity", e.target.value)}
                className="bg-secondary border-input text-sm font-mono"
              />
              {fieldErrors.quantity && <p id={fieldId + "-quantity-err"} className="text-xs text-loss">{fieldErrors.quantity}</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={fieldId + "-date"} className="text-xs font-semibold text-muted-foreground ">
                Entry Date
              </Label>
              <DateField id={fieldId + "-date"}
                value={form.entryDate}
                onChange={(value) => f("entryDate", value)}
                placeholder="Today"
                toDate={new Date()}
                aria-label="Entry date"
              />
            </div>
          </div>

          {/* Status */}
          <div className="space-y-1.5">
            <Label htmlFor={fieldId + "-status"} className="text-xs font-semibold text-muted-foreground ">
              Trade Status
            </Label>
            <Select value={form.status} onValueChange={v => f("status", v)}>
              <SelectTrigger id={fieldId + "-status"} className="bg-secondary border-input text-sm">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="ledger-menu">
                <SelectItem value="Active"><span className="inline-flex items-center gap-2"><TrendingUp className="h-3.5 w-3.5 text-profit" aria-hidden="true" />Active — Position Open</span></SelectItem>
                <SelectItem value="Sold Profit"><span className="inline-flex items-center gap-2"><CheckCircle2 className="h-3.5 w-3.5 text-profit" aria-hidden="true" />Closed — Profit</span></SelectItem>
                <SelectItem value="Sold Loss"><span className="inline-flex items-center gap-2"><AlertCircle className="h-3.5 w-3.5 text-loss" aria-hidden="true" />Closed — Loss</span></SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Exit fields only if closed */}
          {form.status !== "Active" && (
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor={fieldId + "-exit"} className="text-xs font-semibold text-muted-foreground ">
                  Exit Price ({symbol})
                </Label>
                <Input id={fieldId + "-exit"}
                  type="number" step="0.01" placeholder={`${symbol}0.00`}
                  value={form.exitPrice}
                  onChange={e => f("exitPrice", e.target.value)}
                  className="bg-secondary border-input text-sm font-mono"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor={fieldId + "-sold"} className="text-xs font-semibold text-muted-foreground ">
                  Exit Date
                </Label>
                <DateField id={fieldId + "-sold"}
                  value={form.exitDate}
                  onChange={(value) => f("exitDate", value)}
                  placeholder="Pick exit date"
                  toDate={new Date()}
                  aria-label="Exit date"
                />
              </div>
            </div>
          )}

          {formError && (
            <p role="alert" className="rounded-lg border border-loss/30 bg-loss/10 px-3 py-2 text-xs text-loss">
              {formError}
            </p>
          )}

          <Button type="submit" className="w-full mt-1 border-0 font-semibold gap-2">
            <TrendingUp className="h-4 w-4" aria-hidden="true" />
            Add Trade to Portfolio
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default AddTransactionDialog;
