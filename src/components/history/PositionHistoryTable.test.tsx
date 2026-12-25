import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PortfolioStock } from "@/data/sampleData";
import PositionHistoryTable, { RESET_PHRASE } from "./PositionHistoryTable";
import {
  buildHistory, buildHistoryCsv, csvText, filterHistory, sortHistory, toIsoDay,
  type HistoryFilter,
} from "./positionHistory";
import { parseIsoDate, toIsoDate } from "@/lib/isoDate";

const lot = (over: Partial<PortfolioStock>): PortfolioStock => ({
  ticker: "X", stockName: "X Ltd", entryDate: "2026-01-01", entryPrice: 100, cmp: 100,
  quantity: 1, status: "Active", ...over,
} as PortfolioStock);

// One fixture per historical status filter.
const reliance = lot({ ticker: "RELIANCE", stockName: "Reliance Industries", sector: "Energy", entryDate: "2026-01-10", entryPrice: 100, cmp: 120, quantity: 10 });
const tcs = lot({ ticker: "TCS", stockName: "Tata Consultancy", sector: "IT", entryDate: "2026-02-05", entryPrice: 200, cmp: 150, quantity: 2 });
const infyOpen = lot({ ticker: "INFY", stockName: "Infosys", entryDate: "2025-12-01", entryPrice: 100, cmp: 110, quantity: 5 });
const infySold = lot({ ticker: "INFY", stockName: "Infosys", entryDate: "2025-12-01", entryPrice: 100, cmp: 110, quantity: 5, status: "Sold Loss", exitPrice: 90, exitDate: "2026-03-06" });
const aster = lot({ ticker: "ASTERDM", stockName: "Aster DM", entryDate: "16-Feb-2026", entryPrice: 100, cmp: 160, quantity: 2, status: "Sold Profit", exitPrice: 150, exitDate: "6-Mar-2026" });
const wipro = lot({ ticker: "WIPRO", stockName: "Wipro", entryDate: "2025-06-01", entryPrice: 300, cmp: 0, quantity: 3, status: "Sold Loss", exitDate: "2025-07-01" });
const unknownCost = lot({ ticker: "IRCTC", stockName: "IRCTC", entryDate: "2025-01-15", entryPrice: 0, cmp: 50, quantity: 4, source: "indmoney" });
const apple = lot({ ticker: "AAPL", stockName: "Apple", market: "US", currency: "USD", entryDate: "2026-04-01", entryPrice: 150, cmp: 0, quantity: 1 });

const fixture = [reliance, tcs, infyOpen, infySold, aster, wipro, unknownCost, apple];

const tickers = (positions: { ticker: string }[]) => positions.map((p) => p.ticker).sort();

function setup(stocks: PortfolioStock[] = fixture, extra: Partial<Parameters<typeof PositionHistoryTable>[0]> = {}) {
  const props = {
    stocks,
    usdInr: 85 as number | null,
    onEdit: vi.fn().mockResolvedValue(true),
    onDelete: vi.fn(),
    onReset: vi.fn().mockResolvedValue(true),
    ...extra,
  };
  const view = render(<PositionHistoryTable {...props} />);
  const table = () => view.container.querySelector(".zf-history-table") as HTMLTableElement;
  const rowTickers = () => [...table().querySelectorAll("tbody > tr.zf-history-row .zf-history-ticker")].map((n) => n.textContent);
  return { ...view, props, table, rowTickers };
}

describe("history model filters", () => {
  const positions = buildHistory(fixture, 85);
  const cases: [HistoryFilter, string[]][] = [
    ["all", ["AAPL", "ASTERDM", "INFY", "IRCTC", "RELIANCE", "TCS", "WIPRO"]],
    ["active", ["AAPL", "INFY", "IRCTC", "RELIANCE", "TCS"]],
    ["partial", ["INFY"]],
    ["closed", ["ASTERDM", "WIPRO"]],
    ["unvalued", ["WIPRO"]],
    ["realised-gain", ["ASTERDM"]],
    ["realised-loss", ["INFY"]],
    ["unrealised-gain", ["INFY", "RELIANCE"]],
    ["unrealised-loss", ["TCS"]],
    ["unknown-cost", ["IRCTC"]],
  ];
  it.each(cases)("%s", (filter, expected) => {
    expect(tickers(filterHistory(positions, { filter }))).toEqual(expected);
  });

  it("quick filter: in gain / in loss use total P&L and skip unknown totals", () => {
    expect(tickers(filterHistory(positions, { outcome: "gain" }))).toEqual(["ASTERDM", "RELIANCE"]);
    expect(tickers(filterHistory(positions, { outcome: "loss" }))).toEqual(["TCS"]);
  });

  it("source filter", () => {
    expect(tickers(filterHistory(positions, { source: "indmoney" }))).toEqual(["IRCTC"]);
    expect(tickers(filterHistory(positions, { source: "manual" }))).not.toContain("IRCTC");
  });

  it("date range matches any lot's entry or exit, inclusive, across stored date formats", () => {
    expect(tickers(filterHistory(positions, { from: "2026-03-06", to: "2026-03-06" }))).toEqual(["ASTERDM", "INFY"]);
    expect(tickers(filterHistory(positions, { to: "2025-06-30" }))).toEqual(["IRCTC", "WIPRO"]);
    expect(filterHistory(positions, { from: "2027-01-01" })).toEqual([]);
  });

  it("text search covers ticker, name and sector", () => {
    expect(tickers(filterHistory(positions, { query: "energy" }))).toEqual(["RELIANCE"]);
    expect(tickers(filterHistory(positions, { query: "infos" }))).toEqual(["INFY"]);
  });

  it("separates the same instrument by source", () => {
    const split = buildHistory([reliance, { ...reliance, source: "indmoney" }], 85);
    expect(split).toHaveLength(2);
  });
});

