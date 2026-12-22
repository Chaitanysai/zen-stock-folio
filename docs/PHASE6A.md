# Phase 6A register

Original SHA-256 before bounded edits. See verification below.

- src/data/sampleData.ts 62a46619559e1522e02099ad14a1563484ce5b5cf590f3b462763a4cf44a10d2 calcFnOPnL, getWatchlistStatus and displayed literals. Reverse-by-type and unverified stops require shared validation.
- src/lib/portfolio/valuation.ts a06f79cc8b85097a1c4b11909baa1eb5ad5cc157d9678b8516afacb882c1eff9 rateFor and portfolioTotals. Reject invalid FX before multiplication.
- src/pages/Index.tsx dcc4016ce2d47ec80890593ef22ed17f27a30a79e0b6ce37d0b1f269564320dc Index. Gate loading, quotes, currency and partial totals. Await derivative writes.
- src/components/FnOTable.tsx ef78b8299a5997e5ec916f9d3fb397de3d0f403177112bfb0f9fcbde594fe7d2 FnOModal and FnOTable. Optional keys, pending saves and inconsistent premiums.
- src/components/ExportPortfolio.tsx 5375631c603d4356997eef0ce47effb2daf2512c4555f22f5aa9fd20486fa646 ExportPortfolio. Missing low and derivative ledger.
- src/components/StockNewsFeed.tsx 9383eb22679ac23958b0d9efe949d2adfd12b51f3f383e4e5e03fcbf71d49036 StockNewsFeed. Corrupted punctuation.
- src/components/TradeHistory.tsx dc4e7589299cec77a1bf0122303c104de6eebc2fd941053cc633d9ecb449cff4 TradeHistory. Calendar filtering and position identity.
- src/components/TradeStrategyTable.tsx 79f53b5f423afe08a1e65f499822730b7e392097511bcdcd27a41966f968305b TradeStrategyTable. Stored prices driving signals.
- src/hooks/usePortfolioSync.ts 3cdcf671ec7363a8f96121c8dbdb4209ea6ec8b61cded7cf34f9aabf05b89181 usePortfolioSync.save. Keep failed derivative writes out of the reload cache. Existing save behavior retained for other callers.
- src/hooks/useLivePrices.ts 1c750adf74cd0f402bece3eea0a6c9fc06bcee348e42689effb82d4249967d2c toStockPrice and fetchPrices. Drop invalid and omitted quotes instead of retaining obsolete observations.
- src/components/RiskAnalysis.tsx e4c74718c62890c1823412d966058de8e1aedb739a4258eeecada53ef0bc13e5 RiskAnalysis. Remove fabricated ten-unit fallback and use only active holdings for reporting weights.
- src/components/PortfolioTable.tsx 67e1112461782594c77e47e2aed5a2b7bd13d99c5d2d6c33b4351a6a5917b056 PortfolioTable. Hide unverified daily change. Preserve reference marks.
- src/components/TradeAnalytics.tsx 7ab0378fb629dbbfc6273b27a020955989b3ec0f62c8c92ec04b0abf93163c1d TradeAnalytics. Hide absent categories and filter incomplete exits.
- src/components/AIInsights.tsx da139eaf66928b3eced164d4d114de6cbb9ed20cc2dfc7c362d5374c921dea2b buildCtx and prompts. Suppress unsupported realised values and current actions from stored quotes.
- src/components/WatchlistTable.tsx 2e4012cbe82112ab74f4337c1dc3140da78d1c2be88b3ca2201bfa31334bda0f WatchlistTable. Preserve valid equal entry bounds, suppress unverified triggers.
  - Correction on 22 December 2026, ZF-7-02. This recorded the intended scope. The Phase 6A check missed the strict form guard in both Add Stock and Edit Levels. Hydrogen reproduced rejection of 3500–3500. Phase 7A now uses the domain comparison in both forms. See [the register](PHASE7A.md) for browser evidence.
- src/components/PortfolioCharts.tsx eb7f43d08a7bb612a30e3748aee71af7a4f8a664d8b1e8b30253d6061ddfc9cd PortfolioCharts. Keep neutral zero and complete native currency labels.
- src/lib/portfolio/priceAlerts.ts 2b00df0b3b0538aa16d343fb26f9975848047eecaac65d15bd5b350ceefaf061 isQuoteEligible. Reject receipt-only, future and expired observations at the final notification boundary.

## Continuation evidence, 22 December 2026

