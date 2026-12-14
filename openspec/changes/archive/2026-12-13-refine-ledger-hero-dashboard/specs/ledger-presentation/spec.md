## ADDED Requirements
### Requirement: Integrated public hero
The hero SHALL present the existing headline, description, actions and trust cues alongside a clearly illustrative chart and attached portfolio card without adding values.

#### Scenario: First viewport
- **WHEN** the page opens at 1440 by 960
- **THEN** the copy and plot share the first viewport below navigation with both actions and the sample label visible

#### Scenario: Narrow viewport
- **WHEN** the page is viewed at 768 or 390 pixels wide
- **THEN** the chart, sample card and actions remain legible without overlap or horizontal scrolling

### Requirement: Purposeful motion
The interface SHALL preserve content, keyboard access and stable layout with and without motion.

#### Scenario: Normal entrance
- **WHEN** the hero first appears with motion enabled
- **THEN** eyebrow, headline, description, actions, chart stroke, markers and card reveal in order with restrained area and last-point emphasis

#### Scenario: Reduced motion
- **WHEN** reduced motion is requested or reveal logic fails
- **THEN** content remains visible and usable without requiring animation completion

### Requirement: Dashboard continuity
The dashboard SHALL retain routes, actions, financial semantics and data behavior across themes.

#### Scenario: Overview in either theme
- **WHEN** viewing the overview with holdings or an empty account
- **THEN** all five KPIs share a surface hierarchy, empty states show no invented values and all existing section actions remain available

#### Scenario: Responsive navigation
- **WHEN** using the sidebar, toolbar and dialogs at desktop, tablet or mobile sizes
- **THEN** existing controls remain reachable with visible focus and no page-level horizontal overflow
