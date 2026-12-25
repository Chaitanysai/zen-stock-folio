# Where the financial behaviour changed

No recovered version establishes all the requested properties. The earliest demonstrated successes differ by metric. See historical-implementation-investigation.json for full revisions, blob IDs, raw calculations and the separate planner run. C means complete Groww, I lacks only the open detail, Z means Zerodha.

| Evidence | What worked | Where it failed |
|---|---|---|
| becc8c9 | Shared statement parser found both Groww blocks | All 509 lots classified closed. Z produced 9,793 apparent open units. Compact control stayed open. |
| 8ee7c85 and 1c0735e | Z closed gross −19,168.13 across 40 rows | No Z openings. Groww doubled to 288 and 35,093.94. |
| 7388ae7 and cdd1f44 parser | First tested correct Groww open quantity 144 and closed gross 17,546.97. Trade Level suppresses Scrip Level. | Missing detail yields zero without review. Z still lacks 202 units. Raw 368 lots precede listing resolution. |
| 7388ae7 planner | 363 resolved rows on C, exact repeat retains all 363, Z leaves C untouched | C then I replaces one and leaves zero open. I then C adds one and leaves 144. Same broker replacement loses history. |
| Release HEAD | Plain template parser available | All four compact controls and spaced Sale Value become Active with no exit. Statement module absent from checked release tree. |
| Local Phase 10.9F | Both complete sources now match the decimal baseline. Missing detail remains visible. | Mixed order loses evidence in one direction. Spaced aliases protected, compact aliases still missed. |

## Pipeline comparison

The old dialog resolved statement lots with the NSE map, attached occurrence fingerprints and converted resolvable lots to PortfolioStock. brokerImport.ts compared fingerprints or statementKey and replaced one source. Template rows used a simple append key. buildPositions grouped source, market and ticker, treating sold slices separately. The synthetic linked sale in 10.9a S1 left 10 active instead of six. A status labelled partial did not guarantee netting. Closed and open price differences depended on available cost and quotes. parseSnapshot already normalized stocks. ExportPortfolio produced a Portfolio sheet and CSV without today's reconciliation evidence.

The working tree retains the stock snapshot and separate template/statement routes. It replaces the old import planner with header inspection, listing resolution, row admission and append filtering. It adds structured controls, undated Z opening balances, historical unmapped rows, summary review and lot allocations. It no longer discards every Groww summary observation. Explicit execution, trade, transaction, order and parent references have different roles. Active and closed projections drive valuation. Export rebuilds reconciliation and independently projects value and cost. Snapshot normalization remains distinct from economic identity.

Historical source replacement made the last file decisive. Today equal sale economics are retained first, while the eligibility of a separate balance depends on discarded metadata. The order failure changes direction. The template fallback and legacy statement vocabulary already missed compact proceeds. The newer shared schema fixes spaced names but retains this gap. No evidence of a previously correct compact path regressing.

## Evidence limits

The F Stage 2 ending hashes match current statementImport, positions, csvImport and ExportPortfolio. The dialog differs. Stage 2.2 historical-baseline-limitations.json lacks authenticated pre-change bytes. The Stage 2 report demonstrates individual-file review and spaced alias cases. Those tests cannot establish mixed-source convergence or compact coverage. No exact introducing commit inferred between hashes. Historical tests in 7388ae7 include summary suppression, but their presence alone establishes no pass. Stage 3 challenge-browser.json, dialog and holdings images document local runs, not a production ledger. The 10.9b backup has no transaction history. The earlier synthetic ZIP inventories, AssistZF patches and worker bundle supply no stronger proof. No archived code restored.