Recovered integration/zenfolio-c2 at 63f6fd6 with existing edits intact. The register survived but the prior verification append did not. Local findings below use synthetic data. No production data was read.

| Finding | Local disposition | Evidence and limitation |
| --- | --- | --- |
| ZF-5D-01 | Partial | FnOTable, Index, History and exports distinguish conditional buy-first gross from unavailable amounts. Missing exits, conflicting outcomes, open and expired contracts do not supply verified profit. Side and net remain unknown. |
| ZF-5D-02 | Fixed | Browser created FUT, CE, PE with two lots, changed to one, closed and deleted with reload checks. |
| ZF-5D-03 | Fixed | AI banner text contrast 9.06 and 6.58 to 1 in light and dark, interaction states 16.52 and 14.18 to 1. |
| ZF-5D-04 | Fixed | History 7 days, 30 days and all returned 1, 1 and 4 rows. Calendar tests include legacy slash dates, leap and year boundaries. |
| ZF-5D-05 | Fixed locally | Index separates loading, failed read, empty and partial. Missing daily change and invalid exits stay unavailable. TradeAnalytics excludes missing exits and separates flat outcomes from losses. Zero is neutral. |
| ZF-5D-06 | Fixed locally | Targeted status, note and news strings. Checked rendered Journal, Trades, History and Watchlist. No rewriting stored text or unrelated comments. |
| ZF-5D-07 | Fixed | Equity remains visible independently of derivatives. Valuation rejects absent or invalid marks and keeps genuine zero. |
| ZF-5D-08 | Fixed | Parsed both downloads including 52-week low and three gross losses of INR 500 each at 100 to 80 times 25. Rechecked native and converted columns below. |
| ZF-UX-020 | Fixed locally | Verified quote eligibility through display, trigger and persistence. No live feed certification. |
| ZF-UX-031 | Fixed locally | Checked current reporting FX, native values, coverage and exports. No historical FX reconstruction. |
| Protected put discrepancy | Partial | 18 to 12 times 2 lots of 25 gives minus INR 300 for a buyer and plus INR 300 for a writer. The saved loss agrees with the buyer case only. No broker-confirmed direction or net amount. |

### Financial changes and decision

The registered sampleData calculation checks valid units and reconciles the saved outcome against buy-first gross. CE and PE do not determine direction. A manually selected outcome is not proof of a fill. The legacy entry form models paid premium and has no short workflow. Snapshot parsing, syncPlan and Firestore transport do not add side or costs. Equity BUY/SELL executions have no contract link. Neither notes nor signs are reliable substitutes. All historical sides and charges remain unverified, including apparently consistent closed rows. No inferred fields were saved. Open marks, realized and net amounts, win rates, totals and exports depend on that distinction. Test vectors cover FUT, CE and PE in both directions, explicit zero settlement and absent exits. See openspec/changes/fno-direction-costs/proposal.md for the separate owner decision. No schema work undertaken.

The shared financialIntegrity checks and portfolio/priceAlerts trigger require an eligible exchange tick during an open session within 30 seconds. Receipt time alone cannot qualify. Index, Watchlist, Holdings, Trades and Alerts suppressed stale, cached and untimed fixtures. Earlier clock changes after login did not reliably produce a fresh alert. Setting the clock before authentication and awaiting a controlled refresh at 970 against 955 produced one persisted trigger after reload. Index tests also cover future timestamps. Browser logs under .zf are 6c-quotes2.log for negative cases and 6c-current2.log for the positive case.

With synthetic INR 100,000 and USD 1,000, the test-only 85 rate yielded INR 185,000 against cost 183,500, gain 1,500 or 0.8% of cost, weights 54.1% and 45.9%. Native USD result was minus 100. Missing, cached, zero, negative, untimed and 36-hour-old FX retained the native amounts and labelled the INR 100,000 partial. Used the existing 30-hour end-of-day ceiling in addition to provider freshness. The same eligible reporting rate applies to cost and value. No default rate. CSV and XLSX kept USD 1,000 with a blank conversion when unavailable and INR 85,000 when valid. See 6c-fx2.log. The earlier fixture containing null LTP failed seeding and was replaced by an omitted optional mark in the isolated runner.

### Recovered and repeated checks

