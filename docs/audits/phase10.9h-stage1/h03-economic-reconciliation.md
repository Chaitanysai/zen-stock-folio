# H03 — Realised P&L economic reconciliation

Read-only analysis at HEAD `d884a58729435e906b24c9399b264dc665ff2c46`.

## Reproduction

```
Symbol,Exchange,Quantity,Buy Price,SaleValue,Realised P&L
RELIANCE,NSE,3,83,291,999
```

`parseStatementSheets` returns no errors. `statementPreview` returns one row: `Sold Profit`, entry 83, exit 97, quantity 3, `statementCost 249`, `statementValue 291`, `statementPnl 999`.

Two facts coexist in the same stored row:

| Value | Amount |
|---|---:|
| Derived acquisition cost (3 × 83) | 249 |
| Reported sale value | 291 |
| Derived realised P&L (291 − 249) | 42 |
| Reported realised P&L | 999 |

The exported CSV shows both `Reported realised P&L` (999) and `Calculated realised P&L` (42). Nothing in the row or the export states that they disagree.

## Why the check is skipped

`src/lib/statementImport.ts` lines 342-362:

```ts
if (!options.summary) {
  const differences:string[]=[];
  const check=(leg,calculated,reported)=>{ ... };
  if (buyPrice!==null) check("gross buy",buyPrice*quantity,buyValue);
  if (sellPrice!==null) check("gross sale",sellPrice*quantity,sellValue);
  if (cmp!==null) check("market value",cmp*quantity,marketValue);
  if (buyValue!==null && sellValue!==null) check("gross realised P&L",sellValue-buyValue,realizedPnl);
  if (buyValue!==null && marketValue!==null) check("unrealised P&L",marketValue-buyValue,unrealizedPnl);
  ...
}
```

The gates that compare a *derived* cost with a reported figure use the **raw** `buyValue` variable, not `derivedBuyValue`. With no `Buy Value` column, `buyValue` is `null`, so:

- "gross buy" is not checked at all;
- "gross realised P&L" is not checked at all;
- "unrealised P&L" is not checked at all.

Only the terms whose inputs are present are evaluated. Once the row passes, the derived values are computed at lines 365-369 and stored. The reported P&L is never compared with them afterwards.

With an explicit `Buy Value` column (`Buy Price 83, Buy Value 249, SaleValue 291, Realised P&L 999`) the row is rejected with `gross realised P&L calculated 42, reported 999, difference 957`. The guard therefore exists but depends on a buy-value column that many broker statements do not include. Observed tolerance outcome: 42.01, 42.02 and 41.99 are all admitted silently.

## Where P&L is actually computed

- `src/lib/portfolio/valuation.ts` `realisedPnlInr` (line 399): `(exitPrice − entryPrice) × quantity × fx` for closed rows with known cost. **Never reads `statementPnl`.**
- `src/data/sampleData.ts` `calcProfitLoss`: same formula for closed rows; used by `TradeHistory`, `TradeAnalytics`, risk tile.
- `src/components/ExportPortfolio.tsx` lines 176-180: export has separate `Reported realised P&L` and `Calculated realised P&L` columns, built with `plOf(s)` and `s.statementPnl`.
- `src/pages/Index.tsx` line 716: `realisedRows` filter and sum `realisedPnlInr`, i.e. the calculated value.

So reported and calculated values are **retained**, **not authoritative**, and **never compared for reconciliation status** after admission.

## State of the ten questions

| Question | Answer |
|---|---|
| Broker-reported P&L treated as authoritative? | Admitted as truth without consistency proof; not used for totals. |
| Transaction-derived P&L calculated independently? | Yes (`realisedPnlInr`, `calcProfitLoss`, export `plOf`). |
| Both values retained? | Yes: `statementPnl` and derived values. |
| Contradictory values generate reconciliation warnings? | Only in the narrow case where both raw buy and sell values exist; otherwise silent. |
| Rounding vs material differences distinguished? | No distinct status; a whole-lot tolerance of 0.011 is used. |
| Charges and taxes included consistently? | No — statement-level only; row P&L gross; net figure only in report aggregate. |
| Partial sales allocate acquisition cost? | Linked closures do via `reconcileLots` effective quantities; reported `statementPnl` is not scaled. |
| Over-closures detected? | Yes (`positions.ts` line 424). |
| Double counting? | No confirmed double count; each counted closed row contributes once. |
| Exports preserve reported and calculated separately? | Yes — both columns exist and differ; no status column. |

## Proposed reconciliation contract

Target: a row can carry a **reported** figure, a **calculated** figure, and a **reconciliation status** without either value overriding the other.

1. **Keep both values verbatim.** `statementPnl` remains the broker assertion. The calculated value is a projection from `entryPrice × quantity` and `exitPrice × quantity` (and, where a defined charge allocation exists, charges).
2. **Evaluate consistency after derivation, unconditionally.** Run the gross-realised comparison whenever a sale value exists and any acquisition cost is derivable (from `buyPrice` or `buyValue`). The row's arithmetic contract must hold for the values the row itself supplies.
3. **Classify, do not force equality.**
   - `EQUAL` — difference within 0.011.
   - `WITHIN_ROUNDING` — difference explained by documented per-unit rounding (e.g. buyValue derived from a rounded unit price).
   - `MATERIAL_DIFFERENCE` — difference outside tolerance; admit for its calculated economics and surface a review flag. Never rewrite the reported number.
   - `NOT_COMPARABLE` — one side missing (e.g. acquisition cost unknown); keep both unknown, never zero.
   - `NOT_APPLICABLE` — open row.
4. **Expose the status on the row, in review, and in exports** (`export` already has both columns; add a status column and keep existing names intact).
5. **Charges stay separate.** Statement-level charges remain unaffected; do not deduct them from `statementPnl` or from calculated P&L.
6. **Do not change existing tolerances.**

The first stage is the missing comparison: use `derivedBuyValue` in the buy-side and P&L checks rather than requiring a raw `Buy Value` column, and store the reconciliation status. Any stronger admission rule is a separate decision because the approved policy says broker-reported values need not equal calculated values.
