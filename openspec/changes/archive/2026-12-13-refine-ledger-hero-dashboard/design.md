## Context
The hero and grid each impose viewport-based height, while copy is vertically centered. The plot and HUD are positioned separately. Dashboard highlight styles force night colors on the daily KPI. The existing harness forces reduced motion.

## Goals / Non-Goals
Make the first viewport intentional and connect both surfaces visually. Keep current navigation, copy meaning, sample figures, festival overlays and business behavior. No route consolidation or Phase 3.

## Decisions
- Use content-driven height with bounded padding and a shared plot/card positioning context. Target a two-line desktop headline and stack at tablet widths where the plot would crowd text.
- Use the existing SVG and reveal hook. Draw the path once, reveal the area and points, briefly emphasize the last point and gently drift the card by a few pixels. Default to visible content. Disable decorative movement under reduced motion.
- Treat portfolio value as the primary figure. Give daily P&L a matching surface with a restrained accent and preserve signed colors. Use consistent heading rows, small icons and content-sized empty states. Separate toolbar groups with spacing and fine dividers.
- Reuse Phase 1 tokens and existing dialog primitives. Limit stagger to initial appearance and preserve focus and numeric stability across updates.

## Risks / Trade-offs
Check chart label collisions, toolbar compression, long values, mobile dialogs and collapsed navigation. Preserve ledger-qa.local/after as the Phase 1 reference and write new captures separately. Empty-account screenshots cannot prove populated-data behavior, so use existing component tests and disclose missing live coverage.
