# ledger-interactions Specification

## Purpose
Provide immediate, accessible feedback across Sovereign Ledger without delaying actions or changing the meaning of financial data.

## Requirements

### Requirement: Immediate financial feedback
Overview, Portfolio, Markets and Performance SHALL preserve exact financial results and selection while coordinating entry and update feedback.

#### Scenario: Rapid quote or filter changes
- **WHEN** positions update twice during entry or the user changes chart selection
- **THEN** the latest accepted figures, signs, ordering, currencies, warnings and percentages appear immediately without intermediate invented values, stale cues or repeated card entrances

#### Scenario: Inspect a holding
- **WHEN** a user toggles lots, holding results or the allocation legend by keyboard or touch
- **THEN** focus and expanded state stay synchronized, local scrolling remains available and adjacent panels do not shift unexpectedly

### Requirement: Predictable workspace actions
Navigation, authentication, utilities, History, Watchlist and Journal SHALL provide immediate persistent interaction feedback independent of motion.

#### Scenario: Interrupt a transition
- **WHEN** a user changes periods or modes rapidly, invokes search or dismisses an overlay mid-entry
- **THEN** the final requested state wins, keyboard focus is visible and dismissal restores the trigger or its logical parent

#### Scenario: Submit a form
- **WHEN** an existing action is pending, rejected or completed
- **THEN** existing feedback remains readable and announced without a decorative delay, duplicate submission or unintended field reset

### Requirement: Local conversation feedback
AssistZF SHALL isolate motion to current activity.

#### Scenario: New answer or failure
- **WHEN** a pending message resolves while earlier responses are visible
- **THEN** earlier messages do not replay, composer focus and reading position are preserved and status remains available without animation

### Requirement: Motion parity and evidence
The interface SHALL support standard and reduced motion in both themes at 1440, 1024, 769, 390 and 320 CSS pixels.

#### Scenario: Motion preference changes
- **WHEN** reduced motion is requested during an interaction
- **THEN** nonessential movement stops without waiting for animation events, losing content, repeating announcements or preventing input

#### Scenario: Review the matrix
- **WHEN** dashboard, portfolio, history, markets, watchlist, journal, performance, authentication, AssistZF, navigation and dialogs are exercised
- **THEN** the gallery documents comparable states and representative motion playback, no new horizontal page overflow, clipping or unintended shifts, visible focus, 44px mobile targets, 4.5:1 ordinary text and 3:1 essential control contrast, with any failures explicitly identified
