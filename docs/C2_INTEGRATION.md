# C2 production integration · Phase 5C owner review

The [normal-speed recording](screenshots/c2-integration/phase5c.webm) shows the 740ms theme reveal, 400ms navigation capsule and route transitions, anchored search, sidebar resizing and dialogs. Compact actions use full capsules. Panels and fields retain their structural radii. Run the review command below for the synthetic portfolio. Reduced motion skips the reveal and travelling selection.

## Earlier Phase 5B checks

The shared scrollport now starts 18px below the header, 12px on phones. Theme changes keep next-themes persistence and use a 300ms native reveal where available. Search uses a nonmodal anchored combobox. Route and selection transitions respect reduced motion. See the [interaction recording](screenshots/c2-integration/interactions.webm), [scrolled dashboard](screenshots/c2-integration/motion-scroll.png), [desktop search](screenshots/c2-integration/motion-search.png) and [320px search](screenshots/c2-integration/motion-search-320.png). Use the review command below. The focused Chromium harness also accepts `motion` and `motionZoom`.

**Anti-AI-Slop Quality Assessment.** Financial colors accompany signed figures, labelled cost outlines and sector names. Stored Watchlist observations stay neutral. Motion follows the trigger and selection without delaying routing. Owner and independent acceptance remain pending.

**Owner review comes first.** Independent Hydrogen review is on hold. The review command below now signs into a separate synthetic portfolio automatically and uses the browser window's actual viewport. Maximize or resize it freely. The earlier fixed 1440px context could leave 480px unused on a 1920px screen. The production shell already used the available width. The 1920px check measured x=268, width=1628 and a 24px right margin.

### Dashboard comparison

| Production capability | C2 integration and visibility |
|---|---|
| Portfolio value and four metrics | Full INR value, priced coverage, cost and gain or loss bar, equity and F&O split, daily coverage, return extremes, invested capital and equity outcomes. The bar spans the larger of cost and current value. Futures margin is estimated. Missing quotes and unavailable FX are disclosed. |
| Largest positions and current holdings | Comparison columns on a common zero baseline, outlined cost and filled value. Original value, invested and P&L switches remain. The table opens price charts and links to Holdings. |
| Watchlist and alerts | Five saved symbols, matching company names where known, stored distance to valid bounds and saved thresholds. Missing observations stay unavailable. No observation timestamp exists on a saved Watchlist row, so age is unknown. No actionable status. |
| Sectors | Horizontal shares of active invested equity in the INR view, including unpriced holdings and unclassified cost. F&O excluded. Details opens Sectors. |
| F&O, history and market chart | Lower dashboard shows open contracts and closed outcomes. Named expiries use fmtExpiry. Historical candles require a provider. Full records remain in Trades and History. |
| AI, news and account tools | Recorded return summary links to AI. News, import, broker sync and profile tools stay on their original routes. Live providers are disabled locally. Symbol badges are text, not licensed artwork. |

The review fixture in `local/review.mjs` has nine open equities including a USD position and a missing mark, three closed equities, four strategies, three derivative records, five Watchlist entries, three alerts and journal notes. The original sample remains available to tests. The local browser modes `dense` and `denseZoom` check this scenario. Before and after images use identical data in [the capture directory](screenshots/c2-integration/). Compare [before](screenshots/c2-integration/before-1440-light.png), [after](screenshots/c2-integration/review-1440-light.png), [allocation](screenshots/c2-integration/review-1440-light-allocation.png) and [mobile](screenshots/c2-integration/review-390-light.png).

**Protected discrepancy.** In `src/data/sampleData.ts`, calcFnOPnL reverses the premium difference for puts. The closed PE example entered at 18 and exited at 12 is recorded as a loss but yields +300 for 50 units. Index withholds conflicting closed F&O results and shows equity realised results separately. Other consumers still require review. Confirm contract direction and premium semantics before changing protected logic. ZF-UX-020 and ZF-UX-031 remain open.

Phase 5A verification passed for 19 Index tests and 6 PortfolioCharts tests, app TypeScript, both themes at 1920/1440/1024/390/320 and Chromium 200% tab zoom. Focused lint still reports three inherited Index and five inherited PortfolioCharts explicit-any errors. Browser checks covered skip-link focus, reduced-motion mode, Holdings and Watchlist navigation, scrolling, header position, gutters and console exceptions. The dashboard and zoom runs logged 8 and 7 expected local HTTP 503 errors respectively. No external requests escaped the harness. Headless automation exercised the dense data. The manual review window was not independently verified.

