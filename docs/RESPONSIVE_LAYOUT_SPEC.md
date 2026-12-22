# ZF-006 | annotated responsive plates

Approved responsive direction includes mobile navigation drawer and labelled rail. Phase B implementation remains unauthorized. Design previews, synthetic sample only. These are static design artifacts. No live data, working controls or implementation acceptance implied. [Review all annotated frames](ZF006_REVIEW.html). [Financial rules](DASHBOARD_BLUEPRINT.md). Rectangles use CSS px in x, y, width, height order, measured from the viewport origin. Heights are sample minima. Grow rows for text, warnings and additional data. Never clip to preserve this geometry.

## 01 / Desktop light

![Proposed desktop light dashboard](zf006/desktop-light.png)

A. White 240px navigation, white 64px utility bar, cool canvas. Indigo hero is first fixation. One status, refresh and Add trade (002,003). B. Two cost/result cards link to positions and history. Show only matched coverage (007,015). C. Compare open amounts left and inspect current priced market exposure right (static active-cost example superseded) (012,021,028). D. Read holdings and the disabled watchlist signal in parallel (020). Exact sample bounds below.

## 02 / Desktop dark

![Proposed desktop dark dashboard](zf006/desktop-dark.png)

Reuse A-D bounds and tab order. Lavender-on-indigo selection, ink-on-lavender action and opaque account menu. The hero contour distinguishes it from ordinary panels (001,009,017). Keep the gain sign and loss sign in addition to color. The selected amount tab uses a solid elevated fill. No brightness animation on value changes (029,031).

## 03 / Tablet light

![Proposed tablet light dashboard](zf006/tablet-light.png)

A. The 72px rail keeps six frequent destinations labelled and Menu opens all groups (004). B. Cost and realised cards remain beside the hero while their combined minimum widths fit. C. Keep chart and ring together. D. Short labels, action targets and accessible full names take priority over decoration (005,018). Open the full list for all positions.

## 04 / Tablet dark

![Proposed tablet dark dashboard](zf006/tablet-dark.png)

Use tablet bounds. Selected Home contrasts with a full-width rail item. Theme switches in place with no navigation reset. Opaque panels and muted labels separate unrelated amounts. Place focus visibly outside the active segment and return it after reading the chart table (001,011,021). Expand the panel for partial valuation details rather than hiding them (015,031).

## 05 / Mobile light

![Proposed mobile light dashboard](zf006/mobile-light.png)

A. The 56px header keeps one market label, menu, account and refresh (027). B. Value leads, followed by paired supporting metrics and a full-width trade action. C. Chart comparison fits above holdings (006). D. The next row is intentionally visible at the fold. The complete second position, allocation and watchlist are reached by vertical scrolling. Ellipsis opens row actions independent of horizontal scroll (018).

## 06 / Mobile dark

![Proposed mobile dark dashboard](zf006/mobile-dark.png)

Same mobile data order. Deep canvas, indigo surfaces, lavender action and high-contrast signed bars (009,029). The dark drawer opens over content, with safe-area padding and focus return (003,004). Account contains the theme control here. Keep position values above the secondary fields and suppress invalid status cues (015,020).

## Placement schedule

Region | Desktop 1440 x 960 | Tablet 1024 x 900 | Mobile 390 x 844
---|---|---|---
Sidebar | 0,0,240,960 | 0,0,72,900 | modal only
Utility | 240,0,1200,64 | 72,0,952,56 | 0,0,390,56
Content width / margin / gap | 1152 / 24 / 24 | 904 / 24 / 16 | 358 / 16 / 16
Hero | 264,88,564,196 | 96,80,444,176 | 16,72,358,164
Invested cost | 852,88,270,196 | 556,80,214,176 | 16,252,171,108
Realised P&L | 1146,88,270,196 | 786,80,214,176 | 203,252,171,108
Add trade | utility, right inset 24, height 44 | utility, right inset 24, height 44 | 16,376,358,44
Open P&L | 264,308,760,288 | 96,272,597,264 | 16,436,358,228
Sector allocation | 1048,308,368,288 | 709,272,291,264 | 16,936,358,250
Holdings | 264,620,760,252 | 96,552,597,236 | 16,680,358,240
Watchlist | 1048,620,368,252 | 709,552,291,236 | 16,1202,358,202

### Grid and scroll contract

