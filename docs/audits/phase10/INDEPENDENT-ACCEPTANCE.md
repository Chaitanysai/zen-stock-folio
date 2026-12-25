# Phase 10 independent acceptance | ZenFolio

**FAIL · 77/100 · threshold 95. Hold release preparation.** The approved design stands. The most consequential errors involve which shares are counted, whether a valuation is known, and what an export represents. These are synthetic counterexamples in current code. They say nothing about the contents of any actual account.

| Gate | Result | Basis |
|---|---|---|
| Engineering verification | FAIL | Build, types, lint and rules green. One integrated timeout, one unsupported emulator case, one invalid OpenSpec change. |
| Independent quality | FAIL | Anti-AI-Slop PASS. Financial integrity FAIL. Security FAIL for dependency clearance. Repository preservation PASS, governance FAIL for spec validation. Open P1s. |
| Owner release authorization | Outstanding | No release action authorized or taken. Visual approval remains in force. |

| Independent judgement | Score | What earned and lost credit |
|---|---:|---|
| Visual consistency | 24/25 | Strong value hierarchy, deliberate density and restrained surfaces. Dense calendar key and narrow chart labels require more scanning at phone size. |
| Functionality | 16/20 | Reachable sections and substantial parity. Incomplete filter, routing, quote and theme behaviours. Live paths unproven. |
| Financial integrity | 11/20 | Original reproductions and core arithmetic pass. Snapshot lifecycle, unavailable inputs, lot identity and exports break reconciliation. |
| Accessibility and responsiveness | 12/15 | Responsive shell, keyboard routing, named controls and local scrolling. Dark focus deficient, device and colour coverage incomplete. |
| Engineering | 8/10 | Good breadth and isolated test coverage. Integration instability, bundle and spec debt. |
| Security and release | 6/10 | Substantial isolation and fail-closed controls. Vulnerable workbook reader, unresolved advisories and unverified external controls. |

## Prioritised findings

Paths relative to repository root. In tables below, **B** blocks release, **R** requires correction, **L** is non-blocking, **X** is external, **O** needs owner decision. B applies irrespective of score. P1 denotes a major demonstrated failure or release gate. No production corruption, exploit or other confirmed P0 established. Financial evidence keys refer to [financial.json](financial.json). Unless specified use 10 shares at ₹100 marked ₹120.

