import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { PortfolioStock } from "@/data/sampleData";
import { buildPositions } from "@/lib/portfolio/positions";
import PositionTable from "./PositionTable";

const stock: PortfolioStock = {
  ticker: "RELIANCE",
  stockName: "Reliance Industries Limited",
  sector: "Energy",
  entryPrice: 2400,
  cmp: 2520,
  quantity: 3,
  status: "Active",
  entryDate: "01-Jan-2026",
};

function renderTable(stocks: PortfolioStock[] = [stock]) {
  const positions = buildPositions(stocks).positions;
  const onEditLot = vi.fn();
  const view = render(
    <PositionTable
      stocks={stocks}
      positions={positions}
      usdInr={90}
      loading={false}
      onAdd={vi.fn()}
      onImport={vi.fn()}
      onEditLot={onEditLot}
      onDeleteLot={vi.fn()}
      onResetAll={vi.fn()}
    />,
  );
  return { ...view, onEditLot };
}

describe("PositionTable mobile summary cards", () => {
  it("expands transaction details and keeps the existing edit action", async () => {
    const { container } = renderTable();
    const card = container.querySelector(".zf-position-mobile-card");
    expect(card).not.toBeNull();

    fireEvent.click(within(card as HTMLElement).getByRole("button", { name: /show 1 transaction/i }));
    expect(within(card as HTMLElement).getByText("01-Jan-2026")).toBeInTheDocument();
    fireEvent.click(within(card as HTMLElement).getByRole("button", { name: "Edit RELIANCE transaction" }));

    expect(await screen.findByRole("dialog")).toBeInTheDocument();
  });

  it("keeps long names readable and treats missing cost and market prices as unavailable", () => {
    const longName = "International Development Finance Corporation Holdings Limited";
    const unpriced: PortfolioStock = {
      ...stock,
      ticker: "UNPRICED",
      stockName: longName,
      entryPrice: null,
      cmp: 0,
      quantity: 4,
    };
    const { container } = renderTable([unpriced]);
    const card = container.querySelector(".zf-position-mobile-card") as HTMLElement;

    expect(card.querySelector(".zf-position-mobile-name")).toHaveAttribute("title", longName);
    expect(within(card).getByText("Avg buy").parentElement?.querySelector("dd")).toHaveTextContent("—");
    expect(within(card).getByText("CMP").parentElement?.querySelector("dd")).toHaveTextContent("—");
  });

  it("formats nine-digit INR totals and paginates portfolios with more than 100 positions", () => {
    const highValue: PortfolioStock = {
      ...stock,
      ticker: "HIGHVALUE",
      stockName: "High value holding",
      entryPrice: 9_999_999,
      cmp: 9_999_999,
      quantity: 100,
    };
    const { container, rerender } = renderTable([highValue]);
    const card = container.querySelector(".zf-position-mobile-card") as HTMLElement;
    expect(within(card).getByText("Market value").parentElement?.querySelector("dd")).toHaveTextContent("₹99,99,99,900");

    const manyStocks = Array.from({ length: 101 }, (_, index) => ({
      ...stock,
      ticker: `EDGE${index}`,
      stockName: `Edge case holding ${index}`,
    }));
    const positions = buildPositions(manyStocks).positions;
    rerender(
      <PositionTable
        stocks={manyStocks}
        positions={positions}
        usdInr={90}
        loading={false}
        onAdd={vi.fn()}
        onImport={vi.fn()}
        onEditLot={vi.fn()}
        onDeleteLot={vi.fn()}
        onResetAll={vi.fn()}
      />,
    );

    expect(container.querySelectorAll(".zf-position-mobile-card")).toHaveLength(10);
    expect(screen.getByText(/of 101/)).toBeInTheDocument();
  });

  it("shows the existing empty state when there are no positions", () => {
    renderTable([]);
    expect(screen.getByText("No positions yet")).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: /position history table/i })).not.toBeInTheDocument();
  });
});
