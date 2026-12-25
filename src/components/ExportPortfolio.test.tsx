import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import type { PortfolioStock } from "@/data/sampleData";
import { reconciliationFixture } from "@/test/reconciliationFixture";
import ExportPortfolio from "./ExportPortfolio";

const write = vi.hoisted(() => vi.fn());
vi.mock("xlsx", async importOriginal => ({
  ...await importOriginal<typeof import("xlsx")>(),
  writeFile: write,
}));

const lot: PortfolioStock = {
  ticker: "=TEST", stockName: "Synthetic, Inc.", entryDate: "2026-02-02",
  quantity: 3, entryPrice: 20, cmp: 18, status: "Active", market: "US", currency: "USD",
};
const rows = [lot, { ...lot, ticker: "UNPRICED", cmp: 0 }];

afterEach(() => {
  write.mockClear();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it("exports text safely while preserving signed native amounts and missing marks", async () => {
  const capture = vi.fn(() => "blob:synthetic");
  vi.stubGlobal("URL", { createObjectURL: capture, revokeObjectURL: vi.fn() });
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
  render(<ExportPortfolio stocks={rows} />);
  fireEvent.click(screen.getByRole("button", { name: "Export CSV" }));
  const [blob] = capture.mock.calls[0] as unknown as [Blob];
  const reader = new FileReader();
  const csv = new Promise<string>(resolve => { reader.onload = () => resolve(String(reader.result)); });
  reader.readAsText(blob);
  const [, priced, missing] = (await csv).split("\r\n");
  expect(priced).toContain(`'=TEST,"Synthetic, Inc."`);
  expect(priced).toContain("USD,60,54,-6,");
  expect(missing).toContain("USD,60,,,,Unpriced");
});

it("round trips an XLSX with text cells, numeric losses and separate INR references", async () => {
  const XLSX = await import("xlsx");
  render(<ExportPortfolio stocks={rows} usdInr={85} />);
  fireEvent.click(screen.getByRole("button", { name: "Export XLSX" }));
  await waitFor(() => expect(write).toHaveBeenCalledOnce());
  const workbook = XLSX.read(XLSX.write(write.mock.calls[0][0], { bookType: "xlsx", type: "array" }));
  const sheet = workbook.Sheets.Portfolio;
  expect(sheet.A2.t).toBe("s");
  expect(sheet.A2.f).toBeUndefined();
  expect(XLSX.utils.sheet_to_json(sheet)).toMatchObject([
    { Ticker: "=TEST", Currency: "USD", "P&L": -6, "Open Value INR": 4590 },
    { Ticker: "UNPRICED", "P&L": "", "Open Value INR": "" },
  ]);
});

it("reconciles duplicate HEROMOTORS rows by default and labels raw records explicitly (F06)", async () => {
  const XLSX = await import("xlsx");
  const dupRows: PortfolioStock[] = [
    { ticker: "HEROMOTORS", stockName: "Synthetic equity", source: "groww", entryDate: "2026-01-01", entryPrice: 100, cmp: 120, quantity: 10, market: "NSE", currency: "INR", status: "Active" },
    { ticker: " heromotors.NS ", stockName: "Synthetic equity", source: "groww", entryDate: "2026-01-01", entryPrice: 100, cmp: 120, quantity: 10, market: "NSE", currency: "INR", status: "Active" },
  ];
  const capture = vi.fn(() => "blob:synthetic");
  vi.stubGlobal("URL", { createObjectURL: capture, revokeObjectURL: vi.fn() });
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});

  render(<ExportPortfolio stocks={dupRows} />);
  fireEvent.click(screen.getByRole("button", { name: "Export CSV" }));
  const [reconciledBlob] = capture.mock.calls[0] as unknown as [Blob];
  const reconciledCsv = await new Promise<string>((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.readAsText(reconciledBlob);
  });
  expect(reconciledCsv.split("\r\n")).toHaveLength(2);
  expect(reconciledCsv).toContain("1000,1200,200,1200");

  fireEvent.click(screen.getByRole("button", { name: "Export XLSX" }));
  await waitFor(() => expect(write).toHaveBeenCalledTimes(1));
  const reconciledWb = XLSX.read(XLSX.write(write.mock.calls[0][0], { bookType: "xlsx", type: "array" }));
  expect(XLSX.utils.sheet_to_json(reconciledWb.Sheets.Portfolio)).toHaveLength(1);

  fireEvent.click(screen.getByRole("button", { name: "Raw stored records" }));
  fireEvent.click(screen.getByRole("button", { name: "Export CSV" }));
  const [rawBlob] = capture.mock.calls[1] as unknown as [Blob];
  const rawCsv = await new Promise<string>((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.readAsText(rawBlob);
  });
  const rawLines = rawCsv.split("\r\n");
  expect(rawLines).toHaveLength(3);
  expect(rawLines[1]).toContain(",Yes,");
  expect(rawLines[2]).toContain(",No,Duplicate of another stored row");
});