- .zf/6browser.log, 6zoom.log and 6zoom2.log support persistence, downloads and 200% zoom. Six sections fit 712 CSS pixels in each theme. Dark theme was selected before zoom on retry.
- .zf/6rules2.log records 20 emulator passes and one existing Auth password round-trip skip, separate from ordinary Vitest. Demo Firestore 8080, Auth 19099 and hub 4400. No related runtime or rules changes.
- .zf/6full.log recorded 905 passes, 21 skips and three failures. FnOTable preserved data flows failed "adds a trade with the existing normalized data contract" and "keeps the live-price request and update contracts unchanged". The remaining case was "counts today and the preceding N-1 calendar days". Normalization, callback and slash-date coverage passed in 6target.log (105).
- .zf/6finaltest.log recorded 148 passes and two 5-second timeouts. PortfolioTable position identity > keeps a U.S. row's market and currency when the edit dialog saves (5801 ms). Index dashboard shell > keeps one trade trigger and one market refresh across sections (7612 ms). 6retry.log ended at startup. Serial rerun 6c-serial.log passed 27/27 including those cases in 212 and 807 ms. Aggregate environment time was 105.16 s across nine files during concurrent checks. Resource contention is the likely cause. Mocked inputs, serial results and focused checks show no reproducible isolation or emulator dependency. Timeouts unchanged.
- 6c-red.log and 6c-focused.log capture regression cases and 119 focused passes. TypeScript passed. ESLint still fails with 12 errors and 14 warnings matching the prior file, rule and message set. No baseline cleanup.
- Recomputed SHA-256 against zf007a5c1-pre-1797770210964 inventory after excluding 114 paths shared with the baseline selection. All 164 exclusions unchanged and absent from integration. No changes to rules, APIs, authentication, dependencies or reference trees. No staging, commits, production build or deployment.

### Final result and local launch

The single final node node_modules/vitest/vitest.mjs run --maxWorkers=3 exited 0 in 184.84 seconds. 924 passed, 0 failed, 21 emulator-only tests skipped across three files. See .zf/6c-full.log. The U.S. edit and dashboard tests passed in 655 and 1900 ms respectively. Keep emulator evidence separate.

From PowerShell with existing local dependencies, close the synthetic Chromium tab to stop the harness.

    Set-Location 'E:\workspace\ZenFolio-V2-Integration'
    $env:ZF_FLOWS = 'review'
    node local/c2-local.mjs

Release remains blocked pending direction and charges authorization, implementation and verification, independent review (90/100 minimum and Anti-AI-Slop review), and production acceptance. Baseline lint and the skipped Auth case remain outstanding. No live FX, market or derivative feed, broker sync, news, AI, OAuth, recovery email, screen reader, physical device or production verification is implied.

## Phase 6A.1 protected changes, 22 December 2026

Owner approval sections 1, 4 and 17 applies to each entry. Pre-edit SHA-256 from the integration workspace, separate from the frozen reference inventory.

- src/data/sampleData.ts 78d2e427523fe561796cdc6721cac8aeefb8b8d12852a0c66fcfdd927220dc5c FnOTrade, serializeFnO, grossPnL, fnoResult, fnoSummary. Explicit fields, paise arithmetic and coverage. Ledger, sync and round-trip tests.
- src/components/FnOTable.tsx 573818639eeba0af9aa07e8b2f867d466b0df5ec7a387952eba16711dc86feac FnOModal, StatusBadge and FnOTable. Confirm side and costs, derive outcomes and retain failed drafts. Browser and dialog tests.
- src/pages/Index.tsx 076ed7956d2ead81993fc5cab3b7688fc7a3b84cc1d94d6ab31e3899adaa6d3f Index. Separate equity and contract totals, identify side, mark coverage and net denominator. Dashboard tests and browser.
- src/components/TradeHistory.tsx 24244d9ce5a5354b1555353475c2c4193185916c2e8f3368d65804b03be95e13 TradeHistory. Display calculated results, direction and settlement. Browser history.
- src/components/ExportPortfolio.tsx f0fb7078a6483c302415be521bea2215256428fee7eb86197cf7844be986574f ExportPortfolio. Include contract fields and numeric signed amounts while protecting text. Download parsing.
- src/components/FnOTable.test.tsx 7149071f3e657d831641725b6d5c8f430a4324e2d74a0ae790ae5adc51299bbd Dialog tests. Require intentional direction, retain draft on failed confirmation and retry. Focused Vitest.
- src/lib/phase6a.test.ts 1f085ef2adfbe4bb3084920690c0da21f3cc60c95e4c876edb963765b16bc773 Financial regressions. Explicitly identify confirmed fixtures and withhold unknown sides. Focused Vitest.
- src/pages/Index.test.tsx 25e6e40d604f7213098b93796d7b8943d1079828a2e366205aed9be7829863a7 Dashboard tests. Specify confirmed loss with zero fees. Focused Vitest.
- src/lib/firestore.rules.test.ts 932971f2c7dd71e8bdafc9d11e41f89a6a5db18cbe99717b40c941f063fc0160 Rules tests only. Verify owner round trip and cross-account denial in Firestore emulator.
- src/lib/fno.test.ts is new. Independent expected values, unknown data, invalid input, rehydration and broker preservation.

