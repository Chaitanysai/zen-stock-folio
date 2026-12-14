# ledger-screens Specification

## Purpose
Define compatible dashboard links, responsive financial screens, keyboard-accessible symbol search and chart behavior when market data is unavailable.

## Requirements

### Requirement: Compatible dashboard navigation
The app SHALL support the six proposed short links without changing existing dashboard destinations or removing sections.

#### Scenario: Entering a short link
- **WHEN** a visitor opens a supported short link
- **THEN** the matching canonical section retains the query and fragment, shows the correct active navigation entry and supports refresh and browser history without a redirect loop

### Requirement: Responsive financial screens
Portfolio, Trades, Watchlist, Journal, Markets and AI Insights SHALL reuse the existing visual system and preserve their current actions and data semantics.

#### Scenario: Compact screen
- **WHEN** a user reviews a section at 390 pixels wide
- **THEN** filters, dialogs, values and actions remain accessible without horizontal page overflow or clipped figures

#### Scenario: Supported themes
- **WHEN** the seven review destinations are opened in both themes at 1440 by 960, 768 by 1024 and 390 by 844
- **THEN** their content is legible and stable, the approved overview remains intact and reduced motion suppresses decorative transitions

### Requirement: Global symbol search
The shell SHALL provide a single keyboard-accessible symbol search with clear loading, empty and result states.

#### Scenario: Keyboard operation
- **WHEN** the user invokes Cmd+K or Ctrl+K
- **THEN** focus enters the existing search, results support keyboard selection and dismissal restores focus

### Requirement: Markets composition
Charts SHALL pair supported candlesticks with holdings and market context without inventing prices or changing market integrations.

#### Scenario: Missing data
- **WHEN** holdings or quotes are unavailable
- **THEN** the workspace explains the missing data and preserves available controls without showing fabricated values
