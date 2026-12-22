# Phase 7A remediation and change register

Owner authorization, 22 December 2026, covers only ZF-7-01 through ZF-7-10. Pre-edit local SHA-256 inventory in .zf/7a-before.json. Reserved paths include valuation, snapshot normalization, currency/display and market routing, watchlist and journal helpers, portfolio sync, related tests, the affected UI components, Index, shell CSS, the Infosys SVG, comment-only sample data and Firebase auth provider fixes, package scripts and local checks. No writes authorized to any of the 164 exclusions, rules, cloud configuration, original manifests or review evidence.

## Decision and evidence

All ten findings have local corrections. Phase 7 failed independent acceptance. Leave Phase 7A open for focused Hydrogen reacceptance. No release decision or replacement score.

The owner’s Phase 7A assignment and [OpenSpec proposal](../openspec/changes/phase7a-remediation/proposal.md) cover the changes below. The pre-edit reservation above also covers the nullable RSI type in sampleData.ts required for explicit clearing. Firebase auth provider changes are comments only. No provider, rules, server contract, deployment, migration or dependency change.

Use `E:\workspace\ZenFolio-V2-Integration` as the base for every relative path below. Hydrogen’s read-only directory was `C:\Users\chait\.gemini\antigravity\brain\af8c3444-af48-46e5-bd70-2923a6980fbd\scratch`. Inspected `evidence/live-review-results.json`, `evidence/live-review-part2.json`, `evidence/live-review-part2b.json`, `evidence/live-review-part2c.json`, `evidence/shots/` (22), `evidence/exports/` (two CSVs and one workbook), `modified-audit.json`, the pre/post summaries and pre-review hashes. No separate complete narrative report was found there. The assignment supplied the findings. Local reproduction is in `.zf/7a-baseline.log`. The initial PATCH interception could demonstrate early closure but could not establish rejection of a native SDK write.

## Finding closure and focused recheck

Run the browser command in [LOCAL_DEVELOPMENT.md](LOCAL_DEVELOPMENT.md) with the seeded review fixture. The automated steps in `local/phase7a.mjs` use the existing `local/c2-local.mjs` and `local/c2-check.mjs` harness. Compare each numbered step with `.zf/7a-browser4.log`. Paths in the table use `src/components/` for unqualified components, `src/lib/portfolio/` for portfolio helpers and `src/` for other application paths. “Corrected” refers to local engineering evidence only.

