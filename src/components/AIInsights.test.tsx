import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PortfolioStock } from "@/data/sampleData";
import AIInsights from "./AIInsights";

const { fetchApiMock } = vi.hoisted(() => ({ fetchApiMock: vi.fn() }));

vi.mock("@/lib/api", () => ({
  fetchApi: fetchApiMock,
  getApiUnavailableMessage: (label: string) => `${label} is unavailable`,
}));

const stock: PortfolioStock = {
  ticker: "RELIANCE",
  stockName: "Reliance Industries",
  sector: "Energy",
  entryDate: "2026-01-01",
  entryPrice: 1000,
  cmp: 1100,
  weekHigh52: 1200,
  quantity: 2,
  status: "Active",
};

describe("AIInsights accessibility", () => {
  beforeEach(() => {
    fetchApiMock.mockReset();
    fetchApiMock.mockResolvedValue({ response: "Analysis complete" });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("announces a failed reply only once and allows another question", async () => {
    render(<AIInsights stocks={[stock]} />);
    await screen.findByText("Analysis complete");
    fetchApiMock.mockRejectedValueOnce(new Error("Service unavailable"));
    const input = screen.getByLabelText("Message Stock AI");
    fireEvent.change(input, { target: { value: "Show risks" } });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(await screen.findByRole("alert")).toHaveTextContent("Service unavailable");
    expect(screen.getAllByText(/Service unavailable/)).toHaveLength(1);
    expect(input).toBeEnabled();
  });

  it("names the analysis and chat controls", () => {
    render(<AIInsights stocks={[]} />);

    expect(screen.getByRole("button", { name: "Refresh portfolio analysis" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Send message" })).toBeInTheDocument();
    expect(screen.getByLabelText("Message Stock AI")).toBeInTheDocument();
  });

  it("exposes analysis expansion state and its controlled region", () => {
    render(<AIInsights stocks={[]} />);

    const collapse = screen.getByRole("button", { name: "Collapse portfolio analysis" });
    expect(collapse).toHaveAttribute("aria-expanded", "true");
    const regionId = collapse.getAttribute("aria-controls");
    expect(regionId).toBeTruthy();
    expect(document.getElementById(regionId!)).toBeVisible();

    fireEvent.click(collapse);

    const expand = screen.getByRole("button", { name: "Expand portfolio analysis" });
    expect(expand).toHaveAttribute("aria-expanded", "false");
    expect(document.getElementById(regionId!)).not.toBeInTheDocument();
  });

  it("avoids smooth scrolling when reduced motion is preferred", () => {
    const scrollSpy = vi.spyOn(Element.prototype, "scrollIntoView").mockImplementation(() => {});
    vi.spyOn(window, "matchMedia").mockImplementation((query) => ({
      matches: query === "(prefers-reduced-motion: reduce)",
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    }));

    render(<AIInsights stocks={[]} />);

    expect(scrollSpy).toHaveBeenCalledWith({ behavior: "auto" });
  });
});

describe("AIInsights chat", () => {
  beforeEach(() => {
    fetchApiMock.mockReset();
    fetchApiMock.mockResolvedValue({ response: "Analysis complete" });
  });

  it("sends the portfolio context and conversation through the existing AI API", async () => {
    render(<AIInsights stocks={[stock]} />);
    await screen.findByText("Analysis complete");

    fetchApiMock.mockResolvedValueOnce({ response: "Consider your position sizing." });
    fireEvent.change(screen.getByLabelText("Message Stock AI"), {
      target: { value: "What is my largest risk?" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send message" }));

    expect(await screen.findByText("Consider your position sizing.")).toBeInTheDocument();
    const request = fetchApiMock.mock.calls.at(-1);
    expect(request?.[0]).toBe("/api/ai");
    const body = JSON.parse(request?.[1].body);
    expect(body.type).toBe("chat");
    expect(body.portfolioContext).toContain("RELIANCE");
    expect(body.messages).toEqual([
      { role: "user", content: "What is my largest risk?" },
    ]);
  });

  it("never describes an unpriced row as a ₹0 position with a −100% loss", async () => {
    render(<AIInsights stocks={[{ ...stock, cmp: 0 }]} />);
    await screen.findByText("Analysis complete");

    const body = JSON.parse(fetchApiMock.mock.calls[0][1].body);
    const context = body.portfolioContext as string;
    expect(context).toContain("CMP N/A");
    expect(context).toContain("P&L unavailable (no market price)");
    expect(context).not.toContain("CMP ₹0");
    expect(context).not.toContain("-100");
    expect(context).toContain(
      "Unpriced: 1 position with no market price (excluded from Current and Unrealised P&L)",
    );
  });
  it.each([
    [[], "0 of 0", "Unavailable", "Unavailable"],
    [[{...stock,cmp:0}], "0 of 1", "Unavailable", "Unavailable"],
    [[{...stock,cmp:1000}], "1 of 1", "₹0", "0.00%"],
    [[stock], "1 of 1", "₹200", "10.00%"],
  ] as const)("reports coverage and distinguishes missing from zero %#", async (rows,coverage,pnl,pct) => {
    const {container} = render(<AIInsights stocks={[...rows]} />);
    if (rows.length) await screen.findByText("Analysis complete");
    const text = container.querySelector("pre")!.textContent!;
    expect(text).toContain("Valuation coverage: "+coverage);
    expect(text).toContain("Unrealised P&L on priced positions: "+pnl);
    expect(text).toContain("Return on priced capital: "+pct);
  });

  it.each([null,85])("reconciles the displayed amounts with the analysis and chat payload at FX %s", async fx => {
    const rows = [
      {...stock,entryPrice:158562,cmp:168393,quantity:1},
      {...stock,ticker:"GAP",entryPrice:520,quantity:18,cmp:0},
      {...stock,ticker:"BRK.B",market:"NYSE",currency:"USD" as const},
    ];
    const {container} = render(<AIInsights stocks={rows} reportingFx={fx}/>);
    await screen.findByText("Analysis complete");
    const text = container.querySelector("pre")!.textContent!;
    const amounts = Array.from(text.matchAll(/: ₹([0-9]+)/g), m=>Number(m[1])).slice(0,5);
    const [total,priced,missing,current,pnl] = amounts;
    expect(amounts).toEqual([167922,158562,9360,168393,9831]);
    expect(current-priced).toBe(pnl);
    expect(total-priced).toBe(missing);
    expect(text).toContain("6.20%");
    expect(text).toContain("F&O excluded");
    expect(text).toContain("USD records excluded: 1");
    expect(text).toContain(fx ? "Reporting FX available" : "FX unavailable or stale");
    expect(text).not.toContain("BRK.B");
    const body = JSON.parse(fetchApiMock.mock.calls[0][1].body);
    expect(body.portfolioContext).toBe(text);
    expect(body.portfolioSummary).toBe(text);
    fetchApiMock.mockResolvedValueOnce({ response: "Coverage checked" });
    fireEvent.change(screen.getByLabelText("Message Stock AI"),{target:{value:"Coverage?"}});
    fireEvent.click(screen.getByRole("button",{name:"Send message"}));
    await screen.findByText("Coverage checked");
    expect(JSON.parse(fetchApiMock.mock.calls.at(-1)![1].body).portfolioContext).toBe(text);
  });
});
