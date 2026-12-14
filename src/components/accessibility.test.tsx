import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { DateField } from "@/components/ui/date-field";
import AddTransactionDialog from "@/components/AddTransactionDialog";
import PriceAlerts from "@/components/PriceAlerts";
import TradeHistory from "@/components/TradeHistory";
import TradeAnalytics from "@/components/TradeAnalytics";
import RiskAnalysis from "@/components/RiskAnalysis";
import TradeStrategyTable from "@/components/TradeStrategyTable";
import WatchlistTable from "@/components/WatchlistTable";
import { BrokerFormDialog } from "@/components/dashboard/BrokerFormDialog";
import { accentTokens } from "@/lib/theme/accent";
import type { BrokerProviderPublic } from "@/lib/brokers/contracts";
import type { PortfolioStock, TradeStrategy, WatchlistStock } from "@/data/sampleData";

vi.mock("@/hooks/useFxRate", () => ({
  useFxRate: () => ({ rate: 84, loading: false, error: null }),
}));

describe("Phase 9 accessibility invariants", () => {
  it("DateField exposes Clear date as an independent keyboard-accessible button outside the trigger", () => {
    const onChange = vi.fn();
    render(<DateField id="entry-date" value="2026-12-10" onChange={onChange} />);

    const trigger = screen.getByRole("button", { name: /10 dec 2026/i });
    const clear = screen.getByRole("button", { name: "Clear date" });

    expect(trigger.contains(clear)).toBe(false);
    expect(clear.getAttribute("tabindex")).not.toBe("-1");

    fireEvent.click(clear);
    expect(onChange).toHaveBeenCalledWith("");
  });

  it("AddTransactionDialog includes description, links validation errors, and focuses first invalid control", () => {
    render(<AddTransactionDialog onAdd={vi.fn()} trigger={<button type="button">Open trade</button>} />);
    fireEvent.click(screen.getByRole("button", { name: "Open trade" }));

    const dialog = screen.getByRole("dialog");
    expect(dialog.getAttribute("aria-describedby")).toBeTruthy();

    fireEvent.click(within(dialog).getByRole("button", { name: "Add Trade to Portfolio" }));

    const ticker = within(dialog).getByLabelText(/Ticker Symbol/i);
    expect(ticker).toHaveAttribute("aria-invalid", "true");
    expect(ticker.getAttribute("aria-describedby")).toBeTruthy();
    expect(document.activeElement).toBe(ticker);
  });

  it("PriceAlerts removes invalid submit silently via inline error association and focus", () => {
    render(<PriceAlerts alerts={[]} onAddAlert={vi.fn()} onDeleteAlert={vi.fn()} onDismissAlert={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "New Alert" }));

    const dialog = screen.getByRole("dialog");
    expect(dialog.getAttribute("aria-describedby")).toBeTruthy();

    fireEvent.click(within(dialog).getByRole("button", { name: "Create Alert" }));
    const ticker = within(dialog).getByLabelText(/Ticker/i);
    expect(ticker).toHaveAttribute("aria-invalid", "true");
    expect(document.activeElement).toBe(ticker);
  });

  it("BrokerFormDialog suppresses premature empty-field error text until blurred and keeps valid title labeling", () => {
    const provider: BrokerProviderPublic = {
      id: "zerodha",
      name: "Zerodha",
      authProduct: "Kite Connect",
      docsUrl: "https://kite.trade/docs",
      setupUrl: "https://developers.kite.trade",
      methods: { oauth: false, apiKeys: true },
      sharedMultiUser: "approval_required",
      sharedMultiUserReason: "Personal app keys required",
      data: { holdings: true, positions: true, orders: true, trades: true },
      history: { holdings: "snapshot", positions: "snapshot", orders: "current_day", trades: "current_day" },
      historyNote: "",
      tokenLifetime: "Daily",
      reauthNote: "",
      rateLimitNote: "",
      subscriptionNote: "",
      scheduledSync: false,
      requiredEnv: [],
      limitations: [],
      enabled: true,
      unavailableReason: null,
      setupIssues: [],
      callbackUrl: null,
    };
    render(
      <BrokerFormDialog
        provider={provider}
        method="api_keys"
        onClose={vi.fn()}
        onDone={vi.fn()}
      />,
    );

    const dialog = screen.getByRole("dialog");
    const labelledBy = dialog.getAttribute("aria-labelledby");
    expect(labelledBy).toBeTruthy();
    expect(document.getElementById(labelledBy!)).toHaveTextContent("Use my API keys");

    expect(screen.queryByText(/API key must be at least 8 characters/i)).not.toBeInTheDocument();

    const keyInput = screen.getByLabelText(/Kite API key/i);
    fireEvent.blur(keyInput);
    expect(screen.getByText(/API key must be at least 8 characters/i)).toBeInTheDocument();
    expect(keyInput).toHaveAttribute("aria-invalid", "true");
  });

  it("Financial views announce gain/loss without color alone and label all table headers", () => {
    const stocks: PortfolioStock[] = [
      {
        ticker: "TCS",
        stockName: "Tata Consultancy Services",
        entryDate: "01-Oct-2026",
        entryPrice: 3800,
        cmp: 3980,
        weekHigh52: 4200,
        quantity: 10,
        exitPrice: 3980,
        exitDate: "20-Nov-2026",
        status: "Sold Profit",
        sector: "IT",
      },
      {
        ticker: "WIPRO",
        stockName: "Wipro Ltd",
        entryDate: "01-Oct-2026",
        entryPrice: 550,
        cmp: 490,
        weekHigh52: 590,
        quantity: 20,
        exitPrice: 490,
        exitDate: "21-Nov-2026",
        status: "Sold Loss",
        sector: "IT",
      },
    ];
    const strategies: TradeStrategy[] = [
      {
        ticker: "RELIANCE",
        entryPrice: 2450,
        livePrice: 2550,
        target1: 2600,
        target2: 2700,
        target3: 2800,
        stopLoss: 2350,
        trailingStopLoss: 2400,
      },
    ];
    const watchlist: WatchlistStock[] = [
      {
        stockName: "INFY",
        cmp: 1500,
        entryZoneLow: 1450,
        entryZoneHigh: 1520,
        stopLoss: 1380,
        target1: 1600,
        target2: 1680,
        target3: 1750,
        rsi: 52,
        sma50: 1480,
        ema10: 1495,
        ema21: 1488,
      },
    ];

    const { unmount } = render(<TradeHistory stocks={stocks} />);
    expect(screen.getAllByText(/\bgain\b/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/\bloss\b/i).length).toBeGreaterThan(0);
    unmount();

    const { unmount: u2 } = render(<TradeAnalytics stocks={stocks} />);
    expect(screen.getByText(/\(average gain\)/i)).toBeInTheDocument();
    expect(screen.getByText(/\(average loss\)/i)).toBeInTheDocument();
    u2();

    const { unmount: u3 } = render(<RiskAnalysis stocks={stocks} trades={strategies} onEditTrade={vi.fn()} />);
    expect(screen.getByText(/potential loss/i)).toBeInTheDocument();
    expect(screen.getByText(/potential gain/i)).toBeInTheDocument();
    u3();

    const { unmount: u4 } = render(<TradeStrategyTable trades={strategies} onEdit={vi.fn()} onDelete={vi.fn()} />);
    for (const th of screen.getAllByRole("columnheader")) {
      expect(th.textContent?.trim() || th.querySelector("[aria-label]")?.getAttribute("aria-label")).toBeTruthy();
    }
    u4();

    render(<WatchlistTable watchlist={watchlist} onAdd={vi.fn()} onEdit={vi.fn()} onDelete={vi.fn()} />);
    for (const th of screen.getAllByRole("columnheader")) {
      expect(th.textContent?.trim() || th.querySelector("[aria-label]")?.getAttribute("aria-label")).toBeTruthy();
    }
  });

  it("accentTokens pairs --on-brand for highest contrast against --brand-strong in dark mode", () => {
    const darkGold = accentTokens({ h: 40, s: 65, l: 64 }, "dark");
    expect(darkGold["--on-brand"]).toBe("24 14% 10%");
    const darkNavy = accentTokens({ h: 220, s: 60, l: 46 }, "dark");
    expect(darkNavy["--on-brand"]).toBe("0 0% 100%");
  });
});
