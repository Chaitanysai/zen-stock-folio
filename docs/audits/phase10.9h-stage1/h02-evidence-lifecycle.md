# H02 — Summary evidence lifecycle and import order

Read-only analysis at HEAD `d884a58729435e906b24c9399b264dc665ff2c46`.

## The two physical forms of one Groww position

Groww's workbook carries the same open position twice:

- **Trade Level (detail)** — row 399 for HEROMOTORS, 144 units at 152.44, closing value 21,951.36, unrealised -7,390.08, closing date 2026-09-30. The statement importer treats this as an opening balance and attaches `statementBasis: "open-balance"`, `statementControl: [...sales, ...amounts]`, `statementSection: "Trade Level"`.
- **Scrip Level (summary)** — row 149 for HEROMOTORS, 144 units, avg buy 152.44, closing price 163.7, closing value 23,572.8, unrealised 1,621.44, closing date 2026-09-30. `statementImport.ts` lines 618-680 compares the detail row (corroboration) and, on mismatch, emits `statementBasis: "summary-open-unresolved"` with `statementEvidence` holding both observations.

Statuses in Stage 3:

| Sequence | Stored | Confirmed | Unresolved | Reconciled rows | Market INR |
|---|---:|---:|---:|---:|---:|
| Z I C D (incomplete first, duplicate summary last) | 410 | 346 | 0 | 409 | 79,637.98 |
| Z D C I (duplicate summary first, incomplete last) | 410 | 346 | 144 | 410 | 79,637.98 |

The confirmed units and market value are identical; the **classification** of the same opening differs by 144 units of unresolved review.

## Production code path that produces the split

1. `statementImport.ts` `parseStatementSheets` lines 640-680: for each ISIN, if detail and summary disagree or are missing, `lots.push({...c, unresolved: reason, evidence})` is added **for the first Scrip Level observation** and the detail row is spliced out. `statementEvidence` captures the list.
2. `statementImport.ts` `statementPreview` lines 755-771: each unresolved lot becomes a `PortfolioStock` with `statementBasis: "summary-open-unresolved"`, `statementEvidence`, `statementCost`, `statementValue`, `statementUnrealizedPnl`, `statementAsOf`, `reconciliationReason`.
3. `positions.ts` `findDuplicateImports` lines 499-573 filters incoming rows against stored rows:
   - `fillKey` is null for these rows, so `recordKey(row)` (lines 180-199) is the key.
   - `recordKey` includes `statementBasis`, `statementAsOf`, `statementCost`, `statementValue`, `statementUnrealizedPnl`, and `statementId`, but **not** `statementControl` and **not** `statementEvidence`.
   - Therefore the summary row (unresolved) and the opening-balance row (confirmed) do not collide; both can be accepted. The duplicate summary is skipped by `seenWithoutFill`.
   - A later complete import that supplies `statementControl` only enriches an **identical** stored sale row (lines 557-571), and only when `statementControl` is absent. The check requires `balanceControls.has(...)` where the key includes `source`, `market`, `isin`, `statementSection`, `statementControl`.
4. `positions.ts` `reconcileLots` lines 203-287:
   - `summary-open-unresolved` rows are excluded at line 226; they count as `summary-unresolved` issues.
   - `open-balance` rows with no `fillReference` go through `recordKey`; if a sale whose `recordKey` matches arrives first, the opening-balance row is skipped as a duplicate (`firstRecordWithoutFill`). Only the first record survives; provenance fields outside `recordKey` are never merged.
5. `positions.ts` `reconcileLots` lines 450-469 (summary corroboration):
   - A `summary-unresolved` row becomes `summary-corroborated` **only when `summary.statementEvidence.length === 1`**.
   - The evidence concatenates observations from the summary sheet and from the matched detail sheet. With a duplicate Scrip Level observation, `evidence.length > 1`, so the corroboration check never fires and the row stays `summary-unresolved` — the 144 units remain in review.
6. The corroboration also requires an active `open-balance` row in `activeIndexes` with matching `statementControl`, `statementCost`, `statementValue`, `statementAsOf`, `statementUnrealizedPnl`, `statementSection`, `isin` and `quantity`. If the detail row was skipped in favour of an earlier incomplete copy that lacks `statementControl`, the matching active row is absent and the summary stays unresolved in that order.

## Why the order flips the result

The source of the split is **which summary observation arrives first** and **whether the first admitted copy carries the control**.

- When a Scrip Level summary is parsed before the matching Trade Level detail, `parseStatementSheets` creates one unresolved lot with `statementEvidence` containing only the summary observation (length 1 if the detail is missing from that file). It becomes `summary-unresolved` in storage.
- A subsequent complete file re-parses to a corroborated open-balance row; the duplicate-summary filter compares `recordKey` and does not merge statement controls into the stored unresolved row, and the corroboration check fails because the stored row's `statementEvidence` has more than one entry or its active counterpart lacks a matching control.
- Reverse order: the opening-balance row is admitted first with `statementControl`; the later unresolved summary can be corroborated or is dropped as a duplicate, and the count stays 346.

In Stage 3 `fresh-ZCIC` and `fresh-ZICI` recon exports the unresolved row is absent; `retry-ZDCI` has one `summary-open-unresolved` row (HEROMOTORS, 144 units, reason `duplicate opening evidence`). My independent direct pipeline probe reproduced the same shape: `I then C` and `C then I` both keep one balance plus one summary with `summary-corroborated`; `D` (duplicate summary) yields `summary-unresolved` when it precedes or follows `I`. The exact 144 flip is therefore order-driven through the duplicate-key comparison and the evidence-length guard, not through a numeric calculation.

## Is there a persistent evidence ledger?

No. The application persists one mutable `PortfolioSnapshot`, dominated by `PortfolioStock[]`. Evidence fields (`statementEvidence`, `statementControl`, `statementBasis`, `statementCost`, `statementValue`, `statementAsOf`) are optional properties on a row. There is:

- no immutable transaction/evidence store;
- no statement file identity or source hash in the row;
- no summary-snapshot ID;
- no ordering-independent merge of observations for the same balance;
- no table of duplicate-evidence provenance beyond the array embedded in the first unresolved row.

Consequently the lifecycle of the 144-unit evidence is: **parse → embed on one unresolved row → first-in wins on `recordKey` → summary evidence never unioned with later corroborating copies → count is either excluded (unresolved) or admitted once (corroborated/open-balance), depending on arrival order.**

## Correct expected result

Approved policy (docs/audits/phase10.9g-stage1/e01-reconciliation-contract.md; 10.9D/10.9E/10.9F evidence) is that one corroborated Groww balance is counted **once** at its reported cost/value when every matching observation agrees, and is reported unresolved when detail is incomplete. In the Stage 3 Z-C sequences the complete statements contain both Trade Level and Scrip Level for HEROMOTORS, so the expected result is 144 confirmed units with 0 unresolved, regardless of order. The alternative order must not both confirm and re-report the same opening as unresolved.
