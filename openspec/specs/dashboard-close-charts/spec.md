# dashboard-close-charts Specification

## Purpose
Keep Overview `CloseBarCard` daily-close and trading-volume histograms rendering reliably across loads, resizes, timeframe changes, and tab navigation, with honest volume treatment.

## Requirements

### Requirement: Reliable Overview Close-Bar Initialization Across Loads, Resizes, Range Switches, and Tab Navigation
Every `CloseBarCard` in the Overview dashboard SHALL render its chart reliably whenever valid historical candles arrive — on initial visit, browser refresh, delayed API response, timeframe change (`1M`, `3M`, `6M`, `1Y`), container resize, or tab navigation — without leaving an unexplained blank chart area beneath a loaded price header or footer.

#### Scenario: Delayed or cached data resolves while IntersectionObserver is pending or immediate
- **WHEN** `useCandleHistory` resolves with valid non-empty candles either before or after the card enters the viewport
- **THEN** the primary closing-price `HistogramSeries` (and volume series when available) are populated and fit to content without remaining blank

#### Scenario: Initial dashboard Overview cards render without waiting for manual scroll
- **WHEN** Overview renders the default visible holding charts (`index < 8`) and historical data is available
- **THEN** those cards initialize eagerly and render visible bars without staying masked by a skeleton below a populated price header and session footer

#### Scenario: Expanding overflow cards ("Show all N charts") and returning across tabs
- **WHEN** the user clicks "Show all N charts" to reveal `lazy` overflow cards (`index >= 8`), scrolls through them to trigger `IntersectionObserver`, switches to another tab, returns to Overview, and re-expands the grid from cached data
- **THEN** every expanded card waits for its historical data if pending, renders both closing-price and volume series with zero blank areas once visible, keeps at most one `lightweight-charts` container instance per card (no duplicate charts), and emits zero unhandled errors or rejected promises

#### Scenario: Switching tabs away from and back to Overview
- **WHEN** the user navigates from Overview to another dashboard tab and returns to Overview while candle data is cached in memory
- **THEN** every Overview `CloseBarCard` renders immediately from cached history without a blank canvas or stale state

#### Scenario: Changing timeframe or encountering empty/error responses
- **WHEN** the user switches between `1M`, `3M`, `6M`, and `1Y` (with an uncached slow response, empty `candles: []`, or failed request)
- **THEN** the existing chart instance is reused on ready data, stale bars and tooltip from the prior range are cleared on loading/empty/error states, loading/empty/error views are visually distinct, and empty/error states never display a stale price header or contradictory session count

#### Scenario: Container mounts narrow or resizes across desktop, tablet, and mobile
- **WHEN** the card container initializes or resizes across desktop (`1440px`), tablet (`768px`), and mobile (`390px`) widths (including `0` to `> 0` layout shifts)
- **THEN** `ResizeObserver` skips zero-width updates, updates chart width cleanly when `width > 0`, and re-fits visible content without clipped bars or clipped tooltips

### Requirement: Separate Volume Histogram Preserving Closing-Price Semantics and Safe Outlier/Missing Handling
`CloseBarCard` SHALL preserve closing-price bars (`candle.close` above 98% of minimum close, colored green/red by session-to-session direction) as the primary series and render actual trading volume (`candle.volume`) on a separate non-overlapping volume histogram using the same red/green session convention, with safe handling for missing, zero, widely varying, and extreme volume observations.

#### Scenario: Valid positive volumes across sessions
- **WHEN** candles contain valid non-negative trading volumes with at least one positive value
- **THEN** the primary closing-price histogram occupies the upper plot band, the separate volume histogram renders in the lower band with translucent red/green bars proportional to actual trading volume (higher volume strictly taller than lower volume), and the hover tooltip displays exact formatted share volume alongside date and close price

#### Scenario: Missing or invalid volume values
- **WHEN** some or all candles report `volume: null` (or non-finite/negative volume)
- **THEN** no synthetic or zero volume is fabricated, missing bars are emitted as timeline whitespace on the volume series, tooltips indicate `Vol —` for those sessions, and if no session has valid volume, no volume bars are plotted, closing bars reclaim the full plot height, and metadata notes volume unavailability

#### Scenario: Zero volume session
- **WHEN** a session reports real `volume: 0`
- **THEN** it renders as a baseline `0`-height point on the volume series and displays `Vol 0` on hover without colliding with whitespace treatment or causing division-by-zero errors

#### Scenario: Extreme single-session volume spikes
- **WHEN** trading volume includes extreme spikes (`>= 5` positive sessions and `max > 3 * p75`)
- **THEN** typical sessions (`<= 3 * p75`) retain exact linear proportions while spikes above `cap = 3 * p75` are compressed monotonically inside `(cap, 1.25 * cap)`, preserving strict volume rank order (`v1 > v2 => h1 > h2`) and keeping lower-volume sessions clearly distinguishable while always displaying exact unmodified `candle.volume` in tooltips
