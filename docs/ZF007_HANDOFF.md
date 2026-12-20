# ZF-007 engineering handoff | pending approval

**Stop at review.** ZF-006 is a documentation package based on v2-baseline 7b0cf2b. No implementation or permission to release. Work only at E:\Projects\Zen-Stock-Folio\ZenFolio-V2. Preserve the original sibling app. See DASHBOARD_BLUEPRINT.md for financial decisions, RESPONSIVE_LAYOUT_SPEC.md for the six measured frames and ZF006_REVIEW.html for the self-contained review. The six PNGs are static proposals. Existing baseline images are the before-state evidence.

## Instructions for ChatGPT after owner review

1. Recheck branch, HEAD, working tree, AGENTS.md, DECISIONS.md and the reviewed artifacts. Preserve local documentation, unrelated edits and all baseline assets. Resolve open design questions below. If the owner changes the scope, record the differences.
2. Reconcile openspec/changes/zf005-design-governance/proposal.md and tasks.md with the requirements here. Add behavior deltas if the maintainer requires them. No other validation command or spec tree was found in this repository. Record explicit owner approval of the proposal and implementation tasks before editing application code. This document grants none.
3. For the first approved slice follow REDESIGN_PLAN A. Map src/index.css and src/styles/dashboard.css into semantic root aliases usable by portals, using existing Tailwind 3 and next-themes. Preserve saved selection and the current default. Do not remove legacy sheets or redesign other screens. Review both themes and rollback by reverting the slice.
4. Only when authorized proceed in order: B navigation and responsive shell, C verified presentation primitives, D isolated cards and charts, E integration. Protect existing workflows with regression checks at each boundary. F independent visual review then G corrections. H and I require separate scope. Never archive pending work.
5. Run only the authorized V2 isolation procedure in docs/LOCAL_DEVELOPMENT.md. No real credentials, live providers, deployments, imports, new packages or production fallback. Use a separate evidence directory. Record test filters and results. Inherited reference only: 219 tests passed, 12 lint errors and 14 warnings, guarded build blocked. Never bypass the guard. No new app tests executed during ZF-006.

## Existing proposal requirements

Scope covers design tokens, shell, dashboard and reusable display boundaries. Preserve all 13 sections, public landing, auth flows, theme persistence, position and trade workflows, import/export, journal, alerts, broker and AI entry points. Keep transaction dialogs, selected chart navigation and existing breakdown metrics accessible. Non-goals include new ledger calculations, data schemas, live FX sources, time-series reconstruction, authentication changes, provider migration, new libraries and application-wide rollout.

Dependencies: React 18, TypeScript, Vite, Tailwind 3, existing Radix wrappers, Recharts, lightweight-charts, Lucide, Vaul, Sonner, next-themes and the existing hooks. Keep Firebase, Pages Functions and emulator guards intact. Separate data eligibility from rendering. A proposed typed display record needs metric, nullable amount, unit, precision, listing key, source, observation time if known, status, basis, population, counts and exclusions. Include FX pair, rate and timestamp only if verified. Distinguish recorded fill, observed quote and estimate. Never encode missingness as numeric zero. A new persisted contract requires separate approval.

## Component migration table

The source column identifies existing code or the nearest fallback, including wrappers not necessarily mounted. Dependencies and input names are proposed. No props below are a claim about current signatures. All entries inherit the geometry, accessible behavior and financial contracts from the two design documents.

State key, in loading / empty / error order:

- N navigation: retain labelled controls / omit inapplicable entries / restore trigger and announce failure.
- V valuation: reserve width / neutral unavailable or no exposure / show reason and valid partial coverage, suppress dependent results.
- C chart: reserve plot / explain scope without dummy series / retain controls, data table and retry.
- L list: skeleton rows / scoped message with supported action / keep verified rows and offer retry.
- F form: busy submit / labelled blank or saved draft / preserve values, focus linked error.
- R recovery: one polite pending status / remove after resolution / one persistent explanation with safe recovery.