it("keeps unknown zero cost basis blank instead of fabricating a gain in exports (F03, F06)", async () => {
  const XLSX = await import("xlsx");
  const zeroCost: PortfolioStock[] = [
    { ticker: "X", stockName: "X", entryDate: "", entryPrice: 0, cmp: 120, quantity: 10, market: "NSE", currency: "INR", status: "Active", source: "groww" },
  ];
  const capture = vi.fn(() => "blob:synthetic");
  vi.stubGlobal("URL", { createObjectURL: capture, revokeObjectURL: vi.fn() });
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});

  render(<ExportPortfolio stocks={zeroCost} />);
  fireEvent.click(screen.getByRole("button", { name: "Export CSV" }));
  const [blob] = capture.mock.calls[0] as unknown as [Blob];
  const csv = await new Promise<string>((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.readAsText(blob);
  });
  expect(csv).toContain("cost basis unknown");
  expect(csv).not.toContain(",0,120,,,10,,,Active,INR,0,1200,1200");

  fireEvent.click(screen.getByRole("button", { name: "Export XLSX" }));
  await waitFor(() => expect(write).toHaveBeenCalledTimes(1));
  const wb = XLSX.read(XLSX.write(write.mock.calls[0][0], { bookType: "xlsx", type: "array" }));
  expect(XLSX.utils.sheet_to_json(wb.Sheets.Portfolio)).toMatchObject([
    { Ticker: "X", "Entry Price": "", "Invested Value": "", "Current/Final Value": 1200, "P&L": "", "Cost Status": "Unknown" },
  ]);
});

