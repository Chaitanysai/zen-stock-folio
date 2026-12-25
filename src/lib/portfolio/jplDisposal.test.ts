import { expect, it } from "vitest";
import { parseSnapshot } from "../data/parseSnapshot";
import { parseStatementSheets, statementPreview } from "../statementImport";
import { findDuplicateImports } from "./positions";
import { project } from "./canonicalProjection";

// Trade facts from phase10.9h-stage2/main2-ZII-Reconciled.csv:408.
// A minimal header reconstruction, not the owner's original workbook.
it("retains the audited Groww JPL disposal exactly once across reimport and reload", () => {
  const report = parseStatementSheets([{ name: "Trade Level", matrix: [
    "Stock name|ISIN|Quantity|Buy date|Buy price|Buy value|Sell date|Sell price|Sell value|Realised P&L|Remark".split("|"),
    ["JIO PLATFORMS LIMITED", "INE0BJO01010", 8, "2026-10-28", 1391, 11128, "2026-11-09", 1410.5, 11284, 156, ""],
  ] }, { name: "Scrip Level", matrix: [] }], { fileName: "Groww.xlsx" });
  const { rows } = statementPreview(report, "groww", "NSE");
  expect(rows).toHaveLength(1);
  const stocks = findDuplicateImports([], rows).accepted;
  const saved = parseSnapshot(JSON.parse(JSON.stringify({ stocks, trades: [], alerts: [], watchlist: [] })))!;
  expect(findDuplicateImports(saved.stocks, rows).accepted).toHaveLength(0);
  const result = project(saved.stocks, null);
  expect(result.active).toEqual([]);
  expect(result.closed).toMatchObject([{ ticker: "JPL", quantity: 8, entryPrice: 1391, exitPrice: 1410.5,
    entryDate: "2026-10-28", exitDate: "2026-11-09" }]);
  expect(result.rows[0]).toMatchObject({ effectiveQuantity: 0, closedQuantity: 8, unresolvedQuantity: 0 });
  expect(result.realised).toBe(156);
});
