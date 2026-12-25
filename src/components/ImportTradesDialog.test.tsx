import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import * as XLSX from "xlsx";
import type { PortfolioStock } from "@/data/sampleData";
import type { StatementEvidence } from "@/lib/data/snapshotTypes";
import { EvidenceConflictError } from "@/lib/portfolio/headerClassification";
import ImportTradesDialog from "./ImportTradesDialog";

const uploadCsv = async (content: string, name: string) => {
  fireEvent.click(screen.getByRole("button", { name: /Import CSV\/XLSX/i }));
  const input = document.querySelector('input[type="file"]') as HTMLInputElement;
  const file = {
    name,
    size: content.length,
    arrayBuffer: async () => new TextEncoder().encode(content).buffer,
  } as unknown as File;
  fireEvent.change(input, { target: { files: [file] } });
};

const uploadBuffer = async (bytes: ArrayBuffer, name: string) => {
  fireEvent.click(screen.getByRole("button", { name: /Import CSV\/XLSX/i }));
  const input = document.querySelector('input[type="file"]') as HTMLInputElement;
  const file = {
    name,
    size: bytes.byteLength,
    arrayBuffer: async () => bytes,
  } as unknown as File;
  fireEvent.change(input, { target: { files: [file] } });
};

describe("ImportTradesDialog Phase 10.7", () => {
  it("imports opening-first and sale-first CSVs identically with blank dates preserved", async () => {
    const openingFirst = [
      "Ticker,Stock Name,Market,Currency,Entry Date,Entry Price,CMP,Quantity,Exit Price,Exit Date,Status",
      "NODATE,Test,NSE,INR,,100,120,10,,,Active",
      "NODATE,Test,NSE,INR,,100,120,4,130,2026-01-04,Sold Profit",
    ].join("\r\n");
    const saleFirst = [
      "Ticker,Stock Name,Market,Currency,Entry Date,Entry Price,CMP,Quantity,Exit Price,Exit Date,Status",
      "NODATE,Test,NSE,INR,,100,120,4,130,2026-01-04,Sold Profit",
      "NODATE,Test,NSE,INR,,100,120,10,,,Active",
    ].join("\r\n");

    const captured: PortfolioStock[][] = [];
    for (const [name, csv] of [["opening-first.csv", openingFirst], ["sale-first.csv", saleFirst]] as const) {
      const onImport = vi.fn(async (rows: PortfolioStock[]) => {
        captured.push(rows);
        return true;
      });
      const { unmount } = render(<ImportTradesDialog onImport={onImport} />);
      await uploadCsv(csv, name);
      await waitFor(() => expect(screen.getByRole("button", { name: /Import 2 Trades/i })).toBeEnabled());
      fireEvent.click(screen.getByRole("button", { name: /Import 2 Trades/i }));
      await waitFor(() => expect(onImport).toHaveBeenCalledTimes(1));
      unmount();
    }

    const norm = (rows: PortfolioStock[]) =>
      rows.map(({ importedAt: _importedAt, ...rest }) => rest)
        .sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)));
    expect(norm(captured[0])).toEqual(norm(captured[1]));
    for (const row of [...captured[0], ...captured[1]]) {
      expect(row.entryDate).toBeUndefined();
      expect(row.acquisitionDateKnown).toBe(false);
    }
  });

  it("blocks invalid status rows, isolates blocked tickers, and requires explicit confirmation for unrelated valid tickers", async () => {
    const csv = [
      "Ticker,Stock Name,Market,Currency,Entry Date,Entry Price,CMP,Quantity,Exit Price,Exit Date,Status",
      "BADSTATE,Test,NSE,INR,,100,120,10,,,VOID",
      "BADSTATE,Test,NSE,INR,2026-01-01,100,120,2,,,Active",
      "GOOD,Good Co,NSE,INR,2026-01-01,50,60,5,,,Active",
    ].join("\r\n");
    const onImport = vi.fn<(rows: PortfolioStock[]) => Promise<boolean>>(async () => true);
    render(<ImportTradesDialog onImport={onImport} />);
    await uploadCsv(csv, "mixed.csv");

    await waitFor(() => expect(screen.getByText(/Blocked ticker \(not imported\): BADSTATE/i)).toBeInTheDocument());
    expect(screen.getByText(/Row 2: Status "VOID"/i)).toBeInTheDocument();
    const importBtn = screen.getByRole("button", { name: /Import 1 Trade/i });
    expect(importBtn).toBeDisabled();

    const confirmBox = screen.getByRole("checkbox", { name: /Confirm partial import/i });
    fireEvent.click(confirmBox);
    expect(importBtn).toBeEnabled();
    fireEvent.click(importBtn);
    await waitFor(() => expect(onImport).toHaveBeenCalledTimes(1));
    const imported = onImport.mock.calls[0][0] as PortfolioStock[];
    expect(imported.map((r) => r.ticker)).toEqual(["GOOD"]);
  });

  it("does not enable import when every ticker is blocked", async () => {
    const csv = [
      "Ticker,Stock Name,Market,Currency,Entry Date,Entry Price,CMP,Quantity,Exit Price,Exit Date,Status",
      "BADSTATE,Test,NSE,INR,,100,120,10,,,VOID",
    ].join("\r\n");
    const onImport = vi.fn<(rows: PortfolioStock[]) => Promise<boolean>>(async () => true);
    render(<ImportTradesDialog onImport={onImport} />);
    await uploadCsv(csv, "void-only.csv");

    await waitFor(() => expect(screen.getByText(/Blocked ticker \(not imported\): BADSTATE/i)).toBeInTheDocument());
    expect(screen.queryByRole("button", { name: /Import \d+ Trade/i })).toBeNull();
    expect(onImport).not.toHaveBeenCalled();
  });

  it("saves formula-error template XLSX files as manual quarantine review evidence", async () => {
    const wb = XLSX.utils.book_new();
    const sheet = XLSX.utils.aoa_to_sheet([
      ["Ticker", "Stock Name", "Entry Price", "CMP", "Quantity"],
      ["RELIANCE", "Reliance", 100, 110, 5],
    ]);
    sheet["C2"] = { t: "e", v: 0x0f, f: "1/0", w: "#VALUE!" };
    XLSX.utils.book_append_sheet(wb, sheet, "Sheet1");
    const out = XLSX.write(wb, { type: "array", bookType: "xlsx" }) as ArrayBuffer;

    const onImport = vi.fn<(rows: PortfolioStock[], evidence?: StatementEvidence) => Promise<boolean>>(async () => true);
    render(<ImportTradesDialog onImport={onImport} />);
    await uploadBuffer(out, "formula-err.xlsx");

    const saveBtn = await screen.findByRole("button", { name: /Save evidence for review/i });
    expect(saveBtn).toBeEnabled();
    expect(screen.queryByLabelText(/^Broker/i)).toBeNull();
    fireEvent.click(saveBtn);
    await waitFor(() => expect(onImport).toHaveBeenCalledTimes(1));
    expect(onImport.mock.calls[0][0]).toEqual([]);
    expect(onImport.mock.calls[0][1]).toMatchObject({ broker: "manual", route: "quarantine" });
  });

  it("allows saving statement evidence when all lots are skipped during preview", async () => {
    const csv = [
      "Symbol,Quantity,Buy Price,Buy Value,ISIN",
      "RELIANCE,5,100,500,INE002A01018",
    ].join("\r\n");
    const onImport = vi.fn<(rows: PortfolioStock[], evidence?: StatementEvidence) => Promise<boolean>>(async () => true);
    render(<ImportTradesDialog onImport={onImport} />);
    await uploadCsv(csv, "ambiguous-exchange.csv");

    await waitFor(() => expect(screen.getByRole("button", { name: /Save evidence for review/i })).toBeInTheDocument());
    fireEvent.change(screen.getByLabelText(/^Broker/i), { target: { value: "zerodha" } });
    const saveBtn = screen.getByRole("button", { name: /Save evidence for review/i });
    expect(saveBtn).toBeEnabled();
    fireEvent.click(saveBtn);
    await waitFor(() => expect(onImport).toHaveBeenCalledTimes(1));
    expect(onImport.mock.calls[0][0]).toEqual([]);
    expect(onImport.mock.calls[0][1]).toMatchObject({ broker: "zerodha", route: "quarantine" });
  });

  it("surfaces exact EvidenceConflictError message instead of generic connection/permission failure", async () => {
    const csv = [
      "Ticker,Stock Name,Market,Currency,Entry Date,Entry Price,CMP,Quantity,Exit Price,Exit Date,Status",
      "BADSTATE,Test,NSE,INR,,100,120,10,,,VOID",
    ].join("\r\n");
    const onImport = vi.fn<(rows: PortfolioStock[], evidence?: StatementEvidence) => Promise<boolean>>(
      async () => { throw new EvidenceConflictError("Conflicting statement charges, adjustments, or source metadata. Nothing was replaced."); },
    );
    render(<ImportTradesDialog onImport={onImport} />);
    await uploadCsv(csv, "conflict.csv");

    const saveBtn = await screen.findByRole("button", { name: /Save evidence for review/i });
    fireEvent.click(saveBtn);
    await waitFor(() => expect(screen.getByText(/Conflicting statement charges, adjustments, or source metadata/i)).toBeInTheDocument());
    expect(screen.queryByText(/Check your connection or permissions/i)).toBeNull();
  });
});
