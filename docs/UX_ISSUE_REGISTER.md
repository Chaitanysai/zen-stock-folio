# Current dispositions | 20 Dec 2026

Phase A accepted with documented temporary exceptions. ZF-007A.5P inventory complete. ZF-007A.5C.1 authorizes governance amendments, portable metadata, staging and verification of exactly 115 paths. Verification pending at amendment time. Local commit requires separate ZF-007A.5C.2 authorization. Phase B and later implementation, push, deployment and release remain unauthorized. ZF-UX-020 and ZF-UX-031 remain open release blockers. Baseline rows retain original evidence. See the QA dispositions below.

## Canonical issue register | ZF-005.1 | 19 Dec 2026

31 findings. Use UX_ISSUE_ID_CROSSWALK.md for prior aliases. Sources checked against 74385fa. Explicit paths relative to src. Dark images in baseline-screenshots. I = pages/Index.tsx, G = index.css, D = styles/dashboard.css, other names = components/Name.tsx. Images under baseline-screenshots-zf005 use sample-STATE-1440.png unless width or dense prefix shown. Images establish context only for code findings and hypotheses. Critical = proposed stop gate. H/M/L = high/medium/low severity followed by phase. Direct monetary consequences are stated, otherwise impact is navigation, readability or trust. Emulator banner, restricted fonts and disabled API errors are environmental.