### Anti-AI-Slop Quality Assessment

The comparison uses actual position values and saved levels. No simulated daily movement, sparkline or AI response fills missing data. The production view retains more disclosure text and trading controls than C2. Review those tradeoffs at narrow widths. No independent score or acceptance is claimed.

**Review candidate only.** Branch `integration/zenfolio-c2` in `E:\workspace\ZenFolio-V2-Integration` uses approved Phase A `63f6fd6431339aab9cef8f659e50a4e453d9a455` plus the original unstaged ZF-007B shell. The common Git directory was read-only, so this is an owner-approved separate local Git copy. All changes remain unstaged. Review tracked and untracked files together.

## Local access

Run PowerShell from the integration directory. The existing Windows dependencies, Firebase emulators, Playwright and Chromium caches are required. Standard development uses `node local/services.mjs`, then `seed`, and [local login](http://127.0.0.1:5197/login) with emulator-only accounts. Enter `stop` to shut down. Do not run historical screenshot refreshes.

The standard ports were occupied during verification. The review harness reserves loopback ports 15197, 19099, 18188 and 18789, maps the browser's pinned origins to them, starts the existing demo services and authenticates a synthetic user without printing passwords. Run one mode at a time. The optional visible review mode uses the same login and closes when its tab closes. Headless modes were exercised.

```powershell
Set-Location 'E:\workspace\ZenFolio-V2-Integration'
$env:ZF_FLOWS = 'review'
node local/c2-local.mjs
```

Set `ZF_FLOWS` to `flows` for mutations and persistence, `zoom` for Chromium tab zoom, or an empty string for the four-width matrix. Each run gets fresh isolated emulator state. The harness derives local launch scripts in ignored .zf from the existing services and seed scripts. Changes to those scripts or the cached Chromium version can require updating the harness.

## Capability and evidence

| Surface | Integrated behavior and verification |
|---|---|
| Shell, account and auth | Existing router, Auth and profile persistence. Verified local login, theme switch, keyboard skip, Ctrl+K, history back/forward, name save/reload and sign-out. Existing registration, reset, verification and expiry paths inherit theme tokens. Their full delivery and expiry flows remain unverified. |
| Dashboard and Holdings | Snapshot data, quote availability, INR/FX valuation, priced-equity weights, sector allocation, search, filters, sorting, detailed columns, bulk actions, broker panel and inspector. Verified sample positions, desktop Escape/focus return and mobile detail sheet. Symbol monograms replace remote logo requests. No licensed company artwork feed was established. |
| Trades, History and Journal | Existing manual equity entry, strategy table, derivatives, closed positions and per-position notes. Verified equity add/edit/delete, closed history and notes after reload. Derivative and broker execution were not tested live. Recording a position never submits a broker order. |
| Charts, Sectors and Performance | Native-currency chart selector, existing historical/candle clients, INR analysis, invested sector weights and risk view. Missing provider data stays unavailable. No live series or benchmark verification. |
| Watchlist and Alerts | Saved levels and stored-price markers, no actionable Watchlist badge. Verified add/remove, invalid zone rejection, narrow edit/save/reload and active alert editing. Alerts retain the existing single-threshold, in-app model. No background delivery or new zone schema. |
| News and AI | Existing provider paths, source links and chat. Separate record-based exposure from generated analysis. AI context limited to INR records. Verified disabled-service feedback and AI retry, not live content. |
| Import and Export | Imported a CSV, persisted the row, parsed CSV and XLSX downloads and checked ZFIMPORT, INR and 75 P&L. Export covers existing equity rows, not a derivative ledger. XLSX upload was not browser-tested. |

## Verification and Anti-AI-Slop Quality Assessment

- Real Chromium with demo-zenfolio-v2 Auth, Firestore, local Worker and KV. Cross-owner access denied. The browser contacted only the three permitted loopback origins. Provider requests intentionally returned HTTP 503. No uncaught page exceptions. Emulator shutdown logged connection resets after browser disconnect.
- Checked 13 destinations at 1440, 1024, 390 and 320 CSS pixels in both themes. Checked 200% with Chromium tabs.setZoom and getZoom, 1424 to 712 CSS pixels, DPR 1 to 2, visual scale 1. Tested document and main overflow, stationary header, gutter alignment and final content reachability. Dense expanded tables retain local scrolling.
- Checked reduced motion, focus return and 44px mobile Review observations, quantity buttons and Alerts Edit. Representative captures are in [c2-integration](screenshots/c2-integration/). Compared the frozen C2 reference to the running interface. The hero, compact KPIs, rail, gold allocation accent and mobile navigation remain. Real broker controls, dense financial tables, market data limitations and native dialogs differ from the fictional reference. No visual score assigned.
- 202 distinct targeted tests across 20 files passed across the suite and focused reruns. An initial alert confirmation test exposed immediate deletion and was corrected. A test-only broker store lookup attempted DNS resolution and failed. The page test now isolates that store. No live data was obtained. App and tooling TypeScript checks passed. Repository ESLint retains 12 errors and 14 warnings.

## Continuation checks · 21 December

- The later AI-only run exposed document overflow at 1024, 390 and 320. The scrolling pane in `src/styles/shell.css` now contains absolutely positioned accessibility labels. The focused run and all 104 route, theme and width combinations passed. The matrix recorded 58 expected local 503 console errors, no page exceptions and no blocked external requests. Chromium tab zoom passed all 26 route and theme combinations at 200%. The Watchlist menu cell in `src/styles/c2.css` now fits its mobile button. The saved-card check is in `local/c2-flows.mjs`.
- Both TypeScript projects passed. ESLint compared by path, rule, severity, message and count against both HEAD and the original shell. All 26 findings match. Changed files account for 15 inherited findings across AddTransactionDialog (6), PortfolioCharts (5), PortfolioTable (1) and Index (3). The other 11 are in unchanged files. No new waiver. The 202-test figure above combines prior runs, including the successful six-test PriceAlerts rerun.
- Compared the original 278-path recovery inventory against the 115-path Phase A commit. All 164 excluded files match their recorded hashes and none overlap the integration delta. The original and redesign have pre-existing changes and were accessed read-only. The frozen HTML matches SHA-256 `FF227936C9715A39A9ACA4C61765B7661C0D5EDFCA675E59799611D7C1CA30D6`.
- Review the real application with the command above. The browser resolves 127.0.0.1:5197 through the isolated harness. The test server stops after each run. No live credentials are needed. Use the demo only. Independent Hydrogen and owner acceptance remain pending.

- The expanded flow reproduced Escape leaving search open after switching Trades tabs. Added explicit Escape handling in `src/components/ApplicationShell.tsx`. Focused lint and app TypeScript passed. The final Chromium flow passed F&O and equity switching, search, focus restoration, transaction changes, both parsed downloads, persistence, the [320px saved card](screenshots/c2-integration/watchlist-saved-320.png), sign-out and dark mode for the first 20 frames with mounted content. The test does not measure the empty browser canvas before React mounts. Local logs are in `.zf/resume-{all,zoom,search}.log`. The flow recorded only expected 503 console errors.

## Separate authorization required

- **ZF-UX-020 remains open.** In src/data/sampleData.ts, getWatchlistStatus compares an unverified CMP directly with levels. Require a valid finite positive observation, provenance, accepted age and clock skew, successful refresh and valid ordered levels before classification. Carry the observation through the Watchlist data path, define boundary semantics and test missing, zero, stale, future and invalid cases alongside src/lib/portfolio/priceAlerts.ts. Stored numeric values alone cannot establish freshness.
- **ZF-UX-031 remains open.** PortfolioCharts allocationData and plData operate on native amounts. Enforce currency and instrument identity at the aggregation boundary, including AI summaries. Use typed single-currency groups or an approved FX conversion with as-of coverage, missing-rate exclusions, correct denominators and currency labels. Test dual listings and partial coverage. The current UI scopes inputs and discloses exclusions.

For ZF-UX-020 trace the saved snapshot through `src/pages/Index.tsx` and `src/components/WatchlistTable.tsx`. Keep the existing refresh failure and active ticker guards in the Index effect calling `evaluateAlerts`. Test that a rejected observation cannot cause an alert write or toast. For ZF-UX-031 follow `Index.tsx` from live rows through `src/lib/portfolio/valuation.ts` (`portfolioTotals`, `toInrStocks`, `realisedPnlInr`), `src/components/PortfolioCharts.tsx` and `src/components/AIInsights.tsx` (`buildCtx`). Check partial FX coverage and distinguish unavailable values from genuine zero returns before widening any INR-only view.

Independent Hydrogen review, the 90/100 threshold and Anti-AI-Slop gate remain mandatory. Physical device, software keyboard, screen reader and live color-vision checks remain outstanding. Preserve inherited acceptance exceptions. No protected financial module, production provider, schema, API, credential, dependency or protected exclusion changes. Production build deferred. No staging, commit, push, merge, deployment or release.