- 1200 and up: 240px sidebar, 64px sticky utility. 12 fluid tracks. Top spans 6/3/3, then 8/4 and 8/4. Use (content width minus 11 gaps) / 12 per track. At 1440 this gives 74px. Cap content at 1440 and centre on wider screens. At 1200 content is 912px. Use 16px gutters and compact inner padding when available width is below 1000. Omit hero ornament first. If either KPI cannot fit, use 12 then 6/6.
- 960-1199: 72px rail, 56px bar. 12 tracks at 16px gap. At 1024, each track is 60.67px. Prefer the measured 6/3/3, 8/4 pairing with shorter KPI copy. At constrained widths follow the fallback below. Tablet differs in rail grouping, tighter action cells, smaller ring and card density.
- 768-959: keep labelled rail, 16px outer padding and gaps. At 768 available width is 664. Eight tracks of 69px. Hero spans 8, KPIs 4/4, chart 8, holdings 8, allocation and watchlist 4/4 if both stay at least 288px. Otherwise stack. Use compact table or cards at panel width below 560.
- 360-767: no permanent rail. Two equal fluid tracks with 16px gap, only KPIs share a row. Main cards span both. At 390 each track is 171. Drawer and account replace persistent secondary navigation. Use DOM reading order matching visual order at each breakpoint. Do not rely on CSS reordering of focusable regions alone.
- 320-359: 12px margins give 296px at 320. Stack KPIs as full-width 76px rows, remove the hero motif and shorten the title to Home with full accessible name. Move chart segment to its own row and place direct labels above bars if needed. Retain visible NSE state, 44px controls and one Add trade. No root horizontal scroll. Reflow at 200% zoom.
- Shell remains bounded by the sidebar divider and utility border. One main vertical document scroll. Keep header sticky with scroll padding equal to height plus 8. Sidebar stays fixed and scrolls internally only when too short. Add safe-area insets outside content padding. No permanent overlay across the last row. The top three bands are the first-view priority. Below the preview show applicable F&O summary, contextual alerts, AI teaser and secondary performance links in that order. Use real counts, hide inapplicable summaries, retain their navigation. Show selected instrument detail inline on request, preserving selection and a return link.

## Proposed semantic tokens

Role | Light | Dark
---|---|---
Canvas / surface | #F3F4F8 / #FFFFFF | #100F21 / #191638
Hero / hero text | #191638 / #FFFFFF | #191638 / #FFFFFF
Primary / secondary ink | #171923 / #475569 | #FFFFFF / #CBD5E1
Action / on-action | #5341E8 / #FFFFFF | #A5B4FC / #191638
Divider / selected | #E2E8F0 / #EEEDFF | #393752 / #302B57
Gain ink / fill | #047857 / #ECFDF5 | #6EE7B7 / #123635
Loss ink / fill | #BE123C / #FFF1F2 | #FDA4AF / #411C36
Warning ink / fill | #92400E / #FFFBEB | #FCD34D / #392E20
Focus / control edge | #5341E8 / #64748B | #A5B4FC / #94A3B8
Hero secondary / accent | #D8DCFF / #6EE7B7 | #D8DCFF / #6EE7B7
Category sequence | #5341E8 #047857 #92400E #BE123C | #A5B4FC #6EE7B7 #FCD34D #FDA4AF

Use surface for menus and full-opacity dialogs. Add 1px #7567D4 on dark hero to separate identical backgrounds. On indigo use dark-theme financial inks, including #FDA4AF for loss. Decimal digits may recede to #B9B5DF within the hero. Decorative motif uses low-opacity violet strokes only in unused space. Disable it under forced colors. Use dual focus outlines when a single color blends into adjacent surfaces. Dividers never form the only control edge. Verify actual composites against 4.5:1 normal text and 3:1 large text and control boundaries.

### Type and space

Use locally available Segoe UI, system-ui, sans-serif, tabular lining numbers. No hosted font. Desktop / tablet / phone hero 40/50, 34/42, 32/40 weight 650. This increases hero emphasis over the starting 36 and 28. KPI 29/36, 25/32, 22/28 weight 600. Page 22/28 or 18/24 compact. Card title 18/24 or 16/22 phone. Body 14/20, support 13/18, labels 12/16. Rail and sparse axis ticks may use 11/16 when full text equivalents exist. Fields 16/24 on phones. Keep unbroken words for short required labels. Allow long descriptions to wrap. Use 4px increments, base 8, 16/24 section spacing, 24 desktop padding, 16 compact. Radius 8 controls, 16 cards, 20 hero. No card lift. Overlay shadow 0 8px 24px at 12% black. Icons 18px on 44px minimum hit areas. 12px outer margin on very narrow phones preserves space for numbers.

## Navigation, actions and overlays

