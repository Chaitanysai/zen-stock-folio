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

  it("runs portfolio analysis once after stocks hydrate asynchronously", async () => {
    const { rerender } = render(<AIInsights stocks={[]} />);
    expect(fetchApiMock).not.toHaveBeenCalled();

    rerender(<AIInsights stocks={[stock]} />);
    expect(await screen.findByText("Analysis complete")).toBeInTheDocument();
    expect(fetchApiMock).toHaveBeenCalledTimes(1);

    rerender(<AIInsights stocks={[{ ...stock, cmp: 1150 }]} />);
    expect(fetchApiMock).toHaveBeenCalledTimes(1);
  });

  it("displays the actual provider/model returned by the API and labels chat errors as AI chat", async () => {
    fetchApiMock.mockResolvedValueOnce({
      response: "Fallback analysis",
      source: "openai",
      model: "gpt-4o-mini",
    });

    render(<AIInsights stocks={[stock]} />);
    expect(await screen.findByText("Fallback analysis")).toBeInTheDocument();
    expect(screen.getByText("Powered by OpenAI · GPT-4o mini")).toBeInTheDocument();

    fetchApiMock.mockResolvedValueOnce({
      response: "Gemini reply",
      source: "gemini",
      model: "gemini-3.5-flash-lite",
    });
    fireEvent.change(screen.getByLabelText("Message Stock AI"), {
      target: { value: "Check RELIANCE" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send message" }));
    expect(await screen.findByText("Gemini reply")).toBeInTheDocument();
    expect(screen.getByText(/Powered by Gemini$/)).toBeInTheDocument();

    fetchApiMock.mockRejectedValueOnce("raw non-error rejection");
    fireEvent.change(screen.getByLabelText("Message Stock AI"), {
      target: { value: "Follow up" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send message" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("AI chat is unavailable");
  });
});