describe("history model figures", () => {
  it("never values a missing price or rate as zero", () => {
    const [aapl] = buildHistory([apple], 85);
    expect(aapl.price).toBeNull();
    expect(aapl.marketValueInr).toBeNull();
    expect(aapl.unrealisedInr).toBeNull();
    expect(aapl.investedInr).toBe(150 * 85);
    const [noRate] = buildHistory([{ ...apple, cmp: 160 }], null);
    expect(noRate.investedInr).toBeNull();
    expect(noRate.unrealisedInr).toBeNull();
    expect(noRate.unrealisedNative).toBe(10);
  });

  it("leaves not-counted lots out of every figure", () => {
    const excluded = new Map([["NSE:RELIANCE#1", "Duplicate of another stored row"]]);
    const [position] = buildHistory([reliance, reliance], 85, excluded);
    expect(position.lots).toHaveLength(2);
    expect(position.countedLots).toBe(1);
    expect(position.heldQty).toBe(10);
    expect(position.unrealisedInr).toBe(200);
  });

  it("sorts stably and puts unavailable values last in both directions", () => {
    const positions = buildHistory([lot({ ticker: "A" }), lot({ ticker: "B" }), apple, lot({ ticker: "C", cmp: 120 })], 85);
    const asc = sortHistory(positions, "unrealised", "asc").map((p) => p.ticker);
    const desc = sortHistory(positions, "unrealised", "desc").map((p) => p.ticker);
    expect(asc).toEqual(["A", "B", "C", "AAPL"]);
    expect(desc).toEqual(["C", "A", "B", "AAPL"]);
  });

  it("parses stored date formats to ISO", () => {
    expect(toIsoDay("16-Feb-2026")).toBe("2026-02-16");
    expect(toIsoDay("2026-03-06")).toBe("2026-03-06");
    expect(toIsoDay("")).toBeNull();
    expect(toIsoDay("garbage")).toBeNull();
  });
});

describe("CSV", () => {
  it("neutralises formula cells and quotes correctly", () => {
    expect(csvText("=HYPERLINK(\"x\")")).toBe("\"'=HYPERLINK(\"\"x\"\")\"");
    expect(csvText("+1")).toBe("'+1");
    expect(csvText("-2")).toBe("'-2");
    expect(csvText("@SUM(A1)")).toBe("'@SUM(A1)");
    expect(csvText("\tcmd")).toBe("'\tcmd");
    expect(csvText("\rcmd")).toBe("\"'\rcmd\"");
    expect(csvText("a,b")).toBe("\"a,b\"");
    expect(csvText("plain")).toBe("plain");
    expect(csvText(undefined)).toBe("");
  });

  it("writes one line per lot and leaves unknown figures blank", () => {
    const csv = buildHistoryCsv(buildHistory([infyOpen, infySold, apple], 85));
    const lines = csv.split("\r\n");
    expect(lines).toHaveLength(4);
    const aaplLine = lines.find((l) => l.startsWith("AAPL"))!;
    // CMP, result native and result INR are unknown: empty, never 0.
    expect(aaplLine.endsWith(",150.00,,")).toBe(true);
  });
});

