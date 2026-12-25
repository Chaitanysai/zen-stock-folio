# ZenFolio V2 | Phase 10.9F Stage 3 independent acceptance

**C. NOT ACCEPTED — 72/100.** The threshold is 95 and every mandatory gate must pass. Two P1 financial defects reproduced in Chrome. Strict OpenSpec validation also fails. No release authorization or human sign-off.

## What determines the decision

### P1 | The same opening changes value when import order changes

Load Zerodha, then two versions of the same Groww statement. Remove only the final HEROMOTORS opening detail from one version. Keep the supporting summary unchanged. Repeat in a fresh session with the order reversed. The economic evidence is identical. One 144-unit balance should appear once, with the same financial classification in either order.

| Groww sequence | Confirmed units | Review units in raw CSV | Confirmed cost INR | Market INR |
|---|---:|---:|---:|---:|
| Complete alone | 346 | 0 | 102,171.10 | 79,637.98 |
| Incomplete then complete | 202 | 288 | 80,219.74 | 65,076.70 |
| Complete then incomplete | 346 | 144 | 102,171.10 | 79,637.98 |

The two sequences differ by 144 confirmed units, INR 21,951.36 cost, INR 14,561.28 market and INR 7,390.08 unrealised loss. The additional review units refer to the same balance. They are not additional holdings. Reconciled CSV shows 202 counted plus 144 review units in the first mixed order, and 346 counted plus 144 review in the reverse. Gross realised P&L stays unchanged.

The missing-detail import lacks the matching control on historical sales. The subsequent complete import skips all 366 existing sales, retaining the old metadata. Its newly corroborated opening encounters an ambiguous overlap. In reverse, the matched sales survive and the new summary remains alongside the confirmed opening. See [browser sequences](challenge-browser.json) and [control lineage](control-lineage.json). The direct original-workbook probe reproduces the same ordering effect independently of the UI.

Review statementImport.ts lines 730–735 and 813, and positions.ts lines 177–197, 335–338 and 519. A correction must reconcile observations for the same balance deterministically, preserve provenance and prevent stale or superseded evidence adding quantity. Verify both orders, partial corrections and subsequent exact replays.

### P1 | Compact sale headers silently become open purchases

In the import dialog, supply the following CSV. Compare the final header with Sale Value.

```csv
Ticker,Stock Name,Entry Price,CMP,Quantity,ISIN,SaleValue
RELIANCE,Reliance,100,105,2,INE002A01018,230
```

Sale Value, Sale_Value and Sale-Value were blocked as mixed formats. SaleValue, SalesValue, SoldValue and SellValue were accepted as Active with two units and no exit price. This creates INR 200 cost, INR 210 marked exposure and INR 10 unrealised gain. If the proceeds represent a complete sale, gross profit would be INR 30 and open quantity zero. With ambiguous direction the safe expectation is rejection or review.

The alias dictionary and word-boundary check in headerSchema.ts lines 92–95, 123–131 and 164–183 miss compact labels. csvImport.ts lines 27–34 then permits template routing. Recognize or block these names before assignment and verify column reversal. See [browser input outcomes](challenge-browser.json). A separate zero-proceeds probe also remained Active without explicit direction. The economic intent of that zero is uncertain.

## Independent method and controls

The audit checked current source, original worksheet rows in memory, protected sanitized records, actual mounted components and file downloads. It reused the existing fixture adapter and isolated browser bootstrap for input shape and local service substitutes. New probes, order challenges, independent decimal calculations and read-back checks supplied the decision evidence. Historical reports supplied reference points only. Original workbook variations never went to network services.