### Phase 6A.1 local implementation

This section supersedes the conditional buyer assumption and pending approval above. ZF-5D-01 and the protected put discrepancy are corrected locally. Independent acceptance is pending. The legacy form stored a manually selected outcome but lacked direction, actual costs and a cash settlement distinction. CE, PE, FUT, notes and outcome labels do not establish direction.

- Optional FnOTrade fields are side (long or short), chargesInr (actual total including zero, blank means unknown) and settlementKind (trade or expiry for confirmed cash only). New entries require an intentional side. Closed means net unavailable. Closed Flat, Closed Profit and Closed Loss are derived from net. Expired alone is insufficient.
- Positive whole lots and units, positive entry, nonnegative confirmed exit and actual charges use INR with paise precision. Gross uses signed unit price movement times quantity. Deduct total charges once. Net wins divide by known net closes, including flat. Each subtotal has its own coverage. Equity realised is separate. Daily F&O contributions are before charges. Holdings, equity risk, AI and equity alerts do not ingest contract P&L.
- Edit a historical row in Trades, review its label, select direction and settlement, record actual costs or leave blank, inspect preview and any discrepancy, then save or cancel. Failed acknowledgement retains the draft. No backfill. Snapshot storage passes through the additive fields, strips transient quote data and undefined properties on application save, and rehydrates old rows. Equity broker fills do not supply derivative direction. No rules, auth or API changes. F&O is NSE/INR only.
- Open P&L is unavailable. The endpoint returns fetch time and can mix futures with underlying spot references. It cannot establish per-contract exchange freshness. No future costs or physical delivery, assignment or exercise calculations. Unconfirmed historical amounts remain unknown.

| Independent fixture | Expected INR | Observed INR |
| --- | --- | --- |
| PE 18 to 12, 50 units, long, synthetic costs 28 | gross -300, net -328 | -300, -328 |
| Same PE, short | gross +300, net +272 | +300, +272 |
| PE, CE and FUT 100 to 120, 50 units | long +1000, short -1000 | +1000, -1000 each |
| PE, CE and FUT 100 to 80, 50 units | long -1000, short +1000 | -1000, +1000 each |
| CE short 100 to 80, 25 units, costs 500 | gross +500, net flat | +500, 0 |
| PE long 100 to confirmed cash zero, 25 units, unknown costs | gross -2500, net unknown | -2500, blank net |

Evidence under .zf/6c-61*.log. Red run 12 failures, focus2 118 passes, rules 21 passes and one pre-existing Auth password skip. TypeScript passed. ESLint matches 12 inherited errors and 14 warnings. Browser3 verified synthetic historical cancel and both confirmations, creation, edit, close, reload and deletion for all three types. Original CSV text prefix on losses corrected for numeric derivative cells only. Downloaded CSV and XLSX values parsed successfully. Failed confirmation and retry tested in React. Browser3 exercised Dashboard, History, Performance, Export and Trades in both themes. Form widths verified at 1440, 390 and 320. Zoom log verified chrome.tabs zoom 2 at 712 x 432 in both themes. No device or live broker testing.

Original reference inventory 164 unchanged, 0 authorized changes within those exclusions and 0 unexpected changes. The nine approved integration edits and one new suite are separate. Existing C2 styling, timing and reference worktrees left intact. No staging, production build or release.

Phase 6A.1 local implementation complete. Final node node_modules/vitest/vitest.mjs run --maxWorkers=3 exited 0 in 110.07s. 940 passed, 0 failed, 22 emulator-only skips (.zf/6c-61full.log). Separate emulator run 21 passed, 1 existing skip. ZF-5D-01 and protected PE locally corrected. Historical direction and costs require explicit user confirmation. Independent Hydrogen 90/100 and Anti-AI-Slop gates outstanding. No production readiness claim. Phase 6B not started.

Owner review using the PowerShell launch above. Open Trades > F&O, edit the demo PE and check unknown direction. Preview both sides using synthetic 28, try cancel, then confirm trade closure and save. Reload and compare History and the two downloads. Try blank and zero charges separately.