Component | Existing source | Strategy and dependency | Proposed input / contract | Visual and state key | Accessibility and adaptation | Test
---|---|---|---|---|---|---
1 Shell|src/pages/Index.tsx 214,780|adapt React Router|section,onNavigate / none|1 (2)|landmarks, collapse to drawer|history and deep link
2 Sidebar|src/pages/Index.tsx 792-820|adapt Lucide|items,current / none|2 (4)|current page, labelled tablet expansion|toggle and Escape
3 Utility bar|src/pages/Index.tsx 841-878|adapt ThemeToggle|market,refresh,asOf / timestamped feed|6 (4)|named actions, compact group|one refresh only
4 Portfolio hero|src/pages/Index.tsx 908-965|adapt valuation|totals,coverage / INR with FX scope|6 ( )|heading, stacked disclosures|partial FX and long value
5 KPI cards|src/pages/Index.tsx 964-1020|adapt CSS grid|label,metric,detail / typed units|3 ( )|text signs, two to one columns|zero vs missing
6 Chart cards|src/components/PortfolioCharts.tsx |adapt Recharts and MarketCandlestick|series,period,unit / dated comparable points|8 ( )|table alternative, fit width|resize, gaps, tooltip
7 Segmented controls|src/pages/Index.tsx 1046-1060|adapt ui/tabs|options,value,onChange / one measure|4 (4)|arrows, wrap labels|focus and change
8 Financial number|src/pages/Index.tsx 93,1136|build Intl.NumberFormat|amount,currency,state,precision / native or explicit conversion|T (a)|spoken unit, no split|audit thresholds
9 Sector donut|src/pages/Index.tsx 118-155|adapt SVG|weights,basis,coverage / one denominator|4 ( )|list equivalent below ring|0,1,6 sectors
10 Holdings breakdown|src/pages/Index.tsx 1046-1060|adapt valuation|positions,metric / same currency and basis|P (r)|label ranks, stack mobile|ties and unknown
11 Progress bars|src/components/ui/progress.tsx |reuse Radix|value,max,label / bounded ratio|U (s)|name and value, fluid|zero maximum
12 Financial table|src/components/PortfolioTable.tsx |adapt ui/table|rows,sort,actions / position key and native units|8 ( )|headers, small card mode|sort, edit, full data
13 Mobile positions|src/components/PortfolioTable.tsx 164|build React|position,onAction / same row selector|7 (6)|named buttons, single column|desktop parity
14 Watchlist rows|src/components/WatchlistTable.tsx |adapt React|item,quote,onEdit / RSI and CMP availability|4 ( )|announce state, stack cells|zero and missing
15 Entry range|src/pages/Index.tsx 1174-1195|build CSS|low,high,mark / same unit and valid range|O (p)|text equivalent, flexible track|equal bounds, outlier
16 AI teaser|src/pages/Index.tsx 1200-1220|adapt AIInsights|summary,onOpen / verified scope only|B (e)|named link, wrap|disabled and empty
17 F&O summary|src/pages/Index.tsx 1235-1299|adapt FnOTable|positions,marks / lots, premium and timestamp|B (e)|caption, narrow cards|absent LTP and closed
18 Status badges|src/components/ui/badge.tsx |adapt Lucide|state,label / explicit status|I (n)|text plus icon, wrap|monochrome and speech
19 Tooltips|src/components/ui/tooltip.tsx |reuse Radix|trigger,description / full precision|O (p)|focus, Escape, tap alternative|viewport edges
20 Dialogs|src/components/ui/dialog.tsx |reuse Radix|open,title,onChange / none|5 (6)|focus trap, scroll body|focus return
21 Mobile drawers|src/components/ui/drawer.tsx |adapt Vaul|open,title,onClose / none|3 (2)|safe area and close button|drag cancel and keyboard
22 Account menus|src/pages/Index.tsx 882-899|adapt ui/dropdown-menu|identity,actions / no balances|2 (5)|arrows, fit viewport|dismiss and sign out
23 Trade forms|src/components/AddTransactionDialog.tsx |adapt ui/dialog and inputs|draft,onSubmit,errors / market, currency, quantity, date|1 (6)|linked errors, stack at 480|invalid, locale, double submit
24 Toasts|src/components/ui/sonner.tsx |reuse Sonner|severity,message / no private amounts|O (n)|live region above safe area|deduplicate and dismiss
25 Skeletons|src/components/ui/skeleton.tsx |reuse Tailwind|shape,busy / no dummy price|S (a)|hidden shapes, reserve width|slow load, reduced motion
26 Empty states|src/components/PortfolioTable.tsx |adapt Lucide|title,action / distinguish no rows from no marks|O (n)|heading, centered CTA|empty and filtered
27 Error states|src/components/ErrorBoundary.tsx |adapt React and ui/alert|message,retry / retain last timestamp|P (a)|alert, wrap recovery|retry and offline