| Finding | Root cause and correction | Reproduction and evidence | Status |
| --- | --- | --- | --- |
| ZF-7-01 · P1 | AI compared full cost with partial value. AIInsights.tsx, pages/Index.tsx and DashboardStats.tsx use canonical priced totals, show coverage and separate unpriced cost. One context feeds the display, analysis and chat. | Open AI and send “Explain coverage”. Compare `.zf/7a-prompts.json` to the visible text. Seven of eight active INR positions priced. ₹167,922 total less ₹9,360 unpriced gives ₹158,562 priced. ₹168,393 − ₹158,562 = ₹9,831 or 6.20%. AIInsights.test.tsx checks both identities, empty, unpriced, zero, full, mixed and FX states. USD and F&O are expressly excluded, including missing marks and unknown directions. | Corrected |
| ZF-7-02 · P1 | Strict UI bounds and truthy fallbacks rejected equality and lost zero. WatchlistTable.tsx and watchlist.ts share validation. TradeStrategyTable.tsx and RiskAnalysis.tsx use strategyDraft.ts for positive prices with at most two decimals. data/sampleData.ts allows a cleared RSI. | Add LT at 3500, stop 3300, target 3700. Reject 3500–3499, save and edit 3500–3500. Marker remains centered. Starting at 52, reject −1 and 101, reopen after 100, blank and 0. Reload retains 0. Reject strategy target 0. Watchlist and strategy suites plus browser 02/05. New blank RSI retains the existing default of 0. Clearing in Edit stores null. | Corrected |
| ZF-7-03 · P1 | Unassociated labels and decorative status text. AddTransactionDialog.tsx, EditTransactionDialog.tsx and PortfolioTable.tsx associate controls, expose required and invalid states, name statuses and restore focus. | Open Add by keyboard and Edit via INFY actions. Inspect active and closed forms including conditional exits. Submit invalid values, verify error references, Escape and check focus returns. Browser 03 records accessibility snapshots and checks unique IDs and labels for 7/9 Add and 8/10 Edit controls. No native screen-reader session. | Corrected |
| ZF-7-04 · P2 | Journal dialog state ignored completion. TradeJournal.tsx, snapshotUpdates.ts, pages/Index.tsx and hooks/useConfirmedSave.ts await the write and retain failed drafts. | Cancel “Discarded note” and verify zero writes. Enter “Acknowledged journal”, exercise all three failures below, retry, confirm closure, reload Journal and find the note. Browser 04 and TradeJournal.test.tsx. | Corrected |
| ZF-7-05 · P2 | Local publication and success preceded acknowledgement. Index serializes updates against the latest snapshot. useConfirmedSave guards resubmits and returns failure to the open form. Equity Add/Edit, ImportTradesDialog, TradeStrategyTable, RiskAnalysis, WatchlistTable and PriceAlerts use this path. | Edit INFY to “Confirmed Infosys” and strategy Target 1 to 982. For each failure verify Saving, one write, retained fields, error, no premature close or “Transaction updated”. Retry and reopen after reload. Browser 05, Index.test.tsx and existing sync tests. | Corrected |
| ZF-7-06 · P2 | Candle errors lacked recovery and exchange identity was collapsed into a feed group. PortfolioCharts.tsx retries on demand and guards stale responses. valuation.ts, display.ts, syncPlan.ts, lib/data/parseSnapshot.ts, hooks/useLivePrices.ts, lib/financialIntegrity.ts and lib/artwork.ts preserve listing keys and separate provider routing. | In Charts fail 5 Days twice, retry once per click, recover INFY, switch NSE to BSE during load. Check OTHER, US, NYSE and NASDAQ. Browser 06 logs requests and distinct BRK.A/BRK.B identities. Chart, parsing, live-price and artwork tests cover venue collisions, currencies and malformed suffixes. Unsupported or ambiguous candles stay unavailable. | Corrected |
| ZF-7-07 · P2 | Missing viewBox and cover cropping. Added only `viewBox="0 0 400 160"` to `public/artwork/Infosys_logo.svg` and applied contain in styles/dashboard.css. Original mark and provenance preserved. | Inspect INFY in Holdings, inspector and search in both themes. Check intrinsic 400 × 160 and image fit. See frames below. Compact mobile rows omit the logo by design. Mobile inspector and search show it. | Corrected |
| ZF-7-08 · P2 | Rules tests could skip without emulators and migration lacked an explicit project. `package.json` invokes `local/test-emulators.mjs` with pinned demo projects, loopback config and hard checks for the hub, prerequisites, executed counts and permitted skip. | Run both npm commands separately and inspect the JSON reports below. All-skipped runs fail. Existing rules and indexes are read unchanged. | Corrected |
| ZF-7-09 · P2 | Earlier registers omitted ten diffs and mixed directory and file counts. This register, docs/HANDOFF.md, docs/LOCAL_DEVELOPMENT.md, docs/PHASE6A.md and docs/PHASE6B.md preserve the history and correct the record. | Compare the inventory below with Git, Hydrogen’s summaries and `.zf/7a-integrity.json`. Check the dated correction beside Phase 6A’s equal-bounds claim. | Corrected |
| ZF-7-10 · P3 | Gutter measurement ran before main mounted. pages/Index.tsx now measures on scope load, preserving permanent gutters and separate scrolling. AIInsights.tsx uses singular loss. Stale session and damaged comments were repaired in Index, data/sampleData.ts and lib/auth/firebaseAuthProvider.ts. | Browser 01 checks “1 loss”. Browser 07/10 measured both edges and horizontal overflow at 1920, 1440, 1024, 768, 390 and 320 px in each theme. All four deltas were 0 px throughout. Inspect source comments directly. | Corrected |

**Persistence evidence.** Browser steps 04–05 delay the adapter and inject a synthetic HTTP 403 and an aborted network request on a loopback test route. A separate attempt uses the real Firestore SDK with an over-limit synthetic array to trigger an emulator rules denial. The retry uses the ordinary SDK and valid snapshot. This distinguishes the simulated transport from actual denial. No rules changes or production writes. Existing local-first deletion and automatic alert updates retain sync warnings. Confirmed edits publish only after acknowledgement.

