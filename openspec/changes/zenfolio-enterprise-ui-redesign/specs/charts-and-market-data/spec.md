# Spec Delta

## Purpose

Defines unified presentation, controls, tooltips, market/currency labeling, provenance metadata, and resilience across all price candlestick, portfolio bar/pie, per-holding mini-charts, and Market Pulse views.

## ADDED Requirements

### Requirement: Explicit market, currency, and provenance chart framing
The system SHALL display explicit market (`NSE` or `US`), native currency symbol, range selector (`1D`, `5D`, `1M`, `6M`, `1Y` as applicable), and server data freshness/provenance across interactive candlestick charts, per-holding closing charts, and Market Pulse rows.

#### Scenario: Inspecting a candlestick or holding mini-chart
- **WHEN** a user selects a holding or searched symbol and switches timeframes
- **THEN** chart headers display ticker, listing market, formatted price and percentage change, IST time axis labels matching backend resolution, and source provenance cleanly

#### Scenario: Communicating unavailable or empty chart data
- **WHEN** a symbol has no candle bars, is rate-limited (`429`), or fails network fetch
- **THEN** the chart frame maintains fixed container height to prevent layout shift and renders a clear empty state or retry action without inventing synthetic points

### Requirement: Unified portfolio charts and USD display transparency
The system SHALL align all Recharts and lightweight-charts tooltips, legends, and cards under enterprise chart tokens, displaying explicit currency/exclusion context on multi-market `Charts` and `Portfolio` breakdown tabs without distorting backend calculation behavior.

#### Scenario: Rendering portfolio P&L and allocation charts with USD holdings
- **WHEN** USD positions exist in the `Charts` view or `Portfolio` analytics charts
- **THEN** labels and chart tooltips reflect accurate market/currency cues or INR-conversion exclusions cleanly without mixing native USD and INR sums ambiguously

### Requirement: High-density Market Pulse index strip
The system SHALL render Market Pulse indices (`NIFTY 50`, `SENSEX`, `BANK NIFTY`, etc.) in aligned tabular rows with directional indicators, brief single-beat change highlights (disabled under reduced motion), explicit `Unavailable` states for failed indices, and source timestamps.

#### Scenario: Index quote partially fails upstream
- **WHEN** one benchmark index returns `null` from `/api/market`
- **THEN** previously loaded values or remaining indices stay intact while the missing index explicitly reads unavailable rather than `0`
