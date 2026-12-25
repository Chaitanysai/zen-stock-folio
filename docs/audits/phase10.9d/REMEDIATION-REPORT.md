# Phase 10.9D — Groww and Zerodha statement remediation

**Local engineering implementation finished. Owner review pending.** All ten finding IDs have changes and regression coverage. A real production-configured build, emulator-backed checks and repository-wide strict OpenSpec validation remain unverified or unsuccessful. This is an engineering report. Independent acceptance and release were outside scope.

## Measured results

The importer was exercised on the exact protected Phase 10.9C data assembled into worksheet matrices. A second local pass read the original workbooks using the installed SheetJS reader and checked their SHA-256 digests. Both paths produced the same financial figures. The browser used reconstructed sanitized XLSX inputs and the explicit NSE choice for ambiguous current listings. This selection does not establish the historical execution exchange.

| INR unless noted | Groww | Zerodha |
|---|---:|---:|
| Source rows | 367 realised and 1 unrealised | 41 equity aggregates |
| Valued closed rows | 366 | 40 |
| Confirmed open units | 144 | 202 |
| Cost | 21,951.36 | 80,219.74 |
| Market value at statement prices | 14,561.28 | 65,076.70 |
| Unrealised | −7,390.08 | −15,143.04 |
| Gross realised | 17,546.97 | −19,168.13 |
| Reported charges | 12,104.17 | 2,384.1786 |
| Gross less reported charges | 5,442.80 | −21,552.3086 |
| Other credits less debits | Unavailable | −1,113.8782 |

Gross less charges is a calculated comparison. Other debits and credits are separate. The ten charge components in the 10.9C breakdown sum to ₹2,384.1785. The summary is higher by ₹0.0001, one fourth-decimal unit. The parser keeps the reported figure. No charges were allocated to individual lots. The open balances represent statement marks, with no live-price verification.

The combined gross realised result is −₹1,621.16. Open unrealised is −₹22,533.12. Their sum before charges is −₹24,154.28. The monthly chart correctly contains ₹17,546.97 of dated realised results and discloses 40 sales without exit dates. Those Zerodha aggregates still contribute to the source totals. No dates were invented to place them in a month.

## Evidence and implementation decisions

- [Historical investigation](integration-archaeology.json) compares the four requested revisions against the worktree. The old parser had useful matrix and summary handling, with unsafe lifecycle defaults and weaker allocation protection. The exact first commit is uncertain where worktree changes lack a committed boundary.
- [Defect register](defect-register.json) maps R109C-01 through 06 and F108-01, 02, 03 and 05 to changes and checks. Nine initial failing tests covered ten findings in grouped scenarios. A later test exposed missing typed gross and net controls. The historical first-winner and contradictory status expectations were changed to the approved policy.
- [Groww](groww-remediation.json) matched all 140 realised ISIN groups by quantity, cost, proceeds and P&L. The scrip summary supplies controls only. HEROMOTORS 144 is corroborated by the independent open section and scrip amounts. A matching historical purchase date and price alone cannot authorize a deduction.
- All 19 skipped records across six absent master entries have individual outcomes keyed by sanitized fixture row. Eighteen preserve the original description, ISIN, dates, quantity and amounts as closed UNMAPPED history. They recover ₹2,225.05. The underlying corporate-action and listing histories remain unproven. Four additional one-cell nonfinancial lines in the original Trade Level sheet generated quantity exclusions at rows 396 and 401–403. No corresponding trade is missing.
- Both the protected rights record and original Scrip Level C49 contain a quantity of **1**. The evidence differs from the zero-quantity premise. Buy and sell values are zero. I49 is a literal Excel error of type e with no formula. The importer exposes the error and excludes this row from valued positions. Its evidence remains in the source and diagnostics. It is absent from the 409 stored-row download. The harness also tests blank, text, numeric and cached formula states.
- [Zerodha](zerodha-remediation.json) preserves TEMPSENS 80 and SILVERBEES 122, including the mixed sale and open row. Unit basis on an aggregate is a derived average. No execution, timestamp or trade ID was generated. Structural recognition uses the Equity signature with the companion sheet.
- [Header validation](header-validation.json) and [routing](template-routing.json) record collisions and negative cases. A distinct pair of Buy Quantity and Sell Quantity represents different legs and requires equality. Duplicate quantity aliases are rejected. ISIN alone no longer diverts a valid template.
- [Identity](transaction-identity-verification.json) and [conservation](quantity-conservation.json) cover new and stored conflicts. A shared resolver labels flat sales Sold within eight machine epsilons at the input price scale. Signed arithmetic stays separate from the label. The valuation and broker merge modules remain unchanged.
- [Financial results](financial-reconciliation.json) compare original and sanitized measurements. [Property checks](property-test-results.json) cover 1,600 synthetic permutations plus 60 genuine fixture shuffles. Trade execution identities are synthetic checks because these reports lack execution ledgers.
- [Export read-back](export-verification.json) covers actual raw and reconciled CSV and XLSX downloads. Each clean download has 409 rows, 19,669 original units, 19,323 closed units and 346 open units. Two extra conflicting openings appear in both raw downloads with reasons and zero effective units. Both reconciled downloads omit them. The export panel discloses omissions. Review raw mode for individual exclusions. Statement-level charges are shown in import preview and the evidence, without repeating charges as transaction amounts.
- [Browser](browser-verification.json) and [accessibility](accessibility-verification.json) cover Dashboard, Holdings, Performance, Charts and Export in two themes at 100% and native 200% Chrome zoom. The checks found no document or main horizontal overflow, left gutter mismatch, script errors or unnamed buttons under the recorded heuristic. Dashboard and Holdings showed all three positions. Charts displayed the dated results and undated disclosure. The authenticated whole-site emulator workflow, pixel comparison and assistive technology testing were outside this isolated check.