- [E01](e01-opening-position-verification.json) **FAIL overall**. The exact omission, repeated identical import, missing cost/date, invalid detail, unknown listing, quantity/value conflicts, duplicate control and reverse rows all kept unsupported values out of confirmed totals. The omission alone retains 144 units with a warning, no invented trade ID, date or price and separately reported value. A zero internal placeholder has unknown basis. Two distinct disputed summary observations survive for review. The mixed-version result above prevents acceptance.
- [E02](e02-price-consistency-verification.json) **PASS within tested scope**. The original E399 increase produces 153.44 × 144 = 22,095.36 against 21,951.36 and was rejected. All 20 variations met their expected classification. Gross ±0.011 and average ±0.005 passed. ±0.0111 and ±0.0051 did not enter confirmed valuation. The pre-round floating-point guard is capped at 1e-10. Accepted boundary costs vary from reported cost by the allowed residual. Gross plus a fee was rejected. Omitting fee metadata preserved gross without asserting net.
- [E03](e03-identity-collision-verification.json) **PASS within tested scope**. Conflicting normalized identifiers failed in both orders. Trade and execution remained distinct. Two fills under one order survived. Repeated identical executions deduplicated. Indistinguishable blank-ID duplicates collapsed to one. All 120 seeded permutations passed. No uniqueness guarantee is possible for indistinguishable source rows.
- [E04](e04-sale-alias-verification.json) **FAIL overall**. The original spaced aliases and all 96 named combinations passed. Partial and excess cases did not turn into purchases. Missing direction, conflicting legs, the three-row sample and unrelated data were checked. Compact labels bypassed the guard.

[Six protected families](protected-regression-results.json) passed using the original assertions. R109C-01 structural recognition, R109C-02 Zerodha opening balances, R109C-04 historical unmapped rows, R109C-06 rights and typed Excel errors, F108-03 break-even lifecycle and F108-05 conflicting revisions all passed. The evidence names each executed test, including both R109C-06 controls.

## Financial reconstruction and downloads

[Decimal oracle](independent-financial-oracle.json) reads the protected JSON using decimal numbers. For Groww, 3,168,854.48 proceeds less 3,151,307.51 purchases yields 17,546.97. All 140 distinct ISIN groups matched on quantities, cost, sale and profit, with maximum raw residual 0.00000000002. One zero-economic rights row is excluded. For Zerodha, 1,498,843.10 less 1,518,011.23 yields -19,168.13. Combined gross is **-1,621.16 INR**.

| Opening | Units | Cost INR | Mark × units INR | Unrealised INR |
|---|---:|---:|---:|---:|
| HEROMOTORS | 144 | 21,951.36 | 14,561.28 | -7,390.08 |
| SILVERBEES | 122 | 34,497.94 | 16,756.70 | -17,741.24 |
| TEMPSENS | 80 | 45,721.80 | 48,320.00 | 2,598.20 |
| Original | 346 | 102,171.10 | 79,637.98 | -22,533.12 |
| Missing detail, counted only | 202 | 80,219.74 | 65,076.70 | -15,143.04 |

Zerodha Equity XML C15 contains 2,384.1786. C24:C33 sum to 2,384.1785. The difference of **0.0001 INR** precedes import. Preview uses the reported amount, producing -21,552.3086 before separate adjustments. Broker rounding is unknown. No effect on gross, holdings or equity exports was found. Equity downloads do not carry the aggregate fee or preview net.

[All eight protected exports](export-verification.json) passed. Raw CSV, raw XLSX, reconciled CSV and reconciled XLSX each passed for original and missing-detail inputs. Python parsed downloaded CSV and zipped worksheet XML independently. All 409 rows were accounted for, including a multiset match of 406 sales and no invented Zerodha dates. 19,669 units equal 19,323 closed plus 346 confirmed, or 19,323 closed plus 202 confirmed and 144 unresolved. Raw denotes stored records, not a copy of every workbook cell. The six additional CSV controls expose the mixed-order defect.

[Surface review](cross-surface-reconciliation.json) covers preview, in-memory confirmation, snapshot serialization and reload, history, Holdings, inspector, Dashboard, analytics and charts. Holdings showed exact market, cost and unrealised values. Dashboard uses rounded secondary amounts. Analytics showed 406 closed trades. The monthly chart shows dated Groww results separately from the combined result. History was sampled visually and the complete economic comparison was made on downloads. The first original inspector sample selected a historical sale. The follow-up isolated the actual opening at 152.44 with a 101.12 mark. The summary inspector showed 144 with unknown purchase date and price. Remote persistence was excluded.

## Accessibility and visual findings

The revised message was present in both themes and accurately described the isolated review scenario. The generic confirmation still calls 367 records trades, including a summary. The warning is available through an alert. Both the dialog title and description were accessible by role. Focus outlines were visible, Shift+Tab returned to the exchange selector and Escape restored the opener. No screen-reader session was performed.

