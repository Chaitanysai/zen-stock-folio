# Phase 10.9G Stage 2 continuation

**B. ENGINEERING COMPLETE WITH DOCUMENTED EXCEPTIONS — NOT READY FOR ACCEPTANCE.**

The production build remains unverified. The recorded Vite build exited 1 at the Firebase configuration guard. Only the example environment file was present and the required variables were unavailable in the shell. No configuration changes or build retry. Stage 3 has not started.

## Scope and provenance

The incoming worktree contained 69 modified tracked files and 2,817 untracked files, with nothing staged. Against the checkpoint, six existing files changed and 74 paths appeared under this audit directory. The reported 13 counts six source/test files plus seven original scripts, excluding their evidence. The checkpoint stores hashes, not before-text. The reported +422/−14 cannot be verified from HEAD because four files were already untracked and two already modified. See continuation-status.json for the full incoming inventory and preservation comparison. The continuation added only evidence and verification scripts.

| Existing changed path | Reviewed behavior |
|---|---|
| src/lib/statementImport.ts | Binds balances and sales to statement controls and validates sale legs |
| src/lib/portfolio/positions.ts | Enriches matching duplicate sales, preserves summary evidence and distinguishes corroborated openings |
| src/pages/Index.tsx | Saves enrichment even when no new transaction is added |
| src/components/ExportPortfolio.tsx | Separates unresolved quantities from corroborated evidence |
| src/lib/portfolio/headerSchema.ts | Maps compact aliases to gross sale value |
| src/lib/statement109d.test.ts | Exercises replay, mismatched evidence, ambiguity and standalone sales |

Original audit scripts were browser.cjs, sale-browser.cjs, reader.cjs, orders.cjs, order-check.cjs, headers.cjs and protected.cjs. All inherited artifacts remain in place. The changed-path manifest is still authoritative for source hashes.

## Reconciliation

The earlier duplicate filter lost evidence connecting a historical nine-unit sale to its statement. The corrected logic retains the sale and preserves the independent 144-unit opening. Summary evidence alone contributes no confirmed cost or value. Once corroborated, the raw summary remains excluded and the reconciled export omits it. The earlier evidence-only replay restored control without adding rows.

| Scenario | Confirmed | Unresolved | Cost INR | Value INR | Unrealised INR | Gross realised INR |
|---|---:|---:|---:|---:|---:|---:|
| Zerodha plus incomplete Groww | 202 | 144 | 80,219.74 | 65,076.70 | −15,143.04 | −1,621.16 |
| Both arrival orders with complete detail | 346 | 0 | 102,171.10 | 79,637.98 | −22,533.12 | −1,621.16 |

The decimal oracle was recomputed from protected broker fixtures and Zerodha worksheet XML. Groww matched 140/140 ISIN groups and contributed ₹17,546.97 gross. Zerodha contributed −₹19,168.13. Its ₹0.0001 fee discrepancy remains. Values use statement marks without live quotes.

All 11 offline Chrome reloads preserved financial state. Initial Zerodha reloads removed 42 empty entryDate properties per run under parseSnapshot, without supplying acquisition dates. Browser record hashes vary across sessions. The financial comparison covers units, basis, market value, unrealised and realised amounts, closed quantities, issues and control counts. The deterministic sequence harness also produced one shared mixed-order digest. See resume-browser.json and e01-evidence-preservation.json.

## Downloads and classification

The two manifests identify 16 files. Eight cover the two complete orders, four cover incomplete detail and four cover a synthetic sale. Each scenario includes raw and reconciled CSV and XLSX. The 12 earlier unprefixed broker files are byte-identical to their verified counterparts. export-verification.json identifies files and digests. cross-surface-reconciliation.json checks each against the fixture records and the retained browser views. All 16 passed. Each broker file contains 406 historical sales, 19,323 units and ₹4,667,697.58 proceeds. The single zero-cost, zero-proceeds rights credit was quarantined before import. Raw exports represent stored records. They do not include that credit.

SaleValue, SalesValue, SoldValue and SellValue alongside template fields trigger the application's explicit ambiguity error. All four attempts left zero rows. In a standalone CSV, selecting Zerodha and NSE let each alias close two units bought at ₹100 for ₹230 gross, or ₹30 profit. The existing sale downloads and views confirm zero open exposure. The earlier timeout waited for automatic broker detection. See resume-sales.json and browser-sale.json.

## Verification and retries

The focused tests passed 2/2 and the integrated suite passed 233/233 in 11 files. Separately, E01 passed 41/41, E02 20/20, E03 120/120, E04 360/360, compact 24/24, paired 96/96 and protected families 6/6. Counts overlap. See engineering-verification.json for commands. Ten regenerated evidence objects matched the originals.

Retained failures include the initial red tests, duplicate declaration lint error, browser detection timeout, sale harness syntax error and premature reader run before browser-sale.json existed. Corrected runs are recorded separately. The continuation's initial raw digest assertion exposed empty date normalization. The retry retained both hashes and recorded every changed field. The first record comparison included the quarantined credit and omitted the currency symbol in the negative display check. The retry explicitly verifies that single exclusion and the signed display. No application, tolerance or test changes were made during continuation.

Offline Chrome used session storage, the real snapshot parser and mocked external services. No live broker, production database, Firestore or existing user portfolio was used. Owner review remains pending.
