import {
  PortfolioStock,
  getTradeAnalytics,
} from "@/data/sampleData";
import {
  TrendingUp, TrendingDown, Target, Trophy,
  Skull, Clock, Zap, BarChart2,
} from "lucide-react";

interface TradeAnalyticsProps {
  stocks: PortfolioStock[];
}

const TradeAnalytics = ({ stocks }: TradeAnalyticsProps) => {
  const analytics = getTradeAnalytics(stocks);

  const metrics = [
    {
      label: "Win Rate",
      value: `${analytics.winRate.toFixed(1)}%`,
      srNote: analytics.winRate >= 50 ? "at or above 50% target" : "below 50% target",
      icon: Target,
      color: analytics.winRate >= 50 ? "text-profit" : "text-loss",
      bg: analytics.winRate >= 50 ? "bg-profit/10" : "bg-loss/10",
      note: `${analytics.closedTrades} closed trades`,
    },
    {
      label: "Avg Profit / Trade",
      value: `${analytics.avgProfit > 0 ? "+" : ""}₹${analytics.avgProfit.toLocaleString("en-IN", { maximumFractionDigits: 0 })}`,
      srNote: "average gain",
      icon: TrendingUp,
      color: "text-profit",
      bg: "bg-profit/10",
      note: "per winning trade",
    },
    {
      label: "Avg Loss / Trade",
      value: `${analytics.avgLoss > 0 ? "−" : ""}₹${analytics.avgLoss.toLocaleString("en-IN", { maximumFractionDigits: 0 })}`,
      srNote: "average loss",
      icon: TrendingDown,
      color: "text-loss",
      bg: "bg-loss/10",
      note: "per losing trade",
    },
    {
      label: "Risk / Reward",
      value: analytics.riskRewardRatio > 0 ? `1:${analytics.riskRewardRatio.toFixed(1)}` : "N/A",
      srNote: analytics.riskRewardRatio >= 2 ? "favorable" : analytics.riskRewardRatio >= 1 ? "moderate" : "unfavorable",
      icon: Zap,
      color:
        analytics.riskRewardRatio >= 2
          ? "text-profit"
          : analytics.riskRewardRatio >= 1
          ? "text-warning"
          : "text-loss",
      bg: "bg-primary/10",
      note: "reward to risk",
    },
    {
      label: "Largest Win",
      value: `${analytics.largestWin > 0 ? "+" : ""}₹${analytics.largestWin.toLocaleString("en-IN", { maximumFractionDigits: 0 })}`,
      srNote: "best trade gain",
      icon: Trophy,
      color: "text-profit",
      bg: "bg-profit/10",
      note: "single best trade",
    },
    {
      label: "Largest Loss",
      value: `${analytics.largestLoss < 0 ? "−" : ""}₹${Math.abs(analytics.largestLoss).toLocaleString("en-IN", { maximumFractionDigits: 0 })}`,
      srNote: "worst trade loss",
      icon: Skull,
      color: "text-loss",
      bg: "bg-loss/10",
      note: "single worst trade",
    },
    {
      label: "Total Trades",
      value: analytics.totalTrades.toString(),
      icon: BarChart2,
      color: "text-primary",
      bg: "bg-primary/10",
      note: `${analytics.closedTrades} closed`,
    },
    {
      label: "Avg Holding",
      value: `${analytics.avgHoldingDays.toFixed(0)}d`,
      icon: Clock,
      color: "text-muted-foreground",
      bg: "bg-secondary",
      note: "days per trade",
    },
  ];

  return (
    <div className="ledger-report ledger-performance">
      <div className="flex items-center justify-between px-5 py-4 border-b border-border">
        <div>
          <h2 className="text-base font-semibold text-foreground tracking-tight">
            Trade Performance
          </h2>
          <p className="text-[11px] text-muted-foreground font-mono mt-0.5">
            Based on {analytics.closedTrades} closed trades
          </p>
        </div>
        <span className="text-[11px] font-mono font-semibold px-2.5 py-1 rounded border border-border bg-secondary text-muted-foreground">
          Analytics
        </span>
      </div>
      <div className="zf-metric-grid ledger-metrics">
        {metrics.map((m) => (
          <div
            key={m.label}
            className="ledger-stat"
          >
            <div className="ledger-stat-heading">
              <div className={`h-7 w-7 rounded-lg flex items-center justify-center ${m.bg}`}>
                <m.icon className={`h-3.5 w-3.5 ${m.color}`} aria-hidden="true" />
              </div>
              <span className="ledger-stat-label">
                {m.label}
              </span>
            </div>
            <div>
              <p className={`ledger-stat-value ${m.color}`}>
                {m.value}
                {"srNote" in m && m.srNote ? <span className="sr-only"> ({m.srNote})</span> : null}
              </p>
              <p className="ledger-stat-detail">{m.note}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default TradeAnalytics;