## Canonical dispositions

A-H refer to REDESIGN_PLAN phases. H is deferred to application-wide scope. STOP denotes a proposed release blocker. No row is marked fixed. See UX_ISSUE_ID_CROSSWALK.md for historical numbering.

Issue | Phase | Requirement and acceptance evidence
---|---|---
ZF-UX-001|A|Unify root tokens, scoped aliases and portal colors. Compare computed styles in both themes
ZF-UX-002|B|One status and refresh. Verify exactly one request per activation
ZF-UX-003|B|Global Add trade and current section. Approve URL persistence before enabling Back and deep links
ZF-UX-004|B|Label rail and provide expandable Menu. Test 768 and 1024
ZF-UX-005|E/H|Preview cards on narrow panels. Full-table conversion later, no lost columns
ZF-UX-006|D|Place open P&L directly after KPIs. Verify first-view bounds
ZF-UX-007|C|Native row money, spoken labels and tooltips use listing currency. Test USD first row
ZF-UX-008|C|Equity count and empty state share approved selector. Three positions and zero strategies must never imply three setups
ZF-UX-009|A|Opaque surfaces. Hover only actionable elements
ZF-UX-010|B|Identity and sign out plus compact theme access. Defer new account functions
ZF-UX-011|A|One icon family and tabular local type. Inspect missing fonts
ZF-UX-012|D|Full SVG circle for one sector. No artificial denominator or blank ring
ZF-UX-013|B/H|Trade entry remains usable at 320 with keyboard. Wider form migration later
ZF-UX-014|H|Single page scroll and one transcript. Verify long reply with keyboard open
ZF-UX-015|C|No entry-as-LTP. Distinguish missing CMP and genuine RSI zero
ZF-UX-016|H|Use neutral AI prompt without unrelated security. Verify empty portfolio
ZF-UX-017|B|Opaque account menu with clamped placement and focus return
ZF-UX-018|E/H|In-flow row menu. Check both scroll extremes on legacy tables before claiming obstruction resolved
ZF-UX-019|C|Replace corrupted source characters with named status and icon. Check rendered text
ZF-UX-020|C STOP|Unknown CMP suppresses stops, targets and entry signals. Exercise ZFDELTA and real threshold crossing
ZF-UX-021|C/D|Adaptive signed ticks and explicit active scope. Exclude ZFGAMMA from open P&L
ZF-UX-022|D|Candle retry keeps selected market, symbol and range. Test error then resolution
ZF-UX-023|H|Move unlinked broker setup below holdings. Preserve linked status and user actions
ZF-UX-024|H|Confirm real strategy creation path. No invented action or position substitute
ZF-UX-025|C|No upward arrow or signed zero for empty holdings. Preserve closed-only history
ZF-UX-026|H|Use authorized provider icon or text alone. Verify mobile login without altering authentication
ZF-UX-027|B|Keep visible market text and semantic status. Test announcement separately
ZF-UX-028|C/D|Name denominator. Require approval before exposure change. Reconcile empty and sold-only
ZF-UX-029|C|Apply metric precision consistently. Test fractional quantities and compact boundaries
ZF-UX-030|H|Replace decorative emoji with labelled vectors. Distinct from source corruption
ZF-UX-031|C STOP|Separate native groups until verified FX. Test missing and stale conversion across cards and charts