## Engineering verification and limitations

[Run register](engineering-verification.json) records commands, exits, warnings and intermediate failures. Focused tests passed 128 of 128. The integrated suite passed 2,047 tests with 27 skipped across three emulator suites. Both TypeScript checks and ESLint passed. The standalone rules and migration workflows require prohibited writes and were left off. The default production build failed because required Firebase configuration is absent. The separate synthetic production-mode build passed with chunk-size and mixed-import warnings. No synthetic artifact was served.

[Dependency audit](dependency-audit.json) reports two moderate findings involving postcss-selector-parser and @tailwindcss/typography, with no high or critical findings. [OpenSpec validation](openspec-validation.json) passed for the approved change. Six historical changes still lack requirement deltas. They were left untouched. See [remaining limitations](remaining-blockers.json) and [privacy controls](security-and-privacy.json).

## Reproduction

Use the existing checkout with installed dependencies. Set ZF_FIXTURES to the protected sanitized-fixtures directory in the owner's Phase 10.9C temporary storage. Verify all four digests against [the inventory](regression-fixture-inventory.json). Keep original paths private. For the secondary measurement only, set GROWW_BOOK and ZERODHA_BOOK to the original local paths. The scripts do not need live accounts. Run from the worktree root.

1. Run the focused-final command in [commands.tsv](commands.tsv), then the app, functions, lint and integrated-final commands. The fixture tests deliberately fail if the protected inputs are absent or altered.
2. Run node docs/audits/phase10.9d/measure.cjs, then properties.cjs, routing.cjs and browser.cjs from the same directory prefix. These regenerate their own local evidence. The browser harness uses local Chrome, mocked persistence, blocked network and temporary profiles. The harness reads the test matrix definitions and assembles sanitized workbooks in memory.
3. Use the recorded build and OpenSpec commands. Never serve the synthetic build. The dependency audit sends only package dependency metadata.
4. Run Python 3.13 on docs/audits/phase10.9d/preservation.py after all evidence writes. [Preservation](repository-preservation.json) and the [changed-path manifest](changed-path-manifest.json) compare with the pre-proposal worktree including existing changes. The manifest omits its own recursive hash. Ignored build caches and isolated browser profiles are outside the manifest.

All work remains local and unstaged on release/zenfolio-c2 at d884a58729435e906b24c9399b264dc665ff2c46. All 220 recovered and 2,127 baseline paths are present. One external stage2.patch reference has a malformed 65-character inventory digest. Its size matches but integrity cannot be established from that reference. It was excluded. No historical evidence or specifications were rewritten. No commit, push, merge, deployment, release or independent acceptance occurred.
