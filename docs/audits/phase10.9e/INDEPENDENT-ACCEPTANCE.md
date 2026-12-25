# Phase 10.9E independent acceptance audit

**HOLD — Phase 10.9D is not accepted.** Six requirements passed the audited cases, three failed and one passed only in part. The genuine statements reconcile. Four adverse cases reproduced through the actual import dialog prevent acceptance. The negative cases used in-memory variations or synthetic CSVs. Neither original workbook contains the injected discrepancies.

## Acceptance blockers

| ID | Severity | Reproduction and observed impact | Evidence |
|---|---|---|---|
| E01 | High | Remove the Groww open trade from row 399 while keeping Scrip Level row 149. The dialog imports 366 sales and zero active holdings. It loses the independently reported 144 units and ₹14,561.28 of market value without a mismatch error. Removing the control instead triggers rejection. | [Dialog](negative-dialog.json), [parser](probes.json) |
| E02 | High | Increase only Trade Level E399 by ₹1. Reported total cost and both sheets’ closing amounts stay unchanged. The dialog imports 144 units at ₹22,095.36 cost despite ₹21,951.36 reported cost. Calculated unrealised P&L becomes −₹7,534.08 while reported P&L remains −₹7,390.08. | [Dialog](negative-dialog.json), [parser](probes.json) |
| E03 | High | A template with Trade ID 10 and Execution ID 11 stores ID 10 without a duplicate warning. On the statement path Trade ID and Trade.ID also pass together. The punctuated label is ignored. | [Header probes](probes.json), [dialog](negative-dialog.json) |
| E04 | High | Add Sell Value 230 to a valid two-unit ₹100 template. The dialog rejects the mixed layout. Change only that header to Sale Value, a recognized broker synonym. It accepts an Active holding worth ₹200 at cost and drops the sale evidence. | [Dialog](negative-dialog.json) |

**Source trace.** In src/lib/statementImport.ts lines 546–553 summary suppression checks instrument membership. A closed trade for the same ISIN satisfies that check. Lines 688–700 iterate surviving open details only, so an unpaired open summary is never tested. They validate closing value and P&L against reported totals while the preview uses the supplied buy price at lines 436 and 787. The two cost bases can disagree. For E03–E04, src/lib/portfolio/csvImport.ts lines 25–99 and src/lib/statementImport.ts lines 168–169, 202 and 233–239 use different alias sets and punctuation rules. The template routing pattern recognizes Sell Value and misses Sale Value. The dialog chooses the route before broker mapping.

## Ten-finding decision

| Finding | Decision | Independent observation |
|---|---|---|
| R109C-01 | Pass | Neutral filename recognized. Generic, lookalike and single-sheet controls stayed unknown. Mixed brokers and corrupt input rejected. |
| R109C-02 | Pass | 40 closed Zerodha symbols and two balances survived reload and export without invented dates. |
| R109C-03 | Fail | Genuine HEROMOTORS survives, but the open summary can disappear when its detail is absent. E01. |
| R109C-04 | Pass | 19 unmapped rows across six ISINs contribute ₹2,225.05. All 18 valued historical rows match the original financial records. The other row remains an explicit zero-economics exception. |
| R109C-05 | Partial | Distinct fields and correct genuine totals. E02 permits incompatible reported and calculated open costs into confirmed valuation. |
| R109C-06 | Pass | Original C49 is 1 unit, with zero buy and sell amounts. I49 is an Excel error of type e without a formula. The dialog disclosed the error and no valued rights holding appeared. |
| F108-01 | Fail | Exact duplicates and several normalized aliases rejected. E03 bypasses the identity check. |
| F108-02 | Fail | Valid template with ISIN accepted. E04 changes the route and lifecycle using an equivalent sale label. |
| F108-03 | Pass | Flat and floating-point near-flat sales were Sold. Opposite explicit profit and loss labels corrected from numeric prices. |
| F108-05 | Pass | Conflicting opening prices and quantities retained both versions and confirmed neither. Distinct fills, replay, linked partial and full sale, over-closure, ambiguous unlinked sales and disputed parents produced order-invariant results. Execution IDs were synthetic because the genuine reports lack them. |