it("P102 reconciles partial sale, review, over-sale and unknown price in both formats", async () => {
  const XLSX = await import("xlsx");
  const fixture = reconciliationFixture();
  const capture = vi.fn((_blob: Blob) => "blob:synthetic");
  vi.stubGlobal("URL", { createObjectURL: capture, revokeObjectURL: vi.fn() });
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
  render(<ExportPortfolio stocks={fixture} excluded={new Map()} />);
  for (const raw of [false, true]) {
    if (raw) fireEvent.click(screen.getByRole("button", { name: "Raw stored records" }));
    fireEvent.click(screen.getByRole("button", { name: "Export CSV" }));
    const csv = await new Promise<string>(resolve => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.readAsText(capture.mock.calls[Number(raw)][0]);
    });
    fireEvent.click(screen.getByRole("button", { name: "Export XLSX" }));
    await waitFor(() => expect(write).toHaveBeenCalledTimes(1 + Number(raw)));
    const wb = XLSX.read(XLSX.write(write.mock.calls[Number(raw)][0], { bookType: "xlsx", type: "array" }));
    for (const sheet of [XLSX.read(csv, { type: "string" }).Sheets.Sheet1, wb.Sheets[raw ? "RawRecords" : "Portfolio"]]) {
      const data = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: "" });
      expect(data[0]).toMatchObject({ Quantity: raw ? 10 : 6, "Invested Value": raw ? 1000 : 600, "Current/Final Value": raw ? 1200 : 720, "P&L": raw ? 200 : 120 });
      expect(data[0]).toMatchObject({ "Original Quantity": 10, "Effective Counted Quantity": 6,
        "Closed Quantity": 4, "Open Value INR": 720, Counted: "Partial" });
      if (raw) expect(data[3]).toMatchObject({ "Effective Counted Quantity": 0, "Unresolved Quantity": 10, "Open Value INR": "" });
      expect(data[1]).toMatchObject({ Quantity: 4, "P&L": 120 });
      expect(data[2]).toMatchObject({ CMP: "", "Current/Final Value": "", "P&L": "", "Open Value INR": "", "Price Status": "Unknown" });
      if (raw) expect(data[3]).toMatchObject({ Counted: "No", Quantity: 10, "Exclusion Reason": expect.stringMatching(/unlinked partial sale/) });
      else expect(data.slice(3).map(row => row.Quantity)).toEqual([4, 12, 10, 10]);
      expect(data).toHaveLength(raw ? 10 : 7);
      expect(data[raw ? 7 : 5]).toMatchObject({ Ticker: "COST", "Entry Price": 100, "P&L": 200 });
      expect(data.at(-1)).toMatchObject({ Ticker: "FULL", "P&L": 300 });
      if (raw) expect(data[5]).toMatchObject({ Counted: "No", "Exclusion Reason": expect.stringMatching(/exceed/) });
    }
  }
});

it("quarantines VOID rows without classifying them as Historical sale and exports Sold cleanly (F106-03)", async () => {
  const XLSX = await import("xlsx");
  const rows: PortfolioStock[] = [
    { ticker: "JPL", stockName: "JPL", entryDate: "2025-03-09", entryPrice: 100, cmp: 120, quantity: 10, market: "NSE", currency: "INR", status: "Active", source: "manual", lotId: "P-JPL", tradeId: "E-JPL" },
    { ticker: "JPL", stockName: "JPL", entryDate: "2025-03-09", entryPrice: 100, cmp: 120, quantity: 4, market: "NSE", currency: "INR", status: "Sold", exitDate: "2026-01-04", exitPrice: 100, source: "manual", parentLotId: "P-JPL", tradeId: "E-JPL" },
    { ticker: "BROKEN", stockName: "BROKEN", entryDate: "2025-03-09", entryPrice: 100, cmp: 120, quantity: 4, market: "NSE", currency: "INR", status: "VOID" as PortfolioStock["status"], exitDate: "2026-01-04", exitPrice: 130, source: "manual", parentLotId: "P-JPL", tradeId: "E-JPL" },
  ];
  const capture = vi.fn((_blob: Blob) => "blob:synthetic");
  vi.stubGlobal("URL", { createObjectURL: capture, revokeObjectURL: vi.fn() });
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});

  render(<ExportPortfolio stocks={rows} />);
  fireEvent.click(screen.getByRole("button", { name: "Raw stored records" }));
  fireEvent.click(screen.getByRole("button", { name: "Export XLSX" }));
  await waitFor(() => expect(write).toHaveBeenCalledTimes(1));
  const wb = XLSX.read(XLSX.write(write.mock.calls[0][0], { bookType: "xlsx", type: "array" }));
  const data = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets.RawRecords, { defval: "" });
  expect(data).toHaveLength(3);
  expect(data[1]).toMatchObject({ Ticker: "JPL", Status: "Sold", "Reconciliation Status": "Historical sale", Counted: "Historical" });
  expect(data[2]).toMatchObject({
    Ticker: "BROKEN",
    Status: "VOID",
    "Reconciliation Status": "Invalid status",
    "Price Status": "Invalid status",
    Counted: "No",
    "Unresolved Quantity": 4,
    "Current/Final Value": "",
    "P&L": "",
  });
});
