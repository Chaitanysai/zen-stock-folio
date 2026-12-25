import ColumnScroller from "@/components/ColumnScroller";
import { useMemo, useRef, useState } from "react";
import { ChevronDown, ChevronRight, Download, Pencil, Search, Trash2, TriangleAlert } from "lucide-react";
import type { PortfolioStock } from "@/data/sampleData";
import { formatInr, formatNative } from "@/lib/portfolio/display";
import { isValidPrice } from "@/lib/portfolio/valuation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { DateField } from "@/components/ui/date-field";
import EditTransactionDialog from "@/components/EditTransactionDialog";
import {
  buildHistory, buildHistoryCsv, filterHistory, HISTORY_FILTERS, HISTORY_STATUS_LABEL, sortHistory,
  type HistoryCurrency, type HistoryFilter, type HistoryLot, type HistoryOutcome, type HistoryPosition,
  type HistorySortKey, type SortDir,
} from "./positionHistory";
import "@/styles/history.css";

export const PAGE_SIZE = 10;
export const RESET_PHRASE = "DELETE ALL HISTORY";

export interface PositionHistoryTableProps {
  /** Live rows in stored order, with current `cmp`. A lot's index identifies its row. */
  stocks: PortfolioStock[];
  /** rowRef → reason, for rows that are listed but not counted in any figure. */
  excluded?: ReadonlyMap<string, string>;
  /** Optional remaining quantities for open rows with linked partial sales. */
  effectiveQuantities?: ReadonlyMap<number, number>;
  usdInr: number | null;
  /** Save an edited lot. Resolves true once the write is acknowledged. */
  onEdit: (ref: string, updated: PortfolioStock) => Promise<boolean>;
  onDelete: (ref: string) => void;
  /** Delete every stored lot. Resolves true once the write is acknowledged. */
  resetBlocked?: boolean;
  onReset: () => Promise<boolean>;
}

interface Filters {
  query: string;
  filter: HistoryFilter;
  outcome: HistoryOutcome;
  source: string;
  from: string;
  to: string;
}

const NO_FILTERS: Filters = { query: "", filter: "all", outcome: "all", source: "all", from: "", to: "" };

const OUTCOMES: { value: HistoryOutcome; label: string }[] = [
  { value: "all", label: "All" },
  { value: "gain", label: "In gain" },
  { value: "loss", label: "In loss" },
];

const SORT_LABEL: Record<HistorySortKey, string> = {
  name: "Position", status: "Status", held: "Held", avgBuy: "Avg buy", price: "CMP",
  invested: "Invested", value: "Market value", realised: "Realised", unrealised: "Unrealised",
  total: "Total P&L", entry: "Entry", exit: "Exit",
};

const tone = (value: number | null) => value === null || value === 0 ? "flat" : value > 0 ? "up" : "down";

/** Signed INR with an explicit sign, so colour is never the only cue. */
const signedInr = (value: number | null): string =>
  value === null ? "—" : `${value > 0 ? "+" : value < 0 ? "−" : ""}${formatInr(value)}`;

const signedNative = (value: number | null, currency: HistoryCurrency): string =>
  value === null ? "—" : `${value > 0 ? "+" : value < 0 ? "−" : ""}${formatNative(value, currency, 2)}`;

/**
 * P&L cell. INR when a rate exists; otherwise a USD figure stays in USD and says
 * so, rather than being dropped or added to rupees.
 */
function PnlValue({ inr, native, currency }: { inr: number | null; native: number | null; currency: HistoryCurrency }) {
  if (inr !== null) return <span data-tone={tone(inr)}>{signedInr(inr)}</span>;
  if (native !== null && currency !== "INR") {
    return (
      <span data-tone={tone(native)} title="No INR rate available, shown in native currency">
        {signedNative(native, currency)}<span className="zf-history-note"> no INR rate</span>
      </span>
    );
  }
  return <span data-tone="flat">—</span>;
}

