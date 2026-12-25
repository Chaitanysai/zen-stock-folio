## ADDED Requirements

### Requirement: Dashboard rail
The Dashboard SHALL use balanced widths and separate aligned surfaces without reducing text or compressing cards.

#### Scenario: Desktop overview
- **WHEN** the overview renders at 1440px in either theme
- **THEN** Watchlist, AI Insights and Price Alerts have consistent edges, padding, gaps and distinct elevation or borders.

### Requirement: Holdings identity
The table SHALL distinguish row state from the sticky identity column.

#### Scenario: RELIANCE interaction
- **WHEN** a user scrolls horizontally or changes hover, expansion or selection where available
- **THEN** identity remains legible with a distinct boundary and no continuous shaded ribbon in either theme.

### Requirement: Calendar clearance
The shell SHALL preserve readable navigation and reachable calendar content.

#### Scenario: Narrow and tablet layouts
- **WHEN** a user scrolls Calendar at 320px, 390px or 768px in either theme
- **THEN** visible navigation items have equal spacing and clear active states, and safe areas and floating controls leave the last content reachable.
