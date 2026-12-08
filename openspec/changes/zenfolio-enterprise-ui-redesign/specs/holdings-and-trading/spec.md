# Spec Delta

## Purpose

Defines the unified table density, responsive mobile views, filtering/sorting controls, dialogs, and calculation preservation across Portfolio Holdings, Trades, F&O, History, Journal, Sectors, and Analytics.

## ADDED Requirements

### Requirement: Enterprise financial tables with worst-case resilience
The system SHALL apply one cohesive enterprise table design across Overview Holdings, Portfolio Positions, F&O Positions, Trade Strategies, and Trade History with sticky headers, right-aligned tabular numbers, left-aligned identifiers, and multi-line or truncated long company names with accessible full-name titles.

#### Scenario: Viewing holdings with long company names, large totals, and missing values
- **WHEN** tables contain 40+ character company names, 9-digit rupee totals, negative returns, or unpriced/unknown-cost lots
- **THEN** symbol cells wrap or truncate gracefully without pushing action menus off-screen, numeric columns stay right-aligned with zero truncation, and missing cost or price cells render `—` with descriptive tooltips

### Requirement: Responsive mobile representation for wide tables
The system SHALL render wide multi-column financial tables (`Portfolio`, `F&O`, `Trades`, `History`) in a genuinely usable mobile format (`<= 768px`) using compact stacked summary cards or pinned key columns with explicit horizontal scroll affordances and touch-sized filters (`>= 44px`).

#### Scenario: Managing positions and F&O trades on a 390px viewport
- **WHEN** a user opens Portfolio Holdings or F&O at `390px` width
- **THEN** search, filter, sort, lot expansion, add, edit, and delete controls remain reachable without clipping, horizontal page overflow, or sub-`44px` tap targets

### Requirement: Unified F&O journal styling and interactive parity
The system SHALL replace F&O's isolated embedded `<style>` stylesheet with shared design-system tokens and table/filter/dialog components while preserving all futures, call (`CE`), and put (`PE`) calculations and live price polling.

#### Scenario: Adding, filtering, and refreshing F&O positions
- **WHEN** a user filters by `All`, `Futures`, `CE`, `PE`, `Open`, or `Closed`, creates/edits a contract, or refreshes live LTP
- **THEN** P&L calculations, lot-size lookup, and `/api/fno-prices` update contracts operate identically with unified styling and accessible keyboard focus

### Requirement: Cohesive dialogs, analytics, journal, and sector screens
The system SHALL unify Trade Analytics, Sector Diversification, Risk Analysis, Trade Journal, Add/Edit Transaction dialogs, and Trade Import dialogs under shared surface, form validation, empty-state, and destructive-confirmation patterns.

#### Scenario: Preserving calculation semantics and statement history
- **WHEN** a user views `Portfolio` history, `Sectors`, `Analytics`, `History`, `Journal`, or imports CSV/XLSX trades
- **THEN** all existing FIFO, `buildPositions`, `getTradeAnalytics`, `getSectorAllocation`, `unknown-cost`, `unpriced`, and multi-currency USD/INR display safeguards continue functioning without altered numbers or data loss