**Image evidence.** Compare `.zf/7a-light-logo.png` and `.zf/7a-dark-logo.png`. Full frames use `.zf/7a-{light,dark}{1440,390}-{row,inspector,search}.png`, including `.zf/7a-dark390-inspector.png` and `.zf/7a-light390-search.png`. The browser used loopback origins only with no page errors. Expected local service denials, deliberate failures and emulator disconnect warnings appear in the log. Earlier diagnostic runs are retained. The historical independent 200% zoom, C2 visual and anti-slop reviews were not repeated as independent checks.

## Engineering verification

| Check | Result | Local evidence under `.zf/` |
| --- | --- | --- |
| App TypeScript and ESLint | Both exited 0. No lint errors or warnings. | `7a-types.log` (empty), `7a-lint.log` |
| Focused Vitest | 125 passed across 13 files, 0 failed | `7a-focused-final.log` |
| `npm run test:rules` | 17 passed on demo-zenfolio-rules | `7a-rules.log`, `7a-rules-sSnUFa/results.json` |
| `npm run test:migration` | 4 passed, 1 skipped on isolated emulators | `7a-migration-final.log`, `7a-migration-Q8kcrT/results.json` |
| Consolidated browser | All numbered checks passed, c2-check exit 0 | `7a-browser4.log`, `7a-prompts.json` and PNGs above |
| Full Vitest, once | 960 passed, 0 failed, 22 skipped across 96 files. Prior 950 plus 10 regressions. | `7a-full.log` |

The ordinary suite skips 17 rules, three Firestore migration and two Auth migration cases. The explicit runs exercised 21 of those 22. Only the BCRYPT original-password sign-in remains unverified. The full log includes React act and router warnings. Emulator CLI notices did not prevent execution. No live prices, external model, FX feed, trading or real historical date coverage was tested. The financial figures above are synthetic.

Reproduction commands from the integration root, with the [local prerequisites](LOCAL_DEVELOPMENT.md) installed. Run the two emulator commands and browser check sequentially. The browser command refreshes its own synthetic prompt and image files. Keep prior evidence when comparing runs.

~~~powershell
node node_modules/typescript/bin/tsc -p tsconfig.app.json --noEmit
npm run lint
node node_modules/vitest/vitest.mjs run --maxWorkers=3 src/components/AIInsights.test.tsx src/hooks/useLivePrices.test.ts src/components/WatchlistTable.test.tsx src/lib/portfolio/watchlist.test.ts src/components/TradeStrategyTable.test.tsx src/components/PortfolioTable.test.tsx src/components/TradeJournal.test.tsx src/components/PortfolioCharts.test.tsx src/lib/data/parseSnapshot.test.ts src/lib/artwork.test.ts src/pages/Index.test.tsx src/components/PriceAlerts.test.tsx src/lib/phase6a.test.ts
npm run test:rules
npm run test:migration
$env:ZF_FLOWS='phase7a'
node local/c2-local.mjs
Remove-Item Env:ZF_FLOWS
node node_modules/vitest/vitest.mjs run --maxWorkers=3
~~~

## Change register

Branch `integration/zenfolio-c2` at `63f6fd6431339aab9cef8f659e50a4e453d9a455`. Zero staged paths. No commits, pushes, resets, reference writes, production builds or deployments.

| Inventory | Hydrogen baseline | Phase 7A |
| --- | ---: | ---: |
| Modified tracked paths | 69 | 81 |
| Untracked entries in collapsed Git status | 39 | 45 |
| Individual untracked files | 147 | 154 |
| Of these, original review captures (97 PNGs and 3 WebMs) | 100 | 100 unchanged |
| Other untracked files | 47 | 54 |
| Protected exclusions present or mismatched | 0 of 164 | 0 of 164 |

Use `git diff --name-only`, `git diff --cached --name-only`, `git status --porcelain` and `git ls-files --others --exclude-standard`. The earlier 39 entries included 32 individual files, one screenshot directory (100 files), five OpenSpec directories (12 files) and one artwork directory (3 files). The seven additions comprise five individual entries and one directory with two files. Twelve further tracked paths now differ from HEAD. No inherited file was removed.

