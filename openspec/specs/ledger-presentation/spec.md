# ledger-presentation Specification

## Purpose
Keep the public hero and dashboard overview readable and consistent across themes and viewport sizes, distinguish illustrative data from account values, and support reduced motion.

## Requirements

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

### Requirement: Readable price status
The overview SHALL preserve visible status content and horizontal breathing room without hiding or truncating price information.

#### Scenario: Narrow status with update time
- **WHEN** the overview renders at 768 or 390 pixels in either theme
- **THEN** the dot, full label and optional time remain inside the status surface with positive inline insets and toolbar actions stay within their bounds

### Requirement: Grouped account summary
The overview SHALL distinguish the account total from its four supporting figures using a coherent divided surface.

#### Scenario: Empty or populated account
- **WHEN** the user opens Overview
- **THEN** all existing figures and controls remain accessible and signed values retain their meaning

### Requirement: Integrated sample statement
The hero SHALL present sample figures, plot and allocation as a single composition with no card obstructing the plotted data.

#### Scenario: Responsive hero
- **WHEN** the viewport changes between desktop, tablet and mobile
- **THEN** the sample disclosure remains visible, the plot stays clear and the CTAs remain reachable with either motion preference
