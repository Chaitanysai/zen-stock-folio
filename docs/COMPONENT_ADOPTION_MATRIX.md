# Proposed adoption decisions

Join by ID to COMPONENT_INVENTORY for source and props. L = styling or wrapper, M = stateful integration, H = cross-view or financial risk. All financial inputs follow FINANCIAL_PRESENTATION_AUDIT. Keep business logic in selectors. Never compute substitute values inside visual components.

ID|Surface|Decision and dependency|Accessibility and responsive behavior|Financial input|Required regression|Complexity
---|---|---|---|---|---|---
1|Shell|adapt React Router|landmarks, collapse to drawer|none|history and deep link|H
2|Sidebar|adapt Lucide|current page, labelled tablet expansion|none|toggle and Escape|M
3|Utility bar|adapt ThemeToggle|named actions, compact group|timestamped feed|one refresh only|M
4|Portfolio hero|adapt valuation|heading, stacked disclosures|INR with FX scope|partial FX and long value|H
5|KPI cards|adapt CSS grid|text signs, two to one columns|typed units|zero vs missing|M
6|Chart cards|adapt Recharts and MarketCandlestick|table alternative, fit width|dated comparable points|resize, gaps, tooltip|H
7|Segmented controls|adapt ui/tabs|arrows, wrap labels|one measure|focus and change|L
8|Financial number|build Intl.NumberFormat|spoken unit, no split|native or explicit conversion|audit thresholds|H
9|Sector donut|adapt SVG|list equivalent below ring|one denominator|0,1,6 sectors|M
10|Holdings breakdown|adapt valuation|label ranks, stack mobile|same currency and basis|ties and unknown|M
11|Progress bars|reuse Radix|name and value, fluid|bounded ratio|zero maximum|L
12|Financial table|adapt ui/table|headers, small card mode|position key and native units|sort, edit, full data|H
13|Mobile positions|build React|named buttons, single column|same row selector|desktop parity|M
14|Watchlist rows|adapt React|announce state, stack cells|RSI and CMP availability|zero and missing|M
15|Entry range|build CSS|text equivalent, flexible track|same unit and valid range|equal bounds, outlier|M
16|AI teaser|adapt AIInsights|named link, wrap|verified scope only|disabled and empty|M
17|F&O summary|adapt FnOTable|caption, narrow cards|lots, premium and timestamp|absent LTP and closed|H
18|Status badges|adapt Lucide|text plus icon, wrap|explicit status|monochrome and speech|L
19|Tooltips|reuse Radix|focus, Escape, tap alternative|full precision|viewport edges|L
20|Dialogs|reuse Radix|focus trap, scroll body|none|focus return|M
21|Mobile drawers|adapt Vaul|safe area and close button|none|drag cancel and keyboard|M
22|Account menus|adapt ui/dropdown-menu|arrows, fit viewport|no balances|dismiss and sign out|M
23|Trade forms|adapt ui/dialog and inputs|linked errors, stack at 480|market, currency, quantity, date|invalid, locale, double submit|H
24|Toasts|reuse Sonner|live region above safe area|no private amounts|deduplicate and dismiss|L
25|Skeletons|reuse Tailwind|hidden shapes, reserve width|no dummy price|slow load, reduced motion|L
26|Empty states|adapt Lucide|heading, centered CTA|distinguish no rows from no marks|empty and filtered|L
27|Error states|adapt React and ui/alert|alert, wrap recovery|retain last timestamp|retry and offline|M

## ZF-005.1 supplements | pending

Matrix IDs below identify components. Issue numbers use canonical ZF-UX suffixes.

- 3, 4 and 5: retain textual market state on mobile (027) and neutral empty metrics (025).
- 6, 8 and 9: gate series by scope and units (021, 028, 031), provide recovery retaining selection (022), test 100% allocation (012).
- 12 and 13: keep actions reachable across scroll positions (018), make broker setup secondary (023) and expose only supported setup paths (024).
- 14, 15, 17 and 18: gate unknown signals (020), distinguish fills from LTP (015) and replace corrupt labels (019) separately from decorative symbols (030).
- 23 and authentication surfaces: preserve credential flows and use accurate provider identification (026).