Hydrogen counted 513 tracked files, 147 untracked and an ignored debug.log for 661 before review. Its only addition was the ignored firestore-debug.log, bringing the count to 662. That file still matches the pre-edit digest. Chromium appended DNS warnings to debug.log during local runs. Its first 5,580 bytes match the original digest. Neither log was removed. Hydrogen’s 6,328 separate .zf entries and ignored scratch files, emulator configs and logs, local profiles, diagnostics and new .zf/7a-* evidence are outside the Git counts.

`.zf/7a-before.json` matched all 660 original Git-visible files against `pre-review-hashes.json`. It also covered the initial two Phase 7A OpenSpec files and firestore-debug.log. `.zf/7a-integrity.json` identifies changed files, new paths and checks against the original read-only recovery inventory and `excluded-164.json`. No protected manifest was regenerated. No exclusion was restored or authorized for modification. No unexpected changes were found among the 164.

### Ten inherited changes absent from prior registers

These purposes come from the actual working diffs against HEAD. They are consistent with the integration, usability and integrity work. Authorship and prior approval were not established by the diffs. Preserve them for owner review without retroactive sign-off.

| Path | Inherited purpose |
| --- | --- |
| local/browser.mjs | Use visible drawer and Holdings navigation, then wait for the heading instead of a fixed breakpoint and aria-current assertion. |
| local/theme-check.mjs | Use the same visible navigation and heading check across theme runs. The Index suite separately checks aria-current. |
| src/components/ImportTradesDialog.tsx | Keyboard-operable chooser and accurate upload instructions. Phase 7A additionally waits for acknowledgement. |
| src/components/ThemeToggle.tsx | Shared theme switching, motion-safe transitions and an accessible action label. |
| src/components/TradeJournal.tsx | Symbol filtering. Phase 7A also controls dialog completion. |
| src/components/PortfolioTable.test.tsx | Remove stale dialog mock and obsolete onAdd wiring after the shell took over the trigger. |
| src/components/PriceAlerts.test.tsx | Assert deletion requires confirmation and cannot occur on the initial click. |
| src/hooks/useLivePrices.test.ts | Reject negative and nonfinite prices. Phase 7A adds venue checks. |
| src/hooks/usePortfolioSync.test.ts | Denied acknowledgement-required F&O writes leave the cache intact. |
| src/lib/portfolio/priceAlerts.test.ts | Test the 30-second freshness boundary and reject receipt-only, invalid, expired and future ticks. |

<details>
<summary>Complete Git inventory by directory. An asterisk marks a Phase 7A edit or addition.</summary>

**Modified tracked files**

- `docs/` `*HANDOFF.md`, `*LOCAL_DEVELOPMENT.md`, `UX_ISSUE_REGISTER.md`
- `functions/api/_lib/` `quotes.ts`
- `functions/api/` `fno-prices.test.ts`, `fno-prices.ts`, `prices.test.ts`, `prices.ts`, `quotes.test.ts`
- `local/` `browser.mjs`, `services.mjs`, `theme-check.mjs`
- `./` `*package.json`, `tailwind.config.ts`, `vite.config.ts`
- `src/` `App.tsx`, `index.css`
- `src/components/` `*AIInsights.test.tsx`, `*AIInsights.tsx`, `AddTransactionDialog.test.ts`, `*AddTransactionDialog.tsx`, `*DashboardStats.tsx`, `*EditTransactionDialog.tsx`, `ExportPortfolio.tsx`, `FnOTable.test.tsx`, `FnOTable.tsx`, `*ImportTradesDialog.tsx`, `*PortfolioCharts.test.tsx`, `*PortfolioCharts.tsx`, `PortfolioTable.test.tsx`, `*PortfolioTable.tsx`, `PriceAlerts.test.tsx`, `*PriceAlerts.tsx`, `*RiskAnalysis.tsx`, `SectorDiversification.tsx`, `StockNewsFeed.tsx`, `ThemeToggle.tsx`, `TradeAnalytics.tsx`, `TradeHistory.tsx`, `*TradeJournal.tsx`, `TradeStrategyTable.test.tsx`, `*TradeStrategyTable.tsx`, `*WatchlistTable.tsx`
- `src/components/ui/` `alert-dialog.tsx`, `badge.tsx`, `button.tsx`, `calendar.tsx`, `command.tsx`, `form.tsx`, `navigation-menu.tsx`, `pagination.tsx`, `sidebar.tsx`, `sonner.tsx`, `toggle-group.tsx`, `toggle.tsx`
- `src/contexts/` `AuthContext.test.tsx`, `AuthContext.tsx`
- `src/data/` `*sampleData.ts`
- `src/hooks/` `*useLivePrices.test.ts`, `*useLivePrices.ts`, `usePortfolioSync.test.ts`, `usePortfolioSync.ts`
- `src/lib/auth/` `*firebaseAuthProvider.ts`
- `src/lib/` `csv.test.ts`, `csv.ts`, `firestore.rules.test.ts`
- `src/lib/data/` `*parseSnapshot.test.ts`, `*parseSnapshot.ts`
- `src/lib/market-data/` `upstox.ts`
- `src/lib/portfolio/` `*display.ts`, `priceAlerts.test.ts`, `priceAlerts.ts`, `*snapshotUpdates.ts`, `*syncPlan.ts`, `*valuation.ts`, `*watchlist.ts`
- `src/pages/` `Index.test.tsx`, `*Index.tsx`, `Landing.tsx`, `Login.tsx`
- `src/styles/` `*dashboard.css`