| ID / impact / surface | Location and reproduction | Expected → observed | Recommended correction |
|---|---|---|---|
| F01 P1 B Brokers → Holdings | src/components/dashboard/Brokers.tsx:319–326, src/lib/brokers/merge.ts:40–44. brokerSnapshot, sync complete Groww mock JPL + HEROMOTORS then only HEROMOTORS. | ₹1,200 active → ₹2,400. Missing JPL remains. Empty responses also bypass reconciliation. | Distinguish complete from partial snapshots. Scope by account and venue, flag vanished lots for reconciliation without fabricating sales or erasing history. |
| F02 P1 B Dashboard, Holdings | src/lib/brokers/merge.ts:70–77. missingBrokerMark, omit quote and purchase date. | Unknown mark and date → cost used as CMP, ₹1,000 priced, flat gain, sync date as acquisition. | Preserve missing fields and provenance. Separate sync time, exclude or disclose unknown coverage. |
| F03 P1 B Dashboard, History | functions/api/brokers/_lib/providers/groww.ts:190–207, src/lib/portfolio/valuation.ts:305–322, src/components/history/positionHistory.ts:129–144. zeroBrokerCost, supply unknown basis encoded 0. | Show ₹1,200 value with unknown gain → dashboard reports +₹1,200, history null. | Distinguish confirmed zero from absent cost throughout valuation and export. |
| F04 P1 B Imports | src/lib/portfolio/positions.ts:55–66,95–111,138–146. twoIdenticalEconomicsDifferentTradeIDs, preview two identical Zerodha fills with trade IDs A and B. | Count 20 shares → parses two, accepts one. Changed economics can also bypass fingerprint matching on a correction. | Carry stable statement and fill IDs. Preserve multiplicity, skip exact replay and surface conflicting revisions. |
| F05 P1 B Holdings | Same positions.ts ranges. partialStoredOpenPlusClosedSlice, retain original open 10 and add a closed 4 against that purchase. | Six remaining or explicit ambiguity → ten active, no issue. Explicit upstream split 6/4 works. | Reconcile only linked quantities and flag uncertain overlaps. Never subtract blindly. |
| F06 P1 B Export | src/pages/Index.tsx:1362, src/components/ExportPortfolio.tsx:57–86,104–112. globalExportDuplicate, export HEROMOTORS and normalized .NS duplicate in both formats. | ₹1,200 counted or clearly marked raw → CSV and XLSX each sum to ₹2,400 with no exclusion, exchange or source distinction. | Offer reconciled totals and explicitly labelled raw records with source, venue and counted reason. |
| F07 P2 R Dashboard | src/pages/Index.tsx:738–744,988. Trace a same-day F&O exit of unknown direction alongside a priced move. | Partial coverage expected → unscoreable exit drops from total without equivalent signal. | Include excluded exit counts and reasons. |
| S01 P1 B Import, release | src/components/ImportTradesDialog.tsx:51–91, [npm-check.json](npm-check.json). Follow local workbook selection to XLSX.read and inspect installed xlsx 0.18.5. | Patched reader before accepting untrusted files → parsing precedes sheet checks, high advisories and no npm fix offered. | Vet supported patched distribution, bound parsing resources and retest valid/invalid fixtures. Triage critical dependency paths separately before clearance. |
| A01 P2 R O Holdings and All positions | src/styles/c2.css:704–774. Tab to scroll region and sort in dark mode. See calculations below. | At least 3:1 → 2.20 or 2.05. | Approve a separate light contrast stroke and retest all states. Preserve supplied outline. |
| E01 P1 B Alerts | src/components/PriceAlerts.test.tsx:76, .zf/p10-tests.log:9936–9937. Integrated normalized onAddAlert case exceeds 5s. | Green integration → timeout, isolated 6/6. | Diagnose asynchronous waits and load, then obtain a clean integrated run. No product failure inferred from timeout alone. |
| G01 P1 B Governance | openspec/changes/v2-dashboard-restoration/ [strict log](v2-dashboard-restoration.log). Validate change with --strict --no-interactive. | Valid requirements → no delta found. | Supply reviewed capability deltas for restored behaviours before closure. |

## Financial reconciliation

Synthetic inputs only, no imported user data or live quotes. [Probe output](financial.json) compared with independent quantity × price calculations.

- HEROMOTORS with case, whitespace and .NS variation yields one counted lot, ten shares, ₹1,000 cost, ₹1,200 value and +₹200. Replay accepts zero. JPL matching full closure supersedes the open copy and leaves zero shares. Zero here reflects no shares left. Separate purchase dates and re-entry survive. Different brokers count 20 with a possible-duplicate flag. FIFO sales of four at ₹120 and six at ₹130 yield ₹260 on ₹100 basis. F01–F05 cover boundaries these successes miss.
- RELIANCE INE002A01018 resolves NSE and BSE 500325, unknown input returns null. [Import and table evidence](../../screenshots/phase9/final-columns4/results.json) shows Groww NSE two at ₹1,000 and Zerodha BSE three at ₹1,100 with persisted counts 1→1→2→2 on replay. The approved sample shows ₹2,100 value, ₹2,000 priced cost, +₹100 across Dashboard and portfolio-wide Holdings, **two of four** priced. Neither unpriced import belongs in that subtotal. Filtering Groww changes rows only. This is fixture coverage, not validation of the entire instrument master.
- USD 2 × $120 × ₹80 = ₹19,200, ₹16,000 converted cost and ₹3,200 price move. Historical FX attribution unavailable. Missing FX excludes USD and marks incomplete. Ordinary missing mark increments unpriced and keeps the priced ₹1,200 subtotal. Broker ingestion can mask this condition (F02).
- Delayed 10-minute quote accepted with timestamp, 31-minute and prior-session quotes rejected. Two-share move +₹20. Separate realised case +₹300 in February, no March transactions, −₹50 April gives +₹250 for 2026. F&O long gross/net +₹500/+₹485, short −₹500/−₹515, unknown direction null. No live price or date coverage inferred.

## Visual review of the 15 destinations

