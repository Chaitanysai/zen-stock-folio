/**
 * FnOTable.tsx
 * F&O Portfolio Journal — tracks stock futures and options positions.
 *
 * P&L = (ltp - entry) × lots × lotSize  (FUT/CE)
 *       (entry - ltp) × lots × lotSize  (PE)
 */

import { useState, useEffect, useCallback, useRef } from "react";
import "@/styles/fno.css";
import { useMarketStatus } from "@/hooks/useMarketStatus";
import { apiFetch } from "@/lib/api";
import { DataPanel, FilterToolbar } from "@/components/dashboard/ui";
import {
  Activity, Plus, RefreshCw, CheckCircle2, XCircle, Clock,
  AlertCircle, Trash2, Edit2,
} from "lucide-react";
import {
  FnOTrade, FnOInstrumentType, FnOStatus,
  calcFnOPnL, calcFnOInvested,
  fmtExpiry, getLotSize, LOT_SIZES,
} from "@/data/sampleData";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter,
  DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";

interface Props {
  trades: FnOTrade[];
  onUpdate: (trades: FnOTrade[]) => void;
}

interface LivePrice {
  ltp: number;
  change?: number;
  iv?: number;
  delta?: number;
}

// Scoped to F&O. Portalled surfaces use the equivalent global shadcn tokens as
// fallbacks because they render outside the .zf token scope.


function fmt(n: number) {
  const abs = Math.abs(n);
  if (abs >= 100000) return `₹${(n / 100000).toFixed(2)}L`;
  if (abs >= 1000) return `₹${(n / 1000).toFixed(1)}K`;
  return `₹${n.toFixed(0)}`;
}
function fmtP(n: number) { return n.toFixed(2); }
function sign(n: number) { return n >= 0 ? "+" : "−"; }
function uid() { return "fno-" + Date.now() + "-" + Math.random().toString(36).slice(2, 7); }

interface ModalProps {
  initial?: FnOTrade | null;
  onSave: (t: FnOTrade) => void;
  onClose: () => void;
}

