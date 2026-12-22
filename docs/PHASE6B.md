> **22 December 2026 clarification.** The 39 untracked entries below were collapsed Git status entries. They represented 147 individual files, including 100 review screenshots. Phase 7 found ten additional tracked paths absent from the earlier registers. The [Phase 7A register](PHASE7A.md) reconciles them and supersedes the earlier closure claims for the affected scenarios.

# Phase 6B register
Owner authorized targeted workflow, accessibility and lint edits. Original SHA256 before changes
- src/components/TradeStrategyTable.tsx f6c87a10779c46ed5c84e25c1f57891f0611e220fa1ebfe17e4a3edc7d0cb51e saveEdit and dialog lack creation
- src/components/TradeStrategyTable.test.tsx 3da66a00d86305c1a0b1ff2c8d58408cc97fea877af2601196935dac35951759 creation regression
- src/pages/Index.tsx a9c620b71832ab2bf80edfd70ec3e95d33fc28e11be225fc00a914397af798b4 strategy snapshot persistence and chart types
- src/components/AIInsights.tsx 7777f8f9e0449b81954ad13eceeea846a9d08e4d7652de4572de682412a6dbf4 remove fixed ticker example
- src/components/PortfolioCharts.tsx f2a70f2924c59a7f21279a4de12cd4b55a77520bbe8c9d871e58cbbfdb0a43ef axis precision and chart types
- src/components/SectorDiversification.tsx 298f9c4183a6307284ad5b7cfb94d1b0fdf0d451cc07adb8a0e6f08479fc9a90 tooltip type
- src/components/PortfolioTable.tsx 1c6ecc9d449fe723be1719512d8bc9be6517692defd6a57b99454dd8d0da4271 selection side effects
- src/components/ui/command.tsx b445c96c8d4315c793e40020cd9f4bf2c95b72579f5afc8eedc99dd39d411b73 empty props interface
- tailwind.config.ts ad0812d6254097d4c551fbeda21e6d35b4ef2c78abcd8f0a9ddcdbc74f951530 plugin import only
- src/pages/Index.tsx existing logo slots only, use exchange-aware fallback.
- src/components/PortfolioTable.tsx existing logo slots only, use exchange-aware fallback.
- src/components/FnOTable.tsx 95779fc96395d51d13236e436adf4abc4ecf6f345d8ceb49a44652e7a1c274d7 refresh button overstates untimed references. Phase 6B market data authorization.
- src/pages/Login.tsx C0F5300B98FBD7C10AC8859BDC67D4CD44B3BAC63AC2B37F4F78DC38ABBD3DD3 Google sign-in button only, ZF-UX-026. Google Identity branding archive, Android + Web light pill, icon only.

## Superseded checkpoint, 22 December 2026