Portfolio group: Dashboard, Holdings (existing Portfolio), Trades, History, Journal. Analysis: Charts, Sectors, Performance. Tools: Watchlist, Alerts, News Feed, AI Insights, Export. Desktop collapse toggles the 72px rail with Home, Holdings, Trades, Charts, Watch and Alerts plus Menu. Side labels map Home to Dashboard and Watch to Watchlist. Arrow at account opens identity, theme where needed, and sign out. Keep one visible theme entry per viewport. Retain all destinations through Menu. Mobile consolidates the bottom shortcuts into the labelled drawer to avoid two competing nav bars. Direction approved under decision 8. Phase B still requires implementation authorization.

- Keep /, /login, /signup and fallback behavior. Keep current local tabs until B. Section and subtab URL parameters on / with browser history are approved for B. Validate against existing IDs, never include portfolio values or credentials, restore selection on Back/Forward, fall back safely and honor auth. Do not create new routes. Warn before abandoning unsaved edits.
- Skip to main, semantic navigation with current-page state, named controls, visible focus and logical Tab order. Section change focuses its heading. Refresh disables only while pending and announces completion. NSE status includes market and text. Do not use it to imply US quote freshness. Add trade opens the existing portfolio form from dashboard. Do not duplicate the action on Portfolio or conflate it with strategy creation.
- Mobile drawer width min(320px, viewport minus 32px), opaque, full dynamic viewport height, 16px insets plus safe areas. Focus close first, contain Tab, inert background, dismiss via close, Escape, outside tap or cancellable drag. Restore opener on cancel. Account popover 256px capped at viewport minus 24px, 8px offset, collision flip, opaque and keyboard navigable.
- Trade form max 560px, compact sheet below 768, max-height 100dvh minus safe areas. One scrolling body and visible footer clear of keyboard. Below 480 stack named fields, full-width date with min-width zero, attached required marker, native picker and format hint. Link errors to fields and focus first error. Preserve drafts on validation. AI view uses page scroll and only one bounded transcript when needed, composer above safe area and keyboard. No inner scroll for summary text.

## Dense tables and mobile positions

Dashboard shows 5 rows maximum on wide views and 3 compact, then View all. Source order unless explicitly sorted. Header height 44, row 64 preview, 48-56 full table, 76 minimum mobile. Right-align numeric columns and headers. Wide preview divides available width after 44px actions and five 6px gaps into 1.65 / .5 / .85 / 1 / 1 shares for security, quantity, last price, value and open P&L. Code and market always available. Use the instrument name in details. Keep signs aligned. Fixed action cell is in flow.

Full Holdings prioritizes security, quantity, average, last price, native value, open result and actions. Reveal secondary sector, date, currency, basis, status, high/low, notes and supported operations in detail. Preserve import, selection, bulk delete confirmation and edit. Broker setup follows holdings. For 14 long synthetic names retain distinguishing ticker and exchange. Allow two name lines and disclose full text by tap and keyboard. Do not truncate monetary values. Switch to detail cards before columns collide. Avoid comparing raw INR and USD in sorting. Proposed sort headers toggle direction with aria-sort. Proposed market/status filters include clear and result count and require scope approval. No change to existing business selectors.

Below 560px panel width place ticker and market left, native value and signed result right, persistent 44px action menu. Expand for quantity, average, last, coverage and secondary fields. Edit/delete are separate menu items with confirmation and focus restoration. Do not pin a ticker over actions. Test all 14 rows, duplicate symbols on separate markets, missing mark, long names and large values at 320 and zoom.

## Motion

Focus outline appears immediately. Color feedback 120-150ms, press 80-120ms, segment indicator 150-180ms. Popover opacity and 4px shift 150ms in and 100ms out. Dialog or drawer 200-240ms in, 160ms out. Reverse from current position on interruption. Transform and opacity only for movement. Never delay dismissal, selection, focus or financial updates. Reduced motion removes transforms and transitions. No ambient loops, digit motion, decoration staggers, static-card hover, glass refraction or audio.

## D/E acceptance requirement

ZF-AQA-003 remains open under a temporary Phase A exception only. CSS zoom 2 compresses cards, truncates Dashboard and may detach the plus sign. A2 to A3R showed no worsening. No matching pre-A capture or verified provenance. Genuine 200% browser-menu zoom remains untested. Before D/E acceptance verify both themes with real browser zoom and separately with equivalent narrow CSS viewports. Record reflow, readable headings, intact financial signs, currencies and amounts, no lost content or inaccessible controls. Neither CSS zoom nor resizing proves browser zoom or accessibility compliance.
