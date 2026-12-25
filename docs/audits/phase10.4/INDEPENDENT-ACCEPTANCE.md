# ZenFolio V2 | Phase 10.4 independent acceptance

**FAIL · 85/100 · minimum 95.** Two P1 financial defects reproduced on the rendered application and in its downloads. One permits an unresolved opening into confirmed value. The other applies a single sale to two purchases. Their amounts happen to offset if one assumes ten shares remain in the second case. A plausible grand total does not validate its constituents. Strict OpenSpec also failed. No release preparation authorized.

## Decision and scoring

| Gate | Result | Reason |
|---|---|---|
| Anti-AI-Slop | PASS | Purposeful hierarchy and stable C2 design, assessed below |
| Financial integrity | FAIL | F104-01 and F104-02 |
| Security clearance | PASS for tested local controls only | S1 and S2 verified. Moderate build dependency risk and external controls remain open. No deployment clearance. |
| Repository preservation | PASS for observable paths | Entry matched exit. Historical 164-path evidence unavailable. |
| OpenSpec governance | FAIL | Four valid, six missing deltas |
| Zero unresolved P0/P1 | FAIL | Two P1s. No confirmed P0. |

| Category | Points | Basis |
|---|---:|---|
| Visual design and consistency | 24/25 | Frozen layout retained. Dense legends and tables at narrow sizes. |
| Functional completeness | 17/20 | Routes, supported import variants, closure controls and exports available. Conflicting execution histories and earlier deferred parity items still limit completeness. |
| Financial integrity | 14/20 | Core linked accounting, missing prices and costs pass. Material ambiguity and closure cardinality defects, raw reporting risk. |
| Accessibility and responsiveness | 13/15 | Keyboard, measured contrast support, zoom and responsive checks pass. Native devices, AT and full CVD unconfirmed. |
| Engineering quality | 9/10 | Fresh integrated checks green. Warnings, one unsupported emulator case and large chunks. |
| Security and release readiness | 8/10 | Local controls improved. Advisory exposure, historical evidence gaps and external approvals unresolved. |

## Independently reproduced findings

