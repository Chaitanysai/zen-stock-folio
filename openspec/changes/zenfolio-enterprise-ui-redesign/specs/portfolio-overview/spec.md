# Spec Delta

## Purpose

Defines the executive Portfolio Overview workspace hierarchy separating portfolio valuation, daily movement, overall cumulative performance, sector allocation, holdings summary, and secondary widgets.

## ADDED Requirements

### Requirement: Executive valuation banner with separated return horizons
The system SHALL present total portfolio value prominently in INR alongside clearly separated intraday (`Today` / `Last session`) change, overall unrealised P&L against invested capital, realised P&L summary, FX movement impact, and quick trade/import actions.

#### Scenario: Reviewing portfolio performance with open positions and live quotes
- **WHEN** an authenticated user opens the Overview with priced NSE and USD holdings
- **THEN** the top summary visually distinguishes today's move from overall unrealised P&L, shows invested capital, separates FX P&L, and omits rolling odometer animations

#### Scenario: Reviewing portfolio when quotes or USD-INR FX are unavailable
- **WHEN** live quotes fail or USD holdings exist while `usdInr` is unavailable
- **THEN** unpriced positions and excluded USD lots are explicitly disclosed in dedicated non-blocking status notices rather than treated as `0`

### Requirement: Above-the-fold financial density without decorative distraction
The system SHALL organize Overview sections in a predictable grid pairing valuation KPIs, realised P&L chart, open holdings table, sector concentration, interactive chart card, watchlist summary, compact F&O card, AI summary teaser, and Market Pulse.

#### Scenario: Scanning Overview on 1440px and 1280px viewports
- **WHEN** a user loads Overview on standard desktop widths
- **THEN** primary valuation, daily/total returns, and top holdings appear cleanly without horizontal overflow, oversized display headings, or competing multi-layer chart grids pushing tables off screen

### Requirement: Honest asset-mix and multi-currency UI clarity
The system SHALL summarize equity value, open F&O count/value, and watchlist count cleanly with explicit `INR · ₹` valuation framing and preserved active/inactive states.

#### Scenario: Navigating from asset mix tiles to detailed views
- **WHEN** a user clicks an asset-mix tile for Equity, F&O, or Watchlist
- **THEN** the dashboard navigates directly to the corresponding section (`holdings`, `trades` F&O subtab, or `watchlist`)