- A · Partially complete. src/lib/artwork.ts and CompanyArtwork use exact market and ticker, optional normalized issuer and local assets only. Dashboard holdings, watchlist preview and Holdings reserve existing slots. Missing, broken and unknown use initials. Zero approved assets, no keys or provider traffic. No cache beyond browser asset caching. Logo.dev Community requires attribution and has a hard cap (https://www.logo.dev/pricing). No account, redistribution grant or proxy provisioned. Other surfaces, real images, offline and failure verification pending.
- B · Blocked by external dependency for live quotes. functions/api/fno-prices.ts constructs identifiers and allows Yahoo spot for FUT. Refresh now describes references. No live binding of src/lib/contractMark.ts. Require current Upstox NSE_FO instrument master, instrument key, symbol, expiry, type, strike, lot size, INR, source and exchange time with realtime entitlement. Match unique contract before grossPnL. Synthetic CE/PE/FUT 100 to 120, 2 × 25 produced +1000 long and -1000 short, no mark from spot or missing side. Production consumers continue withholding open F&O P&L.
- C · Complete locally for ticker-based NSE setups. TradeStrategyTable.saveEdit and Index.handleCreateSetup await creation, reject duplicates and preserve failed input. Edit/delete reuse existing snapshot updates. Creation, edit, deletion and reload verified. No separate named strategies, attribution or holding assignments added.
- D · Partially complete. Dashboard and Holdings use resolver. Trades adds setup creation and corrects reference wording. History and Performance navigation checked. Charts use currency and significant digits instead of rounded thousands. Sectors tooltip typed. Watchlist preview uses resolver. Alerts remain foreground only. AI Insights removes SARDAEN. Export verified below. Journal and News unchanged. Full original/prototype parity, search, settings and imports not re-audited. Login uses Google asset from https://developers.google.com/identity/branding-guidelines. No physical delivery, assignment or exercise.
- E · Partially complete. Existing CSV and XLSX downloads parsed (.zf/b-browser.log). Equity 52W Low header, INR side, charges, gross and net checked including short PE 300/28/272, FUT -500/0/-500, CE 500/500/0 and missing PE charges/net. No new FX, formula injection or open-mark export coverage established.
- F · Partially complete. App TypeScript passed. ESLint 12 errors reduced to 0. 14 Fast Refresh warnings remain, six AddTransactionDialog helpers, seven UI modules and AuthContext. Extracting shared exports still pending. Final Login asset edit separately passed lint, types and browser after full suite.
- G · Partially complete. .zf/b-full.log 945 passed, 0 failed, 22 skipped. .zf/b-rules.log separately exercised same suites via standalone emulator harness. firestore.rules 17/17, firestoreImport 3/3, authImport 1/2. Original password round trip explicitly skipped due to Auth emulator importUsers/sign-in gap. Email login and restoration verified, no new account/recovery/OAuth verification.
- H · Partially complete. Local guard retained. No live verification of Upstox, Yahoo, Twelve Data, FX, news, candles, AI, INDmoney, brokers, OAuth or email. Still need approved read-only environments, server credentials, broker consent and service-by-service timeout/cache/rate-limit audit. Background alerts would require scheduled trusted evaluation and delivery.
- I · Partially complete. .zf/b-crud.log verified Google icon load, equity CRUD, dialog focus, Escape and widths 320/390/768/1440/1920 in both themes. .zf/b-zoom.log actual zoom 2 for existing review routes and F&O dialog. Native devices, assistive tech, high contrast and exhaustive accessibility audit pending.
- Focused tests 4 strategy + 29 financial, artwork and F&O. 164 original exclusions unchanged, 0 authorized within set, 0 unexpected (278 inventory minus 114 shared, git delta checked). No staging, build, deployment or acceptance. Review from integration root in PowerShell with $env:ZF_FLOWS='review' then node local/c2-local.mjs. Review setup persistence, partial totals, export signs and unavailable quotes before independent Hydrogen evaluation.

## Continuation authorization
Owner approved identity slots and catalog, export serialization, Fast Refresh module boundaries, F&O exact-key adapter and valuation. Pre-edit SHA256 for scoped candidates (including tests)
src/App.tsx 9126a577b351bf1be0807eba34d5c3402755689bb7910149258ac4b6972e4c29
src/contexts/AuthContext.tsx 0f2f725af981c5048fea0f8daaa9b1779514c8e7ff0a46aed42084707478ba86
src/contexts/AuthContext.test.tsx 8f3bf50cfa18eaf0a57b5555fb736b5f29f60e496c9ce79a87d9e7b24b68804e
src/lib/csv.ts 36fb6d7c2e88859600830b52d6f317287175540bd55efbf93e9df4fc13762646
src/lib/csv.test.ts ba56dcc3246673a9dcd90f3cbffdef905210032e5ed39d5bba1745b7d46c47f7
src/lib/artwork.ts 7bbfdfc4be0eaba2caf84ceb644688008b589ad71d5df74f014a66f243b5ac4f
src/lib/artwork.test.ts 60be53c81bf17b3298c0d5d96cac5699a05f3f8d0891be1cc08f0da611946087
src/pages/Index.tsx eba72aec000b6f95a2c93e17e6854f30c54523b91895bbd034aef5eeeb8b7110
src/components/ApplicationShell.tsx fcd0ff98436b3050ea73d84e1c2279bf0d39ef5854f0a9a4910b3adc8e4c253e
src/components/PortfolioTable.tsx e8af790e4c4afab68ed2fdbf6abb5cb93396527a631d9e604c622b8aa49135b5
src/components/TradeHistory.tsx 8260ec4c4361297354a1f9a50a05873801a8efa481545666b135376021437d03
src/components/PriceAlerts.tsx 2ea3d563edf95cf6701968194657f20e48ff40db9c642798c0245fcb0faed407
src/components/WatchlistTable.tsx 8e653ed79ff23b6152beb2e15d505949e686bd3b2b043c2cf9ee245c703f2b4b
src/components/TradeStrategyTable.tsx 24e054b0410abc6242521c078ec50168343b11307133e50feec1ef7402ae8d64
src/components/AddTransactionDialog.tsx cdcf7905721b2d385f8dd03d3a6a051ca98256c87281459800dc2f98eeeb4e6a
src/components/ExportPortfolio.tsx 86a819b17c171b8fd1a8209472af6c6f3f53d755c97658a0ad9541b8a31664da
src/components/FnOTable.tsx 7f4cf657d78130d6816d1a011cd1880a5968320e7d0d171751c3ec6f7ca8b73e
src/components/ui/button.tsx ee4f9363aeef7c171e103e94bec553722bf6dadedba1049e843565d63a6424a9
src/components/ui/toggle.tsx 834fecdf28eccf12796fdb428c249947d21f4db4941fe8b7f07fbbcf379f17cf
src/components/ui/toggle-group.tsx 80ca2245a6104b972681ff574543fbbd076142361db9370e8b70ab349aa1c537
src/components/ui/calendar.tsx a52d8aeed9df4b5eefc45e489b488923f036ca7ea08bc73530256fe317a93b99
src/components/ui/alert-dialog.tsx 9397170b7fd313ae949e7d3ece7ce4b6395c65af99d61f7d40657a793830d1b5
src/components/ui/pagination.tsx 8fa329509f89ebfce9cb4fdb5fd57e7bc595724831485d9c24dfa6a755e17a66
src/components/ui/badge.tsx e36d74fca3cedcd5942c9754e49c130c78a552d9799637baa15b2c9ebdebdb9a
src/components/ui/form.tsx 109f343145aad66795974ecd8f53646c09d02760f66e8bab81e539d12bd41d57
src/components/ui/sonner.tsx d7aefce39b10bb41c0a69e5884d9d5c1c3bf5834a6f4859db38250f4cda8f9be
src/components/ui/navigation-menu.tsx 4e3cb2bf59e67f930f395c94cabfc63c03c4d6b0d86dc5735fa666852f8022cd
src/components/ui/sidebar.tsx 4d898b00c646352cf4ac4241a288d36d72833fdda1be588578c2109e140a4d43
src/components/AddTransactionDialog.test.ts 10d239e536d68d7f95c7ac14b2acb5fa02776c8dd0cd2f25db30ef6ca2a0e449
functions/api/fno-prices.ts 32e64b7711054991561222a6042eab39ab90648ebdaf6cdd6a207da6928ae1dd
functions/api/fno-prices.test.ts 2f52d621175d635b29bdf4cac9402dc9141e99e3afc30803ccec72455842eb10

src/styles/c2.css 220c229f2d15ea016d5c790c78597c79795259e1bbc7cc290d6beec5e6f55f60 Reduced-motion Radix exit must unmount immediately

src/components/TradeStrategyTable.tsx d4e9acdd358b5ca315afc0d430eec001bc6e3f59bba213633ab1cf910fdf686d Return keyboard focus after setup dismissal
functions/api/prices.ts 7f9e5ab21d719d43b132440aada6a636be0cbbfb7707315f5fe4174106021619 Upstox equity mapping and timestamp, fixture alignment only
functions/api/prices.test.ts 874b531517129909520f3d2e267a99d6ce90551115c6c57aad2d30479272bf6e Upstox equity mapping and timestamp, fixture alignment only
functions/api/quotes.test.ts 3d8e84ff6bb5cec84fe12816ff60772fb4e05367982c7de51c4146b39d30abe2 Upstox equity mapping and timestamp, fixture alignment only
functions/api/_lib/quotes.ts c14885c15839610e98faeb044a17a03b3b792c1d71edbf51f93b26162366ceb0 Upstox equity mapping and timestamp, fixture alignment only
src/lib/market-data/upstox.ts 1e8f2f921e9588f29431087ad504633e9f1f6b6033ad3f64cad792b23d671e77 Upstox equity mapping and timestamp, fixture alignment only

## Continuation result · 22 December 2026

This section supersedes the earlier zero-asset, synthetic-only adapter and lint status.

### Implementation and decisions

A · Limited local coverage. Three unchanged SVGs in public/artwork support eight lookup keys. INFY on NSE, NYSE and US, BSE 500209, IBM on NYSE and US, MSFT on NASDAQ and US. Source pages https://commons.wikimedia.org/wiki/File:Infosys_logo.svg , https://commons.wikimedia.org/wiki/File:IBM_logo.svg and https://commons.wikimedia.org/wiki/File:Microsoft_logo.svg mark these simple marks public domain for copyright. Trademark rights remain. Identification only, no sponsorship or universal legal clearance. No API, fee, attribution condition or third-party requests. Static hosting and browser cache only, no guarantee on offline cold start. Other listings keep existing text or initials. IssuerIcon integrates search, inspector, History, strategies, Watchlist and Alerts. No guessed derivative artwork. Review any new mark individually. Generic icon datasets and public company sites do not establish blanket rights. Logo.dev Community (https://www.logo.dev/pricing) lists $0, 500k monthly CDN requests, 500/account and 100/IP per minute, attribution and hard cap. Exchange-level coverage, proxy and persistent copying rights not established. Broader hosted coverage requires owner approval for an application account, attribution, secure delivery and verified terms before adoption. No paid plan required for current implementation.

B · Local integration, live blocked. functions/api/_lib/nseMaster.ts reads the Upstox NSE gzip master, caches rows by IST day and resolves unique listings. Equity prices and quotes now use exchange tokens instead of ticker keys. F&O matches NSE_FO underlying, expiry day, strike, type and lot size, then requires the same response token. No nearest expiry or strike rounding. Full quotes supply last_trade_time, never local receipt time. See https://upstox.com/developer/api-documentation/instruments/ and https://upstox.com/developer/api-documentation/get-full-market-quote/ . contractEvidence.openGross applies the 30s NSE session gate and direction-aware calculation. Refresh originates on Trades → F&O. Other views reuse transient evidence until stale. Dashboard, Performance coverage and exports exclude missing values. Yahoo futures spot stays reference only. No unsupported settlement or inferred charges. Synthetic long/short 100→120 ×50 = +1000/−1000, wrong token, strike, time, spot and cached input withheld. No live verification of token entitlement, master size under Worker limits or session behavior.

C/D · Local destination comparison against original src/pages/Index.tsx and Opus concepts/shared/nav.ts and concepts/c2 components. Original destination components retained. Prototype simulations do not supply real transactions.
- Dashboard, Holdings, History, Journal, Sectors and Watchlist complete locally for existing workflows. Chart labels corrected, candle delivery external. Trades complete for supported setup CRUD and recorded settlements, current contract pricing external. Performance partial for derivative coverage, separate equity risk. Alerts complete foreground only. News Feed and AI Insights externally blocked for live content. Export complete for tested ledger cases, live marks unverified.
- Add Trade form helpers separated without changing persistence. Search and inspector retain C2 controls. Settings, import, account and broker controls retained. No exhaustive new interaction run for unchanged routes. No background notification worker, named strategy attribution, physical delivery, exercise or assignment added.

E · Signed equity losses previously became apostrophe-prefixed text. csvCell bypasses formula treatment only for finite numbers and guards leading whitespace in strings. Both formats add Coverage. Downloaded CSV/XLSX parsed in .zf/b2-browser.log (valid pair before harness navigation timeout) and .zf/b2-fx2.log (stale/missing). −1755 numeric loss, formula-like issuer treated as text, USD 1806 → INR 153510 at synthetic 85, blank on stale/missing FX. Unpriced rows disclosed. Prior .zf/b-browser.log covers derivative direction, blank vs zero charges and gross/net. No downloaded live contract valuation tested.

F/G · Fast Refresh warnings resolved by separating transaction helpers, AuthProvider and shared variants, keeping internal helpers private. Sign-in, signup, verification gating, provider failures, restoration and sign-out have local tests. Earlier isolated .zf/b-rules.log covers firestore.rules 17, firestoreImport 3, authImport 1. Full run skips those plus the original password case. Installed firebase-tools auth/operations.js import stores the supplied hash, but sign-in requires salt and compares against the emulator's own synthetic hash format. It cannot establish production BCRYPT compatibility, independent of earlier account lookup errors. Retain skip. Require separately approved isolated Firebase staging with disposable verified account and synthetic import, original-password sign-in and negative control before migration.

### H · Service readiness
All remote services remain unverified. Local review uses isolation and mocked provider tests. API rates below are local per-minute guards, not provider quotas. Operator owns server configuration unless noted.
- Upstox and Yahoo quotes 60/min, 5s, provenance TTL and missing/stale gates. Upstox requires server access and current NSE entitlement, Yahoo is keyless fallback. Legacy prices 120/min, 5s and EOD KV fallback, receipt time is not trade time. Index market 30/min, 30s cache. F&O 20/min, 9s master and quote budgets, no premium cache. Unsupported or failed marks stay unavailable.
- Historical candles 30/min, Yahoo 6s, range cache and empty/error handling. FX Yahoo USD/INR 30/min, 6s, 15min KV, aged/unavailable excluded. Confirm upstream usage rights, symbol/range coverage and cache bindings. No active Twelve Data client found.
- NewsAPI then Finnhub 10/min, 8s, server keys, publication dates and empty/error states. Groq then OpenRouter 10/min, 15s/20s, server keys and recoverable failure. Neither can establish price freshness. No persistent content cache relied on.
- INDmoney link/sync needs consenting broker user and configured server sealing. 6/min and 20/day, 8s upstream, 24h link TTL. Snapshot sync is not live quotes. Verify revocation, rejection and reconciliation on sanctioned sandbox records.
- Firebase Auth uses SDK sessions and provider controls, no app-level delivery guarantee. Real Google OAuth needs configured client/origins. Verification and recovery need approved test addresses and delivery settings. No mail sent or real accounts touched.

I · Browser logs .zf/b2-focus3.log and prior CRUD/zoom evidence. Ctrl+K and Escape, search panel removal, setup error alert, labels, 44px trigger, keyboard ring, focus return and reduced motion passed. Closed search panel persisted when motion preference changed mid-exit. Reduced-motion CSS now hides it. Prior theme and width coverage retained. No new comprehensive contrast measurement, offline cache matrix, hardware, native screen reader, OS contrast or software-keyboard verification.

### Final local checks
App TypeScript and ESLint clean (0 errors, 0 warnings). Focused runs 41, 33 and 16 passed with overlap. One .zf/b2-full.log run 948 passed, 0 failed, 22 skipped. Reference inventory 164 unchanged, 0 authorized exclusions changed, 0 unexpected. Integration branch unstaged. No acceptance, build or deployment. Launch from integration root with PowerShell $env:ZF_FLOWS='review' then node local/c2-local.mjs. Review supported tickers with synthetic holdings, F&O reference disclosure and exported coverage. Independent Hydrogen 90/100 and Anti-AI-Slop still required.

Additional .zf/b2-offline2.log browser check passed. Loaded Infosys remained available offline. A reload with image requests aborted left zero Infosys images and visible INFY text. Setup trigger foreground/background contrast measured 7.58:1 light and 6.64:1 dark. No offline cold-start guarantee.

## Owner-approved final artwork continuation
Pre-edit SHA256 for scoped candidates, approved under existing 6B.
- vite.config.ts d13841da371c49595adc7af7227096173ba6bdae2861401334ea76e0c60834ad Only publish validated CDN key outside isolated review
- src/lib/artwork.ts 1da73bc90497b7bd1e752f3e40d5e54e4762213488a357dda99b76e993c027cd Exchange-scoped Logo.dev fallback
- src/lib/artwork.test.ts f73277b1930620ac5632035029cfe14184c3dcefe3dc2c4f89951de5e249cbd9 Resolver boundaries
- src/components/CompanyArtwork.tsx 10858b5561681742d6af8116b400e92f5f8b458ec5c90b8a66f6be30d382933d Transport failure, offline and fallback
- src/pages/Landing.tsx 5a54f32bbe8f7be2d305fd01dd58395ee73d33aa9afad8b9ee28cc382557481d Public attribution

### Final 6B local closure and Hydrogen handoff

Owner authorized free Community only, no user setup. Deferred background/closed-browser alerts, physical settlement, exercise, assignment and broader strategy attribution. Foreground alerts, supported cash settlements and equity setups remain. Local implementation closed under owner direction. Live artwork delivery pending. No independent score, release or Phase 7 invocation.

Terms checked against https://www.logo.dev/pricing and /docs/platform/attribution, /docs/platform/api-keys, /docs/platform/fair-use, /docs/logo-images/ticker and /docs/logo-images/introduction on www.logo.dev. Community allows commercial app display with visible public link. $0, no card, 500,000 monthly CDN requests, 500/min account and 100/min IP. Hard monthly stop until reset. No purchases, upgrade or pay-as-you-go. CDN direct only, browser HTTP caching, no proxy, archive or bulk copies. Trademarks remain with owners, no endorsement. Attribution “Logos provided by Logo.dev” links to https://logo.dev in the public landing footer.

No owner account or live key established in this session. Authorized owner uses https://www.logo.dev/signup or existing organization, accepts terms and verifies identity. Select Community, restrict CDN key to authorized origins where available, configure LOGO_DEV_PUBLISHABLE_KEY in the Cloudflare Pages build environment for the next separately authorized build. Only a publishable key passes the Vite check. Never enter the secret key. CDN URLs carry public key and exchange symbol, never position details. After authorized publication submit the logged-out landing URL at https://www.logo.dev/dashboard/settings/billing?section=attribution. Confirm actual issuer images and quota in an approved live context. Local v2 remains isolated.

Existing three marks/eight lookups remain first. Otherwise Logo.dev ticker paths use .NS, .BO or shared US namespace. No guessing at ambiguous suffixes, class shares or unverified legacy aliases. Stable lazy 80px PNG requests, initial text during load, browser cache, 404 fallback and bounded five-minute failure cooldown. No end-user configuration. Resolver checks covered RELIANCE TCS INFY HDFCBANK ICICIBANK SBIN LT BHARTIARTL ITC TATASTEEL AAPL MSFT NVDA GOOGL GOOG AMZN META IBM TSLA and BSE 500325. These are routing checks. Live CDN successes unknown, zero verified. Synthetic transport in .zf/b3-check.mjs used same-origin fixtures, no outbound requests. RELIANCE and AAPL image load, INFY bundled priority, TCS 429, ZFCREST 404, search, public link, both themes and 1440/390/320 widths passed in .zf/b3-browser.log. Earlier .zf/b2-offline2.log covers loaded offline and failed reload fallback.

Final .zf/b3-full.log 950 passed, 0 failed, 22 skips. .zf/b3-focused.log 39 passed. App tsc and ESLint exited 0 (.zf/b3types.log, .zf/b3lint.log). Previous isolated rules/migration 21 passed, BCRYPT staging gate unchanged. Original inventory 164 unchanged, 0 authorized within exclusions, 0 unexpected. No change to previous design exceptions or service gates. Integration branch integration/zenfolio-c2 at 63f6fd6431339aab9cef8f659e50a4e453d9a455 with 69 modified, 39 untracked entries and no staged changes. Review working files including untracked additions. Use the isolated review launch above, existing local dependencies, and no production credentials. Phase 7 separate Hydrogen session only, minimum 90/100, Anti-AI-Slop PASS, no unresolved material P0/P1 and independent financial and protected integrity checks.