ID | Surface | Source lines | Image key | Trigger, observed result and impact | Status, severity, phase | Expected behavior, remedy and regression
---|---|---|---|---|---|---
ZF-UX-001|Shell tokens|I 882, G 8, D 14|account|Open portal and shell. Scoped colors diverge from global utilities|design M A|Alias one semantic palette. Compare both themes and portals
ZF-UX-002|Dashboard status|I 856,925|dashboard|Open overview. Two refresh actions and market indicators|confirmed M B|One status and refresh. Assert one accessible action
ZF-UX-003|Navigation|I 214,808,1372|portfolio|Change section then reload. Local tab state, Add Trade inside Portfolio|confirmed M B|Define deep links and persistent action. Test history and retained draft
ZF-UX-004|Tablet sidebar|D 818–827, I 792|dashboard-1024|At 1024 labels hidden by CSS unless expanded. Lock suspected|suspected M B|Expose labelled expansion. Toggle at 769,1024,1200
ZF-UX-005|Portfolio table|PortfolioTable 164|portfolio-390|At 390 later financial columns offscreen inside scroller|confirmed H H|Show key amounts on cards. Check all fields at 320 and zoom
ZF-UX-006|Overview hierarchy|I 908–1105|dashboard-390|Stacked KPIs push price chart down|design M D|Prioritize chart after hero. Check first viewport at three widths
ZF-UX-007|Native prices|I 1110–1143|dense-holdings|USD in first five active rows receives rupee glyph and speech label. Wrong unit|confirmed H C|Bind currency to position. Test native amounts, FX absent and spoken labels
ZF-UX-008|Equity badge|I 1386,1409|Trades|Three holdings, no strategies. Badge 3 beside empty strategy table|confirmed H C|Count displayed dataset. Test 0, filtered and closed rows
ZF-UX-009|Glass and hover|G 189–265, D 460|dashboard|Hover inert card. Blur and border feedback imply interaction|design L A|Use solid surfaces and actionable hover only. Compare pointer and touch
ZF-UX-010|Account actions|I 875–899|account|Open menu. Identity and sign-out only|design L B|Confirm scope before adding actions. Test escape and logout
ZF-UX-011|Typography|I 1292–1299, PortfolioCharts 272–275|Charts|Compare inline mono with chart font and mixed icon weights|design L A|Unify type and Lucide strokes. Check fallback fonts
ZF-UX-012|Sector ring|I 118–145,1065–1070|dashboard|One Other sector reads 100% but no ring. Coincident SVG endpoints|confirmed H D|Render circle at unity. Test empty, single, multiple and six sectors
ZF-UX-013|Trade form|AddTransactionDialog 387,406–407,431|date-390|At 390 required mark wraps and example text truncates. Date fits narrowly. Severe clipping unverified|partial M H|Stack narrow fields. Test keyboard, locale dates and validation
ZF-UX-014|AI panel|AIInsights 313,363,398|ai-scroll-390|Scroll mobile analysis and chat. Multiple scroll regions. Clipping unconfirmed with disabled API|suspected M H|One page scroll plus bounded transcript. Test long synthetic reply and keyboard
ZF-UX-015|Quote states|WatchlistTable 202–208, I 1174–1193,1272, FnOTable 701|Watchlist|Missing fixture shows zero CMP and RSI. Absent futures mark falls back to entry. False signal|confirmed H C|Propagate availability. Test null, stale, real zero RSI and no LTP
ZF-UX-016|AI suggestion|AIInsights 415|ai-scroll-390|Empty chat suggests SARDAEN outside fixture|confirmed M H|Use neutral question. Test empty and unrelated holdings
ZF-UX-017|Menu opacity|D 332–339|account|Open over cards. Overlay uses backdrop blur. Legibility risk|design M B|Opaque surface. Test contrast over chart and dark hero
ZF-UX-018|Mobile sticky controls|PortfolioTable 164,176,223-241, WatchlistTable 187-201, D 720-729|portfolio-390|At 390 scroll horizontally. Left-pinned ticker can overlap earlier actions. Initial image shows ellipsis. Permanent obstruction unproven|partial H H|Keep actions reachable via card or paired pinned cells. Test edit and delete at both scroll extremes with touch and keyboard
ZF-UX-019|Corrupted status characters|data/sampleData.ts 165-180, WatchlistTable 178,218, TradeStrategyTable 192|Watchlist|Status helpers return already garbled strings. Badge renders them alongside text. Signal legibility suffers|confirmed M C|Use semantic text and labelled icons. Assert Unicode and speech for every risk state
ZF-UX-020|False stop-loss status|data/sampleData.ts 175-180, WatchlistTable 178,218, lib/portfolio/watchlist.ts 60|Watchlist|Stored ZFDELTA CMP 0 below stop 80 yields SL Hit. New draft positivity checks cannot protect old snapshots. No evidence of an alert being sent|confirmed critical C|Require valid quote before evaluating any signal. Test missing, zero sentinel, equality and real breach
ZF-UX-021|P&L axis and scope|PortfolioCharts 238-239,258-265,369-371,397|Charts|Live unrealized series maps all stocks including sold ZFGAMMA. Small ticks lose sign or magnitude after rounding to thousands|confirmed H C|Align series and label to approved open or realised scope. Test sold-only, mixed rows and signed boundaries
ZF-UX-022|Candle error recovery|PortfolioCharts 130,151-180,182-198,305,322|Charts|Disabled candles show error without retry. A different symbol or range can retrigger fetch. Successful recovery unverified|partial M D|Add retry retaining selection. Test failed then successful fetch, empty series and initialization failure
ZF-UX-023|Broker panel priority|I 1368-1376, BrokerSyncCard|portfolio-390|Signed-in unlinked account shows broker form above holdings and pushes positions down|confirmed design M H|Collapse optional setup while keeping sync state visible. Test linked, unlinked and error at 390
ZF-UX-024|Equity setup creation|TradeStrategyTable 97-105, I 1409|Trades|No strategies shows explanatory text only. No add callback at this mount. Position entry is a different workflow|confirmed M H|Confirm supported creation path before offering CTA. Test absent permissions, empty and populated setups
ZF-UX-025|Empty gain cues|I 100,609,944-946,1001-1004,1025|empty-dashboard|Zero holdings and basis still produce upward arrow and signed zero. Win rate already shows dash|confirmed H C|Separate no exposure from flat return. Test empty, zero basis, flat priced and missing
ZF-UX-026|Authentication icon and layout|pages/Login.tsx 3,332-333|dark login-390.png|Google sign-in uses Chrome icon. Other layout concerns subjective. No auth failure established|partial L H|Use text-only or authorized provider mark. Check logo, focus, narrow form and provider states
ZF-UX-027|Mobile market label|I 849-853, D 844,862-863|drawer-390 and dark portfolio-390.png|Below 521px only dot visible. Status role, title and visually clipped NSE text exist. Claim of missing semantic text contradicted. AT announcement untested|partial M B|Expose short state beside dot and retain accessible status. Test at 390 and 521 with screen reader, touch and color disabled
ZF-UX-028|Allocation scope|PortfolioCharts 238,267–270,420, I 1416|Charts|Sold ZFGAMMA receives weight alongside open stocks. Exposure ambiguous|rule pending H C|Approve denominator and label. Reconcile sold-only and mixed totals
ZF-UX-029|Precision|I 1136–1143,1295, WatchlistTable 202|portfolio|Compare whole P&L, raw quotes and fixed decimals. Small changes hidden|confirmed M C|Define per-metric precision. Test fractional and negative values
ZF-UX-030|Status symbols|AddTransactionDialog 405–407, ImportTradesDialog 183|date-390|Open trade status. Color emoji in status choices. Badge coverage unverified|design L H|Use labelled vector icons. Test speech and monochrome
ZF-UX-031|Charts currency|I 1416, PortfolioCharts 258–270,397|dense-charts|Mix native USD and INR in invested weights and rupee P&L. Incompatible units|confirmed H C|Separate currencies or use approved FX with coverage. Test FX missing and known

