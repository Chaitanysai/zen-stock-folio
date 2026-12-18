# Design — Dashboard Close Chart Initialization Fix & Separate Volume Histogram

## 1. Root Cause Analysis (Problem A)
In `src/components/dashboard/CloseBarCard.tsx` (commit `fb085ff`), chart rendering was split into two effects:
- **Effect 1** (`[visible, status]`, lines 91–150) creates the `lightweight-charts` canvas and series only when `visible && status === "ready"`.
- **Effect 2** (`[status, envelope, colors]`, lines 153–175) applies options, populates `series.setData(...)`, calls `fitContent()`, and updates hover lookup state.

This leaves three concrete defects:
1. **Race / missed transition:** `useCandleHistory` fetches on mount regardless of `visible`, and resolves synchronously from its module `cache` on tab-switch remounts. Whenever `status` reaches `"ready"` before `IntersectionObserver` sets `visible = true`, Effect 2 exits early while `chartRef.current === null`. Once `visible` later becomes `true`, Effect 1 creates an empty chart and Effect 2 never re-runs (its deps omit `visible`), producing permanently blank canvases below rendered headers and footers.
2. **Scroll-gated initial fold mismatch:** Because all cards used `IntersectionObserver` (`rootMargin: "160px"`), off-fold Overview cards in `HoldingCharts` (`VISIBLE = 8`, positioned below Portfolio/Holdings) stayed on `.zf-closecard-skel` even while header price and `Daily close · 60 sessions` footer already displayed loaded data (`ledger-qa.local/refine-after/overview-768-dark-blue.png`).
3. **Teardown churn & unguarded resize:** Effect 1 included `status` in its dependency array and called `chart.remove()` in cleanup, destroying and recreating the chart across timeframe changes (`status: "ready" -> "loading" -> "ready"`). In addition, `ResizeObserver` did not ignore `width <= 0` or re-call `fitContent()` after layout stabilization.

## 2. Chart Lifecycle & State Fix (`CloseBarCard.tsx`, `HoldingCharts.tsx`, `useCandleHistory.ts`)
- **Eager Overview cards, lazy overflow cards:** Add `lazy?: boolean` (default `false`) to `CloseBarCardProps`. `HoldingCharts` renders the initial `VISIBLE = 8` Overview cards eagerly (`lazy={false}`) so fresh visits, refreshes, and tab switches populate all 8 charts without scroll gating, and passes `lazy={index >= VISIBLE}` when expanded (`"Show all N charts"`) so large portfolios retain IO gating without the missing-paint race. When `lazy` is `true` and `!visible`, hide loaded header price/meta so a skeleton box never sits beneath a loaded header/footer.
- **Decoupled effects:**
  - **Effect 1 (`[visible, status, candles.length]` + `[visible]` cleanup):** When `visible && host && status === "ready" && candles.length > 0 && !chartRef.current`, create the chart (`height: 144`), primary closing-price `HistogramSeries` (on `"right"` price scale), secondary volume `HistogramSeries` (on overlay `"volume"` price scale), hover tooltip element, crosshair listener, and `ResizeObserver`. Cleanup runs strictly inside a dedicated `[visible]` effect (`!visible` or unmount), never when `status` toggles `"loading"` during range switches, and avoids creating dead canvases for loading/empty/error cards.
  - **Effect 2 (`[visible, status, envelope, colors]`):** When `!visible || !chart || !closeSeries || !volumeSeries`, return. Always apply theme options cleanly; when `status !== "ready" || !envelope || candles.length === 0`, clear both series (`setData([])`), clear tooltip lookup map, and hide the tooltip so stale data never bleeds behind loading/empty/error states. Otherwise update `"right"` / `"volume"` price scale margins, set close bars & volume bars, update hover lookup map with raw closes and unmodified `rawByTime` volumes, and call `chart.timeScale().fitContent()`.
- **ResizeObserver & Tooltip Clamping:** Track `lastWidth`; ignore `host.clientWidth <= 0` or unchanged widths; apply `{ width }` and invoke `chart.timeScale().fitContent()` when `hasBarsRef.current` is true. Measure `tip.offsetWidth` after writing tooltip text to avoid horizontal clipping on narrow cards.
- **Hook hygiene (`useCandleHistory.ts`):** Initialize `useState` synchronously from `cache.get(key)` when present to eliminate tab-switch loading flicker; reset to `"idle"` when `symbol` becomes `null`; bail out cleanly inside queued `withSlot` tasks if `controller.signal.aborted` fired while waiting for a concurrency slot.
- **Distinct Loading / Empty / Error UI (`CloseBarCard.tsx`, `dashboard.css`):**
  - Bump `.zf-closecard-canvas` height from `132px` to `144px` to accommodate dual bands cleanly while preserving card grid layout and all existing responsive breakpoints.
  - Hide `.zf-closecard-plot` (`visibility: hidden` via `data-ready="false"`) whenever `!(visible && status === "ready" && candles.length > 0)`.
  - Distinct `.zf-closecard-empty` presentation (dashed inset frame + `"No daily closes for this range."`) and suppress `"0 sessions"` meta noise when `candles.length === 0`.
  - Keep `.zf-closecard-error` (tinted alert frame, `role="alert"`, `"Chart unavailable"`, `"Retry"` button).