## Owner decision record needed

- Accept or revise these six layouts, hero motif and provisional brand mark. Obtain original references for comparison or record waiver. Confirm light-first authoring, unchanged default or explicit new default, tablet rail, drawer consolidation and section URL behavior.
- Choose active cost versus priced exposure and the definition of historical capital. Decide F&O contributions and whether closed derivative history is included in the realised card. Confirm matching investment denominator, flat and zero-cost handling and precise presentation rules.
- Confirm native rows, verified rate source and time, FX policy for cost and realised amounts, partial coverage rules, stale thresholds, ambiguous stored zeros, unpriced premiums and signal gating. Until resolved omit unsupported totals and actionable signals.
- Confirm setups versus executions, setup creation path, broker placement, optional sort/filter controls, theme and account scope, React/Tailwind retention and no new Phase 1 libraries. Approve only the specific implementation slice intended.

## Acceptance scenarios for the proposal

1. **Sample, both themes.** With two active INR positions and one exit, expect 2,100 value, 2,000 cost, +100 open and +40 realised. Verify both named bars, full Other circle under cost scope and no quote time invented. Changing Amount to Return retains listing identities. No chart for unverified history.
2. **Empty, flat and incomplete.** With no rows show no growth. With closed-only preserve realised history. With valid unchanged prices show flat neutral zero. With missing marks expose exclusions. Unpriced FUT must not inherit entry. Valid RSI zero survives edit. Unknown ZFDELTA CMP produces no actionable badge. Screen reader output matches visible states.
3. **Dense and mixed.** Exercise the documented 14-row, four-sector fixture, including three US listings, the unpriced INR position and open FUT. Test native USD speech, absent FX, genuine dated FX when an approved fixture exists, full precision on demand, duplicate listing names and selection continuity. Reconcile included rows against denominators. Never use a fabricated exchange rate. Block approval on 020 or 031 failure.
4. **Responsive.** Capture 1440x960, 1024x900 and 390x844 light and dark plus 320, 768, 1200 and zoom. Verify no page-level horizontal scroll, reachable actions and form fields, safe-area keyboard dismissal, intact data after resize, no duplicate navigation or refresh and no card overlap. Compare all documented states against existing baselines.
5. **Functional parity.** Navigate every existing section, toggle and reload theme, open and dismiss account, drawer, chart table and dialogs by keyboard. Verify draft retention, supported trade add/edit, selected instrument, holding actions, watchlist, error recovery and exposure of existing imports/exports. Do not exercise external services in V2.
6. **Accessibility and performance.** Inspect focus order, return and contrast, 44px target boundaries, no color-only meaning, text alternatives, semantic status, screen reader flow and reduced motion. Check repeated opening, cancellation, resizing and refresh without shifting amounts. Record failures and actual measurements. No speculative performance or compliance claims.
7. **Release control.** Require functional parity, financial reconciliation and accessible review independently of visual score. Attach before/after evidence by issue and obtain owner sign-off. Report inherited failures separately. No release authority is conveyed by a design review.

## ZF-007A.3R | PARTIAL

See ZF007A3R_CORRECTION_REPORT.md, ZF007A3R_VERIFICATION_REPORT.md, ZF007A3R_SCREENSHOT_MANIFEST.md and ZF007A3R_HYDROGEN_HANDOFF.md. Local validation and selection fixes passed. Actual zoom and clipping provenance remain open. ZF-UX-017 stays B, 020 and 031 remain C release blockers. No owner acceptance.
