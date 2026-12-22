# Phase 8A local integration

Owner approved closure of Phase 7 after Hydrogen’s 94.5/100 PASS, bounded badge, currency, symbol and zoom corrections, service preparation and exactly one verified local commit. No push, build, deployment or Phase 8B authorization. Earlier checkpoints are historical.

**Final Vite correction and Qoder handoff.** The owner authorized this configuration correction and assigned Git operations and deployment to Qoder. The prior 141-path tree and SHA-256 list are historical. Use the superseding register below. No Git write, build, remote verification or deployment was performed by Codex during this correction. Production readiness remains unconfirmed.

The previous unconditional VITE_ rejection blocked valid settings before assertFirebaseConfig could validate them. Isolated v2 serves still reject external VITE_ values and pin the demo app, loopback endpoints and restricted service policy. Other modes load their own settings through Vite and run the existing Firebase guard and format checks. Only the six supported Firebase web fields can reach import.meta.env. Legacy selectors are validation-only. The optional template proxy target is never exposed. Logo.dev retains the nonlocal publishable-key check. Use separate authorized Firebase settings for staging and production. Configuration validation cannot establish project ownership or prove that a key belongs to its intended project.

**Verification after correction.** 18 synthetic probes passed with `node --test local/vite-config.test.mjs`. Both TypeScript projects passed with --noEmit, ESLint passed without warnings and 28 targeted Firebase, auth and artwork tests passed. The Phase 8A isolated browser smoke used the existing harness with output names redirected to protect the previous captures. Synthetic sign-in, AI and holdings passed in both themes at 320, 390 and 1440 px. Only loopback ports 5197, 9099 and 8188 were observed. External services returned the expected local 503 responses. Evidence is in `.zf/vite-final-{probes,node,app,lint,focus,browser}.log`. The prior full-suite results below are retained because this change is confined to Vite configuration, its dedicated probe and this handoff. Vitest uses its own configuration. No application or financial source changed.

**Commit verification for Qoder.** Recheck the branch, parent, empty index and 164 protected exclusions. Compare local bytes with `.zf/8a-vite-final-approved.json` and use only `.zf/8a-vite-paths.txt`. Inspect names, modes, staged content and whitespace, including CRLF-aware checks. Independently generate the staged tree and compare with the predicted ID in `.zf/8a-vite-tree.txt`. This ID is calculated from the prior scratch index and verified content changes, not a commit or a written Git object. Stop on any difference. After the single authorized local integration commit, verify the parent, branch, exact tree, retained evidence and protected exclusions. No push or deployment is part of this correction.

### Phase 7B closure and integration scope

