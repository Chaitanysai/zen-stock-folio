import { useRef, useState } from "react";
import { PriceAlert } from "@/data/sampleData";
import { Bell, BellRing, CircleDot, Plus, Target, Trash2, TriangleAlert, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";

interface PriceAlertsProps {
  alerts: PriceAlert[];
  onAddAlert: (alert: PriceAlert) => void;
  onDeleteAlert: (id: string) => void;
  onDismissAlert: (id: string) => void;
}

const PriceAlerts = ({ alerts, onAddAlert, onDeleteAlert, onDismissAlert }: PriceAlertsProps) => {
  const [addOpen, setAddOpen] = useState(false);
  const { toast } = useToast();
  const [form, setForm] = useState({ ticker: "", type: "target_hit" as PriceAlert["type"], targetPrice: "", direction: "above" as PriceAlert["direction"] });
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{ ticker?: string; targetPrice?: string }>({});
  const tickerRef = useRef<HTMLInputElement>(null);
  const targetPriceRef = useRef<HTMLInputElement>(null);

  const handleAdd = () => {
    const ticker = form.ticker.trim().toUpperCase();
    const targetPrice = Number(form.targetPrice);
    const nextErrors: { ticker?: string; targetPrice?: string } = {};
    if (!ticker) nextErrors.ticker = "Enter a ticker symbol.";
    if (!Number.isFinite(targetPrice) || targetPrice <= 0) nextErrors.targetPrice = "Enter a price greater than zero.";
    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      setFormError("Enter a ticker and a target price greater than zero.");
      toast({ title: "Invalid alert", description: "Enter a ticker and a target price greater than zero.", variant: "destructive" });
      if (nextErrors.ticker) tickerRef.current?.focus();
      else targetPriceRef.current?.focus();
      return;
    }
    setFieldErrors({});
    setFormError(null);
    const alert: PriceAlert = {
      id: crypto.randomUUID(),
      ticker,
      type: form.type,
      targetPrice,
      direction: form.direction,
      triggered: false,
      createdAt: new Date().toISOString(),
    };
    onAddAlert(alert);
    setForm({ ticker: "", type: "target_hit", targetPrice: "", direction: "above" });
    setAddOpen(false);
    toast({ title: "Alert created", description: `Alert set for ${alert.ticker} at ₹${alert.targetPrice}` });
  };

  const visibleAlerts = alerts.filter(a => !a.dismissedAt);
  const triggeredAlerts = visibleAlerts.filter(a => a.triggered);
  const activeAlerts = visibleAlerts.filter(a => !a.triggered);

  return (
    <div className="ledger-alerts glass-card overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border p-4 sm:px-5">
        <div className="flex flex-wrap items-center gap-2">
          <Bell className="h-4 w-4 text-primary" aria-hidden="true" />
          <div>
            <h2 className="text-lg font-semibold">Price Alerts</h2>
            <p className="text-xs text-muted-foreground mt-1">{activeAlerts.length} active · {triggeredAlerts.length} triggered</p>
          </div>
        </div>
        <Dialog open={addOpen} onOpenChange={(nextOpen) => {
          setAddOpen(nextOpen);
          if (!nextOpen) {
            setFieldErrors({});
            setFormError(null);
          }
        }}>
          <DialogTrigger asChild>
            <Button size="sm" className="gap-1.5 text-xs"><Plus className="h-3.5 w-3.5" aria-hidden="true" /> New Alert</Button>
          </DialogTrigger>
          <DialogContent className="ledger-feature ledger-alert sm:max-w-md bg-card border-border">
            <DialogHeader>
              <DialogTitle className="text-foreground">Create Price Alert</DialogTitle>
              <DialogDescription>Set a price trigger in ₹ INR checked while the workspace is open.</DialogDescription>
            </DialogHeader>
            <div className="space-y-3">
              <div>
                <Label htmlFor="alert-ticker" className="text-xs text-muted-foreground">Ticker *</Label>
                <Input ref={tickerRef} id="alert-ticker" placeholder="e.g. RELIANCE" value={form.ticker} required aria-required="true" aria-invalid={fieldErrors.ticker ? true : undefined} aria-describedby={fieldErrors.ticker ? "alert-ticker-err" : undefined} onChange={e => { setForm(p => ({ ...p, ticker: e.target.value })); setFieldErrors(prev => ({ ...prev, ticker: undefined })); setFormError(null); }} className="bg-secondary border-border text-sm font-mono" />
                {fieldErrors.ticker && <p id="alert-ticker-err" className="mt-1 text-xs text-loss">{fieldErrors.ticker}</p>}
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label htmlFor="alert-type" className="text-xs text-muted-foreground">Alert Type</Label>
                  <Select value={form.type} onValueChange={v => setForm(p => ({ ...p, type: v as PriceAlert["type"] }))}>
                    <SelectTrigger id="alert-type" aria-label="Alert type" className="bg-secondary border-border text-sm"><SelectValue /></SelectTrigger>
                    <SelectContent className="ledger-menu">
                      <SelectItem value="target_hit"><span className="inline-flex items-center gap-2"><Target className="h-3.5 w-3.5" aria-hidden="true" />Target Hit</span></SelectItem>
                      <SelectItem value="sl_hit"><span className="inline-flex items-center gap-2"><TriangleAlert className="h-3.5 w-3.5 text-warning" aria-hidden="true" />Stop Loss Hit</span></SelectItem>
                      <SelectItem value="entry_zone"><span className="inline-flex items-center gap-2"><CircleDot className="h-3.5 w-3.5 text-profit" aria-hidden="true" />Entry Zone</span></SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="alert-direction" className="text-xs text-muted-foreground">Direction</Label>
                  <Select value={form.direction} onValueChange={v => setForm(p => ({ ...p, direction: v as PriceAlert["direction"] }))}>
                    <SelectTrigger id="alert-direction" aria-label="Alert direction" className="bg-secondary border-border text-sm"><SelectValue /></SelectTrigger>
                    <SelectContent className="ledger-menu">
                      <SelectItem value="above">Price Above</SelectItem>
                      <SelectItem value="below">Price Below</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div>
                <Label htmlFor="alert-target-price" className="text-xs text-muted-foreground">Target Price (₹) *</Label>
                <Input ref={targetPriceRef} id="alert-target-price" type="number" step="0.01" placeholder="₹0.00" value={form.targetPrice} required aria-required="true" aria-invalid={fieldErrors.targetPrice ? true : undefined} aria-describedby={fieldErrors.targetPrice ? "alert-price-err" : undefined} onChange={e => { setForm(p => ({ ...p, targetPrice: e.target.value })); setFieldErrors(prev => ({ ...prev, targetPrice: undefined })); setFormError(null); }} className="bg-secondary border-border text-sm font-mono" />
                {fieldErrors.targetPrice && <p id="alert-price-err" className="mt-1 text-xs text-loss">{fieldErrors.targetPrice}</p>}
              </div>
              {formError && <p role="alert" className="text-xs text-loss">{formError}</p>}
              <Button onClick={handleAdd} className="w-full">Create Alert</Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      <p className="border-b border-border bg-secondary/30 px-4 py-2 text-[11px] text-muted-foreground">
        Evaluated while this app is open · no background or push notifications. Alerts fire only on quotes received after the alert was created. Symbols outside your portfolio are fetched with your price updates.
      </p>

      <div className="p-4 space-y-3">
        {/* Triggered alerts */}
        {triggeredAlerts.length > 0 && (
          <div className="space-y-2">
            <h3 className="inline-flex items-center gap-1.5 text-xs font-semibold text-warning"><BellRing className="h-3.5 w-3.5" aria-hidden="true" />Triggered</h3>
            {triggeredAlerts.map(a => (
              <div key={a.id} className="ledger-alert-row flex items-center justify-between gap-2 rounded-lg border border-warning/30 bg-warning/10 px-3 py-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <BellRing className="h-4 w-4 shrink-0 text-warning" aria-hidden="true" />
                  <span className="font-mono text-sm font-semibold text-primary">{a.ticker}</span>
                  <span className="text-xs text-muted-foreground">
                    <AlertTypeLabel type={a.type} /> · <span className="ledger-limit">₹{a.targetPrice}</span>
                  </span>
                </div>
                <Button variant="ghost" size="icon" className="h-8 w-8" aria-label={`Dismiss alert for ${a.ticker}`} onClick={() => onDismissAlert(a.id)}>
                  <X className="h-3 w-3" aria-hidden="true" />
                </Button>
              </div>
            ))}
          </div>
        )}

        {/* Active alerts */}
        {activeAlerts.length > 0 ? (
          <div className="space-y-2">
            <h3 className="text-xs font-semibold text-muted-foreground">Active Alerts</h3>
            {activeAlerts.map(a => (
              <div key={a.id} className="ledger-alert-row flex items-center justify-between gap-2 rounded-lg border border-border bg-secondary/40 px-3 py-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-sm font-semibold text-primary">{a.ticker}</span>
                  <Badge variant="outline" className="text-[11px]">
                    <AlertTypeLabel type={a.type} />
                  </Badge>
                  <span className="ledger-limit">
                    {a.direction === "above" ? "≥" : "≤"} ₹{a.targetPrice}
                  </span>
                </div>
                <Button variant="ghost" size="icon" className="h-8 w-8 text-loss hover:text-loss" aria-label={`Delete alert for ${a.ticker}`} onClick={() => onDeleteAlert(a.id)}>
                  <Trash2 className="h-3 w-3" aria-hidden="true" />
                </Button>
              </div>
            ))}
          </div>
        ) : (
          triggeredAlerts.length === 0 && (
            <div className="zf-empty-state">
              <div className="zf-empty-icon" aria-hidden="true"><Bell /></div>
              <h3 className="zf-empty-title">No alerts set</h3>
              <p className="zf-empty-body">
                Create one to track a price level while this app is open.
              </p>
              <Button size="sm" className="zf-empty-action gap-1.5 text-xs" onClick={() => setAddOpen(true)}>
                <Plus className="h-3.5 w-3.5" /> Create your first alert
              </Button>
            </div>
          )
        )}
      </div>
    </div>
  );
};

function AlertTypeLabel({ type }: { type: PriceAlert["type"] }) {
  const config = {
    target_hit: { Icon: Target, label: "Target" },
    sl_hit: { Icon: TriangleAlert, label: "Stop loss" },
    entry_zone: { Icon: CircleDot, label: "Entry" },
  }[type];
  const { Icon } = config;
  return <span className="inline-flex items-center gap-1"><Icon className="h-3 w-3" aria-hidden="true" />{config.label}</span>;
}

export default PriceAlerts;
