# ledger-continuity Specification

## Purpose
Define responsive financial reports, account access, dashboard utilities and AssistZF interactions across both Sovereign Ledger themes.

## Requirements

### Requirement: Financial report readability
History, Performance and Sectors SHALL preserve current figures, filters, accessible summaries and applicable INR notices in both themes.

#### Scenario: Period selection
- **WHEN** a user changes between the existing history periods
- **THEN** the selected period, count, dates and signed results agree across desktop and mobile, and an empty selection is distinguishable from no completed trades

#### Scenario: Dense portfolio
- **WHEN** large values, long sector names and mixed-market holdings are supplied
- **THEN** labels remain associated with values, complete sector names are accessible without hover, applicable currency notices remain visible and no figure is clipped or altered

#### Scenario: No active sector positions
- **WHEN** no active positions qualify
- **THEN** the existing empty state is legible without a fabricated allocation

### Requirement: Account access and recovery
Existing account access and missing-page views SHALL retain their actions, focus behavior and destinations while using approved visual tokens.

#### Scenario: Changing mode
- **WHEN** a user switches between sign-in, registration and password reset with the keyboard
- **THEN** the current mode, labels, feedback and actions remain visible, focus follows the existing mode behavior and all controls are reachable on a phone

#### Scenario: Unknown public URL
- **WHEN** a long unknown path reaches the missing-page view
- **THEN** the path wraps within the viewport and the keyboard-accessible home link still leads to the root

### Requirement: Workspace controls and AssistZF
Navigation, utility dialogs and AssistZF SHALL preserve existing commands and section access with visible keyboard focus.

#### Scenario: Dismissing utilities
- **WHEN** a supported menu, sheet or utility dialog is dismissed without navigating
- **THEN** focus returns to the invoking control or its logical parent if the trigger unmounted

#### Scenario: Assistant conversation
- **WHEN** the user opens AssistZF with Cmd/Ctrl+J and reads a long response or encounters a pending or failed request
- **THEN** the thread, status, disclosures and composer remain usable without page overflow and Cmd/Ctrl+K retains its search behavior

### Requirement: Visual quality and evidence
Changed surfaces SHALL support both themes, 44px mobile targets, 4.5:1 normal text and 3:1 essential control contrast, and reduced motion without losing information.

#### Scenario: Reviewing a rendered state
- **WHEN** a changed state is available at a supported size
- **THEN** the local gallery pairs original and revised captures with identical fixtures, theme and viewport, explains the change and records results for both motion preferences

#### Scenario: Incomplete coverage
- **WHEN** an isolated state cannot be rendered or a control is unavailable at a breakpoint
- **THEN** the report names the state and reason without claiming a pass