Hydrogen’s independent 94.5/100 PASS applies to the reviewed implementation. All ten Phase 7 findings closed with financial integrity, governance and Anti-AI-Slop passing. The owner accepted that verdict. Source for the score is the owner’s assignment. No separate narrative scorecard was located in the supplied review directory. Read-only evidence under `C:\Users\chait\.gemini\antigravity\brain\af8c3444-af48-46e5-bd70-2923a6980fbd\scratch\phase7b\` includes `pre-7b-hashes.json`, `post-7b-summary.json` and `evidence/phase7b-{browser,zoom}-results.json`. All 669 starting files matched. The three reference heads and the 164 original exclusion hashes matched before edits. No exclusions were authorized.

- ZF-7B-01. PortfolioTable keeps the venue and denomination together in a nonshrinking badge. The original fixture had 12 overflowing badges at mobile zoom. All 12 fit in each new run.
- ZF-7B-02. Empty class segments are rejected in manual entry, edit, watchlist, setups and market routing. Valid class dots and provider aliases remain distinct where appropriate. Unknown venues preserve explicit INR or USD. Missing denomination stays unknown, visible and excluded from currency totals, chart groups, AI and INR export conversion. No historical record rewrite. Two inherited additions, src/components/transactionForm.ts and src/contexts/AuthProvider.tsx, had an extra blank line removed at EOF for the whitespace gate.
- Mobile zoom. Reproduced View exposure 19 CSS pixels beyond the scroll pane in a 780 × 900 window at genuine 200% zoom. Short mobile viewports use tighter observation card spacing. Both themes at 382 × 402 CSS pixels now leave 7 pixels of clearance and the button opens Sector. No shell or motion changes.

**Reproduction.** Use the integration root and local prerequisites below. Run `node node_modules/typescript/bin/tsc -p tsconfig.app.json --noEmit`, `npm run lint`, then the focused command. For the browser checks use the existing locally installed Chromium executable with extension support, for zoom. Each mode starts isolated loopback services. No authorized live service is needed.

~~~powershell
node node_modules/vitest/vitest.mjs run --maxWorkers=3 src/lib/market-data/symbols.test.ts src/lib/portfolio/manual.test.ts src/lib/portfolio/valuation.test.ts src/lib/portfolio/display.test.ts src/lib/data/parseSnapshot.test.ts src/lib/portfolio/csvImport.test.ts src/lib/portfolio/watchlist.test.ts src/lib/artwork.test.ts src/lib/fno.test.ts src/lib/phase6a.test.ts src/components/AIInsights.test.tsx src/components/PortfolioCharts.test.tsx src/components/PortfolioTable.test.tsx src/hooks/useLivePrices.test.ts src/hooks/useFxRate.test.ts src/pages/Index.test.tsx functions/api/quotes.test.ts functions/api/candles.test.ts
$env:ZF_FLOWS='phase8a'
node local/c2-local.mjs
$env:ZF_CHROME=Join-Path $HOME 'AppData\Local\ms-playwright\chromium-1254\chrome-win64\chrome.exe'
$env:ZF_FLOWS='phase8zoom'
node local/c2-local.mjs
Remove-Item Env:ZF_FLOWS,Env:ZF_CHROME
node node_modules/vitest/vitest.mjs run --maxWorkers=3
~~~

**Verification.** TypeScript and lint exited 0, no lint warnings. 243 focused tests passed in 18 files. Widths 320, 390 and 1440 plus real 200% zoom passed in both themes with zero page errors and no shell overflow. The single full run passed 964 tests, failed 0 and skipped 22 (986 total). The ordinary suite skips 17 rules, three Firestore migration and two Auth migration cases. Retained Phase 7B’s 17 + 4 emulator passes and one BCRYPT limitation because no storage writes, Auth, rules or emulator test configuration changed. Local evidence under `.zf/` includes `8a-base.log`, `8a-types.log`, `8a-lint.log`, `8a-focus.log`, `8a-browser.log`, `8a-zoom.log`, `8a-full.log` and `8a-phase8*.png`. No repeat independent score.

**Exact approved source set.** Parent `63f6fd6431339aab9cef8f659e50a4e453d9a455` on `integration/zenfolio-c2`. The [Phase 7A register](PHASE7A.md) lists 81 modified and 54 new non-capture paths. Include those 135 paths plus `local/phase8a.mjs`, `src/lib/market-data/symbols.ts`, `src/lib/market-data/symbols.test.ts`, `src/lib/portfolio/manual.ts`, `src/lib/portfolio/manual.test.ts` and `src/lib/portfolio/valuation.test.ts`. The final correction updates `vite.config.ts` and `docs/HANDOFF.md` in place and adds only `local/vite-config.test.mjs`. Total 142 paths, comprising 81 application, 40 engineering and 21 governance files. Local classified allowlist in `.zf/8a-vite-allow.json`. Previous 8a registers and tree are preserved as evidence. Use `git diff --name-status HEAD^ HEAD` after the integration commit. Exclude 97 PNGs and 3 WebMs under docs/screenshots/c2-integration, ignored logs including the inherited Firestore log and Chromium’s appended debug.log, .zf scratch and all secrets. No dependency or lock change. Preserve prior deferrals on closed-browser and background alerts, physical settlement, option exercise and assignment, and broader strategy attribution.

### Live-service inventory and Phase 8B checks

No live credentials were used. Only .env.example and .dev.vars.example were present at the integration root. None of the named service settings were present in the inspected process environment. Remote configuration, account ownership and entitlements were not inspected. “Absent” means absent locally. No remote account is presumed missing. Require separate authorization before provider calls, staging changes, deployment or any release.

| Service and integration | Configuration and evidence | Owner access and verification after approval |
| --- | --- | --- |
| Cloudflare Pages and Pages Functions | Historical checklist names `zenfolio`. Cloud project, domains, preview settings and Git automation unconfirmed. No remote configured in this checkout. `functions/api/*` serves same-origin `/api/*`. `ALLOWED_ORIGINS`, `HEALTH_OPERATOR_UIDS` absent. | Pages operator confirms project, production branch, build triggers, domains, SPA deep links, CORS and route mapping. Treat any future push as deployment-capable until verified. Check unauthenticated 401, unverified 403, operator restrictions and allowed preview origin. |
| Workers runtime and KV | Pages Functions run in Workers. `local/worker.ts` is a restricted test harness, no independent deployed Worker established. `PRICE_CACHE` binding unconfirmed. Local Miniflare uses 2025-01-01. No production compatibility date or Wrangler config found. | Operator verifies runtime date and flags, fetch, streams, gzip DecompressionStream and Web Crypto. Confirm separate preview and production namespaces. Exercise cache miss, hit, expiry, unavailable KV and observed keys `eod:{market}:{ticker}` and `fx:USDINR`. Preserve the reserved `hist:{INDEX}:{YYYY-MM}` convention. No active historical KV writer was located in Functions. Record CPU, peak memory, subrequests, KV usage and rate limits against the actual plan. |
| Firebase Auth and Firestore | Web settings `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, `VITE_FIREBASE_APP_ID` absent. Server `FIREBASE_API_KEY` and `FIREBASE_PROJECT_ID` absent. Emulators only. No authorized staging project identified. | Owner supplies a distinct nonproduction project and grants limited Auth import, test-user, Firestore and rules inspection access. Verify client and server point to that project, original password and isolation as below. |
| Google OAuth, email verification and recovery | Firebase Google popup and email/password flows use the same config. Console provider settings, authorized domains and mail delivery unknown. | Auth administrator confirms consent, staging domain, redirect URLs, test mailbox and OAuth test identity. Check sign-in, cancellation, verification before access, token refresh, password reset, expired links and generic unknown-email response. |
| Upstox quotes, F&O and reauthentication | `UPSTOX_ACCESS_TOKEN` absent. Operator flow uses `UPSTOX_API_KEY`, `UPSTOX_API_SECRET`, `UPSTOX_OPS_KEY`. All absent. Mock and contract tests only. | Owner grants read-only NSE equity and derivatives data access and confirms callback URL and token validity. Follow contract checks below. No order or position changes. |
| Yahoo Finance, quotes and search | No Yahoo key consumed. Quote fallback and US quotes use Yahoo. Search route calls Yahoo with master and Twelve Data inputs disabled. Twelve Data is a directory adapter only. | Confirm permitted usage. Compare exchange, symbol, currency, timestamps, data mode and class-share punctuation. Exercise mismatches, outage, 429, stale and ambiguous results. No provider account action established. |
| FX and candles | Yahoo chart endpoint, USDINR=X and instrument-specific symbols. No separate key. Controlled fixtures only. | Check INR per USD, exchange time against fetch time, stale/untimed/cache behaviour. For each listing and index record requested and observed first/last dates, interval, session zone, gaps and latest timestamp. Check retry and no invented prices. No live coverage measured in 8A. |
| Logo.dev Community | `LOGO_DEV_PUBLISHABLE_KEY` absent. Vite accepts a validated publishable pk_ value from the nonlocal build process. Bundled SVGs and earlier simulations only. Zero actual CDN images verified. | Owner sets the existing Community publishable key as a build variable when authorized. No secret or end-user setting. Check public attribution, genuine CDN responses, ambiguous symbols, 404, 429 and offline fallback. No paid changes. |
| NewsAPI and Finnhub | `NEWS_API_KEY`, `FINNHUB_API_KEY` absent. Primary news search and general-news fallback mocked. | Verify existing usage rights, quota, publication time, relevance, attribution and accurate fallback labels on failure. |
| Groq and OpenRouter | `GROQ_API_KEY`, `OPENROUTER_API_KEY` absent. Synthetic analysis and chat only. | Confirm model permissions, data policy and no-cost quota. Use synthetic inputs only. Compare prompt, response, coverage, provider fallback and rate-limit handling. |
| INDmoney / INDstocks | `INDSTOCKS_BASE_URL`, `INDSTOCKS_API_KEY`, `BROKER_TOKEN_KEY` absent. Server link and sync routes tested with fixtures. | Owner confirms approved host, read-only test access and server-managed token protection. Verify connection isolation, expiry, duplicate prevention and preview using synthetic sandbox data only. Stop before applying changes. No trading authority. |

**Staging protocol.** Explicitly pin project, tenant, app and origin. Stop if the target is unknown or production. With separate write authorization, import a disposable synthetic UID with a known test BCRYPT hash through the supported Auth importer. Sign in with the original synthetic password, reject an incorrect one and verify UID and email state. Use a second synthetic identity to test own, cross-user and unverified reads and writes with unchanged rules. Verify recovery and OAuth separately. Remove only the run’s synthetic documents and identities with authorized cleanup and verify absence. No customer credentials, migration or staging execution in 8A.

**Market checks.** Validate the current IST session’s Upstox NSE.json.gz master against the exchange listing. Resolve a unique NSE_EQ key or NSE_FO underlying, expiry, type, strike and lot size. Require a matching instrument_token, positive mark and valid last_trade_time within the implemented freshness window. Reject spot, duplicate, mismatched, expired, future, stale, cached and untimed contracts. Measure cold and warm master resource costs, timeout and 429 behaviour. Use read-only data and synthetic portfolios.

**Deployment gate.** The intended Pages command is `npm run build` with Vite output `dist`. The Vite conflict has been corrected and tested with synthetic configuration only. No production build was run. Verify dedicated preview secrets, origin, Firebase and KV separation before any preview authorization. For Phase 8C require live-service evidence, resource limits, verified domain and TLS, explicit release approval, and an identified known-good Pages deployment for rollback by re-promotion. Preserve compatible bindings and data. No alternate backend or destructive data rollback.

# Phase 7A focused reacceptance | 22 December 2026

Start with the [Phase 7A remediation and change register](PHASE7A.md). Hydrogen's Phase 7 acceptance failed. Keep the integration worktree and untracked files together. Independent reacceptance, live-service evidence and release approval remain outstanding. Earlier checkpoints below are historical.

# Phase 5A owner review | 21 December 2026

See [C2 integration evidence and owner review steps](C2_INTEGRATION.md). Inspect the synthetic review portfolio before independent Hydrogen review. Live services, protected financial remediation and owner acceptance remain open.

## Earlier handoff | ZF-007B | 20 December 2026

The owner authorized the application shell on v2-baseline after Phase A checkpoint 63f6fd6431339aab9cef8f659e50a4e453d9a455. Phase B remains unstaged. No authorization for checkpoint, release or Phase C.

The authenticated root now reads section and subtab from the URL. Example `/?section=trades&subtab=fno`. The existing IDs are preserved. Invalid sections show Dashboard. Trades defaults to equity. The existing dialog keeps its draft when its trigger moves from header to phone content. Mobile theme control lives in Account. The header uses exchange state, and the existing quote mode replaces a clock previously described as a quote timestamp.

Run the isolated shell check in [LOCAL_DEVELOPMENT.md](LOCAL_DEVELOPMENT.md). [Screenshots](screenshots/zf007b/) show the actual synthetic app with the emulator warning. The browser check covered all 13 destinations at 1440, 1024, 768, 390 and 320. Both themes passed account Escape focus and drawer checks where applicable, including 320 × 420. The trade check saved ZFNEW at quantity 3 and verified 4 after edit and reload.

ZF-UX-020 and ZF-UX-031 remain open release blockers. The existing dashboard content and financial methods remain in place. Genuine browser-menu 200% zoom is still mandatory before D/E acceptance. Screen reader, hardware keyboard on devices and independent Hydrogen visual acceptance remain unverified. Review this checkpoint before authorizing C.

When an expanded desktop sidebar replaces the tablet rail, the drawer closes and focus moves to the active sidebar button. The isolated Chromium check verified this transition from 1024 to 1440 pixels. The unit suite passed 887 tests with 21 skipped. Both TypeScript checks passed. Lint retained the same 12 errors and 14 warnings as Phase A.

## Historical handoff | ZF-007A.5C.1


Phase A accepted with documented temporary exceptions. ZF-007A.5P inventory complete. ZF-007A.5C.1 authorizes governance amendments, portable metadata, staging and verification of exactly 115 paths. Verification pending at amendment time. Local commit requires separate ZF-007A.5C.2 authorization. Phase B and later implementation, push, deployment and release remain unauthorized. ZF-UX-020 and ZF-UX-031 remain open release blockers.

A4C verification baseline. Branch v2-baseline at 0c2ca51e8346ef6c0a7b819de8ac1559b390c412. A3R entry 26 modified / 147 untracked, A3R end 29 / 199 verified from end-status.txt and identical A4C entry. These counts describe successive stages. Final A4C 40 modified / 238 untracked (+11 tracked paths, 32 PNG, two results files and five reports). No staged changes or remotes. No checkpoint created. Source SHA-256 bbf9af8a250f38156c832c521ccac10b1035fd6991992f2f608fa08baf23d8f9 in E:\Projects\Zen-Stock-Folio\ZenFolio-V2\.zf\recovery\bbf9af8a250f38156c832c521ccac10b1035fd6991992f2f608fa08baf23d8f9.json identifies the tested working files independently of HEAD.

No further Hydrogen audit is required for Phase A. Every visual implementation report must include an Anti-AI-Slop Quality Assessment. The final dashboard requires an independent 90+ assessment and a separate Anti-AI-Slop pass.

ZF-007A.3 on 19 Dec 2026 reported 84/100. The owner-supplied ZF-007A.4C brief received 20 Dec 2026 records Hydrogen ZF-007A.3V CONDITIONAL PASS, 88/100 and craftsmanship 5/5 after 44 images plus eight comparisons. Exact 3V issue date and standalone report unavailable. These historical assessments do not certify engineering tests or Git state. See ZF007A3R_SCREENSHOT_MANIFEST.md. The final dashboard separately requires 90+ and the Anti-AI-Slop gate.

At 320x740 and 320x568, guidance ends at 399.50 within 415.50. Content and visible height both 341. Wheel scroll on the parent reaches 119 and 291 respectively, card scroll stays zero. A3R 1797721796900 screenshots and settled probe 1797721989325 historically showed 399.50 vs 356.55, content 341 vs visible 282. Original onset remains unknown.

Isolation and both TypeScript projects passed. Vitest passed 219/219 scoped, 2/2 theme (15 filtered), 16 broker and 8 portfolio table tests. Table suite emitted a dialog description warning. ESLint exited 1 with 12 errors and 14 warnings. All 26 match inherited file, severity, rule, message and multiplicity, ignoring coordinates. Zero new diagnostics. The prior 17 snapshot duplicates remain separate. Build guard intact, production build deliberately not rerun.

Screen readers, device keyboards and genuine zoom were not verified. Inherited account focus and shell targets remain B, charts D/E and wider controls H. No real account, token, synchronization, real market data, production build or deployment. ZF-UX-020 and ZF-UX-031 remain open Phase C financial release blockers.

ZF-AQA-003 remains open under a temporary Phase A exception only. CSS zoom 2 compresses cards, truncates Dashboard and may detach the plus sign. A2 to A3R showed no worsening. No matching pre-A capture or verified provenance. Genuine 200% browser-menu zoom remains untested. Before D/E acceptance verify both themes with real browser zoom and separately with equivalent narrow CSS viewports. Record reflow, readable headings, intact financial signs, currencies and amounts, no lost content or inaccessible controls. Neither CSS zoom nor resizing proves browser zoom or accessibility compliance.

Dedicated categorical direction approved. Exact HEX values are provisional until D/E contrast, adjacency and color-vision testing. Preserve signed gain, loss and warning semantics.

Accepted local evidence E:\Projects\Zen-Stock-Folio\ZenFolio-V2\docs\screenshots\zf007a4c\1797723322318 and results.json. First attempt 1797723152344 retained for diagnosis only. Reports under docs: docs/ZF007A4C_CLOSURE_REPORT.md, docs/ZF007A4C_GOVERNANCE_RECONCILIATION.md, docs/ZF007A4C_VERIFICATION_REPORT.md, docs/ZF007A4C_SCREENSHOT_MANIFEST.md, docs/ZF007A4_ACCEPTANCE_HANDOFF.md.

Snapshot E:\Projects\Zen-Stock-Folio\ZenFolio-V2\.zf\recovery\zf007a4c-pre-20261220-0459 with manifest SHA-256 d36b386124da43362b1c3fc3e5eb1fa3067b6f1d81e3db70a570447895365e7d. With separate rollback approval, stop local services, verify HEAD and snapshot copies against manifest.json and current targets against final.json. Preserve later edits separately and stop on drift. Copy only affected originals from files/ to matching V2 paths. Compare restored hashes and entry.txt, retaining new evidence separately. tracked.patch is a reference, never layer it over restored files. No changes to ../app.

After staged verification, await separate local commit authorization. Preserve BrokerSyncCard adjacency to the holdings glass-card and retest 320px and short-height scrolling if placement changes. The verification tool depends on pinned Windows browser caches.

See UX_ISSUE_REGISTER.md for all 13 dispositions and DECISIONS.md for decisions 1-23.

## Mandatory Anti-AI-Slop Design Standard | 19 December 2026

Professional craftsmanship, original brand expression, intentional composition and financial usability are independent acceptance gates. Preserve the approved composition while refining details. Every element must serve information, function, hierarchy or the existing brand. Reject gratuitous gradients, badges, repetitive cards, unnecessary icons, artificial charts, generic type treatments, empty space without purpose, decorative motion and superficial polish. Use the prior Unslop critique and Emil interaction principles without installing or executing skills. Record evidence, exceptions and disposition under "Anti-AI-Slop Quality Assessment" in every subsequent visual implementation report. A high score cannot override this gate. This adds no implementation scope.

## Phase 6A | F&O write acknowledgement, serializer and gross reconciliation in place. Four initial red tests in .zf/6red.log. Next verify quote and currency paths. No persistent side or fee fields. See docs/PHASE6A.md for paths and hashes.

## Phase 6A | Equity-only valuation and initial load gate implemented. Next verify freshness, history, export and emulator workflows. See docs/PHASE6A.md for paths and hashes.

## Phase 6A | Exchange-time signals, FX gate and calendar windows added. Next run targeted checks, export and browser workflows. See docs/PHASE6A.md for paths and hashes.

## Phase 6A | CSV and workbook ledgers, low field, contrast and encoding updated. Initial 19 financial and 41 valuation tests passed. Three outdated UI expectations updated for reversed fixture and excluded stale rates. Next verify download contents and run full suite. See docs/PHASE6A.md for paths and hashes.

## Phase 6A | Browser create/edit/close/delete/reload passed for FUT, CE, PE. Parsed CSV and XLSX confirmed −500 per contract. History now filters derivatives. Added cache-on-ack regression. Next check final tests. See docs/PHASE6A.md for paths and hashes.

Phase 6A continuation | 22 Dec. Recovered HEAD 63f6fd6, unstaged state and register. Report append absent. .zf/6c-serial.log passed 27/27 with one worker and unchanged timeout. Next correct conditional derivative results, availability, stale signal and currency gaps.

Phase 6A continuation | Reconciled F&O outcome magnitude and sign, gated stale FX and unavailable equity exits in History, AI and analytics. Next verify dashboard, conditional signals and browser currency scenarios.

Phase 6A continuation | Browser FX passed .zf/6c-fx2.log. Missing, cached, zero, negative, untimed and 36h old retained ₹100,000 and $1,000. Valid synthetic 85 gave ₹185,000 and 54.1/45.9% weights. Parsed CSV/XLSX with and without FX. Proposal openspec/changes/fno-direction-costs pending. Next verify quote scenarios and final suite.

Phase 6A continuation | 119 focused checks passed including current, stale, cached, future and absent timestamps at Index notification save. .zf/6c-quotes2.log confirmed stale, untimed and cached suppression across five views. Rechecking current alert with mock clock established before login.

Phase 6A continuation | FX and signals browser evidence .zf/6c-fx2.log, .zf/6c-quotes2.log and .zf/6c-current2.log. Clock before login, controlled refresh and one persisted trigger confirmed. Unicode inspected in Journal, Trades, History, Watchlist. Next typecheck, lint, one final full suite.

Phase 6A continuation | TypeScript passed. ESLint matches the previous 12 errors and 14 warnings by file, rule and message. Rechecked 164 excluded paths with zero differences or copies. Single full run in progress, .zf/6c-full.log.

Phase 6A continuation | Final local run .zf/6c-full.log exited 0, 924 passed, 0 failed, 21 emulator-only skips. Both timeout cases passed serially and in this run. Report and launch steps persisted in docs/PHASE6A.md. Nine local corrections, two conditional F&O findings. Awaiting openspec/changes/fno-direction-costs/proposal.md decision and independent review. No release.

Phase 6A continuation | Phase 6A.1 approved by owner 22 Dec. Pre-edit hashes in .zf/61hash.json. No production reads or migration.

Phase 6A continuation | Phase 6A.1 red suite 12 failed before changes. Integrated explicit direction, recorded charges, ordinary and cash expiry, outcome and net denominators into forms, dashboard, history, analytics and downloads. Next verify persistence and browser.

Phase 6A continuation | 6A.1 115 focused checks passed. Firestore owner round trip, cross-user denial and migration tests 21 passed with one existing skip. Browser confirmed legacy PE both sides and FUT/CE/PE reloads. Corrected derivative CSV negative numeric typing.

Phase 6A continuation | Phase 6A.1 .zf/6c-61browser3.log passed actual two-direction historical confirmation, CRUD, cash zero, parsed CSV and XLSX including negative values, flat and unknown net, both themes at 1440/390/320. 118 focused passes. TypeScript passed.

Phase 6A continuation | 6A.1 zoom 2 verified via chrome.tabs in light and dark at 712x432. Registered 9 authorized source/test edits plus one new suite. 164 original exclusions unchanged.

Phase 6A continuation | Phase 6A.1 local implementation complete. Final node node_modules/vitest/vitest.mjs run --maxWorkers=3 exited 0 in 110.07s. 940 passed, 0 failed, 22 emulator-only skips (.zf/6c-61full.log). Separate emulator run 21 passed, 1 existing skip. ZF-5D-01 and protected PE locally corrected. Historical direction and costs require explicit user confirmation. Independent Hydrogen 90/100 and Anti-AI-Slop gates outstanding. No production readiness claim. Phase 6B not started. See docs/PHASE6A.md and openspec/changes/fno-direction-costs/tasks.md.

6B underway. See docs/PHASE6B.md for register. Strategy creation failed before, 4 passed after including failed-save recovery. AI prompt and chart/lint edits pending checks. Next run tsc and lint then verify strategy reload. No external services verified.

6B artwork resolver (empty approved catalog), contractMark synthetic adapter and F&O refresh disclosure added. No live adapter binding. Next verify focused financial tests, types and lint.

6B partial checkpoint. See docs/PHASE6B.md for files, register and evidence. 945/0/22, emulator 21/1, types pass, lint 0/14, browser CRUD, exports and zoom passed. 164 unchanged. Next audit export text injection and FX columns against parsed downloads, then complete service inventory and remaining parity. Artwork rights and contract master still pending. No Phase 7 started.

6B continuation. Artwork slots and 3 local marks, signed CSV guard and coverage in place. Two red tests reproduced. Next verify, finish lint and contract binding.

6B exact NSE master and instrument token validation, UI evidence and CSV/XLSX gross binding. First 41 focused tests passed before UI binding. Next types/lint and synthetic browser downloads. Live quotes unverified.

6B continuation. 41 focused then 33 provider checks passed. Isolated logo and FX downloads verified. Reduced-motion lingering search panel corrected and focus return verified. Shared Upstox master and token guard added. Next final checks and report.

6B continuation 22 Dec. See docs/PHASE6B.md continuation register, report and service notes. Three issuer SVGs, NSE master, exact contract marks, signed equity exports, lint boundaries and reduced-motion search fix. Types/lint clean, 948 passed 22 skipped, prior separate 21/1, 164 unchanged. Next verify cold/offline artwork and contrast, then approved Upstox read-only session and staging import when available. No Phase 7 or release.

6B supplemental browser checks passed for loaded offline artwork, blocked-image fallback and setup contrast 7.58 light / 6.64 dark. Next external check is authorized live contract evidence.

Phase 6B local implementation closed under explicit owner direction. Review docs/PHASE6B.md final handoff and openspec/changes/phase6b-completeness. Three bundled issuers and Community CDN resolver, no live key or account configured. Public attribution, mocked browser and 39 focused checks passed. One full run 950 passed, 22 skipped. Types/lint clean. All 164 unchanged. Owner deferrals and external gates recorded. Next separate Hydrogen review only, not initiated. No release authorization.