**P2 accessibility blocker.** The entire dialog scrolls horizontally, including the notice, not just its data table. An 839-pixel fieldset sits inside 887 pixels of scrollable content. The visible area is 670 pixels at desktop and 294 pixels at 320. Genuine 200% zoom still requires 217 CSS pixels of horizontal travel, with greater physical travel. Arrow keys on the focused summary reached the end at both tested widths. The text is reachable but reading requires two-axis scrolling. Constrain the explanatory area and isolate table scrolling. See [dialog capture](dialog-light.png) and [keyboard measurements](keyboard-and-geometry.json).

**P2 visual regression in the unresolved state.** At 1440 pixels the warning pushes the KPI row from y=152 to y=720.19 while the rail stays at y=152. The full-width notice interacts with the fixed second-row rail. See [Dashboard capture](overview-dark-1440.png), Index.tsx 952–955 and c2.css 88–95. No claim is made about when the layout issue originated.

The [visual matrix](visual-baseline-comparison.json) covers Dashboard and Holdings at 1920, 1440, 1024, 768, 390 and 320 plus native 200% zoom, both themes, six accent tokens and reduced motion. No root/main overflow, heading clipping or gutter mismatch was measured in 28 views. Dialog checks covered the same widths and both themes, with six accent controls separately. This was a geometry and visual review against the established direction, without a pixel-identical Phase 9.2 reference.

## Engineering, scope and security

[Commands and outcomes](engineering-verification.json) record 174 focused passes and 2,093 integrated passes, zero failures and 27 skips across three emulator-gated files. Counts overlap. Both TypeScript checks and lint exited zero. Rules and migration integrations require writes excluded by this brief. The first Python invocation shadowed a standard library name. Isolated mode resolved it. No test timeout or assertion was changed.

The ordinary build remains unverified. The checkout lacks legitimate Firebase Web configuration required before bundling. This is a local setup limitation and an unresolved reproducibility requirement. A synthetic artifact cannot prove release parity.

Production dependency audit found zero issues. The full audit found two moderate findings through development-only typography 0.5.20 and its nested selector parser 6.0.10. The root parser is 6.1.6. No matching production runtime path identified. [First advisory](https://github.com/advisories/GHSA-rj75-hqrm-r3gf) and [second advisory](https://github.com/advisories/GHSA-67xj-gfww-g738) concern selector parsing CPU exhaustion. Version 6.1.6 covers both 6.x ranges. No upgrades performed.

The original messaging-only scope did not cover worksheet offsets and quarantine admission. Stage 2.2 explicitly authorized preserving them. The separate model, positions and export approval was already recorded. Missing pre-Stage 2 copies of ExportPortfolio.tsx, ImportTradesDialog.tsx, csvImport.ts, positions.ts and statementImport.ts limit historical line attribution only. They do not prove unauthorized changes or prevent present functional and preservation checks.

## Score and mandatory gates

| Category | Score |
|---|---:|
| Visual design and consistency | 20/25 |
| Functional completeness | 15/20 |
| Financial integrity | 12/20 |
| Accessibility and responsiveness | 10/15 |
| Engineering quality | 8/10 |
| Security and release readiness | 7/10 |
| **Total** | **72/100** |

[Gate results](mandatory-gates.json) — Anti-AI-Slop **PASS** within visual review, financial integrity **FAIL**, security clearance **PASS within tested scope**, repository preservation **PASS**, OpenSpec governance **FAIL** (7 passed, 6 historical failures, no accepted waiver evidenced), zero unresolved P0/P1 **FAIL** (two P1).

[Preservation](repository-preservation.json) verified release/zenfolio-c2 at d884a58729435e906b24c9399b264dc665ff2c46, empty staging, all 3,464 prior paths, 2,734 status entries and six external input hashes. No application, test, config, dependency or historical changes. No staging, commit, merge, push, deployment or production writes.

**Recommendation.** Authorize a separate correction for the two P1 cases, then retest both sequences and all sale routes. Resolve reflow, the KPI gap and governance before reconsidering acceptance. [Blocker register](remaining-blockers.json) records reproductions, impact and ownership. No remediation or release preparation started.

