# ZenFolio V2 · Phase 10.9G Stage 3

**B. NOT ACCEPTED · 74/100.** Financial integrity, governance and zero unresolved P0/P1 gates fail. The threshold is 95 with every gate passing. This audit made no application changes. No release authorization is implied.

## Findings

### P1 · Unrecognized compact sale proceeds create open exposure

In the import dialog, choose Zerodha and NSE for this CSV.

```csv
Symbol,Exchange,Quantity,Buy Price,SaleProceeds
RELIANCE,NSE,3,83,291
```

The preview offers an open trade. Confirmation and reload retain three active units with ₹249 basis, no proceeds and no realised profit. Both raw and reconciled CSV and XLSX repeat it. Correct economics are a closed three-unit sale at ₹97 with ₹291 proceeds and ₹42 profit. An unsupported sale field should block or quarantine the row. This is a fresh variant beyond the four named aliases. The exact dictionary and whole-word checks in headerSchema.ts around line 183 miss this joined token. The importer processes the remaining purchase fields. See challenge.json and the four challenge-compact downloads.

### P1 · The order of equivalent summary evidence still changes reconciliation

Z is Zerodha, C complete Groww, I the same statement with the final trade detail removed, D complete Groww with a duplicate final Scrip Level row. Reload after each import.

| Order | Stored | Confirmed | Unresolved | Reconciled rows | Market INR |
|---|---:|---:|---:|---:|---:|
| Z → I → C → D | 410 | 346 | 0 | 409 | 79,637.98 |
| Z → D → C → I | 410 | 346 | 144 | 410 | 79,637.98 |

The second order reports the same opening as confirmed and outstanding for review. This is a classification and evidence defect. The portfolio does not count 490 confirmed units. The same split occurred in three of six permutations each for duplicate summaries and missing acquisition dates. Other tests quarantined incompatible closing marks in either order.

The summary key in positions.ts around line 180 excludes statementEvidence. Deduplication retains the first summary, while corroboration around line 452 requires exactly one Scrip Level observation. A duplicate summary bundles multiple observations under statementImport.ts around line 676. The first retained shape determines the outcome. The selected-field browser digest intentionally excludes the nested evidence and therefore cannot establish equality of the review decision. Compare retry.json, additional-overlap.json and the retry-ZICD and retry-ZDCI downloads. All four ZDCI files fail the independent review expectation.

### P2 · Conflicting reported profit passes admission

With the same three-unit sale, supply SaleValue of 291 and Realised P&L of 999 or −999, with Buy Price 83 and no explicit Buy Value. Both are admitted. The consistency check precedes derivation of gross purchase cost. History and calculated export columns show the correct ₹42 and separate reported fields retain the contradiction. Eight files show this distinction. No incorrect calculated profit was observed here.

### P2 · Dashboard geometry and notice

The light 1440×960 Dashboard's dark summary card begins near y=720 versus y=152 in the approved Phase 9.2 screenshot. The loaded records differ. DOM measurements independently put the second coverage line at offset 568 and the KPI row at 610. At desktop widths c2.css lines 87–95 pin the rail to row two. Index.tsx lines 955–958 inserts a second full-width notice before the KPI row. That notice follows the rail, leaving a large empty region. A corroborated-only case also says “Review them in Holdings” without identifying a pending item. Attribution to this phase is uncertain. No redesign was made.

The 28 Dashboard and Holdings views showed no page or main overflow, clipped headings or gutter mismatch. All 14 dialog checks retained visible keyboard focus and restored it on Escape. The dialog required horizontal scrolling, matching earlier measurements of 217px at 1440 and 593px at 320. Six accent tokens were exercised per view, with both themes, reduced motion and native 200% Chrome zoom. This was a geometry and sampled visual review. It did not certify every contrast pair, assistive technology or offscreen control.

## Independent controls

The historical ZIC versus ZCI split of 202 versus 346 units was reproduced by omitting stored enrichment only in a counterfactual harness. Current ordinary imports converge. The nine-unit sale remains closed. The full 144-unit opening counts once. Incomplete detail alone leaves it unresolved, with no invented acquisition. Original sequences passed 41/41 and the separate 40-sequence run passed 40/40. Expanded overlapping evidence exposed the P1 above.

The independent decimal oracle used protected trade, scrip and equity records and original Zerodha XML. Groww matched 140/140 ISIN groups. Gross realised INR was 17,546.97 Groww and −19,168.13 Zerodha, combined −1,621.16. The ₹0.0001 fee difference remains unadjusted. One zero-leg rights credit was quarantined. SILVERBEES contributed 122 units and TEMPSENS 80.

| Detail | Units | Unresolved | Cost INR | Market INR | Unrealised INR |
|---|---:|---:|---:|---:|---:|
| Incomplete | 202 | 144 | 80,219.74 | 65,076.70 | −15,143.04 |
| Complete | 346 | 0 | 102,171.10 | 79,637.98 | −22,533.12 |

All four named compact aliases blocked ambiguous templates with zero stored records and imported standalone sales after manual broker selection. Each closed three units at ₹97 and produced ₹42 profit. The original 360 header observations, 24 compact controls and 96 paired cases passed. The new routing matrix passed 260/264. The first raw parser check also counted 66 mixed cases that the dialog stops before parsing. Both results are preserved separately.

E02 passed the original 20 cases plus five new boundaries, including rejection of the original ₹144 mismatch. E03 passed 120 seeded permutations and rejected five identifier collisions. Separate replay, execution, missing identifier and parent cases are recorded. All six protected families passed. The misleading Groww filename on a reversed Zerodha workbook correctly stopped admission. The neutral filename yielded both expected openings.

Chrome generated 48 downloads. All 28 standard files passed, including both complete orders, incomplete detail and four standalone aliases. Overall 40/48 matched calculated economics and review expectations. Eight of those 40 retained contradictory reported P&L as described above. See independent-export-verification.json for per-file results. Chrome used isolated session storage and the real snapshot parser, with mocked provider hooks and intercepted network requests. All 26 financial reload comparisons preserved the selected fields, including defective states. No production persistence claim.

## Governance and release

Strict OpenSpec validation passed 7 of 13 changes. The six historical failures lack requirement deltas. No dedicated 10.9G change was located. The Stage 1 proposal and Stage 2 manifest support scope compliance. They do not establish formal OpenSpec compliance. See openspec-independent-assessment.json for names.

The build is **BLOCKED** by unavailable legitimate Firebase configuration. Seven guard tests passed. The existing standard build failure and current configuration availability were inspected. No credentials were introduced or deployment attempted. This is a separate release limitation and carries no financial penalty.

The worktree, existing evidence and protected inputs were preserved. Browser artifacts contain sanitized trading data and should stay local. Commands, exit codes, corrected harness failures and limitations are in independent-test-execution.json. Scores and gate decisions are in scorecard.json and mandatory-gates.json. Owner decision pending.
