# ledger-populated-views Specification

## Purpose
Keep allocations, unrealised results and position details readable and navigable across dense portfolios and screen sizes.

## Requirements

### Requirement: Complete allocation identification
Markets SHALL expose every plotted holding and its existing allocation percentage without pointer hover or a change to chart data.

#### Scenario: More than seven holdings
- **WHEN** a keyboard or touch user expands the list for twelve plotted holdings
- **THEN** the control indicates five additional entries and exposes expanded state, all twelve identities are readable in chart order, and collapsing retains focus on the control

#### Scenario: Seven or fewer holdings
- **WHEN** the chart has seven or fewer entries or no data
- **THEN** no redundant disclosure appears and the existing figures or empty state remain intact

### Requirement: Readable populated Overview
Overview SHALL preserve summary values and make the identity and signed result of each displayed unrealised series entry available without hover.

#### Scenario: Similar holding names and missing quotes
- **WHEN** a narrow viewport shows similar long names, gains, losses, zero values and unavailable rates
- **THEN** the user can distinguish each plotted holding and read its existing value, currency and applicable notices without relying on color or inferring missing prices

### Requirement: Inspectable position details
Portfolio SHALL retain access to each lot, field and existing action in both position layouts.

#### Scenario: Inspecting a multi-lot position
- **WHEN** a user opens and closes details by keyboard or touch
- **THEN** the toggle communicates its state, focus remains usable, amounts match the baseline and any horizontal scrolling stays within the table

### Requirement: Comparable visual evidence
The review SHALL cover both themes at 1440×960, 768×1024 and 390×844 with standard and reduced motion.

#### Scenario: Boundary and accessibility checks
- **WHEN** the three populated routes are checked at the standard sizes, 769px and desktop 200% zoom
- **THEN** no page-level horizontal overflow hides controls, focus is visible, normal text reaches 4.5:1 contrast, essential control boundaries reach 3:1 and mobile actions provide 44px targets

#### Scenario: Presenting evidence
- **WHEN** implementation is submitted for review
- **THEN** a local gallery pairs equivalent original and revised states by route, fixture, theme and size, labels new states and records unverified cases separately