Rendered [desktop](desktop.jpg), [mobile](mobile.jpg) and [table states](surfaces.jpg) inspected alongside the source and browser measurements. Contact sheets use Phase 9.1 matrix and updated 9.2 Holdings. They are review aids, not pixel measurements. The local emulator strip is environmental. Across the sample, aligned heading and number roles, even tile insets, light shadows, dark borders and local overflow preserve the C2 hierarchy. Desktop wide Dashboard samples use 24px inner spacing, 16px ordinary corners and 20px hero corners. Full-bleed table and chart containers have their own inset content. Empty, unavailable and populated states below are sampled. No claim of every hover, transient loader or authenticated provider success.

| Destination | Observed result |
|---|---|
| Dashboard | Portfolio value leads, cost comparison and partial coverage legible. Watchlist, AI and Alerts have independent surfaces and regular gaps. Tile pairs align. Today shows availability and basis, with H02/H04 caveats. No dedicated derivatives panel. |
| Holdings | Four separate portfolio-wide figures and explicit table-only filter scope. Local scroll hint, source and compact controls visible. All positions has denser labelled filters and inset lots. See A01. |
| Trades | Search and Add setup lead the empty state. Equity and F&O tabs remain distinct on phones. |
| History | Dates and tabular figures scan cleanly. Narrow rows require local travel to see results. Basis caveat H19. |
| Journal | Ticker filter, repeated rows and Add Notes are well spaced. Empty notes remain subordinate. |
| Charts | Monthly and yearly switch, signed bars, scales and separate realised/open sections read clearly. Small labels on mobile, H13. |
| Sectors | 72.6% Energy matches prominent ≥40% warning. Text breakdown supports donut colours and Other. |
| Performance | Independent paired metrics scale to two mobile columns. Unavailable loss statistics use dashes. |
| Market Calendar | Month navigation and index controls stay separate from grid. Settled synthetic heatmap and legend are dense at phone width. Disabled-data state separately exercised. |
| Watchlist | Search and indicator controls precede price range. Missing quote explicit, edit action distinct. |
| Alerts | Active count, one target and edit controls remain clear. Explanatory copy is long on mobile but explains when evaluation occurs. |
| News Feed | Symbol strip and retry state give a clear recovery path without invented headlines. |
| AI Insights | Local portfolio observations and unavailable remote analysis have distinct treatments. Quick questions remain discoverable. |
| Brokers | Disconnected state, supported providers and offline warning are distinguishable. F01–F03 limit trust after sync. |
| Export | Clear CSV and XLSX actions, ample whitespace. Missing raw-record distinction materially affects interpretation (F06). |

### Frozen surfaces and Anti-AI-Slop

Recomputed 1440px Dashboard PNG hashes across phase91/final, phase92/before and phase92/final under docs/screenshots match in each theme (light d2e96ae53f5a…, dark 1fd160a56660…). This proves identity of those images. Current runtime uses different fixtures and accent. Independent close/volume cards use fetched series and unavailable states. No manufactured market history observed. Calendar fixture values are synthetic.

[9.2 measurements](../../screenshots/phase92/verification.json) and renders show 57px Holdings and 65px All positions rows, opaque matching pinned cells, clean header separation and no grey ribbon. Hover and selected share white→#F2F5FA or #0F1630→#172042, with checkbox distinguishing selection. Click capture shows no lingering keyboard ring. Pinned x=268/269, scroll extents 172/174 and 54/56 respectively. Earlier 11 table cases reached both ends, nine needed wheel, buttons, Home/End and emulated touch, two fit at 1920. Expanded lots and narrow cards readable. Latest 9.2 captures support pointer and keyboard states. Touch evidence predates the surface update.

**Anti-AI-Slop PASS.** The hierarchy follows value, coverage, movements and action. The blue field and gold hatch identify and explain the primary comparison. Distinct rail tiles separate unrelated tasks. Repetition serves comparable metrics, lots and conditions. The few status outlines and pills encode state or selection. No systematic redundant card nesting, ornamental gradients, inconsistent rounding, heavy shadows, empty decorative charts or competing badges. Plots use actual scales, units and signs. Sparse tools and explanatory copy have specific jobs. No redesign justified. This qualitative result does not waive financial or accessibility defects.

## Historical parity