## 3. Separate Volume Histogram Architecture (Option 2 — `closeBars.ts`, `useChartTheme.ts`)
- **Primary series (unchanged price semantics):** `buildCloseBars(candles)` and `closeBarBase(candles)` continue plotting daily closing prices (`candle.close`, baseline `98%` of minimum close, solid green `colors.up` / red `colors.down`).
- **Secondary series (`priceScaleId: "volume"`):**
  - `chart.priceScale("right").applyOptions({ borderVisible: false, scaleMargins: hasVolumeBars ? { top: 0.11, bottom: 0.28 } : { top: 0.11, bottom: 0.02 } })`.
  - `chart.priceScale("volume").applyOptions({ borderVisible: false, scaleMargins: { top: 0.75, bottom: 0 } })`.
  - Volume bars use the session's `up` price-direction flag colored with `chartColorWithAlpha(bar.up ? colors.up : colors.down, 0.38)` so closing prices remain crisp foreground signal and volume remains a distinct background/lower-band rhythm.
- **Volume scaling & safety (`buildVolumeBars(candles)` in `src/lib/charts/closeBars.ts`):**
  - Input validation: only finite `volume >= 0` is treated as valid; `null`, `undefined`, `NaN`, `Infinity`, or `< 0` are marked missing (`null`). Never invent `0` or mean/fallback volume.
  - Return metadata: `{ bars, rawByTime, hasAnyValidVolume, hasPositiveVolume, hasMissingVolume, outlierCap }`.
  - Missing points (`raw === null`) are emitted as `{ time }` `WhitespaceData` points when plotting a series with positive volume, keeping chronological spacing intact without drawing fake bars. If `!hasPositiveVolume`, pass `[]` to `volumeSeries.setData([])` (if `!hasAnyValidVolume`, append `Volume unavailable` to `.zf-closecard-meta`; if all valid volumes are `0`, render empty volume area without false `"unavailable"` copy).
  - Zero volume (`0`) is mapped to `{ time, value: 0, color }`.
  - Positive volumes (`sorted = ascending finite positive values`):
    - Compute 75th-percentile anchor `p75 = sorted[Math.floor((sorted.length - 1) * 0.75)]` and `maxVol = sorted[sorted.length - 1]`.
    - When `sorted.length < 5` or `maxVol <= p75 * 3` (typical distribution): `value = rawVolume` (unmodified linear scale).
    - When `sorted.length >= 5` and `maxVol > p75 * 3` (extreme outlier present): let `cap = p75 * 3`; values `<= cap` remain strictly linear (`value = rawVolume`), and outliers `> cap` map strictly monotonically via `value = cap * (1 + 0.25 * (1 - cap / rawVolume))`, asymptotically approaching `1.25 * cap`.
  - `formatVolume(volume: number | null)`: returns `"—"` when `null`/non-finite/`< 0`, `"0"` for `0`, or compact count (`12.5K`, `1.28M`, `2.50B`) without currency symbols. Tooltip & screen-reader summary always display actual unmodified `rawVolume` (`rawByTime.get(candle.time)`).

### Rationale for `3 × p75` Threshold Selection (Reconciled from Initial `4 × p90` Proposal)
1. **Resilience to short windows and clustered event spikes:** On a `1M` card (~22 sessions) or partial-month range (~7–15 sessions) where 2–3 sessions carry institutional block or earnings volume (10%–25% of observations), the 90th percentile (`p90`) falls directly on the second/third highest spike rather than regular sessions. Raising `max > 4 × p90` fails to trigger in those cases, squashing normal bars below sub-pixel height (`< 0.5px`).
2. **Stability of `p75` + headroom:** The 75th percentile (`p75`) tolerates up to 25% outlier sessions while anchoring `cap = 3 × p75` well above ordinary daily turnover (`~1×–3×` active swings remain 100% linear with `outlierCap = null`).
3. **Strict mathematical properties verified:**
   - **Order preservation:** For `0 < v1 < v2 <= cap`, linear identity gives `h1 < h2`; for `cap < v1 < v2`, `d/dv [1 - cap/v] = cap / v^2 > 0`, so `cap < h1 < h2 < 1.25 × cap` holds strictly for arbitrary finite spikes.
   - **Low-bar readability:** Even if a single session reaches `10^9`, any typical lower-volume bar `v_low >= 0.15 × p75` remains at `>= 4%` of the volume band (`>= 1.5px` inside the ~36px strip) instead of vanishing to `0px`.
   - **Honest inspection:** `rawByTime` preserves unmodified `candle.volume`, so hover tooltips always report the real share count.

## 4. Verification Boundary (Mocked Browser QA vs. Live Integration)
- Unit/component verification covers pure volume math, hook cache lifecycle, `IntersectionObserver` ordering races, range reuse, zero-width resize, and raw-volume tooltip formatting.
- Playwright browser verification (`ledger-qa.local/close-charts-qa.mjs`) exercises compiled components at `1440×960`, `768×1024`, and `390×844` (including `"Show all N charts"` expansion, lazy scrolling, tab return, reload, range switches, delayed/empty/error states, and mixed/zero/null/extreme volumes) against deterministic mocked `/api/*` fixtures; live production Yahoo/Upstox provider behavior requires online network + authenticated Cloudflare session outside this harness.