describe("PositionHistoryTable", () => {
  let captured: string[] = [];
  const RealBlob = globalThis.Blob;
  beforeEach(() => {
    captured = [];
    globalThis.Blob = class extends RealBlob {
      constructor(parts: BlobPart[], options?: BlobPropertyBag) {
        super(parts, options);
        captured.push(parts.map(String).join(""));
      }
    } as typeof Blob;
    URL.createObjectURL = vi.fn(() => "blob:test");
    URL.revokeObjectURL = vi.fn();
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
  });
  afterEach(() => {
    globalThis.Blob = RealBlob;
    vi.restoreAllMocks();
  });

  it("applies the status, source, date and quick filters from the toolbar", () => {
    const { rowTickers } = setup();
    fireEvent.change(screen.getByLabelText("Status"), { target: { value: "partial" } });
    expect(rowTickers()).toEqual(["INFY"]);
    fireEvent.change(screen.getByLabelText("Status"), { target: { value: "all" } });
    fireEvent.change(screen.getByLabelText("Broker / source"), { target: { value: "indmoney" } });
    expect(rowTickers()).toEqual(["IRCTC"]);
    fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
    fireEvent.change(screen.getByLabelText("From"), { target: { value: "2026-03-06" } });
    fireEvent.change(screen.getByLabelText("To"), { target: { value: "2026-03-06" } });
    expect(rowTickers().sort()).toEqual(["ASTERDM", "INFY"]);
    fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
    const gain = screen.getByRole("button", { name: "In gain" });
    fireEvent.click(gain);
    expect(gain).toHaveAttribute("aria-pressed", "true");
    expect(rowTickers().sort()).toEqual(["ASTERDM", "RELIANCE"]);
    fireEvent.click(screen.getByRole("button", { name: "In loss" }));
    expect(rowTickers()).toEqual(["TCS"]);
  });

  it("does not apply a partly typed date and flags it", () => {
    const { rowTickers } = setup();
    const from = screen.getByLabelText("From");
    fireEvent.change(from, { target: { value: "2026-02-3" } });
    expect(from).toHaveAttribute("aria-invalid", "true");
    expect(rowTickers()).toHaveLength(7);
  });

  it("searches by text", () => {
    const { rowTickers } = setup();
    fireEvent.change(screen.getByLabelText("Search"), { target: { value: "tata" } });
    expect(rowTickers()).toEqual(["TCS"]);
  });

  it("exports exactly the filtered rows, one line per lot", () => {
    setup([...fixture, lot({ ticker: "EVIL", stockName: "=cmd|' /C calc'!A0" })]);
    fireEvent.change(screen.getByLabelText("Status"), { target: { value: "active" } });
    fireEvent.change(screen.getByLabelText("Broker / source"), { target: { value: "manual" } });
    fireEvent.click(screen.getByRole("button", { name: /Export CSV/ }));
    const csv = captured[0].replace(/^\uFEFF/, "");
    const body = csv.split("\r\n").slice(1).map((l) => l.split(",")[0]);
    // Active and manual: every lot of those positions (INFY has two), no IRCTC, no closed positions.
    expect(body.sort()).toEqual(["AAPL", "EVIL", "INFY", "INFY", "RELIANCE", "TCS"]);
    expect(csv).toContain(",'=cmd|' /C calc'!A0,");
    expect(csv).not.toMatch(/,=cmd/);
  });

  it("shows a missing price as a dash, never zero", () => {
    const { table } = setup([apple]);
    const row = table().querySelector("tbody tr.zf-history-row") as HTMLElement;
    const cells = [...row.querySelectorAll("td")].map((c) => c.textContent);
    // CMP, market value and unrealised columns.
    expect(cells[6]).toBe("—");
    expect(cells[8]).toBe("—");
    expect(cells[10]).toBe("—");
    expect(row.textContent).not.toMatch(/\$0\.00|₹0(?!\d)/);
  });

  it("marks aria-sort on the active header only and toggles direction", () => {
    const { table, rowTickers } = setup();
    const head = (name: string) => within(table().querySelector("thead") as HTMLElement)
      .getByRole("button", { name: new RegExp(`^${name}`) }).closest("th")!;
    expect(head("Status")).toHaveAttribute("aria-sort", "ascending");
    expect(head("Total P&L")).not.toHaveAttribute("aria-sort");
    const totalButton = within(head("Total P&L")).getByRole("button");
    expect(totalButton.tagName).toBe("BUTTON");
    fireEvent.click(totalButton);
    expect(head("Total P&L")).toHaveAttribute("aria-sort", "descending");
    expect(head("Status")).not.toHaveAttribute("aria-sort");
    expect(rowTickers()[0]).toBe("RELIANCE");
    fireEvent.click(totalButton);
    expect(head("Total P&L")).toHaveAttribute("aria-sort", "ascending");
    expect(rowTickers()[0]).toBe("TCS");
    // Positions without a total stay last in both directions.
    expect(rowTickers().slice(-2).sort()).toEqual(["AAPL", "IRCTC"]);
  });

  it("paginates by 10 and returns to page 1 when filters change", () => {
    const many = Array.from({ length: 23 }, (_, i) => lot({ ticker: `T${String(i).padStart(2, "0")}`, stockName: `Co ${i}` }));
    const { rowTickers } = setup(many);
    expect(rowTickers()).toHaveLength(10);
    expect(screen.getByText("Page 1 of 3")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Previous" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(screen.getByText("Page 3 of 3")).toBeInTheDocument();
    expect(rowTickers()).toHaveLength(3);
    expect(screen.getByRole("button", { name: "Next" })).toBeDisabled();
    fireEvent.change(screen.getByLabelText("Search"), { target: { value: "co 1" } });
    expect(screen.getByText("Page 1 of 2")).toBeInTheDocument();
  });

  it("expands lots and edits the chosen lot's rowRef", async () => {
    const second = { ...reliance, quantity: 4, entryDate: "2026-02-02" };
    const { props, table } = setup([tcs, reliance, second]);
    fireEvent.click(within(table()).getByRole("button", { name: "Show 2 lots for RELIANCE" }));
    fireEvent.click(within(table()).getByRole("button", { name: "Edit RELIANCE lot 2" }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "Save Changes" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await vi.waitFor(() => expect(props.onEdit).toHaveBeenCalledWith(
      "NSE:RELIANCE#1", expect.objectContaining({ ticker: "RELIANCE", quantity: 4 }),
    ));
  });

  it("deletes the chosen lot's rowRef after confirmation, from the card view too", async () => {
    const second = { ...reliance, quantity: 4, entryDate: "2026-02-02" };
    const { props, container } = setup([reliance, second]);
    const card = container.querySelector(".zf-history-card") as HTMLElement;
    fireEvent.click(within(card).getByRole("button", { name: "Show 2 lots" }));
    fireEvent.click(within(card).getByRole("button", { name: "Delete RELIANCE lot 1" }));
    const dialog = await screen.findByRole("alertdialog");
    expect(props.onDelete).not.toHaveBeenCalled();
    fireEvent.click(within(dialog).getByRole("button", { name: "Delete lot" }));
    expect(props.onDelete).toHaveBeenCalledWith("NSE:RELIANCE#0");
  });

  it("badges not-counted lots", () => {
    const excluded = new Map([["NSE:RELIANCE#1", "Duplicate of another stored row"]]);
    const { table } = setup([reliance, reliance], { excluded });
    fireEvent.click(within(table()).getByRole("button", { name: "Show 2 lots for RELIANCE" }));
    expect(within(table()).getByTitle("Duplicate of another stored row")).toHaveTextContent("Not counted");
  });

  it("requires the exact phrase before reset, and reports a failed reset", async () => {
    const onReset = vi.fn().mockResolvedValueOnce(false).mockResolvedValueOnce(true);
    setup(fixture, { onReset });
    fireEvent.click(screen.getByRole("button", { name: "Delete all history" }));
    const dialog = await screen.findByRole("alertdialog");
    const confirm = within(dialog).getByRole("button", { name: "Delete all history" });
    const input = within(dialog).getByLabelText(/to confirm/);
    expect(confirm).toBeDisabled();
    for (const near of [RESET_PHRASE.toLowerCase(), ` ${RESET_PHRASE}`, RESET_PHRASE.slice(0, -1)]) {
      fireEvent.change(input, { target: { value: near } });
      expect(confirm).toBeDisabled();
      fireEvent.click(confirm);
    }
    expect(onReset).not.toHaveBeenCalled();
    fireEvent.change(input, { target: { value: RESET_PHRASE } });
    expect(confirm).toBeEnabled();
    await act(async () => { fireEvent.click(confirm); });
    expect(onReset).toHaveBeenCalledTimes(1);
    expect(within(dialog).getByRole("alert")).toHaveTextContent("History was not deleted");
    await act(async () => { fireEvent.click(within(dialog).getByRole("button", { name: "Delete all history" })); });
    expect(onReset).toHaveBeenCalledTimes(2);
    await vi.waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
  });

  it("shows an empty state with no rows", () => {
    setup([]);
    expect(screen.getByText(/No positions recorded yet/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Export CSV/ })).toBeDisabled();
  });
});

describe("isoDate", () => {
  it("parses in local time and rejects rollover", () => {
    expect(parseIsoDate("2026-11-01")?.getDate()).toBe(1);
    expect(parseIsoDate("2026-02-31")).toBeUndefined();
    expect(parseIsoDate("2028-02-29")?.getDate()).toBe(29);
    expect(toIsoDate(new Date(2026, 0, 9))).toBe("2026-01-09");
  });
});