function FnOModal({ initial, onSave, onClose }: ModalProps) {
  const isEdit = !!initial;
  const [form, setForm] = useState({
    symbol: initial?.symbol ?? "",
    instrumentType: initial?.instrumentType ?? "FUT" as FnOInstrumentType,
    strike: initial?.strike?.toString() ?? "",
    expiry: initial?.expiry ?? "",
    lots: initial?.lots?.toString() ?? "1",
    lotSize: initial?.lotSize?.toString() ?? "",
    entryPrice: initial?.entryPrice?.toString() ?? "",
    exitPrice: initial?.exitPrice?.toString() ?? "",
    entryDate: initial?.entryDate ?? new Date().toLocaleDateString("en-IN", { day: "2-digit", month: "2-digit", year: "numeric" }).split("/").reverse().join("-"),
    exitDate: initial?.exitDate ?? "",
    status: initial?.status ?? "Open" as FnOStatus,
    notes: initial?.notes ?? "",
  });

  const handleSymbol = (val: string) => {
    const up = val.toUpperCase();
    const ls = getLotSize(up);
    setForm(p => ({ ...p, symbol: up, lotSize: ls.toString() }));
  };
  const f = (k: string, v: string) => setForm(p => ({ ...p, [k]: v }));

  const lots = parseFloat(form.lots) || 0;
  const lotSize = parseFloat(form.lotSize) || 0;
  const entryP = parseFloat(form.entryPrice) || 0;
  const exitP = parseFloat(form.exitPrice) || 0;
  const premium = entryP * lots * lotSize;
  const estPnl = exitP > 0
    ? (form.instrumentType === "PE"
      ? (entryP - exitP) * lots * lotSize
      : (exitP - entryP) * lots * lotSize)
    : 0;

  const valid = form.symbol && form.expiry && form.lots && form.lotSize && form.entryPrice &&
    (form.instrumentType === "FUT" || form.strike);

  const handleSave = () => {
    if (!valid) return;
    const t: FnOTrade = {
      id: initial?.id ?? uid(),
      symbol: form.symbol,
      instrumentType: form.instrumentType,
      strike: form.strike ? parseFloat(form.strike) : undefined,
      expiry: form.expiry,
      lotSize: parseFloat(form.lotSize),
      lots: parseFloat(form.lots),
      entryPrice: parseFloat(form.entryPrice),
      exitPrice: form.exitPrice ? parseFloat(form.exitPrice) : undefined,
      entryDate: form.entryDate,
      exitDate: form.exitDate || undefined,
      status: form.status,
      notes: form.notes || undefined,
    };
    onSave(t);
  };

  return (
    <Dialog open onOpenChange={open => { if (!open) onClose(); }}>
      <DialogContent className="ledger-feature ledger-derivative fno-modal">
        <DialogHeader className="fno-modal-head">
          <DialogTitle className="fno-modal-title">{isEdit ? "Edit F&O Trade" : "Add F&O Trade"}</DialogTitle>
          <DialogDescription className="fno-modal-description">
            {isEdit ? "Update the details of this F&O position." : "Record a futures or options position and its trade details."}
          </DialogDescription>
        </DialogHeader>
        <div className="fno-modal-body">
          <div className="fno-field">
            <span className="fno-label" id="fno-instrument-label">Instrument Type<span>*</span></span>
            <div className="fno-seg" role="group" aria-labelledby="fno-instrument-label">
              {(["FUT", "CE", "PE"] as FnOInstrumentType[]).map(t => (
                <button key={t} type="button" aria-pressed={form.instrumentType === t}
                  className={`fno-seg-btn ${t} ${form.instrumentType === t ? "on" : ""}`}
                  onClick={() => f("instrumentType", t)}>
                  {t === "FUT" ? "Futures" : t === "CE" ? "Call (CE)" : "Put (PE)"}
                </button>
              ))}
            </div>
          </div>

          <div className="fno-field-row">
            <div className="fno-field">
              <label className="fno-label" htmlFor="fno-symbol">Symbol<span>*</span></label>
              <input id="fno-symbol" className="fno-input" placeholder="RELIANCE" value={form.symbol}
                onChange={e => handleSymbol(e.target.value)} style={{ textTransform: "uppercase" }} />
            </div>
            <div className="fno-field">
              <label className="fno-label" htmlFor="fno-expiry">Expiry Date<span>*</span></label>
              <input id="fno-expiry" className="fno-input" placeholder="27-03-2025" value={form.expiry}
                onChange={e => f("expiry", e.target.value)} aria-describedby="fno-expiry-hint" />
              <span className="fno-hint" id="fno-expiry-hint">DD-MM-YYYY</span>
            </div>
          </div>

          {form.instrumentType !== "FUT" && (
            <div className="fno-field">
              <label className="fno-label" htmlFor="fno-strike">Strike Price<span>*</span></label>
              <input id="fno-strike" className="fno-input" placeholder="e.g. 2500" type="number" value={form.strike}
                onChange={e => f("strike", e.target.value)} />
            </div>
          )}

          <div className="fno-field-row">
            <div className="fno-field">
              <label className="fno-label" htmlFor="fno-lots">Lots<span>*</span></label>
              <input id="fno-lots" className="fno-input" placeholder="1" type="number" min="1" value={form.lots}
                onChange={e => f("lots", e.target.value)} />
            </div>
            <div className="fno-field">
              <label className="fno-label" htmlFor="fno-lot-size">Lot Size<span>*</span></label>
              <input id="fno-lot-size" className="fno-input" placeholder="250" type="number" value={form.lotSize}
                onChange={e => f("lotSize", e.target.value)} />
            </div>
          </div>

          {form.symbol && LOT_SIZES[form.symbol] && (
            <div className="fno-lot-hint">
              NSE lot size for {form.symbol} = <strong>{LOT_SIZES[form.symbol]}</strong> units
            </div>
          )}

          <div className="fno-field-row">
            <div className="fno-field">
              <label className="fno-label" htmlFor="fno-entry-price">{form.instrumentType === "FUT" ? "Entry Price (₹)" : "Entry Premium (₹)"}<span>*</span></label>
              <input id="fno-entry-price" className="fno-input" placeholder="0.00" type="number" step="0.05" value={form.entryPrice}
                onChange={e => f("entryPrice", e.target.value)} />
            </div>
            <div className="fno-field">
              <label className="fno-label" htmlFor="fno-entry-date">Entry Date</label>
              <input id="fno-entry-date" className="fno-input" type="date" value={form.entryDate?.split("-").reverse().join("-")}
                onChange={e => f("entryDate", e.target.value.split("-").reverse().join("-"))} />
            </div>
          </div>

          <div className="fno-field-row">
            <div className="fno-field">
              <label className="fno-label" htmlFor="fno-exit-price">{form.instrumentType === "FUT" ? "Exit Price (₹)" : "Exit Premium (₹)"}</label>
              <input id="fno-exit-price" className="fno-input" placeholder="Leave blank if still open" type="number" step="0.05" value={form.exitPrice}
                onChange={e => f("exitPrice", e.target.value)} />
            </div>
            <div className="fno-field">
              <label className="fno-label" htmlFor="fno-exit-date">Exit Date</label>
              <input id="fno-exit-date" className="fno-input" type="date" value={form.exitDate?.split("-").reverse().join("-")}
                onChange={e => f("exitDate", e.target.value ? e.target.value.split("-").reverse().join("-") : "")} />
            </div>
          </div>

          <div className="fno-field">
            <label className="fno-label" htmlFor="fno-status">Status</label>
            <select id="fno-status" className="fno-select" value={form.status} onChange={e => f("status", e.target.value)}>
              <option value="Open">Open</option>
              <option value="Closed Profit">Closed — Profit</option>
              <option value="Closed Loss">Closed — Loss</option>
              <option value="Expired">Expired (worthless)</option>
            </select>
          </div>

          <div className="fno-field">
            <label className="fno-label" htmlFor="fno-notes">Notes / Trade Reason</label>
            <input id="fno-notes" className="fno-input" placeholder="e.g. Positional long on breakout" value={form.notes}
              onChange={e => f("notes", e.target.value)} />
          </div>

          {entryP > 0 && lots > 0 && lotSize > 0 && (
            <div className="fno-preview">
              <div className="fno-preview-item">
                <div className="fno-preview-lbl">Total Units</div>
                <div className="fno-preview-val">{(lots * lotSize).toLocaleString("en-IN")}</div>
              </div>
              <div className="fno-preview-item">
                <div className="fno-preview-lbl">{form.instrumentType === "FUT" ? "Margin ~15%" : "Premium Paid"}</div>
                <div className="fno-preview-val">{fmt(premium * (form.instrumentType === "FUT" ? 0.15 : 1))}</div>
              </div>
              {exitP > 0 && (
                <div className="fno-preview-item">
                  <div className="fno-preview-lbl">Estimated P&L</div>
                  <div className={`fno-preview-val ${estPnl >= 0 ? "pos" : "neg"}`}>
                    {estPnl >= 0 ? "+" : "−"}{fmt(Math.abs(estPnl))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
        <DialogFooter className="fno-modal-footer">
          <button type="button" className="fno-btn-ghost" onClick={onClose}>Cancel</button>
          <button type="button" className="fno-btn-primary" onClick={handleSave} disabled={!valid}>
            {isEdit ? "Save Changes" : "Add Trade"}
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function StatusBadge({ status }: { status: FnOStatus }) {
  const cfg = {
    "Open": { cls: "fno-status-open", icon: <Clock size={11} />, label: "Open" },
    "Closed Profit": { cls: "fno-status-profit", icon: <CheckCircle2 size={11} />, label: "Profit" },
    "Closed Loss": { cls: "fno-status-loss", icon: <XCircle size={11} />, label: "Loss" },
    "Expired": { cls: "fno-status-exp", icon: <AlertCircle size={11} />, label: "Expired" },
  }[status];
  return <span className={`fno-status ${cfg.cls}`}>{cfg.icon}{cfg.label}</span>;
}

export default function FnOTable({ trades, onUpdate }: Props) {
  const market = useMarketStatus();
  const [filter, setFilter] = useState<"ALL" | FnOInstrumentType | "Open" | "Closed">("ALL");
  const [showModal, setShowModal] = useState(false);
  const [editTrade, setEditTrade] = useState<FnOTrade | null>(null);
  const deleteOrigin = useRef<HTMLButtonElement | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<FnOTrade | null>(null);
  const [expandedTrade, setExpandedTrade] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [ltpMap, setLtpMap] = useState<Record<string, number>>({});
  const [ltpSource, setLtpSource] = useState<string>("");

  const fetchLivePrices = useCallback(async () => {
    const openTrades = trades.filter(t => t.status === "Open");
    if (openTrades.length === 0) return;
    setRefreshing(true);
    try {
      const payload = openTrades.map(t => ({
        id: t.id,
        symbol: t.symbol,
        instrumentType: t.instrumentType,
        strike: t.strike,
        expiry: t.expiry,
        lotSize: t.lotSize,
        lots: t.lots,
      }));
      const res = await apiFetch("/api/fno-prices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ trades: payload }),
      });
      if (!res.ok) return;
      const data = await res.json();
      if (data.ltpMap) {
        const newMap: Record<string, number> = {};
        for (const [id, priceObj] of Object.entries(data.ltpMap as Record<string, LivePrice>)) {
          if (priceObj?.ltp > 0) newMap[id] = priceObj.ltp;
        }
        setLtpMap(newMap);
        setLtpSource(data.source ?? "");
        onUpdate(trades.map(t => {
          const p = (data.ltpMap as Record<string, LivePrice>)[t.id];
          if (t.status === "Open" && p?.ltp > 0) {
            return {
              ...t,
              ltp: p.ltp,
              dayChange: p.change ?? t.dayChange,
              iv: p.iv ?? t.iv,
              delta: p.delta ?? t.delta,
            };
          }
          return t;
        }));
      }
    } catch { /* silently fail */ }
    finally { setRefreshing(false); }
  }, [onUpdate, trades]);

  useEffect(() => {
    fetchLivePrices();
    const id = setInterval(fetchLivePrices, market.isOpen ? 60_000 : 5 * 60_000);
    return () => clearInterval(id);
  }, [fetchLivePrices, market.isOpen]);

  const addTrade = (t: FnOTrade) => {
    onUpdate([...trades, t]);
    setShowModal(false);
  };
  const saveTrade = (t: FnOTrade) => {
    onUpdate(trades.map(x => x.id === t.id ? t : x));
    setEditTrade(null);
  };
  const deleteTrade = (id: string) => {
    onUpdate(trades.filter(t => t.id !== id));
  };

  const filtered = trades.filter(t => {
    if (filter === "ALL") return true;
    if (filter === "Open") return t.status === "Open";
    if (filter === "Closed") return t.status !== "Open";
    return t.instrumentType === filter;
  });

  const open = trades.filter(t => t.status === "Open");
  const closed = trades.filter(t => t.status !== "Open");
  const openPnl = open.reduce((s, t) => s + calcFnOPnL(t), 0);
  const closePnl = closed.reduce((s, t) => s + calcFnOPnL(t), 0);
  const totalPremium = open.reduce((s, t) => s + calcFnOInvested(t), 0);
  const winCount = closed.filter(t => calcFnOPnL(t) > 0).length;
  const winRate = closed.length > 0 ? winCount / closed.length * 100 : 0;

  return (
    <>

      <DataPanel className="fno-wrap" aria-label="F&O positions">
        <div className="fno-toolbar">
          <div className="fno-toolbar-left">
            <div>
              <div className="fno-title">F&O Positions</div>
              <div className="fno-sub-text">{open.length} open · {closed.length} closed · All values in ₹ INR</div>
            </div>
          </div>
          <div className="fno-toolbar-right">
            <button type="button" className="fno-refresh-btn" onClick={fetchLivePrices} disabled={refreshing}
              title={ltpSource ? "Last source: " + ltpSource + ". Fetches live option premiums via Upstox NFO keys, futures via Upstox/Yahoo." : "Fetches live option premiums (CE/PE) via Upstox and futures prices via Upstox/Yahoo."}>
              <RefreshCw size={13} className={refreshing ? "fno-spinning" : ""} />
              {refreshing ? "Updating…" : ltpSource ? "Live ✓" : "Refresh LTP"}
            </button>
            <button type="button" className="fno-add-btn" onClick={() => setShowModal(true)}>
              <Plus size={14} /> Add Trade
            </button>
          </div>
        </div>

        <div className="fno-summary">
          <div className="fno-sum-card">
            <div className="fno-sum-lbl">Open Positions</div>
            <div className="fno-sum-val">{open.length}</div>
            <div className="fno-sum-sub">Premium deployed: {fmt(totalPremium)}</div>
          </div>
          <div className={`fno-sum-card ${openPnl >= 0 ? "green" : "red"}`}>
            <div className="fno-sum-lbl">Unrealised P&L</div>
            <div className="fno-sum-val">{sign(openPnl)}{fmt(Math.abs(openPnl))}</div>
            <div className="fno-sum-sub">{open.length} open positions</div>
          </div>
          <div className={`fno-sum-card ${closePnl >= 0 ? "green" : "red"}`}>
            <div className="fno-sum-lbl">Realised P&L</div>
            <div className="fno-sum-val">{sign(closePnl)}{fmt(Math.abs(closePnl))}</div>
            <div className="fno-sum-sub">{closed.length} closed trades</div>
          </div>
          <div className={`fno-sum-card ${winRate < 50 ? "amber" : ""}`}>
            <div className="fno-sum-lbl">F&O Win Rate</div>
            <div className="fno-sum-val">{winRate.toFixed(0)}%</div>
            <div className="fno-sum-sub">{winCount}/{closed.length} profitable</div>
          </div>
        </div>

        <FilterToolbar className="fno-filter-row" label="Filter F&O trades">
          {(["ALL", "Open", "Closed", "FUT", "CE", "PE"] as const).map(f => (
            <button key={f} type="button" aria-pressed={filter === f}
              className={`fno-chip ${f !== "ALL" && f !== "Open" && f !== "Closed" ? f.toLowerCase() : ""} ${filter === f ? "on" : ""}`}
              onClick={() => setFilter(f)}>
              {f === "ALL" ? "All" : f === "FUT" ? "Futures" : f === "CE" ? "Call Options" : f === "PE" ? "Put Options" : f}
              {f === "Open" && <span className="fno-count">{open.length}</span>}
              {f === "Closed" && <span className="fno-count">{closed.length}</span>}
            </button>
          ))}
        </FilterToolbar>

        <div className="fno-table-wrap">
          {filtered.length === 0 ? (
            <div className="fno-empty">
              <div className="fno-empty-icon" aria-hidden="true"><Activity size={20} /></div>
              <div className="fno-empty-title">No F&O trades found</div>
              <div className="fno-empty-sub">
                {filter === "ALL"
                  ? "Add your first F&O trade using the button above. Supports futures and options on NSE stocks."
                  : `No ${filter} trades. Try a different filter or add a new trade.`}
              </div>
              <button type="button" className="fno-add-btn" onClick={() => setShowModal(true)}>
                <Plus size={14} /> Add your first F&O trade
              </button>
            </div>
          ) : (
            <table className="fno-table">
              <thead>
                <tr>
                  <th className="fno-pin">Instrument</th>
                  <th className="c">Type</th>
                  <th className="r">Strike</th>
                  <th>Expiry</th>
                  <th className="r">Lots × Size</th>
                  <th className="r">Entry (₹)</th>
                  <th className="r">LTP (₹)</th>
                  <th className="r">P&L (₹)</th>
                  <th className="c">Status</th>
                  <th><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(t => {
                  const ltp = t.ltp ?? t.exitPrice ?? t.entryPrice;
                  const pnl = calcFnOPnL(t);
                  const pnlPct = t.entryPrice > 0 ? pnl / (t.entryPrice * t.lots * t.lotSize) * 100 : 0;
                  const pos = pnl >= 0;
                  const hasLive = market.isOpen && t.status === "Open" && !!ltpMap[t.id];

                  return (
                    <tr key={t.id}>
                      <td className="fno-pin">
                        <div className="fno-symbol">{t.symbol}</div>
                        {t.notes && <div className="fno-expiry" style={{ maxWidth: 160, overflow: "hidden", textOverflow: "ellipsis" }}>{t.notes}</div>}
                      </td>
                      <td className="c"><span className={`fno-badge fno-badge-${t.instrumentType}`}>{t.instrumentType}</span></td>
                      <td className="r"><span className="fno-price">{t.strike ? `₹${t.strike.toLocaleString("en-IN")}` : "—"}</span></td>
                      <td><span className="fno-expiry fno-expiry-date">{fmtExpiry(t.expiry)}</span></td>
                      <td className="r">
                        <span className="fno-price">{t.lots} × {t.lotSize.toLocaleString("en-IN")}</span>
                        <div className="fno-cell-sub">{(t.lots * t.lotSize).toLocaleString("en-IN")} units</div>
                      </td>
                      <td className="r">
                        <span className="fno-price">₹{fmtP(t.entryPrice)}</span>
                        <div className="fno-cell-sub">{fmt(t.entryPrice * t.lots * t.lotSize)}</div>
                      </td>
                      <td className="r">
                        <span className={`fno-ltp ${hasLive ? "live" : ""}`}>
                          {hasLive && <span className="fno-live-dot" />}
                          ₹{fmtP(ltp)}
                        </span>
                        {t.iv && <div className="fno-cell-sub">IV {t.iv.toFixed(1)}% {t.delta ? `· Δ ${t.delta.toFixed(2)}` : ""}</div>}
                      </td>
                      <td className="r">
                        <div className={`fno-pnl ${pos ? "pos" : "neg"}`}>{sign(pnl)}{fmt(Math.abs(pnl))}</div>
                        <div className={`fno-pnl-sub ${pos ? "pos" : "neg"}`}>{sign(pnlPct)}{Math.abs(pnlPct).toFixed(1)}%</div>
                      </td>
                      <td className="c"><StatusBadge status={t.status} /></td>
                      <td>
                        <div className="fno-actions">
                          <button type="button" className="fno-act-btn fno-edit-btn" aria-label={`Edit ${t.symbol} trade`} title={`Edit ${t.symbol} trade`} onClick={() => setEditTrade(t)}>
                            <Edit2 size={12} />
                          </button>
                          <button type="button" className="fno-act-btn" aria-label={`Delete ${t.symbol} trade`} title={`Delete ${t.symbol} trade`} onClick={event => { deleteOrigin.current = event.currentTarget; setDeleteTarget(t); }}>
                            <Trash2 size={12} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
          {filtered.length > 0 && (
            <div className="fno-mobile-list" role="group" aria-label="F&amp;O position cards">
              {filtered.map((t) => {
                const ltp = t.ltp ?? t.exitPrice ?? t.entryPrice;
                const pnl = calcFnOPnL(t);
                const pnlPct = t.entryPrice > 0 ? pnl / (t.entryPrice * t.lots * t.lotSize) * 100 : 0;
                const pos = pnl >= 0;
                const hasLive = market.isOpen && t.status === "Open" && !!ltpMap[t.id];
                const isExpanded = expandedTrade === t.id;
                const detailId = `fno-mobile-detail-${t.id.replace(/[^a-z0-9]/gi, "-")}`;
                return (
                  <article className="fno-mobile-card" key={t.id}>
                    <div className="fno-mobile-card-top">
                      <div className="fno-mobile-symbol-wrap">
                        <strong className="fno-symbol" title={t.symbol}>{t.symbol}</strong>
                        <span className={`fno-badge fno-badge-${t.instrumentType}`}>{t.instrumentType}</span>
                        <StatusBadge status={t.status} />
                      </div>
                      <div className={`fno-pnl ${pos ? "pos" : "neg"}`}>{sign(pnl)}{fmt(Math.abs(pnl))}</div>
                    </div>
                    <dl className="fno-mobile-metrics">
                      <div><dt>Expiry</dt><dd>{fmtExpiry(t.expiry)}</dd></div>
                      <div><dt>Strike</dt><dd>{t.strike ? `₹${t.strike.toLocaleString("en-IN")}` : "—"}</dd></div>
                      <div><dt>Lots × size</dt><dd>{t.lots} × {t.lotSize.toLocaleString("en-IN")}</dd></div>
                      <div><dt>Entry</dt><dd>₹{fmtP(t.entryPrice)}</dd></div>
                      <div><dt>LTP</dt><dd className={hasLive ? "fno-ltp live" : "fno-ltp"}>₹{fmtP(ltp)}</dd></div>
                      <div><dt>P&amp;L</dt><dd className={`fno-pnl-sub ${pos ? "pos" : "neg"}`}>{sign(pnlPct)}{Math.abs(pnlPct).toFixed(1)}%</dd></div>
                    </dl>
                    <button type="button" className="fno-mobile-details-toggle" aria-expanded={isExpanded} aria-controls={detailId}
                      onClick={() => setExpandedTrade(isExpanded ? null : t.id)}>
                      {isExpanded ? "Hide trade details" : "Show trade details"}
                    </button>
                    {isExpanded && (
                      <div id={detailId} className="fno-mobile-details">
                        <div><span>Units</span><strong>{(t.lots * t.lotSize).toLocaleString("en-IN")}</strong></div>
                        <div><span>Entry value</span><strong>{fmt(t.entryPrice * t.lots * t.lotSize)}</strong></div>
                        <div><span>Position</span><strong>{t.instrumentType} · {t.status}</strong></div>
                        {!!t.iv && <div><span>IV / Delta</span><strong>{t.iv.toFixed(1)}%{t.delta ? ` · ${t.delta.toFixed(2)}` : ""}</strong></div>}
                        {t.notes && <p className="fno-mobile-note">{t.notes}</p>}
                        <div className="fno-mobile-actions">
                          <button type="button" className="fno-act-btn fno-edit-btn" aria-label={`Edit ${t.symbol} trade`} onClick={() => setEditTrade(t)}><Edit2 size={14} /> Edit</button>
                          <button type="button" className="fno-act-btn" aria-label={`Delete ${t.symbol} trade`} onClick={event => { deleteOrigin.current = event.currentTarget; setDeleteTarget(t); }}><Trash2 size={14} /> Delete</button>
                        </div>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </DataPanel>

      {showModal && <FnOModal onSave={addTrade} onClose={() => setShowModal(false)} />}
      {editTrade && <FnOModal initial={editTrade} onSave={saveTrade} onClose={() => setEditTrade(null)} />}

      <AlertDialog open={!!deleteTarget} onOpenChange={openState => { if (!openState) setDeleteTarget(null); }}>
        <AlertDialogContent className="ledger-confirm fno-alert" onCloseAutoFocus={event => {
          if (deleteOrigin.current?.isConnected) {
            event.preventDefault();
            deleteOrigin.current.focus();
          }
        }}>
          <AlertDialogHeader>
            <AlertDialogTitle className="fno-alert-title">Delete F&amp;O trade?</AlertDialogTitle>
            <AlertDialogDescription className="fno-alert-description">
              Delete the {deleteTarget?.symbol} {deleteTarget?.instrumentType} position? This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="fno-alert-footer">
            <AlertDialogCancel className="fno-btn-ghost">Cancel</AlertDialogCancel>
            <AlertDialogAction className="fno-btn-primary fno-btn-danger" onClick={() => { if (deleteTarget) deleteTrade(deleteTarget.id); }}>
              Delete trade
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
