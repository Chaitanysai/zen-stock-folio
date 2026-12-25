/**
 * P&L chart set for the Charts destination (H-06), restored from the
 * `PortfolioDashboard` lineage (`1c0735e` → `d6c70c6`) and rebuilt on
 * `lib/portfolio/pnlCharts`, which shares the per-lot helpers used by the
 * dashboard totals. Each chart ships an equivalent text table; nothing is
 * plotted that the stored lots and current marks do not support.
 */

import { useMemo, useState, type ReactNode } from "react";
import { Bar, BarChart, CartesianGrid, Cell, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { isCostKnown, isValidPrice, rateFor } from "@/lib/portfolio/valuation";
import { isClosedPosition, isOpenPosition } from "@/lib/portfolio/transactionContract";
import { exclusionReasons, type LotIssue } from "@/lib/portfolio/positions";
import type { PortfolioStock } from "@/data/sampleData";
import {
  outcomeDistribution, realisedByPeriod, sourceBreakdown, unrealisedByHolding,
  type PeriodBucket, type UnrealisedHolding,
} from "@/lib/portfolio/pnlCharts";

const UP = "hsl(var(--profit))";
const DOWN = "hsl(var(--loss))";
const GRID = "hsl(var(--border))";
const TICK = { fill: "hsl(var(--muted-foreground))", fontSize: "var(--type-label)" };

const inr = (value: number) => `₹${Math.round(Math.abs(value)).toLocaleString("en-IN")}`;
const signedInr = (value: number) => `${value > 0 ? "+" : value < 0 ? "−" : ""}${inr(value)}`;
const compact = (value: number) => {
  if (value === 0) return "0";
  const abs = Math.abs(value);
  const text = abs >= 1e7 ? `${(abs / 1e7).toFixed(1)}Cr` : abs >= 1e5 ? `${(abs / 1e5).toFixed(1)}L` : abs >= 1e3 ? `${(abs / 1e3).toFixed(1)}K` : abs.toFixed(0);
  return `${value < 0 ? "−" : ""}${text}`;
};
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const tone = (value: number | null) => (value === null || value === 0 ? undefined : value > 0 ? "up" : "down");

function ChartCard({ id, title, sub, children, foot, actions }: {
  id: string; title: string; sub: string; children: ReactNode; foot?: string; actions?: ReactNode;
}) {
  return (
    <section className="zf-card c2-pchart" aria-labelledby={id}>
      <div className="zf-card-head">
        <div>
          <h2 className="zf-card-title" id={id}>{title}</h2>
          <p className="c2-caption">{sub}</p>
        </div>
        {actions}
      </div>
      <div className="c2-pchart-body">{children}</div>
      {foot && <p className="c2-pchart-foot">{foot}</p>}
    </section>
  );
}

function Empty({ children }: { children: ReactNode }) {
  return <p className="c2-pchart-empty" role="status">{children}</p>;
}

function BarTip({ active, payload }: { active?: boolean; payload?: { payload: { label: string; value: number; lots: number } }[] }) {
  const row = active ? payload?.[0]?.payload : undefined;
  if (!row) return null;
  return (
    <div className="c2-tip">
      <p className="c2-tip-title">{row.label}</p>
      <p className="c2-tip-value" data-tone={tone(row.value)}>{signedInr(row.value)}</p>
      <p className="c2-tip-sub">{plural(row.lots, "lot")}</p>
    </div>
  );
}

function missingInputs(rows: PortfolioStock[], usdInr: number | null) {
  const counts = new Map<string, number>();
  for (const row of rows) {
    const open = isOpenPosition(row);
    const closed = isClosedPosition(row);
    if (!open && !closed) {
      const reason = "lot with invalid status";
      counts.set(reason, (counts.get(reason) ?? 0) + 1);
      continue;
    }
    const missing = [
      !isCostKnown(row) && "a known acquisition cost",
      (open ? !isValidPrice(row.cmp) : !isValidPrice(row.exitPrice)) && (open ? "a market price" : "an exit price"),
      rateFor(row, usdInr) === null && "an exchange rate",
      open && !(row.quantity > 0) && "a positive quantity",
    ].filter(Boolean);
    if (!missing.length) continue;
    const reason = (open ? "open" : "sold") + " lot without " + missing.join(" and ");
    counts.set(reason, (counts.get(reason) ?? 0) + 1);
  }
  return [...counts].map(([reason, count]) =>
    plural(count, reason, reason.replace(" lot ", " lots ")) + " not shown").join(" · ");
}

function RealisedCard({ closed, usdInr }: { closed: PortfolioStock[]; usdInr: number | null }) {
  const [span, setSpan] = useState<"month" | "year">("month");
  const data = useMemo(() => realisedByPeriod(closed, usdInr), [closed, usdInr]);
  const rows: PeriodBucket[] = span === "year" ? data.years : data.months.slice(-12);
  const foot = [
    data.undated ? `${plural(data.undated, "sold lot")} without an exit date` : null,
    missingInputs(closed, usdInr),
  ].filter(Boolean).join(" · ") || undefined;

  return (
    <ChartCard
      id="c2-pnl-realised" title="Realised P&L" sub={`Closed lots by exit ${span} · total ${signedInr(data.total)}`} foot={foot}
      actions={
        <div className="zf-seg c2-pills" role="group" aria-label="Realised chart period">
          {(["month", "year"] as const).map((v) => (
            <button key={v} type="button" aria-pressed={span === v} onClick={() => setSpan(v)}>{v === "month" ? "Monthly" : "Yearly"}</button>
          ))}
        </div>
      }
    >
      {rows.length === 0 ? <Empty>Realised P&amp;L appears once a sold lot has an exit price and date.</Empty> : (
        <>
          <div className="c2-pchart-plot" aria-hidden="true">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={rows} margin={{ top: 8, right: 8, left: 0, bottom: 0 }} barCategoryGap="24%">
                <CartesianGrid vertical={false} stroke={GRID} />
                <XAxis dataKey="label" tick={TICK} tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={8} />
                <YAxis tick={TICK} tickLine={false} axisLine={false} width={48} tickFormatter={compact} />
                <ReferenceLine y={0} stroke="hsl(var(--muted-foreground))" />
                <Tooltip content={<BarTip />} cursor={{ fill: "hsl(var(--foreground) / .05)" }} isAnimationActive={false} />
                <Bar dataKey="value" radius={[4, 4, 4, 4]} maxBarSize={36} isAnimationActive={false}>
                  {rows.map((r) => <Cell key={r.key} fill={r.value >= 0 ? UP : DOWN} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="sr-only"><table>
            <caption>Realised profit and loss by {span}</caption>
            <thead><tr><th scope="col">Period</th><th scope="col">Realised P&amp;L</th><th scope="col">Sold lots</th></tr></thead>
            <tbody>{rows.map((r) => <tr key={r.key}><th scope="row">{r.label}</th><td>{signedInr(r.value)}</td><td>{r.lots}</td></tr>)}</tbody>
          </table></div>
        </>
      )}
    </ChartCard>
  );
}

const VISIBLE_HOLDINGS = 10;

function UnrealisedCard({ active, usdInr }: { active: PortfolioStock[]; usdInr: number | null }) {
  const data = useMemo(() => unrealisedByHolding(active, usdInr), [active, usdInr]);
  const shown: UnrealisedHolding[] = data.holdings.slice(0, VISIBLE_HOLDINGS);
  const labelWidth = Math.min(150, Math.max(64, ...shown.map((h) => h.label.length * 7.5)));
  const foot = [
    data.excluded ? missingInputs(active, usdInr) : null,
    data.holdings.length > VISIBLE_HOLDINGS ? `Largest ${VISIBLE_HOLDINGS} of ${data.holdings.length} holdings shown; the total covers all` : null,
  ].filter(Boolean).join(" · ") || undefined;

  return (
    <ChartCard id="c2-pnl-unrealised" title="Unrealised P&L" sub={`Open lots at the current mark · total ${signedInr(data.total)}`} foot={foot}>
      {shown.length === 0 ? <Empty>Unrealised P&amp;L needs an open lot with a cost and a market price.</Empty> : (
        <>
          <div className="c2-pchart-plot" style={{ height: Math.max(160, shown.length * 30 + 32) }} aria-hidden="true">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={shown} layout="vertical" margin={{ top: 4, right: 12, left: 0, bottom: 0 }} barCategoryGap="26%">
                <CartesianGrid horizontal={false} stroke={GRID} />
                <XAxis type="number" tick={TICK} tickLine={false} axisLine={false} tickFormatter={compact} />
                <YAxis type="category" dataKey="label" width={labelWidth} tick={{ ...TICK, fill: "hsl(var(--foreground))" }} tickLine={false} axisLine={false} />
                <ReferenceLine x={0} stroke="hsl(var(--muted-foreground))" />
                <Tooltip content={<BarTip />} cursor={{ fill: "hsl(var(--foreground) / .05)" }} isAnimationActive={false} />
                <Bar dataKey="value" radius={[4, 4, 4, 4]} maxBarSize={18} isAnimationActive={false}>
                  {shown.map((h) => <Cell key={h.key} fill={h.value >= 0 ? UP : DOWN} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="sr-only"><table>
            <caption>Unrealised profit and loss by holding</caption>
            <thead><tr><th scope="col">Holding</th><th scope="col">Unrealised P&amp;L</th></tr></thead>
            <tbody>{data.holdings.map((h) => <tr key={h.key}><th scope="row">{h.label}</th><td>{signedInr(h.value)}</td></tr>)}</tbody>
          </table></div>
        </>
      )}
    </ChartCard>
  );
}

function CombinedCard({ realised, unrealised, partial }: { realised: number; unrealised: number; partial: string | undefined }) {
  const combined = realised + unrealised;
  const magnitude = Math.abs(realised) + Math.abs(unrealised);
  const width = (part: number) => (magnitude > 0 ? `${(Math.abs(part) / magnitude) * 100}%` : "0%");
  return (
    <ChartCard id="c2-pnl-combined" title="Combined P&L" sub="Realised plus unrealised, each lot counted once" foot={partial}>
      {magnitude === 0 ? <Empty>Combined P&amp;L appears when a lot has a realised or unrealised result.</Empty> : (
        <div className="c2-combined">
          <p className="c2-combined-total" data-tone={tone(combined)}>{signedInr(combined)}</p>
          <div className="c2-combined-bar" role="img" aria-label={`Realised ${signedInr(realised)}, unrealised ${signedInr(unrealised)}, combined ${signedInr(combined)}`}>
            {realised !== 0 && <span data-part="realised" data-tone={tone(realised)} style={{ width: width(realised) }} />}
            {unrealised !== 0 && <span data-part="unrealised" data-tone={tone(unrealised)} style={{ width: width(unrealised) }} />}
          </div>
          <dl className="c2-combined-keys">
            <div><dt><i data-part="realised" aria-hidden="true" />Realised</dt><dd data-tone={tone(realised)}>{signedInr(realised)}</dd></div>
            <div><dt><i data-part="unrealised" aria-hidden="true" />Unrealised</dt><dd data-tone={tone(unrealised)}>{signedInr(unrealised)}</dd></div>
          </dl>
        </div>
      )}
    </ChartCard>
  );
}

function OutcomeCard({ closed, usdInr }: { closed: PortfolioStock[]; usdInr: number | null }) {
  const o = useMemo(() => outcomeDistribution(closed, usdInr), [closed, usdInr]);
  const scored = o.wins + o.losses + o.breakEven;
  const parts = [
    { key: "wins", label: "Winning lots", value: o.wins },
    { key: "losses", label: "Losing lots", value: o.losses },
    { key: "flat", label: "Break-even", value: o.breakEven },
  ];
  const foot = [
    missingInputs(closed, usdInr),
  ].filter(Boolean).join(" · ") || undefined;

  return (
    <ChartCard id="c2-pnl-outcome" title="Profit vs loss" sub={scored ? `${o.wins} of ${scored} scored lots profitable` : "Sold lots by outcome"} foot={foot}>
      {scored === 0 ? <Empty>The split appears after a sold lot has an exit price.</Empty> : (
        <div className="c2-outcome">
          <div className="c2-outcome-bar" role="img" aria-label={parts.map((p) => `${p.label} ${p.value}`).join(", ")}>
            {parts.filter((p) => p.value > 0).map((p) => <span key={p.key} data-part={p.key} style={{ flexGrow: p.value }} />)}
          </div>
          <ul className="c2-outcome-keys">
            {parts.map((p) => <li key={p.key}><i data-part={p.key} aria-hidden="true" />{p.label}<b>{p.value}</b></li>)}
          </ul>
          <dl className="c2-outcome-money">
            <div><dt>Gross profit</dt><dd data-tone={tone(o.grossProfit)}>{signedInr(o.grossProfit)}</dd></div>
            <div><dt>Gross loss</dt><dd data-tone={tone(o.grossLoss)}>{signedInr(o.grossLoss)}</dd></div>
            <div><dt>Net realised</dt><dd data-tone={tone(o.net)}>{signedInr(o.net)}</dd></div>
          </dl>
        </div>
      )}
    </ChartCard>
  );
}

function SourceCard({ rows, usdInr }: { rows: PortfolioStock[]; usdInr: number | null }) {
  const data = useMemo(() => sourceBreakdown(rows, usdInr), [rows, usdInr]);
  const max = data.reduce((m, r) => Math.max(m, r.invested), 0);
  const anyExcluded = data.some((r) => r.excluded > 0);
  return (
    <ChartCard
      id="c2-pnl-source" title="Broker breakdown" sub="Open cost and results by the source each lot was recorded from"
      foot={anyExcluded ? missingInputs(rows, usdInr) : undefined}
    >
      {data.length === 0 ? <Empty>Import a statement or add a trade to compare sources.</Empty> : (
        <ul className="c2-sources">
          {data.map((r, i) => (
            <li key={r.source}>
              <div className="c2-source-head">
                <b><i style={{ background: `hsl(var(--cat-${(i % 8) + 1}))` }} aria-hidden="true" />{r.label}</b>
                <span>{plural(r.lots, "lot")} · {r.openLots} open</span>
              </div>
              <div className="c2-source-bar" aria-hidden="true"><span style={{ width: `${max > 0 ? (r.invested / max) * 100 : 0}%`, background: `hsl(var(--cat-${(i % 8) + 1}))` }} /></div>
              <dl className="c2-source-figures">
                <div><dt>Open cost</dt><dd>{inr(r.invested)}</dd></div>
                <div><dt>Realised</dt><dd data-tone={tone(r.realised)}>{r.realised === null ? "—" : signedInr(r.realised)}</dd></div>
                <div><dt>Unrealised</dt><dd data-tone={tone(r.unrealised)}>{r.unrealised === null ? "—" : signedInr(r.unrealised)}</dd></div>
              </dl>
              {r.excluded > 0 && <p className="c2-source-note">{plural(r.excluded, "lot")} not valued</p>}
            </li>
          ))}
        </ul>
      )}
    </ChartCard>
  );
}

export interface PnlChartsProps {
  review?: LotIssue[];
  /** Counted active lots, `cmp` already carrying the dashboard's mark. */
  active: PortfolioStock[];
  /** Counted closed lots. */
  closed: PortfolioStock[];
  usdInr: number | null;
}

export default function PnlCharts({ active, closed, usdInr, review = [] }: PnlChartsProps) {
  const unrealised = useMemo(() => unrealisedByHolding(active, usdInr), [active, usdInr]);
  const all = useMemo(() => [...active, ...closed], [active, closed]);
  // Undated sales still count toward realised P&L; only the period chart needs a date.
  const outcome = useMemo(() => outcomeDistribution(closed, usdInr), [closed, usdInr]);
  const realisedTotal = outcome.net;
  const left = outcome.unknown + outcome.fxExcluded + unrealised.excluded;
  const omitted = left ? `Partial · ${plural(left, "lot")} without a result left out` : undefined;

  const reasons = [...new Set(review.map(issue => exclusionReasons[issue.kind]))];
  const partial = [omitted, ...reasons].filter(Boolean).join(" · ") || undefined;
  return (
    <div className="c2-pcharts">
      <RealisedCard closed={closed} usdInr={usdInr} />
      <UnrealisedCard active={active} usdInr={usdInr} />
      <CombinedCard realised={realisedTotal} unrealised={unrealised.total} partial={partial} />
      <OutcomeCard closed={closed} usdInr={usdInr} />
      <SourceCard rows={all} usdInr={usdInr} />
    </div>
  );
}