Compared [inventory](../../../openspec/changes/v2-dashboard-restoration/parity.md) to the implementation, renders, synthetic probes and .zf/p10-tests.json. Test counts below are examples within the run, never additive. Present means implemented in reviewed paths. External success remains outside this evidence. H26–28 are documented exclusions.

| ID | Result and evidence |
|---|---|
| H01 | Partial. Active/history partition passes original cases, F01–F05 remain. |
| H02 | Partial. Five summaryTiles cases, cost/FX captions and leaders present. P01 below. |
| H03 | Partial. Equity, F&O and watch inset available. P02. |
| H04 | Partial. Day movers exclude unavailable quotes. P03. |
| H05 | Present. CloseBarCard 11 and HoldingCharts 3, per-symbol close and volume, unavailable fallback. |
| H06 | Present. pnlCharts 7+4 cases and independent monthly/yearly sum. |
| H07 | Present. PositionHistoryTable 34, status, broker, date and sign filters, sorting, expanded lots. Underlying counts subject to F05. |
| H08 | Partial. PortfolioTable 11, P04. |
| H09 | Present. sectorMeter 4 and ≥40% warning render. |
| H10 | Present. RefreshControl 5 with pending and failure handling. |
| H11 | Present. calendarReturns 53 and synthetic grid. No assertion on live market coverage. |
| H12 | Present. exchangeStatus 23 for Indian and US sessions including DST. |
| H13 | Partial. Dashboard candle remount and close chart update, P05. |
| H14 | Present for tested Groww and Zerodha formats, statementImport 5. Identity and workbook safety issues F04/S01. |
| H15 | Partial. Exact replays skipped. F04. |
| H16 | Routes and states present. Broker routes 31 and failclosed 102. F01–F03, X02. |
| H17 | Present. src/pages/Index.tsx:475–480,910 and 12 visibility cases. Explicit disconnection hides data, transient failure does not. |
| H18 | Present. TradeStrategyTable 5 and ticker input. |
| H19 | Present. TradeHistory 3, trading sessions with provisional marker or dash, cost marker. P06. |
| H20 | Partial. Performance, risk, watchlist and alerts available. F06 and E01. |
| H21 | Read-only assistant present. Chat 14 and registry 9, orchestrator.ts:231–233 and guard.ts:87–100. External Groq completion untested. |
| H22 | Present. src/App.tsx:38–41,55, sections 8 and current keyboard URL checks. |
| H23 | Present. securityHeaders 12 and middleware review. |
| H24 | Present. AccentPicker 2, accent 17 and 12 current samples. |
| H25 | Mobile theme control present, reveal subject to motion preference. No physical animation timing claim. |

| ID / scope | Source and reproduction | Expected → observed, recommendation |
|---|---|---|
| P01 P2 R Dashboard | src/pages/Index.tsx:796, src/lib/portfolio/summaryTiles.ts:74–89, src/components/dashboard/SummaryTiles.tsx:43–47. Disable quotes with stored marks. | Eligible quotes only per H02 → leaders still ranked, explicitly since purchase. Align eligibility or approve amended parity language. |
| P02 P3 L Dashboard | src/components/dashboard/SummaryTiles.tsx:80, src/lib/sections.ts:51–60. Follow F&O from fresh state. | Direct derivative context → Trades defaults to Equity. Deep-link the tab. |
| P03 P2 R Dashboard | src/pages/Index.tsx:719,797–810, SummaryTiles.tsx:52–64. Trace two eligible quote times. | Individual time basis → aggregate oldest time. Expose each as-of in mixed lists. |
| P04 P2 R Holdings | src/components/PortfolioTable.tsx:108–112,208–212 and src/components/history/PositionHistoryTable.tsx:188–199,307,340–356. Try gain/loss and value sorting on default tab. | H08 quick controls expected there → status, symbol and quantity subset. Broader controls in All positions. Restore or explicitly accept relocation. |
| P05 P2 R Charts | src/components/PortfolioCharts.tsx:72–107,145,347. Trace theme switch at fixed ticker/range. | Live chart palette expected → canvas colours initialized at mount, key omits theme. Static risk, no live candle feed. Update options on theme change and visually retest. |
| P06 P3 L Performance | src/components/TradeHistory.tsx:22–42, src/data/sampleData.ts:189,227 and src/components/TradeAnalytics.tsx:81–82. Compare one closed trade in mobile sheet. | Clear units → History counts 23 trading sessions, average shows 35d elapsed. Label both bases explicitly. |

