## Baseline and decisions

[38 captures and computed styles](../../../docs/screenshots/phase92/before/results.json) use local Chromium, synthetic imports, local Auth and Firestore emulators, and loopback-only requests. Both themes cover 1440 × 960, 768 × 960, 390 × 844 and 320 × 844. All 220 recovery paths present. No page or main horizontal overflow.

- Holdings. PortfolioTable uses the shared TableRow with hover:bg-muted/50, and applies bg-accent/50 when checked. Tailwind accent resolves to --selected. In c2.css the selected sticky cell gets a fully opaque --accent-dim gradient. The row uses 50% of the same colour. [Light](../../../docs/screenshots/phase92/before/light-1440-checked.png) and [dark](../../../docs/screenshots/phase92/before/dark-1440-checked.png) show this mismatch. Use one resolved opaque cell fill across the row, with the checkbox retaining selection semantics.
- All positions. PositionHistoryTable uses a native th scope=row inside .zf-card. Phase 9.1 already excluded it from dashboard.css column-header paint. At rest --bg-solid is the card colour (#fff or #0f1630), and adjacent transparent cells show that card. [Light](../../../docs/screenshots/phase92/before/light-1440-position.png) and [dark](../../../docs/screenshots/phase92/before/dark-1440-position.png) did not reproduce an isolated grey body fill. The header remains shaded via --bg-surface. On hover dashboard.css paints td and c2.css separately paints the sticky th with the same --selected gradient. The fixed divider and history.css row-header bottom border remain where dashboard.css removes last-row td borders. Align separators, remove independent identity paint and use one neutral row surface. Preserve opaque sticky coverage. Neither view uses zebra striping.
- Focus. history.css uses a shadow and dashboard.css sets the general outline. Computed scroller focus was a theme-primary 2px outline with +2px offset in both views despite the c2.css inset declaration. Scope :focus-visible to the table views, clear redundant rings, use 2px solid rgba(0, 96, 226, 0.7), offset 2px or -2px inside clipped scrollers.
- Freeze the Dashboard. Avoid changing shared tokens or primitives. Use the existing table roots. No dependency changes.

## Status colour mapping

| Meaning | Indicator | Surface | Application |
| --- | --- | --- | --- |
| Danger | #C4320A | rgba(240, 68, 56, 0.1) | Loss or error |
| Warning | #B25E00 | rgba(242, 138, 46, 0.12) | Partial, unvalued or excluded |
| Success | #1E8A4F | rgba(95, 200, 138, 0.14) | Profitable close |
| Information | #0070D6 | rgba(1, 144, 254, 0.1) | Open or active |

Keep unqualified closed statuses neutral. Calculated foreground contrasts over the supplied surfaces composited on current cards are 4.84, 4.21, 3.96 and 4.37 in light and 2.98, 3.23, 3.17 and 3.21 in dark, respectively. Use exact colours on status indicators and backgrounds, with existing neutral text where required for readability. Keep financial figures and ordinary identities separate from badge styling.
