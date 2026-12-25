## Context

Evidence paths below are relative to docs/screenshots/phase9.

- final-visual/light-1440-overview.png and final-visual2/dark-1440-overview.png show inset AI and alert cards inside the rail frame and unused space below. Inspect the C2 grid and nested surface rules together.
- final-columns4/history-1440-first.png shows the shaded RELIANCE cell meeting the header in All positions. PositionHistoryTable.tsx uses a body th with scope=row. dashboard.css applies header shading to every tab-panel th. This alone can resemble selection. PortfolioTable.tsx uses a separate sticky ticker cell. Check both views independently.
- final-visual2/dark-320-calendar.png and final-visual/light-390-calendar.png show crowded labels and simultaneous Assist and Menu emphasis. c2.css gives Holdings extra flex growth and Assist a persistent hover fill. Both captures show loading, so scrolling still needs settled-state verification.

## Decisions

Use existing typography, spacing, surfaces and controls. Give each rail card its own boundary. Scope header styling separately from opaque scrolling row identities. Verify actual sticky behavior before and after. Allocate equal navigation tracks with shared safe-area and action-button clearance. Preserve the 768px shell transition. Avoid reduced text, compressed cards and global table overrides.

## Risks and verification

Shared styles affect multiple routes. Inspect all destinations and compare matched captures with an independent reviewer. Direct Mintora comparison needs the missing approved asset per docs/DECISIONS.md. Use documented spacing principles pending receipt.
