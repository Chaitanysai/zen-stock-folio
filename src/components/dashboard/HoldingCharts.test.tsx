import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { HoldingCharts, type HoldingChartSpec } from "./HoldingCharts";

vi.mock("./CloseBarCard", () => ({
  CloseBarCard: ({ symbol, lazy }: { symbol: string; lazy?: boolean }) => (
    <article data-testid="card" data-lazy={lazy ? "true" : "false"}>{symbol}</article>
  ),
}));

const spec = (n: number): HoldingChartSpec => ({ key: `NSE:S${n}`, symbol: `S${n}`, name: `Stock ${n}`, market: "NSE", currency: "INR" });

describe("HoldingCharts", () => {
  it("renders nothing without holdings", () => {
    const { container } = render(<HoldingCharts holdings={[]} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("shows eight cards first and reveals the rest lazily", () => {
    render(<HoldingCharts holdings={Array.from({ length: 10 }, (_, i) => spec(i))} />);
    expect(screen.getAllByTestId("card")).toHaveLength(8);
    const more = screen.getByRole("button", { name: "Show all 10 charts" });
    expect(more).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(more);
    const cards = screen.getAllByTestId("card");
    expect(cards).toHaveLength(10);
    expect(cards[8]).toHaveAttribute("data-lazy", "true");
    expect(cards[0]).toHaveAttribute("data-lazy", "false");
  });

  it("states how many holdings have no chart feed", () => {
    render(<HoldingCharts holdings={[spec(1)]} unsupported={2} />);
    expect(screen.getByRole("status")).toHaveTextContent("2 active holdings on an exchange without a chart feed are not charted.");
    expect(screen.getByRole("region", { name: "Daily closes" })).toBeInTheDocument();
  });
});
