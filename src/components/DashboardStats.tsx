import { PortfolioStock, calcInvestedValue } from "@/data/sampleData";
import { TrendingUp, TrendingDown, Wallet, BarChart3, Activity, Award } from "lucide-react";
import { useLivePrices } from "@/hooks/useLivePrices";
import { portfolioTotals, quoteFor } from "@/lib/portfolio/valuation";
import type { ListingInstrument } from "@/hooks/useLivePrices";

interface DashboardStatsProps {
  stocks: PortfolioStock[];
}

const DashboardStats = ({ stocks }: DashboardStatsProps) => {
  const instruments: ListingInstrument[] = stocks.map((s) => ({
    market: s.market ?? "NSE",
    ticker: s.ticker,
  }));
  const { prices } = useLivePrices(instruments);

  // Only count active positions for invested / current value
  const activeStocks = stocks.filter((s) => s.status === "Active");
  const closedStocks = stocks.filter((s) => s.status !== "Active");

  const totals = portfolioTotals(activeStocks.map(stock => ({
    stock, cmp:quoteFor(prices,stock)?.price ?? stock.cmp,
  })), null);
  const {investedInr:totalInvested, valueInr:totalCurrentValue, pricePnlInr:totalPL} = totals;
  const hasValue = totals.pricedCount > 0;
  const profitPct = totalInvested > 0 ? (totalPL / totalInvested) * 100 : 0;

  // Win rate from closed trades
  const winners = closedStocks.filter((s) => {
    const pl = ((s.exitPrice ?? s.cmp) - s.entryPrice) * s.quantity;
    return pl > 0;
  });
  const winRate =
    closedStocks.length > 0
      ? (winners.length / closedStocks.length) * 100
      : 0;

  const isProfit = totalPL >= 0;


  const fmt = (n: number) => {
    const abs = Math.abs(n);
    if (abs >= 10_00_000) return `₹${(abs / 1_00_000).toFixed(2)}L`;
    if (abs >= 1000) return `₹${(abs / 1000).toFixed(1)}K`;
    return `₹${abs.toFixed(0)}`;
  };

  const stats = [
    {
      label: "Priced capital",
      value: hasValue ? fmt(totalInvested) : "Unavailable",
      sub: `${totals.pricedCount} of ${activeStocks.length} active priced in INR`,
      icon: Wallet,
      iconColor: "text-primary",
      iconBg: "bg-primary/10",
      accent: "",
    },
    {
      label: "Current priced value",
      value: hasValue ? fmt(totalCurrentValue) : "Unavailable",
      sub: hasValue ? `${profitPct >= 0 ? "+" : ""}${profitPct.toFixed(2)}% on priced capital` : "No priced capital",
      icon: BarChart3,
      iconColor: "text-primary",
      iconBg: "bg-primary/10",
      accent: "",
    },
    {
      label: "Priced P&L",
      value: hasValue ? `${isProfit ? "+" : "−"}${fmt(Math.abs(totalPL))}` : "Unavailable",
      sub: `${isProfit ? "+" : ""}${profitPct.toFixed(1)}% return`,
      icon: isProfit ? TrendingUp : TrendingDown,
      iconColor: isProfit ? "text-profit" : "text-loss",
      iconBg: isProfit ? "bg-profit/10" : "bg-loss/10",
      accent: isProfit ? "stat-card-profit" : "stat-card-loss",
      valueColor: isProfit ? "text-profit" : "text-loss",
    },
    {
      label: "Win Rate",
      value: `${winRate.toFixed(0)}%`,
      sub: `${closedStocks.length} closed`,
      icon: Award,
      iconColor:
        winRate >= 50
          ? "text-profit"
          : winRate > 0
          ? "text-warning"
          : "text-muted-foreground",
      iconBg:
        winRate >= 50
          ? "bg-profit/10"
          : winRate > 0
          ? "bg-warning/10"
          : "bg-muted",
      accent: "",
      valueColor:
        winRate >= 50
          ? "text-profit"
          : winRate > 0
          ? "text-warning"
          : "text-foreground",
    },
  ];

  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-3 stagger">
      {stats.map((stat) => (
        <div
          key={stat.label}
          className={`stat-card animate-fade-up ${stat.accent ?? ""}`}
        >
          {/* Icon + label row */}
          <div className="flex items-center justify-between mb-3">
            <div
              className={`h-8 w-8 rounded-lg flex items-center justify-center ${stat.iconBg}`}
            >
              <stat.icon className={`h-4 w-4 ${stat.iconColor}`} />
            </div>
            <span className="text-[10px] font-semibold tracking-widest uppercase text-muted-foreground font-mono">
              {stat.label}
            </span>
          </div>

          {/* Value */}
          <p
            className={`text-xl font-semibold font-mono tracking-tight leading-none mb-1 ${
              stat.valueColor ?? "text-foreground"
            }`}
          >
            {stat.value}
          </p>

          {/* Subtitle */}
          <p className="text-[11px] text-muted-foreground font-mono">
            {stat.sub}
          </p>
        </div>
      ))}
    </div>
  );
};

export default DashboardStats;