**F104-01 · P1 · P102-F3, owner policy.** In [statementImport.ts](../../../src/lib/statementImport.ts#L691) a missing purchase date is allowed. [positions.ts](../../../src/lib/portfolio/positions.ts#L203) builds its overlap index only for dated entries and [line 261](../../../src/lib/portfolio/positions.ts#L261) also requires a dated opening. Parse the Zerodha-format RELIANCE example in [ledger.mjs](ledger.mjs). Same NSE ISIN and ₹100 cost, ten open at ₹120, four sold at ₹130, no purchase date or reliable linkage. Both records parse. There is no overlap issue. Default Holdings values ten at ₹1,200 with +₹200. All positions shows ten held and four sold. Dashboard, Charts and reconciled downloads count the opening. The date gap prevents a confirmed balance. Neither six nor ten can be inferred. Preserve both records, flag the uncertainty, exclude this opening and keep a reason visible through raw export. Do not merge unrelated undated purchases automatically.

**F104-02 · P1 · P102-F1/F5.** At [positions.ts:246–258](../../../src/lib/portfolio/positions.ts#L246) each matching open independently finds the same sale. Create two ten-share TWIN purchases with lot IDs a and b, identical economics and no trade IDs, and one unlinked ten-share sale. [Actual issue indices](financial-verification.json) show both 16 and 17 superseded by 18. Both openings remain visible as excluded, All positions says Closed, zero held and ten sold. Only the sale survives reconciled export. Twenty bought and ten sold cannot prove full closure. One sale must never retire twenty shares. Conserve matched quantity, use reliable identifiers first and expose multi-candidate ambiguity without inventing which lot sold. The potential ten-share difference is ₹1,200 at this price.

**F104-03 · P2 · raw export interpretation.** [ExportPortfolio.tsx:38–49](../../../src/components/ExportPortfolio.tsx#L38) intentionally preserves original quantity in raw mode. The JPL opening says Counted Yes for ten, ₹1,200 and +₹200 although only six, ₹720 and +₹120 are active. Filtering raw records to Yes yields **₹7,250**, ₹480 above reconciled value. All raw open-value cells sum to ₹14,450 including excluded rows. Keep original quantity but distinguish partly counted lots and provide effective quantity or effective value. The raw mode label alone does not explain the Yes subtotal.

**F104-04 · P2 · unverified/conflicting linkage.** [Helper cases](financial-verification.json) missingParent and sameBuyIdMultipleSales document adjacent risks. An unmatched parent leaves ten active with no issue. Two sales of seven and five reusing the same execution ID yield three active and one revision conflict. A correction and an independent sale cannot be distinguished from those data. Do not subtract conflicting revisions automatically. Surface unresolved lineage before certifying balances. Distinct sale IDs correctly trigger cumulative over-closure.

**F104-05 · P2 · Charts.** [PnlCharts.tsx:122](../../../src/components/dashboard/PnlCharts.tsx#L122) attributes both omitted lots to a missing price or rate. One has a verified price but missing acquisition cost. Show the actual exclusion categories. The numerical omission was correct.

## Cross-surface ledger

A fresh [19-row ledger](ledger.json) drove the demo Firestore browser, current application functions, reload and downloads. No production data used. [Rendered values](rendered/views.json) · [second page](boundary/views.json) · [cross-surface comparison](cross-surface-reconciliation.json) · [read-back](export-verification.json).

| Fixture | Observed across surfaces | Assessment |
|---|---|---|
| JPL, ten less four | Default six, ₹600 open cost, ₹720 mark, +₹120. All positions six held, four sold, ₹1,000 lifetime invested and +₹240 combined. Sold +₹120. | Correct. Lifetime invested includes sold cost. Original ten and sale four retained. |
| FULL, ten less ten | Closed, ten sold, +₹300. Open copy excluded. | Correct. |
| OVER, ten less twelve | Needs reconciliation. Linked excess explained. No active balance. Sale twelve and +₹360 remain. | Correct per owner policy. Recorded sale economics are not independent proof of settlement. |
| REVIEW, dated unlinked four | Needs reconciliation on both Holdings views. Stored ten visible. No open value or gain. Four sold, +₹120 retained. | Correct. No fabricated linkage. |
| HEROMOTORS | Duplicate counted once. Ten, ₹1,200, +₹200. Separate normalized .NS case passes. | Correct. |
| STALE | Positive 155 flagged unknown, ten shares, known cost ₹1,000, no mark, value or gain. | Correct. Excluded from priced cost. |
| BASIS | ₹1,200 marked. Cost and gain blank, no fabricated profit. | Correct. |
| COST and UPDATED | Verified basis survives two unknown updates. Restored ₹125 quote produces ₹1,250 and +₹250. COST ₹1,200 and +₹200. | Correct. |
| RELIANCE and TWIN | Same defects across rendered views, analytics and downloads. | F104-01 and F104-02. |

Observed Dashboard **₹6,770**, priced cost **₹4,600**, unrealised **+₹970**, six of seven priced. The undisputed subset alone is ₹5,570 value, ₹3,600 priced cost and +₹770. This is a diagnostic subtotal, not a proposed corrected portfolio. All six recorded exits total **+₹1,320**, equivalent to six winners averaging ₹220. The dated period chart is +₹1,200 because it explicitly omits one undated +₹120. Combined shows +₹2,290. Holdings rows matched after reload.

[Reconciled CSV](rendered/reconciled.csv) and [XLSX](rendered/reconciled.xlsx) contain 13 rows. [Raw CSV](rendered/raw.csv) and [XLSX](rendered/raw.xlsx) retain all 19 including superseded, duplicate, review and excess-opening rows, reasons and source. Every cell matched its partner by header after reading CSV with literal ISO dates. Raw preserves reported quantities and original economics including excluded rows. Recorded exits are historical, not open market value. Unknown price or cost blanks dependent fields in both modes. The reconciliation code is shared by the screens and downloads, so agreement alone cannot clear the two defects.

[Independent cases](financial-verification.json) also covered forward/reverse order, same-ID buy/sale, replay, conflicting revisions, duplicate slices, two distinct fills and separate broker/accounts. Linked 10−4/10/12 yields 6/none/exception in both orders. Corrections to ₹91, unknown→₹100, explicit zero, changed quantity/date and separate account passed. F&O futures long and short with ₹15 charges returned +₹485 and −₹515. Unknown direction remained unavailable. No unsupported negative equity balance inferred.

## Security and dependencies

- [S1/S2 evidence](security-verification.json). Captured 100 synthetic logging calls with 19 field variants across nested objects, arrays, quoted free text, error messages and query strings plus five authorization/cookie samples. Zero marker leaks or dropped diagnostics. No real credentials. This establishes coverage of the tested forms only.
- Rejects 0 compressed with positive output alone or mixed, invalid directory signature, ZIP64 marker, 129 members, 101:1 and over 25 MiB declared output. Accepts empty 0/0 entry beside real data, 100:1 and 25 MiB boundary. CSV NUL at offsets 7, 4096 and final byte rejected, clean 5 MiB scan passed. The rendered picker rejected 5 MiB+1 before reading and at 5 MiB proceeded to content checks. Metadata tests do not certify arbitrary archive safety.
- Actual Groww NSE and Zerodha BSE workbook previews succeeded, including two distinct Zerodha IDs. Spoofed workbook rejected. Separate Groww XLSX and Zerodha CSV import/replay across reloads yielded 1→1→2→2. No live broker calls.
- [Full npm audit](npm-audit-fresh.json) exit 1, zero critical/high and **two moderate**. [Production subset](npm-production.json) exit 0, zero advisories. The affected 6.0.10 selector parser is nested under dev-only @tailwindcss/typography 0.5.20, with parent impact. Root 6.1.6 is separate. Tailwind configuration loads animate, no typography activation found. No matching package-name strings in production assets. This narrows apparent exposure without waiving the advisories. Review the dependency path and upgrade or remove only under later authorization.
- [Installed inventory](dependencies.json) matched 721 lock entries, 58 optional absences, zero required absences or version differences. Lockfile SHA unchanged from 10.3. SheetJS 0.20.3 lock URL uses cdn.sheetjs.com. Cached tarball SHA-512 verified and all 26 installed package files matched tar contents. No independent publisher signature claim. Existing distributed throttling and OAuth state concurrency concerns remain outside this local clearance.

## Engineering, accessibility and frozen design

[Exit codes, commands and counts](engineering-verification.json). App and Functions TypeScript, ESLint, integrated Vitest, both isolated emulator jobs, Vite config and production build all exited 0. [Integrated results](integrated.json) 169 passing files and three deferred, 1,965 passed, 27 skipped, zero failed. [Rules](rules.log) 22/22. [Migration](migration.log) four passed and one skipped. **1,991 distinct passes and one skip out of 1,992.** [Vite config](vite-config.log) 18/18 separately. Synthetic production build retains 1,483.60 kB Index, 549.36 kB Firestore and 500.06 kB XLSX chunks. No MarketCalendarQa match. Integrated logs still include React act and dialog description warnings.

[Browser](browser-verification.json) and [accessibility](accessibility-verification.json). 15 destinations × two themes × six widths (320, 390, 768, 1024, 1440, 1920) plus 30 Chrome tab zoom checks at 200%, 720 CSS px and DPR 2. All 210 keyboard visits reached the intended heading. No measured page/main overflow, card clipping, small sampled main controls or uncaught exceptions. Tab and reduced refresh motion passed. Six presets per theme had six primary values and invariant semantic samples. Six focus states were visible. Blue alone is 3.06–3.23:1 light and 2.05–2.20:1 dark. The additional dark focus band provides 13.63–15.30:1 against the row. 162 expected offline 503 responses, 208 console errors and 42 width warnings were recorded. Event counts overlap. Live-service success is unverified.

[Approved 9.2 left, fresh right](baseline.jpg). Repeating the original imports gave matching measured surface arrays for the 1440px Dashboard and default Holdings in both themes. Pixel differences remain, so no pixel-identity claim. First Holdings row 65px versus the older RELIANCE sample 57px compares different rows. All positions used all sources versus the old Groww filter, explaining different card heights. Its sampled row height remained 65px. **Anti-AI-Slop PASS** on visual inspection. The leading value card, separated watchlist, observations and alerts, restrained status marks, consistent tabular alignment and purposeful financial plots retain the approved hierarchy. The dense table uses space for actual financial distinctions. No case for an aesthetic redesign in this audit.

## Governance, preservation and external gates

[OpenSpec inventory and dispositions](openspec-verification.json). Exact command openspec validate --all --strict --no-interactive returned **exit 1, 4 passed and 6 failed**. phase6b-completeness, phase91-visual-corrections, phase92-table-surfaces and v2-dashboard-restoration passed. c2-production-integration, fno-direction-costs, phase6a-integrity, phase7a-remediation, zf005-design-governance and zf007b-shell each lack a requirement delta. Older implementation or acceptance records do not supply those missing requirements. Even the governance change includes substantive UI tasks. Seek authenticated historical deltas or owner-authorized retrospective disposition. Nothing was archived, waived or reconstructed.

[Repository preservation](repository-preservation.json) and [archive checks](archives.json). release/zenfolio-c2 at d884a58729435e906b24c9399b264dc665ff2c46, empty staging area. Initial 54 modified and 1,664 untracked paths. No drift across 2,267 compared Git-visible paths outside this audit. All 220 recovered and 2,127 baseline paths present. All 19 modified and one added 10.3 path matched the supplied hashes. Original 35-entry archive matched the starting bytes and 49-entry evidence ZIP matched the corresponding files. Historical 164-path exclusion manifest still absent. Ignored runtime files and credential paths are outside the hash proof.

Reviewed all four reports and available package contents. Phase 10.3 lacks six requested filenames, cross-surface-reconciliation.json, export-verification.json, security-regression.json, npm-audit-fresh.json, openspec-investigation.md and remaining-blockers.json. Related evidence was distributed across its report, tests, npm-audit.json and strict logs. Fresh outputs here do not retroactively supply those records.

[External verification](external-verification.json). **X01 OWNER ACTION REQUIRED**. The explicit [skip](../../../src/lib/migration/authImport.emulator.test.ts#L75) follows an emulator import/sign-in visibility limitation. Admin import and account retrieval pass. Original password login requires isolated staging authorization. **X02 OWNER ACTION REQUIRED** for registered sandbox, credentials, licensing and permissions. **X03 NOT VERIFIED** on physical iOS/Android and screen readers. **X04 NOT VERIFIED** beyond three dark calendar simulations and sampled contrasts. No release approval inferred.

## Evidence and reproducibility

[Score](acceptance-score.json) · [Ledger generator](ledger.mjs) · [Security probe](security.mjs) · [Matrix](check.mjs) · [Ledger browser](render.mjs) · [Second page and limits](boundary.mjs) · [9.2 replay](geometry.mjs). Bundle the two standalone probes with installed esbuild using Node platform, CommonJS, external packages and @ mapped to ./src. Run from the repository root. Browser launchers use the demo-only local/services.mjs runner with Node --import, installed Playwright, a fresh ZF_PHASE9_TEMP and seed, phase9, stop commands. Run separately on loopback. Preserve captures before any rerun. A first fixture attempt failed on null serialization in the local seed helper. The evidence launcher supplies the emulator null encoding in memory. Only the successful [rendered ledger](rendered/views.json) and [page two](boundary/views.json) are used. The matrix data is in [runtime.json](browser-final/runtime.json). No application, test, authentication, financial, dependency or historical specification edits.

Stop here. Reassess the two P1s and governance under a separate owner decision. No next implementation phase started.
