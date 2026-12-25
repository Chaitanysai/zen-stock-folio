# H01 — SaleProceeds data-flow trace

Read-only trace at HEAD `d884a58729435e906b24c9399b264dc665ff2c46`.

Input reproduced:

```
Symbol,Exchange,Quantity,Buy Price,SaleProceeds
RELIANCE,NSE,3,83,291
```

Expected economics: closed sale of 3 units, entry 83, exit 97, sale proceeds 291, realised profit 42.
Observed economics: open position, 3 units at 83 (cost 249), no exit, no proceeds, status Active.

## Path

1. **Workbook / CSV read** — `ImportTradesDialog.tsx` lines 96-128. All cell values arrive as raw strings or numbers. The file passes `validateWorkbookBuffer`. No header is interpreted here.
2. **First header row** — `ImportTradesDialog.tsx` line 128: the first non-empty row is taken as the header. `classifyLayout` (line 130; `csvImport.ts` lines 27-34) runs `inspectHeaders` on it.
3. **Header normalization** — `headerSchema.ts` lines 126-132. `SaleProceeds` → `saleproceeds` (no CamelCase split, punctuation removed).
4. **Canonical field mapping** — `headerSchema.ts` line 158 `fieldFor`. `saleproceeds` is not in `ALIASES` (lines 38-156; sale-family compact entries are only value/amount/quantity forms). Result: `field === undefined`.
5. **Ambiguity guard** — `headerSchema.ts` lines 183-185. The whole-word regex `\b(sell|sold|sale|sales|exit|direction|proceeds|redemption|debit|credit)\b` does not match the joined token, so `ambiguous` is empty and no collision is reported. (The spaced spelling `Sale Proceeds` does match and is rejected — see `h01-header-classification-map.json`.)
6. **Routing** — `classifyLayout` returns `statement` for a broker-shaped header (or `template` for a template-shaped header where the unknown column is silently ignored). The statement path calls `statementImport.ts` line 160 `parseStatementSheets`.
7. **Header detection** — `statementImport.ts` `detectHeaderRows` lines 173-199. The numeric evidence check counts `Quantity` and `Buy Price`; both are `NUMERIC_FIELDS`. Header is accepted.
8. **Column mapping / direction** — `lotsFromSheet` lines 256-458. `direction` column absent; `sellQuantity`, `sellDate`, `sellPrice`, `sellValue` absent. `hasSaleEvidence` is false (`line 392`), `purchaseOnly` is false, `sellValue` is `null`, `closed` is false (`line 412`).
9. **Quantity and price interpretation** — quantity 3 from `Quantity`; `derivedBuyPrice = 83`, `derivedBuyValue = 249`. The value 291 is never read: no mapped column holds it.
10. **Transaction construction** — a `StatementLot` with `closed: false`, `buyPrice: 83`, `sellPrice: null`, `sellValue: null`, `realizedPnl: null` is pushed (lines 428-454). No `remark`, no source-column map, no `statementEvidence`.
11. **Validation and admission** — `parseStatementSheets` returns no errors or exclusions. `hasBlockingErrors(report)` is false. `statementPreview` (lines 730-841) emits a `PortfolioStock`: `status "Active"`, `entryPrice 83`, `quantity 3`, `statementBasis "trade"`, `statementCost 249`, `cmp 0`, `acquisitionDateKnown false`.
12. **Persistence** — `Index.tsx` `handlePortfolioImport` lines 487-511 → `findDuplicateImports` accepts → `applySnapshot` appends to `snapshot.stocks`; the snapshot store persists the row. Nothing in the stored row records that the source workbook had a `SaleProceeds` column or what its value was.
13. **Portfolio calculations** — `positions.ts` `reconcileLots` line 203 counts the row in `activeIndexes` with no effective-quantity reduction. `valuation.ts` `portfolioTotals` values it once a mark exists.
14. **Holdings** — `Index.tsx` `activePos` lines 653-657; `PortfolioTable` shows 3 units at 83, status Open.
15. **Dashboard** — `Index.tsx` totals line 710; counted in priced capital / equity; no realised P&L from a sale.
16. **CSV / XLSX export** — `ExportPortfolio.tsx` lines 139-208 build raw and reconciled rows from the stored object; `Status` Active, `Exit Price` blank, `Reported/Calculated realised P&L` blank. The 291 does not reappear in either format.

## Point of failure

The first wrong decision is at **headerSchema.ts line 158** (`fieldFor` returning `undefined`) combined with the whole-word guard at **lines 183-185**. Everything after that is correct given the inputs: the importer builds the best row the mapped fields support. The defect is that an unsupported sale-bearing column is indistinguishable from an irrelevant column.

## Why the four original compact aliases passed

The previous remediation added compact `sellValue` entries for `SaleValue`, `SalesValue`, `SoldValue`, `SellValue` (and compact amount/quantity families). H01 demonstrates that the dictionary is a positive list: any other sale morphology (`SaleProceeds`, `NetSaleValue`, `GrossSaleValue`, `TotalSaleValue`, `SalePrice`, `SellingPrice`) behaves identically to the pre-fix state and is admitted as an open acquisition. The earlier fix closed individual strings, not the class of inputs.
