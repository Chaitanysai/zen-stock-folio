import { ArrowDownRight, ArrowUpRight, Eye, Layers, PieChart, Wallet } from "lucide-react";
import type { AssetMix, DayMovers, ReturnLeaders } from "@/lib/portfolio/summaryTiles";
import type { SectorMeterSegment } from "@/lib/portfolio/sectorMeter";
import { CONCENTRATION_PCT } from "@/lib/portfolio/sectorMeter";

const inr = (v: number) => `₹${Math.round(Math.abs(v)).toLocaleString("en-IN")}`;
const signedInr = (v: number) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${inr(v)}`;
const signedPct = (v: number) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v).toFixed(2)}%`;
const tone = (v: number) => (v > 0 ? "up" : v < 0 ? "down" : undefined);
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export interface SummaryTilesProps {
  leaders: ReturnLeaders;
  movers: DayMovers;
  /** Day-move basis, e.g. "Delayed · as of 15 Jun, 10:50 IST". Empty when none. */
  dayBasis: string;
  mix: AssetMix;
  sectors: SectorMeterSegment[];
  concentrated: boolean;
  navigate: (section: "holdings" | "trades" | "watchlist" | "sector") => void;
}

function Leader({ label, row, kind }: { label: string; row: ReturnLeaders["gainer"]; kind: "up" | "down" }) {
  const Icon = kind === "up" ? ArrowUpRight : ArrowDownRight;
  return (
    <div className="c2-tile-line" data-tone={row ? tone(row.pnl) : undefined}>
      <span className="c2-tile-cap"><Icon size={14} aria-hidden />{label}</span>
      {row ? (
        <span className="c2-tile-val"><b>{row.ticker}</b> <span>{signedPct(row.pct)}</span> <em>{signedInr(row.pnl)}</em></span>
      ) : (
        <span className="c2-tile-none">No holding {kind === "up" ? "in gain" : "in loss"}</span>
      )}
    </div>
  );
}

export default function SummaryTiles({ leaders, movers, dayBasis, mix, sectors, concentrated, navigate }: SummaryTilesProps) {
  const top = sectors.find((s) => !s.isOther) ?? sectors[0];
  const moverRows = movers.rows.slice(0, 5);
  return (
    <section className="c2-tiles" aria-label="Portfolio highlights">
      <article className="zf-card c2-tile" aria-labelledby="c2-tile-leaders">
        <h2 className="c2-tile-title" id="c2-tile-leaders">Top gainer and loser</h2>
        <p className="c2-tile-sub">Return since purchase · open holdings</p>
        <Leader label="Top gainer" row={leaders.gainer} kind="up" />
        <Leader label="Top loser" row={leaders.loser} kind="down" />
        {leaders.unpriced > 0 && <p className="c2-tile-foot">{plural(leaders.unpriced, "holding")} without a price not ranked</p>}
      </article>

      <article className="zf-card c2-tile" aria-labelledby="c2-tile-movers">
        <h2 className="c2-tile-title" id="c2-tile-movers">Day movers</h2>
        <p className="c2-tile-sub">{dayBasis || "No current-session quote"}</p>
        {moverRows.length === 0 ? (
          <p className="c2-tile-none">Day moves appear once a current-session quote is available.</p>
        ) : (
          <ul className="c2-movers">
            {moverRows.map((r) => (
              <li key={r.key} data-tone={tone(r.dayPnl)}>
                <b>{r.ticker}</b>
                <span>{r.dayPct === null ? "—" : signedPct(r.dayPct)}</span>
                <em>{signedInr(r.dayPnl)}</em>
              </li>
            ))}
          </ul>
        )}
        {movers.missing > 0 && <p className="c2-tile-foot">{plural(movers.missing, "holding")} without a current-session quote</p>}
      </article>

      <article className="zf-card c2-tile" aria-labelledby="c2-tile-mix">
        <h2 className="c2-tile-title" id="c2-tile-mix">Asset mix</h2>
        <ul className="c2-mix">
          <li>
            <button type="button" onClick={() => navigate("holdings")}>
              <Wallet size={16} aria-hidden /><span>Equity</span>
              <small>{plural(mix.equityHoldings, "holding")}{mix.equityUnpriced ? ` · ${mix.equityUnpriced} unpriced` : ""}</small>
              <b>{mix.equityValue === null ? "—" : inr(mix.equityValue)}</b>
            </button>
          </li>
          <li>
            <button type="button" onClick={() => navigate("trades")}>
              <Layers size={16} aria-hidden /><span>F&amp;O</span>
              <small>{mix.fnoOpen} open{mix.fnoOpen ? ` · ${mix.fnoPriced} priced` : ""}</small>
              <b data-tone={mix.fnoGross === null ? undefined : tone(mix.fnoGross)}>{mix.fnoGross === null ? "—" : signedInr(mix.fnoGross)}</b>
            </button>
          </li>
          <li>
            <button type="button" onClick={() => navigate("watchlist")}>
              <Eye size={16} aria-hidden /><span>Watchlist</span>
              <small>{plural(mix.watchlist, "symbol")}</small>
              <b>{mix.watchlist}</b>
            </button>
          </li>
        </ul>
        <p className="c2-tile-foot">Equity at the current mark · F&amp;O as open gross</p>
      </article>

      <article className="zf-card c2-tile" aria-labelledby="c2-tile-sector">
        <h2 className="c2-tile-title" id="c2-tile-sector">Sector summary</h2>
        {sectors.length === 0 || !top ? (
          <p className="c2-tile-none">No sector exposure yet.</p>
        ) : (
          <>
            <p className="c2-tile-sub">Top · <b>{top.label}</b> {top.pct.toFixed(1)}% of invested cost</p>
            <div className="c2-sector-meter c2-tile-meter" aria-hidden="true">
              {sectors.map((s) => <span key={s.id} style={{ flexGrow: s.pct, background: s.color }} />)}
            </div>
            <ul className="c2-tile-legend">
              {sectors.map((s) => <li key={s.id}><i style={{ background: s.color }} aria-hidden />{s.label}<b>{s.pct.toFixed(1)}%</b></li>)}
            </ul>
            {concentrated && <p className="c2-tile-warn" role="status">Concentrated: {top.label} is at or above {CONCENTRATION_PCT}%.</p>}
          </>
        )}
        <button type="button" className="zf-card-link c2-tile-link" onClick={() => navigate("sector")}><PieChart size={14} aria-hidden />Sector details</button>
      </article>
    </section>
  );
}