## Accessibility and browser evidence

[Fresh run](p10-final/runtime.json) and [screens](current.jpg). Restoration tasks §5.2 names 320/390/1024/1440/1920, 9.1 §2.3 and HANDOFF lines 41/68 establish 768 too. All 15 × two themes × six widths plus 30 tab zoom visits = 210. Chromium extension chrome.tabs.setZoom and getZoom confirmed 2, 1440→720 CSS px at DPR 2. Ctrl+K, typing, ArrowUp and Enter moved focus to each route heading. No route or theme mismatches, missing sampled tokens, horizontal page/main excess, measured card overflow or visible main button/link/input/select dimension below 24px. This threshold excludes custom targets and does not establish all targets are 44px.

The navigation dock retains separate action space. src/styles/c2.css:111 and shell.css:147 account for insets. Phase 9.1 simulated 34px inset moved the action up 34px, five 52px targets on the phone dock and tablet rail at 768. Named navigation, labels, dialog title/description (ImportTradesDialog.tsx:143–148), F&O dialog tests and focus return are evidence short of assistive-technology certification. Motion overrides at c2.css:416,513.

[Accent samples](p10-final/accents.json). Ember, Teal, Emerald, Violet, Rose and Steel blue produced six primary values per theme and one invariant semantic set per theme. Sampled open row and temporary status variants match 9.2. Open/info #0070d6 over rgba(1,144,254,.1), profit #1e8a4f over rgba(95,200,138,.14), loss #c4320a over rgba(240,68,56,.1), partial/excluded #b25e00 over rgba(242,138,46,.12). These are table accents and fills, with readable neutral label text. The generic --info probe is empty, actual open styling is present. Recorded status text contrast 12.36–16.37:1. Signed numbers, labels and checkboxes help. Heatmap colour discrimination and all text pairs remain uncertified.

A01 independently composited rgba(0,96,226,.7) over each row, rounded channels, then used relative luminance. White 3.23, light highlighted 3.06, dark rest 2.20, dark highlighted 2.05 against [WCAG non-text contrast](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html). Table keyboard outline matches 2px solid :focus-visible with +2px external and −2px inset. Other shell controls use their own rule at c2.css:628. A separate opaque light 2px band adjacent to the blue on dark surfaces could mark focus without changing the approved colour. Verify inside clipped scrollers too.

## Security and release review

