# ledger-consistency Specification

## Purpose
Keep issuer identity, financial values and controls legible across Sovereign Ledger themes and viewport sizes.

## Requirements

### Requirement: Complete financial identity
Journal and Daily closes SHALL expose full issuer names without reliance on hover while retaining existing actions, values and order.

#### Scenario: Similar issuers at narrow widths
- **WHEN** two long names differ only by suffix at 320 or 390 CSS pixels
- **THEN** both identities can be distinguished, with the ticker, date or quote and corresponding action accessible without page overflow

### Requirement: Consistent accessible presentation
All audited screens SHALL retain their existing financial meaning and approved visual hierarchy across themes, input modes and responsive layouts.

#### Scenario: Dense and unavailable financial data
- **WHEN** a populated table becomes cards or a quote becomes unavailable
- **THEN** signs, units, currencies, precision, percentages, ordering and exclusions match the baseline and no meaningful value is clipped or conveyed only by color

#### Scenario: Interacting with shared controls
- **WHEN** a user follows an alias, changes a filter or opens and dismisses an overlay with keyboard or touch
- **THEN** current state, focus, disabled and validation feedback remain clear with standard and reduced motion, without lost actions or unintended layout shifts

### Requirement: Evidence before correction
Each change SHALL have reproducible visual evidence and a matched verification result.

#### Scenario: Reviewing the application
- **WHEN** all checklist surfaces are reviewed at 1440, 1280, 1024, 769, 390 and 320 CSS pixels in both themes
- **THEN** the local gallery pairs baseline and revised views with fixture and state labels, includes relevant motion preferences, overlays, empty, populated, loading and error states, and identifies gaps separately from passes

#### Scenario: Classifying an inconsistency
- **WHEN** an issue is proposed for correction
- **THEN** its record includes a screenshot, user impact, P0–P3 priority, affected owner and acceptance check, and passing components remain unchanged