## Independent financial reference

[oracle.py](oracle.py) reads ZIP entries and XML cell references directly using Decimal arithmetic. It does not import the application or its spreadsheet reader. [Reference results](oracle.json) were compared with [current application results](probes.json). The protected fixture inventory and original hashes were checked separately. No quote refresh or external financial validation was used.

| INR | Groww | Zerodha | Combined |
|---|---:|---:|---:|
| Gross realised | 17,546.97 | −19,168.13 | −1,621.16 |
| Open cost | 21,951.36 | 80,219.74 | 102,171.10 |
| Open market value | 14,561.28 | 65,076.70 | 79,637.98 |
| Unrealised | −7,390.08 | −15,143.04 | −22,533.12 |
| Reported charges | 12,104.17 | 2,384.1786 | 14,488.3486 |

Groww net after charges is ₹5,442.80. All 140 summary groups match 367 realised rows at paisa precision. An initial exact XML comparison exposed stored decimal differences of at most ₹0.00000000002. The comparison permits that measured difference. Zerodha charge components total ₹2,384.1785, ₹0.0001 below the summary. Other credits less debits are −₹1,113.8782 separately. Forty undated Zerodha sales are outside dated period buckets. Four Groww single-cell nonfinancial lines produce exclusions in the direct full workbook pass.

## Export, scope and reproducibility

[downloads.cjs](downloads.cjs) exercises the real React dialog and export component in network-blocked Chrome. It projects only the relevant statement cells into anonymized in-memory XLSX files, uses NSE for ambiguous listings and round-trips the application snapshot through JSON in memory. This does not test cloud persistence, live pricing, the authenticated shell or deployment. The originals were separately read directly for parser tests. Browser imports in Groww, Zerodha, Groww, Zerodha order yielded 367, 409, 409 and 409 stored rows. Fifty additional seeded, split, shuffled duplicate batches preserved quantities and gross results.

All [four downloads](downloads.json) were independently read using Python CSV or OOXML. Each had 409 rows. All 366 Groww sales matched by ISIN, description, units, dates, amounts and gross result. All 40 Zerodha closed aggregates matched by ISIN, units, cost, proceeds and result. Original 19,669 units equal 19,323 closed plus 346 active and zero unresolved. HEROMOTORS 144, SILVERBEES 122 and TEMPSENS 80 matched individually. An export can faithfully reproduce a bad import. These checks establish the genuine-file results only.

Run from the repository root with GROWW_BOOK and ZERODHA_BOOK set privately to the two protected files, ZF_FIXTURES to the 10.9C fixture directory, and PYTHON to Python 3.13. The scripts write audit outputs in their own directory. The checkpoint script is tied to this specific entry manifest. Use a separate copy for future audits.

1. Run python docs/audits/phase10.9e/checkpoint.py before and after. Compare [entry](entry.json) and [end](end.json).
2. Run python docs/audits/phase10.9e/oracle.py and node docs/audits/phase10.9e/probes.cjs.
3. Run node docs/audits/phase10.9e/downloads.cjs with and without --negative. Run node docs/audits/phase10.9e/verify.cjs to check the measured reference and adverse outcomes. Its successful exit confirms reproduction of failures. An initial negative-test CSV used literal escape characters and was discarded. The corrected two-line CSV passed the positive control.
4. The focused Vitest run passed 128 tests in eight files. Strict validation of phase109d-broker-statement-remediation passed. These checks do not cover all four blockers. No new full-suite, production build, deployment, Firestore or independent historical archive integrity claim is made.

## Preservation

The Phase 10.9D manifest digest matched the completion digest. The 3,312 expected file hashes, all 220 recovered and 2,127 baseline paths, two original workbook digests and four protected fixture digests were checked. Branch release/zenfolio-c2 and HEAD d884a58729435e906b24c9399b264dc665ff2c46 were preserved. The prior external stage2.patch reference remains unverifiable from its malformed digest. Changes are confined to this audit directory. No remediation, staging, historical cleanup or Git publication occurred.