- functions/_middleware.ts:29–47 and functions/api/_lib/securityHeaders.ts:29–50 cover API errors too. functions/api/_lib/auth.ts:115–144,205–221 verifies identity, verified email and current invite. firestore.rules:52–65,122–129 restrict invited owners. Emulator suite passes. No cross-user access demonstrated.
- Under functions/api/brokers/_lib, access.ts:26–54 and providers/index.ts:22–42 require setup and explicit enablement. store.ts:155–168,194–198 scopes by verified UID and checks ownership. crypto.ts:51–53,87–88,123–126,160–170 binds AES-GCM to user, connection, provider and version. errors.ts:59–65 uses fixed client errors. brokers.failclosed.test.ts:158–228 covers unavailable setup and disabled operations. No real connection, order or token exchange.
- functions/api/ai.ts:70–82,106–123 and assistant/chat.ts:34–95 require verified, bounded requests. assistant/_lib/context.ts:112–119 scopes context to caller. tools/registry.ts:222 onward is read-only, provider.ts:20–21,276 uses Groq only. Reviewed _lib/types.ts and vite.config.ts:13–32,67 for separation. No server credential exposure observed in inspected paths. No production secret inventory performed.
- npm audit reported 45 affected packages (5 critical, 17 high, 22 moderate, 1 low). Critical entries cross-spawn, websocket-driver, tinypool, vite and vitest require dependency-path and deployment review. Severity counts alone do not establish exploitability. S01 has a reachable input surface. See [SheetJS prototype pollution](https://github.com/advisories/GHSA-4r6h-8v6p-xvw6) and [ReDoS](https://github.com/advisories/GHSA-5pgg-2g8v-p4x9). No installs or exploitation.

| ID / scope | Evidence and check | Expected → observed, action |
|---|---|---|
| S02 P2 R API | functions/api/_lib/ratelimit.ts:2–13,20–21,69–107. Trace limits across isolates. | Global abuse protection needs edge enforcement → local AI 10, chat 20, sync 6 per minute. Verify distributed rules before public exposure. |
| S03 P2 R Brokers | functions/api/brokers/_lib/store.ts:253–261. Inspect state read and removal. | Single consumption → non-atomic, relies on provider code single use. Require atomic consumption and concurrency tests before enablement. |
| S04 P3 L Web | public/_headers:13–37. Compare static and API policies. | Least privilege → static unsafe-eval retained. Establish necessity and test tighter policy. |
| S05 P3 L API | functions/api/_lib/http.ts:12–27 vs src/lib/brokers/client.ts:82–88. Compare allowed methods. | Cross-origin parity if required → GET/POST/OPTIONS vs PATCH/DELETE. Same-origin unaffected. Document same-origin contract, avoid broadening blindly. |
| S06 P2 R Logging | functions/api/_lib/log.ts:23,38–39. Follow arbitrary upstream Error.message. | Sanitised diagnostics → clipping alone cannot guarantee redaction. Allowlist error codes and test redaction. No actual leak established. |

## Engineering evidence and limitations

Reused concurrent, source-matched [engineering run](engineering.txt) and .zf/p10-{app,functions,lint,build,devchunks,tests,rules,migration}.log. Both TypeScript checks, repository ESLint and production build exited 0. QA chunk search returned 1 for no match, not a build failure. [Bundle bytes](bundle.csv) measure local minified artifacts, not transferred or initial-load bytes. [9.1](phase91-visual-corrections.log) and [9.2](phase92-table-surfaces.log) passed strict OpenSpec validation. G01 remains.

- Main Vitest 170 files, 166 passed, one failed, three emulator files deferred. 1,930 passed, one failed, 27 skipped of 1,958. Confirmed skipped identities in .zf/p10-tests.json. firestore.rules.test.ts 22/22 passed separately. firestoreImport.emulator.test.ts 3/3 and authImport.emulator.test.ts 1/2 passed separately.
- **1,956 passes, one failure, one skip** across those disjoint results. [Only failed file rechecked](alerts-recheck.log), six passed, only one incremental result. **1,957 distinct tests passed at least once**, one remains skipped. This is not a green integrated suite.
- [Browser run](p10-final/results.json) used only loopback 5197, 9099, 8188, synthetic demo auth and Firestore. Two early browser attempts hit Windows EBUSY on Vite watching temporary caches. Moving the audit profile out of the watched tree resolved this. Only p10-final is counted. No uncaught page errors or blocked external origins. Runtime after sign-in recorded 141 HTTP 503s from disabled local services (access 1, connections 1, quotes 14, candles 55, index history 28, news 14, AI 14, providers 14), **183 console errors and 32 warnings**. Counts are events and may overlap.

[Focused diagnostic](p10-diagnostic/diagnostic.json) after waiting for the shell (first diagnostic attempted Ctrl+K before readiness and timed out) confirmed Tab, Shift+Tab and Escape focus return at 200%, and no refresh animation under reduced motion. All 17 sampled console errors map to disabled resources and related 503 logging. This is consistent with 141 resource failures plus 42 index-history/AI messages in the matrix, without proving every event. **E05 P3 L Charts**. Visit all sections under reduced motion as in diagnose.mjs. Expected clean sizing but two Recharts width warnings appeared (recharts.js, diagnostic counts). Inspect container dimensions at mount and after transitions. No persistent clipping seen.

| ID / scope | Evidence and check | Expected → actual, action |
|---|---|---|
| E02 P2 R Web | bundle.csv and .zf/p10-build.log. Inspect minified output. | 500kB warning threshold → Index 1,423,212, Firestore 535,365 and XLSX 429,487 bytes. Profile initial routes and defer heavy optional code. |
| E03 P3 L Build | .zf/p10-build.log, search Browserslist. | Current data → 18 months stale. Refresh in authorized dependency maintenance. |
| E04 P2 R Tests | .zf/p10-tests.log, search React act and missing Description warnings. | Clean settled assertions → 285 combined matches including four description warnings. Await interactions and inspect dialog descriptions. |
| X01 X O Auth | src/lib/migration/authImport.emulator.test.ts:75. Import bcrypt fixture and inspect sign-in skip. | Original password should work → account shape verified only. Require authorized isolated Firebase rehearsal before relying on migrated credentials. Blocks that rollout. |
| X02 X O Brokers | functions/api/brokers/_lib/providers/index.ts:22–42 and Brokers screen. Inspect disabled providers. | End-to-end consent, test, sync, disconnect and data rights → no authorized credentials, registered sandbox or licensing evidence established. Keep live integrations disabled until provider permission and sandbox proof. |
| X03 X L Mobile | phase9/final-columns4/results.json, src/styles/c2.css:111. Swipe and simulate inset. | Hardware confirmation outstanding → Chromium only. Test iOS/Android touch, dock, keyboard and screen reader before device sign-off. |
| X04 O R Accessibility | docs/DECISIONS.md:17, phase92/verification.json status and mobile calendar. Compare heatmap and chart series without hue. | Full colour-vision coverage → labels and contrast samples only. Validate protan, deutan, tritan and high contrast across themes and accents. |

## Scope, evidence index and preservation

Consulted AGENTS.md, docs/HANDOFF.md and DECISIONS.md, restoration proposal/design/parity/tasks, 9.1 proposal/design/tasks and c2-visual-corrections spec, 9.2 change set, [comparison](../../screenshots/phase92/compare.html), paths.txt and verification.json, and actual phase9/91/92 evidence. Mandatory references present. Applied documented Mintora grouping and spacing, consistent with DECISIONS line 13. No fresh reference fidelity claim.

Local skill discovery under C:/Users/chait/.agents/skills/ using .skill-lock.json and SKILL.md references. Loaded jakubkrehel/skills better-interface, interface-review, better-layout, better-typography, better-accessibility, better-colors and better-motion for alignment, type, contrast, focus and motion. Jakubantalik/transitions.dev transitions-dev and transitions-polish informed state continuity and resizing. emilkowalski/skills emil-design-eng and review-animations informed interaction detail and reduced motion, also present under .claude/plugins/cache/emilkowalski/emil/1.0.0/skills. Used local unslop-ui tells for the separate qualitative review. Dammyjay93/interface-design and ibelick/ui-skills unavailable in searched skill and Claude plugin locations. No installation or Phase 11 work.

[Entry record](entry.json), [recovered paths](recovered.txt), [prior hashes](sha256.json), [browser harness](check.mjs), [current captures](p10-final/), [diagnostic harness](diagnose.mjs). Root E:/workspace/ZenFolio-V2-Release, release/zenfolio-c2 at d884a58729435e906b24c9399b264dc665ff2c46. Entry 46 unstaged, 1,531 untracked, no staged changes. Compared all 220 recovered names against original inventory and verified file hashes. Of 2,134 entry paths hashed or recorded, only the concurrent audit's engineering.txt changed as its results arrived. No pre-existing non-audit change, index change or new path outside audit evidence in Git status. Credential files and ignored runtime artifacts excluded from hashing. Historical 164-path exclusion manifest referenced in HANDOFF:84 unavailable here (.zf/8a-vite-final-approved.json absent). No staging, deletion, production access, deployment or application edits. Historical exclusion membership cannot be independently recertified. Current Git-visible preservation is verified.

## Release checklist in order

1. **Open**. Authorize a single corrective scope for F01–F07 and S01. Lock synthetic regression cases first, preserve record provenance and reconcile all views and both exports independently.
2. **Open**. Close S02–S06 where applicable, G01 and E01. Resolve A01 with owner input. Correct or explicitly disposition P01–P06, E02–E04 and complete accessibility and console review.
3. **Open**. Obtain external proofs X01–X04 before affected rollout. Confirm historical exclusions before any future staging. Keep provider gates closed meanwhile.
4. **Passed within scope**. Visual freeze, Anti-AI-Slop, responsive routing and worktree preservation. Recheck affected states after fixes.
5. **Open**. Run focused checks then one integrated suite plus emulators, types, lint, build and strict specs. Re-score independently to ≥95 with all mandatory gates green and no P0/P1. Seek separate owner authorization only after acceptance.