## ZF-007A.4C | QA dispositions

Local QA references supplement the canonical IDs above. A3R evidence is in ZF007A3R_VERIFICATION_REPORT.md. A4C evidence is in ZF007A4C_VERIFICATION_REPORT.md.

QA | Canonical relationship | Evidence and provenance | Status and assignment
---|---|---|---
ZF-AQA-001 | ZF-UX-013 trade form | A2 mobile toast covered heading, origin uncertain. A3R six invalid cases | Resolved A
ZF-AQA-002 | ZF-UX-001 tokens | Panel foreground conflict. A3R 6.38 and 8.68 after shared correction | Resolved A
ZF-AQA-003 | Dashboard reflow | A2 and A3R simulated zoom compression, origin unknown | Open, temporary exception 16, real browser zoom mandatory D/E
ZF-AQA-004 | ZF-UX-017 related keyboard behavior | Inherited account Escape to BODY in A3R | Corrected B. Keyboard open, arrow navigation and Escape return to Account menu verified in isolated Chromium across both themes and six viewport sizes
ZF-AQA-005 | Navigation and ZF-UX-013 related | A3R settled 44px shared controls. Smaller legacy shell, chart and custom controls | Shared fix passed. B verified 44px shell controls. Chart and custom exceptions remain D/E and H
ZF-AQA-006 | ZF-UX-023 and 005 related | A3R guidance cut at 320, introduction unknown | Corrected A4C, both themes, 12 viewport cases and four wheel captures
ZF-AQA-007 | Chart hover | Bright overlay in A2 dark tooltip, onset unknown | Open D/E
ZF-AQA-008 | Categories | Existing semantic reuse in dense chart, provisional overflow | Direction approved, HEX and accessibility tests open D/E
ZF-AQA-009 | Inline error | Existing ticker wrap in A3R dark error | Open H
ZF-AQA-010 | Tooling | 17 duplicate preserved-file lint identities separated in A3R | Reconciled, retain application diagnostics
ZF-AQA-011 | ZF-UX-020 | Legacy unavailable marks may signal stops | Open critical C release blocker
ZF-AQA-012 | ZF-UX-031 | Existing chart aggregation mixes currencies | Open C release blocker
ZF-AQA-013 | ZF-UX-021 | Repeated signed zero-like axis labels in A2, onset unknown | Open C and D/E

## Phase 9 restoration deferrals · 23 Dec 2026

- H-26 stays deferred. Festival animations need a pause control and a separate accessibility review.
- H-27 stays deferred. The approved C2 landing page remains in place without the former three.js dependency.
- H-28 stays deferred. Financial values update immediately. Tilt effects and animated counters remain out of scope.