import { transactionStatusLabel } from "@/lib/portfolio/transactionContract";

const lotStatusLabel = (stock: PortfolioStock) => transactionStatusLabel(stock.status);

function downloadCsv(csv: string) {
  const blob = new Blob([`\uFEFF${csv}`], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `position-history-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

function SortHead({ sortKey, sort, onSort, numeric }: {
  sortKey: HistorySortKey;
  sort: { key: HistorySortKey; dir: SortDir };
  onSort: (key: HistorySortKey) => void;
  numeric?: boolean;
}) {
  const active = sort.key === sortKey;
  return (
    <th
      scope="col"
      className={numeric ? "is-num" : undefined}
      aria-sort={active ? (sort.dir === "asc" ? "ascending" : "descending") : undefined}
    >
      <button type="button" className="zf-history-sort" data-active={active || undefined} onClick={() => onSort(sortKey)}>
        {SORT_LABEL[sortKey]}
        <span aria-hidden="true">{active ? (sort.dir === "asc" ? "↑" : "↓") : "↕"}</span>
      </button>
    </th>
  );
}

function LotActions({ lot, ticker, number, onEdit, onDelete }: {
  lot: HistoryLot;
  ticker: string;
  number: number;
  onEdit: (lot: HistoryLot) => void;
  onDelete: (lot: HistoryLot) => void;
}) {
  return (
    <div className="zf-history-actions">
      <button type="button" className="zf-chip-btn" aria-label={`Edit ${ticker} lot ${number}`} onClick={() => onEdit(lot)}>
        <Pencil aria-hidden="true" /> Edit
      </button>
      <button type="button" className="zf-chip-btn is-danger" aria-label={`Delete ${ticker} lot ${number}`} onClick={() => onDelete(lot)}>
        <Trash2 aria-hidden="true" /> Delete
      </button>
    </div>
  );
}

function LotFacts({ lot, currency }: { lot: HistoryLot; currency: HistoryCurrency }) {
  const { stock } = lot;
  return (
    <>
      <div><dt>Entry</dt><dd>{stock.entryDate || "Unknown"}</dd></div>
      <div><dt>Entry price</dt><dd>{isValidPrice(stock.entryPrice) ? formatNative(stock.entryPrice, currency, 2) : "—"}</dd></div>
      <div><dt>Qty</dt><dd>{Number.isFinite(stock.quantity) ? stock.quantity : "—"}</dd></div>
      <div><dt>Exit</dt><dd>{lot.isOpen ? "—" : stock.exitDate || "Unknown"}</dd></div>
      <div>
        <dt>{lot.isOpen ? "CMP" : "Exit price"}</dt>
        <dd>{formatNative(lot.isOpen ? (isValidPrice(stock.cmp) ? stock.cmp : null) : (isValidPrice(stock.exitPrice) ? stock.exitPrice : null), currency, 2)}</dd>
      </div>
      <div>
        <dt>{lot.isOpen ? "Unrealised" : "Realised"}</dt>
        <dd><PnlValue inr={lot.resultInr} native={lot.resultNative} currency={currency} /></dd>
      </div>
    </>
  );
}

function NotCounted({ reason }: { reason: string }) {
  return <span className="zf-history-badge is-warn" title={reason}>Not counted<span className="zf-sr-only">: {reason}</span></span>;
}

export default function PositionHistoryTable({ stocks, excluded, effectiveQuantities, usdInr, onEdit, onDelete, onReset, resetBlocked }: PositionHistoryTableProps) {
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const [sort, setSort] = useState<{ key: HistorySortKey; dir: SortDir }>({ key: "status", dir: "asc" });
  const [page, setPage] = useState(1);
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(new Set());
  const [editing, setEditing] = useState<{ ref: string; stock: PortfolioStock } | null>(null);
  const [deleting, setDeleting] = useState<{ ref: string; label: string } | null>(null);
  const [resetOpen, setResetOpen] = useState(false);
  const [phrase, setPhrase] = useState("");
  const [resetState, setResetState] = useState<"idle" | "pending" | "failed">("idle");
  const resetBusy = useRef(false);
  const headingId = "zf-history-title";

  const positions = useMemo(() => buildHistory(stocks, usdInr, excluded, effectiveQuantities), [stocks, usdInr, excluded, effectiveQuantities]);
  const sources = useMemo(() => {
    const seen = new Map<string, string>();
    for (const position of positions) seen.set(position.source, position.sourceLabel);
    return [...seen.entries()].sort((a, b) => a[1].localeCompare(b[1]));
  }, [positions]);

  const rangeInverted = filters.from !== "" && filters.to !== "" && filters.from > filters.to;
  const filtered = useMemo(() => sortHistory(filterHistory(positions, {
    query: filters.query,
    filter: filters.filter,
    outcome: filters.outcome,
    source: filters.source,
    from: filters.from || null,
    to: filters.to || null,
  }), sort.key, sort.dir), [positions, filters, sort]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const current = Math.min(page, pageCount);
  const start = (current - 1) * PAGE_SIZE;
  const visible = filtered.slice(start, start + PAGE_SIZE);
  const filteredLots = filtered.reduce((sum, position) => sum + position.lots.length, 0);
  const active = filters.query !== "" || filters.filter !== "all" || filters.outcome !== "all"
    || filters.source !== "all" || filters.from !== "" || filters.to !== "";

  // Any change to what is shown starts again from the first page.
  const update = (patch: Partial<Filters>) => {
    setFilters((prev) => ({ ...prev, ...patch }));
    setPage(1);
  };

  const toggleSort = (key: HistorySortKey) => {
    setSort((prev) => prev.key === key
      ? { key, dir: prev.dir === "asc" ? "desc" : "asc" }
      : { key, dir: key === "name" || key === "status" ? "asc" : "desc" });
    setPage(1);
  };

  const toggleExpanded = (key: string) => setExpanded((prev) => {
    const next = new Set(prev);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    return next;
  });

  const startEdit = (lot: HistoryLot) => setEditing({ ref: lot.ref, stock: stocks[lot.index] });
  const startDelete = (lot: HistoryLot) => setDeleting({
    ref: lot.ref,
    label: `${lot.stock.ticker} lot entered ${lot.stock.entryDate || "on an unknown date"}`,
  });

  const closeReset = (open: boolean) => {
    if (resetBusy.current) return;
    setResetOpen(open);
    if (!open) { setPhrase(""); setResetState("idle"); }
  };

  const confirmReset = async () => {
    if (resetBlocked || phrase !== RESET_PHRASE || resetBusy.current) return;
    resetBusy.current = true;
    setResetState("pending");
    let ok = false;
    try { ok = await onReset(); } catch { ok = false; }
    resetBusy.current = false;
    if (ok) {
      setResetOpen(false);
      setPhrase("");
      setResetState("idle");
      setExpanded(new Set());
      setPage(1);
    } else {
      setResetState("failed");
    }
  };

  const summary = `${positions.length} position${positions.length === 1 ? "" : "s"} · ${stocks.length} lot${stocks.length === 1 ? "" : "s"}`;

  return (
    <section className="zf-card zf-history" aria-labelledby={headingId}>
      <div className="zf-card-head">
        <div>
          <h2 id={headingId} className="zf-card-title">All positions</h2>
          <p className="zf-history-sub">{summary} · open and closed · INR totals, native prices</p>
        </div>
        <div className="zf-history-tools">
          <button type="button" className="zf-chip-btn" onClick={() => downloadCsv(buildHistoryCsv(filtered))} disabled={filtered.length === 0}>
            <Download aria-hidden="true" /> Export CSV{active ? " (filtered)" : ""}
          </button>
          <button type="button" className="zf-chip-btn is-danger" onClick={() => setResetOpen(true)} disabled={resetBlocked || stocks.length === 0}>
            <TriangleAlert aria-hidden="true" /> Delete all history
          </button>
        </div>
      </div>

      <div className="zf-history-filters" role="group" aria-label="Filter position history">
        <div className="zf-history-field is-search">
          <label htmlFor="zf-history-q" className="zf-history-label">Search</label>
          <span className="zf-history-search">
            <Search aria-hidden="true" />
            <input
              id="zf-history-q"
              type="search"
              className="zf-history-input"
              placeholder="Ticker, name, sector"
              value={filters.query}
              onChange={(event) => update({ query: event.target.value })}
            />
          </span>
        </div>
        <div className="zf-history-field">
          <label htmlFor="zf-history-status" className="zf-history-label">Status</label>
          <select id="zf-history-status" className="zf-history-input" value={filters.filter}
            onChange={(event) => update({ filter: event.target.value as HistoryFilter })}>
            {HISTORY_FILTERS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
        </div>
        <div className="zf-history-field">
          <label htmlFor="zf-history-source" className="zf-history-label">Broker / source</label>
          <select id="zf-history-source" className="zf-history-input" value={filters.source}
            onChange={(event) => update({ source: event.target.value })}>
            <option value="all">All sources</option>
            {sources.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </div>
        <DateField className="zf-history-field" label="From" value={filters.from} onChange={(from) => update({ from })} />
        <DateField className="zf-history-field" label="To" value={filters.to} onChange={(to) => update({ to })} />
        <div className="zf-history-field is-outcome">
          <span className="zf-history-label" id="zf-history-outcome">Total P&amp;L</span>
          <div className="zf-seg" role="group" aria-labelledby="zf-history-outcome">
            {OUTCOMES.map((option) => (
              <button key={option.value} type="button" aria-pressed={filters.outcome === option.value}
                onClick={() => update({ outcome: option.value })}>
                {option.label}
              </button>
            ))}
          </div>
        </div>
        {active && <button type="button" className="zf-link-btn zf-history-clear" onClick={() => update(NO_FILTERS)}>Clear filters</button>}
      </div>
      {rangeInverted && <p className="c2-caption zf-history-warn" role="alert">The From date is after the To date, so no lot can match.</p>}
      <p className="c2-caption">
        Date range matches a position when any lot was entered or exited inside it. Status and gain/loss use counted lots only.
      </p>

      <p className="zf-sr-only" aria-live="polite">
        {filtered.length} of {positions.length} positions shown. Sorted by {SORT_LABEL[sort.key]}, {sort.dir === "asc" ? "ascending" : "descending"}.
      </p>

      {positions.length === 0 ? (
        <div className="zf-empty">No positions recorded yet. Add a trade or import a statement; closed lots stay here after they are sold.</div>
      ) : filtered.length === 0 ? (
        <div className="zf-empty" role="status">
          No position matches these filters.{" "}
          <button type="button" className="zf-link-btn" onClick={() => update(NO_FILTERS)}>Clear filters</button>
        </div>
      ) : (
        <>
          <ColumnScroller className="zf-history-scroll" label="Position history table, scrolls sideways when narrow">
            <table className="zf-history-table">
              <caption className="zf-sr-only">Position history, one row per position; expand a row to see its lots.</caption>
              <thead>
                <tr>
                  <th scope="col"><span className="zf-sr-only">Lots</span></th>
                  <SortHead sortKey="name" sort={sort} onSort={toggleSort} />
                  <th scope="col">Source</th>
                  <SortHead sortKey="status" sort={sort} onSort={toggleSort} />
                  <SortHead sortKey="held" sort={sort} onSort={toggleSort} numeric />
                  <th scope="col" className="is-num">Sold</th>
                  <SortHead sortKey="avgBuy" sort={sort} onSort={toggleSort} numeric />
                  <SortHead sortKey="price" sort={sort} onSort={toggleSort} numeric />
                  <SortHead sortKey="invested" sort={sort} onSort={toggleSort} numeric />
                  <SortHead sortKey="value" sort={sort} onSort={toggleSort} numeric />
                  <SortHead sortKey="realised" sort={sort} onSort={toggleSort} numeric />
                  <SortHead sortKey="unrealised" sort={sort} onSort={toggleSort} numeric />
                  <SortHead sortKey="total" sort={sort} onSort={toggleSort} numeric />
                  <SortHead sortKey="entry" sort={sort} onSort={toggleSort} />
                  <SortHead sortKey="exit" sort={sort} onSort={toggleSort} />
                </tr>
              </thead>
              <tbody>
                {visible.map((position) => (
                  <PositionRows key={position.key} position={position} expanded={expanded.has(position.key)}
                    onToggle={() => toggleExpanded(position.key)} onEdit={startEdit} onDelete={startDelete} />
                ))}
              </tbody>
            </table>
          </ColumnScroller>

          <ul className="zf-history-cards" aria-label="Position history cards">
            {visible.map((position) => (
              <PositionCard key={position.key} position={position} expanded={expanded.has(position.key)}
                onToggle={() => toggleExpanded(position.key)} onEdit={startEdit} onDelete={startDelete} />
            ))}
          </ul>

          <nav className="zf-history-foot" aria-label="Position history pages">
            <span>
              Showing {start + 1}–{Math.min(start + PAGE_SIZE, filtered.length)} of {filtered.length}
              {filtered.length !== positions.length ? ` (filtered from ${positions.length})` : ""} · {filteredLots} lot{filteredLots === 1 ? "" : "s"}
            </span>
            <div className="zf-history-pager">
              <button type="button" className="zf-chip-btn" disabled={current <= 1} onClick={() => setPage(current - 1)}>Previous</button>
              <span aria-current="page">Page {current} of {pageCount}</span>
              <button type="button" className="zf-chip-btn" disabled={current >= pageCount} onClick={() => setPage(current + 1)}>Next</button>
            </div>
          </nav>
        </>
      )}

      <EditTransactionDialog
        stock={editing?.stock ?? null}
        open={editing !== null}
        onOpenChange={(open) => { if (!open) setEditing(null); }}
        onSave={(updated) => editing ? onEdit(editing.ref, updated) : Promise.resolve(false)}
      />

      <AlertDialog open={deleting !== null} onOpenChange={(open) => { if (!open) setDeleting(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this lot?</AlertDialogTitle>
            <AlertDialogDescription>
              Removes the {deleting?.label} from your history. This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep lot</AlertDialogCancel>
            <Button variant="destructive" onClick={() => { if (deleting) onDelete(deleting.ref); setDeleting(null); }}>
              Delete lot
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={resetOpen} onOpenChange={closeReset}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete all position history?</AlertDialogTitle>
            <AlertDialogDescription>
              This permanently deletes all {stocks.length} stored lot{stocks.length === 1 ? "" : "s"}, open and closed,
              manual and imported. It cannot be undone. Export a CSV first if you want a copy.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="zf-history-reset">
            <Label htmlFor="zf-history-phrase">
              Type <strong>{RESET_PHRASE}</strong> to confirm
            </Label>
            <Input
              id="zf-history-phrase"
              value={phrase}
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              disabled={resetState === "pending"}
              onChange={(event) => { setPhrase(event.target.value); if (resetState === "failed") setResetState("idle"); }}
            />
            {resetState === "failed" && <p className="zf-history-reset-error" role="alert">History was not deleted. The save was not confirmed; try again.</p>}
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={resetState === "pending"}>Cancel</AlertDialogCancel>
            <Button variant="destructive" disabled={resetBlocked || phrase !== RESET_PHRASE || resetState === "pending"} onClick={() => { void confirmReset(); }}>
              {resetState === "pending" ? "Deleting…" : "Delete all history"}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}

interface RowProps {
  position: HistoryPosition;
  expanded: boolean;
  onToggle: () => void;
  onEdit: (lot: HistoryLot) => void;
  onDelete: (lot: HistoryLot) => void;
}

const detailId = (prefix: string, key: string) => `${prefix}-${key.replace(/[^a-z0-9]/gi, "-")}`;

function StatusBadge({ position }: { position: HistoryPosition }) {
  return <span className="zf-history-badge" data-status={position.status === "review" ? "not-counted" : position.status}>{HISTORY_STATUS_LABEL[position.status]}</span>;
}

function notCountedCount(position: HistoryPosition) {
  return position.lots.length - position.countedLots;
}

function PositionRows({ position, expanded, onToggle, onEdit, onDelete }: RowProps) {
  const id = detailId("zf-history-lots", position.key);
  const ccy = position.currency;
  const skipped = notCountedCount(position);
  return (
    <>
      <tr className="zf-history-row">
        <td>
          <button type="button" className="zf-history-toggle" aria-expanded={expanded} aria-controls={id}
            aria-label={`${expanded ? "Hide" : "Show"} ${position.lots.length} lot${position.lots.length === 1 ? "" : "s"} for ${position.ticker}`}
            onClick={onToggle}>
            {expanded ? <ChevronDown aria-hidden="true" /> : <ChevronRight aria-hidden="true" />}
          </button>
        </td>
        <th scope="row" className="zf-history-key">
          <span className="zf-history-ticker">{position.ticker}</span>
          <span className="zf-history-market">{position.market} · {ccy}</span>
          {skipped > 0 && <span className="zf-history-badge is-warn" title="Expand for excluded lots and reasons">{skipped} not counted</span>}
          <span className="zf-history-name" title={position.name}>{position.name}</span>
        </th>
        <td>{position.sourceLabel}</td>
        <td><StatusBadge position={position} /></td>
        <td className="is-num">{position.heldQty || "—"}</td>
        <td className="is-num">{position.soldQty || "—"}</td>
        <td className="is-num">{formatNative(position.avgBuy, ccy, 2)}</td>
        <td className="is-num">{formatNative(position.price, ccy, 2)}</td>
        <td className="is-num">{formatInr(position.investedInr)}</td>
        <td className="is-num">{formatInr(position.marketValueInr)}</td>
        <td className="is-num"><PnlValue inr={position.realisedInr} native={position.realisedNative} currency={ccy} /></td>
        <td className="is-num"><PnlValue inr={position.unrealisedInr} native={position.unrealisedNative} currency={ccy} /></td>
        <td className="is-num is-total"><PnlValue inr={position.totalInr} native={position.totalNative} currency={ccy} /></td>
        <td className="is-date">{position.firstEntryIso ?? "—"}</td>
        <td className="is-date">{position.lastExitIso ?? "—"}</td>
      </tr>
      {expanded && (
        <tr className="zf-history-detail">
          <td colSpan={15} id={id}>
            <table className="zf-history-lots">
              <caption className="zf-sr-only">Lots for {position.ticker}</caption>
              <thead>
                <tr>
                  <th scope="col">Lot</th>
                  <th scope="col">Entry</th>
                  <th scope="col" className="is-num">Entry price</th>
                  <th scope="col" className="is-num">Qty</th>
                  <th scope="col">Exit</th>
                  <th scope="col" className="is-num">Exit price / CMP</th>
                  <th scope="col" className="is-num">Result</th>
                  <th scope="col"><span className="zf-sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {position.lots.map((lot, i) => {
                  const { stock } = lot;
                  const mark = lot.isOpen ? (isValidPrice(stock.cmp) ? stock.cmp : null) : (isValidPrice(stock.exitPrice) ? stock.exitPrice : null);
                  return (
                    <tr key={lot.ref} data-excluded={lot.counted ? undefined : "true"}>
                      <th scope="row">
                        {i + 1}. {lotStatusLabel(stock)}
                        {lot.exclusion && <> <NotCounted reason={lot.exclusion} /></>}
                      </th>
                      <td className="is-date">{stock.entryDate || "Unknown"}</td>
                      <td className="is-num">{isValidPrice(stock.entryPrice) ? formatNative(stock.entryPrice, ccy, 2) : "—"}</td>
                      <td className="is-num">{Number.isFinite(stock.quantity) ? stock.quantity : "—"}</td>
                      <td className="is-date">{lot.isOpen ? "—" : stock.exitDate || "Unknown"}</td>
                      <td className="is-num">{formatNative(mark, ccy, 2)}</td>
                      <td className="is-num"><PnlValue inr={lot.resultInr} native={lot.resultNative} currency={ccy} /></td>
                      <td><LotActions lot={lot} ticker={position.ticker} number={i + 1} onEdit={onEdit} onDelete={onDelete} /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </td>
        </tr>
      )}
    </>
  );
}

function PositionCard({ position, expanded, onToggle, onEdit, onDelete }: RowProps) {
  const id = detailId("zf-history-card-lots", position.key);
  const ccy = position.currency;
  const skipped = notCountedCount(position);
  return (
    <li className="zf-history-card">
      <div className="zf-history-card-head">
        <div>
          <span className="zf-history-ticker">{position.ticker}</span>{" "}
          <span className="zf-history-market">{position.market} · {ccy} · {position.sourceLabel}</span>
          <span className="zf-history-name">{position.name}</span>
        </div>
        <StatusBadge position={position} />
      </div>
      {skipped > 0 && <span className="zf-history-badge is-warn">{skipped} not counted</span>}
      <dl className="zf-history-facts">
        <div><dt>Total P&amp;L</dt><dd><PnlValue inr={position.totalInr} native={position.totalNative} currency={ccy} /></dd></div>
        <div><dt>Held / sold</dt><dd>{position.heldQty || "—"} / {position.soldQty || "—"}</dd></div>
        <div><dt>Avg buy</dt><dd>{formatNative(position.avgBuy, ccy, 2)}</dd></div>
        <div><dt>CMP</dt><dd>{formatNative(position.price, ccy, 2)}</dd></div>
        <div><dt>Invested</dt><dd>{formatInr(position.investedInr)}</dd></div>
        <div><dt>Market value</dt><dd>{formatInr(position.marketValueInr)}</dd></div>
        <div><dt>Realised</dt><dd><PnlValue inr={position.realisedInr} native={position.realisedNative} currency={ccy} /></dd></div>
        <div><dt>Unrealised</dt><dd><PnlValue inr={position.unrealisedInr} native={position.unrealisedNative} currency={ccy} /></dd></div>
      </dl>
      <button type="button" className="zf-chip-btn zf-history-card-toggle" aria-expanded={expanded} aria-controls={id} onClick={onToggle}>
        {expanded ? <ChevronDown aria-hidden="true" /> : <ChevronRight aria-hidden="true" />}
        {expanded ? "Hide" : "Show"} {position.lots.length} lot{position.lots.length === 1 ? "" : "s"}
      </button>
      {expanded && (
        <ol id={id} className="zf-history-card-lots" aria-label={`Lots for ${position.ticker}`}>
          {position.lots.map((lot, i) => (
            <li key={lot.ref} data-excluded={lot.counted ? undefined : "true"}>
              <p className="zf-history-lot-title">
                {i + 1}. {lotStatusLabel(lot.stock)}
                {lot.exclusion && <> <NotCounted reason={lot.exclusion} /></>}
              </p>
              <dl className="zf-history-facts"><LotFacts lot={lot} currency={ccy} /></dl>
              <LotActions lot={lot} ticker={position.ticker} number={i + 1} onEdit={onEdit} onDelete={onDelete} />
            </li>
          ))}
        </ol>
      )}
    </li>
  );
}
