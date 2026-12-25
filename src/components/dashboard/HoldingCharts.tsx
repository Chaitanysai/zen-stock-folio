import { memo, useState } from "react";
import type { Market } from "@/lib/market-data/types";
import type { Currency } from "@/lib/portfolio/display";
import { CloseBarCard } from "./CloseBarCard";

const VISIBLE = 8;

export interface HoldingChartSpec {
  key: string;
  symbol: string;
  name: string;
  market: Market;
  currency: Currency;
}

export interface HoldingChartsProps {
  holdings: HoldingChartSpec[];
  /** Active holdings that have no supported candle feed (BSE, unknown venue). */
  unsupported?: number;
}

function HoldingChartsGrid({ holdings, unsupported = 0 }: HoldingChartsProps) {
  const [expanded, setExpanded] = useState(false);
  if (holdings.length === 0 && unsupported === 0) return null;

  const shown = expanded ? holdings : holdings.slice(0, VISIBLE);
  return (
    <section className="zf-card c2-chartgrid-wrap" aria-labelledby="c2-chartgrid-title">
      <div className="zf-card-head">
        <div>
          <h2 className="zf-card-title" id="c2-chartgrid-title">Daily closes</h2>
          <p className="c2-caption">
            One bar per trading day for each active holding, with volume below ·{" "}
            <a href="https://www.tradingview.com/" target="_blank" rel="noreferrer">Charts by TradingView</a>
          </p>
        </div>
      </div>
      {unsupported > 0 && (
        <p className="c2-coverage" role="status">
          {unsupported} active holding{unsupported === 1 ? "" : "s"} on an exchange without a chart feed {unsupported === 1 ? "is" : "are"} not charted.
        </p>
      )}
      <div className="c2-chartgrid">
        {shown.map((holding, index) => (
          <CloseBarCard
            key={holding.key}
            symbol={holding.symbol}
            name={holding.name}
            market={holding.market}
            currency={holding.currency}
            lazy={index >= VISIBLE}
          />
        ))}
      </div>
      {holdings.length > VISIBLE && (
        <button type="button" className="c2-more" aria-expanded={expanded} onClick={() => setExpanded((value) => !value)}>
          {expanded ? "Show fewer" : `Show all ${holdings.length} charts`}
        </button>
      )}
    </section>
  );
}

/** Memoised so unrelated dashboard renders leave the chart canvases alone. */
export const HoldingCharts = memo(HoldingChartsGrid);
