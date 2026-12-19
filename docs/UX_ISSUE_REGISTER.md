# ZF-005 • issue register

No prior standalone register located. Preserve 001–017 from brief, assign 018–021 to distinct supplied findings and 022 to separate unit mixing. No independent 004A.1 supplied. References at dbeba1a under src. I = pages/Index.tsx, G = index.css, D = styles/dashboard.css, other names = components/Name.tsx. Images under baseline-screenshots-zf005 use sample-STATE-1440.png unless width or dense prefix shown. Images establish context only for code findings and hypotheses. H/M/L = high/medium/low severity followed by phase. Direct monetary consequences are stated, otherwise impact is navigation, readability or trust. Emulator banner, restricted fonts and disabled API errors are environmental.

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
ZF-UX-018|P&L ticks|PortfolioCharts 397|Charts|Small gains and losses round to signed zero thousands. Scale misread|confirmed H C|Adaptive formatter. Test boundaries and negative ticks
ZF-UX-019|Allocation scope|PortfolioCharts 238,267–270,420, I 1416|Charts|Sold ZFGAMMA receives weight alongside open stocks. Exposure ambiguous|rule pending H C|Approve denominator and label. Reconcile sold-only and mixed totals
ZF-UX-020|Precision|I 1136–1143,1295, WatchlistTable 202|portfolio|Compare whole P&L, raw quotes and fixed decimals. Small changes hidden|confirmed M C|Define per-metric precision. Test fractional and negative values
ZF-UX-021|Status symbols|AddTransactionDialog 405–407, ImportTradesDialog 183|date-390|Open trade status. Color emoji in status choices. Badge coverage unverified|design L H|Use labelled vector icons. Test speech and monochrome
ZF-UX-022|Charts currency|I 1416, PortfolioCharts 258–270,397|dense-charts|Mix native USD and INR in invested weights and rupee P&L. Incompatible units|confirmed H C|Separate currencies or use approved FX with coverage. Test FX missing and known