**Individual untracked files**

- `docs/` `C2_INTEGRATION.md`, `*PHASE6A.md`, `*PHASE6B.md`, `*PHASE7A.md`
- `functions/api/_lib/` `nseMaster.ts`
- `local/` `*c2-check.mjs`, `c2-flows.mjs`, `*c2-local.mjs`, `c2-motion.mjs`, `*phase7a.mjs`, `review.mjs`, `shell-check.mjs`, `*test-emulators.mjs`
- `openspec/changes/c2-production-integration/` `proposal.md`, `tasks.md`
- `openspec/changes/fno-direction-costs/` `proposal.md`, `tasks.md`
- `openspec/changes/phase6a-integrity/` `proposal.md`, `tasks.md`
- `openspec/changes/phase6b-completeness/` `design.md`, `proposal.md`, `tasks.md`
- `openspec/changes/phase6b-completeness/specs/integration/` `spec.md`
- `openspec/changes/phase7a-remediation/` `*proposal.md`, `*tasks.md`
- `openspec/changes/zf007b-shell/` `proposal.md`, `tasks.md`
- `public/artwork/` `IBM_logo.svg`, `*Infosys_logo.svg`, `Microsoft_logo.svg`
- `public/` `google-signin.svg`
- `src/components/` `ApplicationShell.tsx`, `CompanyArtwork.tsx`, `IssuerIcon.tsx`, `transactionForm.ts`
- `src/components/ui/` `buttonVariants.ts`, `toggleVariants.ts`
- `src/contexts/` `AuthProvider.tsx`
- `src/hooks/` `*useConfirmedSave.ts`, `useThemeSwitch.ts`
- `src/lib/` `*artwork.test.ts`, `*artwork.ts`, `contractEvidence.test.ts`, `contractEvidence.ts`, `contractMark.test.ts`, `contractMark.ts`, `*financialIntegrity.ts`, `fno.test.ts`, `phase6a.test.ts`, `sections.test.ts`, `sections.ts`
- `src/lib/portfolio/` `*strategyDraft.ts`
- `src/styles/` `c2.css`, `shell.css`
- `docs/screenshots/c2-integration/` contains all 100 inherited frames. For individual filenames and digests see `.zf/7a-before.json` under that prefix.

</details>

## External dependencies and handoff

- Owner configuration of the application-managed Logo.dev Community publishable key is pending. The [ticker documentation](https://www.logo.dev/docs/logo-images/ticker) describes US tickers and foreign suffixes. Local resolution preserves US class dots, keeps .NS and .BO separate and rejects malformed or ambiguous input. Provider delivery for BRK.B or any live ticker remains unverified. Bundled marks, attribution, rate-limit and offline fallback remain in place.
- Original-password BCRYPT verification still requires separately authorized staging. No staging or production access was attempted.
- Background and closed-browser alerts, physical derivative settlement, exercise, assignment and broader strategy attribution remain deferred.
- Next review is limited to the ten rows above and preservation of the established baseline. Keep the OpenSpec change open until independent review. No independent acceptance or release authorization has been granted.
