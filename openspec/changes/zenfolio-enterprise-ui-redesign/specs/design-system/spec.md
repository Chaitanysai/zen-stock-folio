# Spec Delta

## Purpose

Defines the unified visual tokens, typographic scale, numeric precision, surface depth, interaction feedback, and accessibility baselines shared across all ZenFolio interfaces.

## ADDED Requirements

### Requirement: Unified token architecture and dual-theme parity
The system SHALL style every application surface using a single semantic design token set supporting both light and dark themes with accessible contrast ratios.

#### Scenario: Switching between light and dark themes
- **WHEN** a user toggles between light and dark modes
- **THEN** all views, cards, tables, charts, dialogs, popovers, and scrollbars update consistently without hardcoded color mismatches

#### Scenario: Accessible text and control contrast
- **WHEN** financial figures, labels, form borders, or semantic badges render in either theme
- **THEN** foreground text and interactive boundaries meet accessible contrast thresholds without relying on bright neon accents or low-contrast frosted overlays

### Requirement: Enterprise visual restraint
The system SHALL present financial workspace surfaces with crisp borders and controlled subtle elevation while excluding decorative radial ambient glows, gradient blobs, decorative confetti/animations on data views, card-hover lifts, and floating glassmorphism.

#### Scenario: Viewing financial surfaces at rest and on hover
- **WHEN** a user inspects portfolio summaries, data tables, or analytics cards
- **THEN** containers remain stationary without vertical bounce or glow halos, using restrained border or surface shifts to indicate focus or selection

#### Scenario: Rendering status, alert, and result labels without emoji
- **WHEN** statuses, alert categories, form options, or trade outcomes appear in any view or selector
- **THEN** the interface uses geometric monochrome vector icons or text badges and NEVER renders emoji glyphs

### Requirement: Tabular financial typography and signed-value legibility
The system SHALL render all prices, quantities, percentages, timestamps, and monetary totals with aligned tabular numerals and multi-cue gain or loss indicators.

#### Scenario: Scanning columns of profit and loss values
- **WHEN** positive, negative, zero, and unavailable monetary values appear in cards or tables
- **THEN** decimal points and columns align vertically, gains and losses pair directional signs or icons with semantic labels alongside color, and missing prices display an explicit dash or unavailable indicator distinct from zero

### Requirement: Restrained interaction feedback and reduced motion
The system SHALL provide immediate press and transition feedback only for purposeful state changes using explicit property transitions within `300ms` (`100ms–160ms` press, `125ms–250ms` popovers/menus), avoiding `transition: all`, and honoring user reduced-motion preferences.

#### Scenario: Operating under reduced-motion preference
- **WHEN** `prefers-reduced-motion: reduce` is enabled on desktop or mobile
- **THEN** non-essential sliding, fading, pulsing, and shimmer animations are disabled while state changes remain visually clear

### Requirement: Mobile-native touch and viewport behavior
The system SHALL apply touch capability media queries (`@media (hover: hover) and (pointer: fine)` for hover states), `100dvh` app-shell sizing, `>= 16px` touch input typography, safe-area inset padding, `>= 44px` touch targets, and explicit text-selection rules.

#### Scenario: Interacting with controls and inputs on a touch device
- **WHEN** a user taps navigation items, filters, dialogs, or form inputs on a mobile viewport
- **THEN** controls show active press feedback without sticky hover highlights, inputs do not trigger viewport zoom, and bottom chrome respects device safe areas
