# ledger-features Specification

## Purpose
Define accessible financial forms, file and broker workflows, service feedback and visual comparisons across the existing Sovereign Ledger themes.

## Requirements

### Requirement: Financial forms and confirmations
Existing trade, strategy, F&O, watchlist, note and alert editors SHALL present related controls, validation, dates, values and actions consistently without changing submission or deletion behavior.

#### Scenario: Editing on a phone
- **WHEN** a user opens a supported form at 390 × 844 with long values or validation feedback
- **THEN** labels, full values and feedback remain accessible, the dialog stays within the viewport and actions can be reached without horizontal page scrolling

#### Scenario: Cancelling a confirmation
- **WHEN** a user dismisses a destructive confirmation by keyboard
- **THEN** the action is cancelled and focus returns to the invoking control where it remains mounted

### Requirement: Data transfer and broker presentation
Import, export, broker and sync interfaces SHALL distinguish inputs, previews, warnings, existing availability states and consequential actions while preserving current data handling.

#### Scenario: Reviewing a file
- **WHEN** a supported statement or template produces a preview
- **THEN** existing counts, mapping controls, warnings and actions are legible and wide data stays contained within the preview

#### Scenario: Reviewing export and connection options
- **WHEN** portfolio downloads or broker controls are shown
- **THEN** available formats, connection status and existing disabled or error explanations remain distinguishable without changing file contents or connection behavior

### Requirement: Service and search feedback
Notifications, news, market panels, AI Insights and symbol search SHALL distinguish supported pending, empty, populated, success and failure states using readable text and existing actions.

#### Scenario: Service data is unavailable
- **WHEN** an existing panel receives an empty or failed result
- **THEN** the user can distinguish the state and reach existing recovery controls without invented values or responses

#### Scenario: Keyboard search
- **WHEN** the user opens search with Cmd+K or Ctrl+K
- **THEN** focus enters the field, the active option remains visible, arrows and Enter retain their behavior and dismissal restores focus

### Requirement: Accessible feature presentation
Feature surfaces and their portals SHALL use existing theme and motion tokens, visible keyboard focus, 44px mobile targets, 4.5:1 normal text contrast and 3:1 essential control contrast.

#### Scenario: Reduced motion in either theme
- **WHEN** a user opens a dialog, menu or date picker with reduced motion enabled
- **THEN** content and state changes remain understandable without decorative motion and keyboard navigation remains available

### Requirement: Comparable visual evidence
Visual QA SHALL distinguish rendered and unrendered states and provide paired captures for each refined interface using isolated fixtures.

#### Scenario: Reviewing a change
- **WHEN** the review gallery is produced
- **THEN** each captured pair identifies the feature, state, theme, viewport and visual change at matching dimensions across 1440 × 960, 768 × 1024 and 390 × 844 in light and dark themes, with missing coverage listed explicitly
