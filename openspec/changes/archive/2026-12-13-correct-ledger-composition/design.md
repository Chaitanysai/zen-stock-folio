## Context
Chrome measured .zf-price-clock at 49.30 CSS pixels with zero inline padding in both themes at 1440, 768 and 390. The dot and final glyph box meet the edges. The status uses static positioning, visible overflow and a wrapping .zf-fest-cluster. Toolbar scroll width includes .zf-top::before extending 11 or 9 pixels beyond its bounds. All visible button and link boxes stayed within the toolbar.

## Goals / Non-Goals
Make the investment summary readable at a glance and distinguish sample values from market status. Preserve existing information architecture and interactions.

## Decisions
- Add token-based inline padding and a constrained wrapping group. Keep the dot with its label and allow the timestamp to move to a new line. Test actual control rectangles independently from decorative overflow.
- Use one divided KPI surface with tabular values and consistent label baselines. Give the account total first visual priority. Align rail, toolbar, asset mix, holdings, P&L, chart and insights. Use compact contextual empty states.
- Compose the hero as a compact editorial introduction beside a financial statement. Align value, delta, plot and allocation within the same grid. Keep the chart unobstructed. Reflow header and footer into stacked rows at narrow widths. Preserve meaningful motion and reduced-motion parity.

## Risks / Trade-offs
Check error and timestamp states, large values, festival overlays, mobile dialogs and focus. Preserve previous screenshots in separate directories. Use existing offline fixtures and disclose the absence of live account verification.
