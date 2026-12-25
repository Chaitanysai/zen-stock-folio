# Design: V2 dashboard restoration

Baseline: `release/zenfolio-c2` at `d884a58`, clean. "Pre" means `b37a98a~1` (`cdd1f44`).

## Root-cause matrix

| ID | Problem the owner sees | Source of truth | Root cause (evidence) | Correction | Risk | Regression test | Acceptance evidence |
|---|---|---|---|---|---|---|---|
| F-01 | Duplicate HEROMOTORS | Stored `stocks` rows | Add and import append blindly (`src/pages/Index.tsx:445-448`). Every source other than INDmoney becomes `manual` on load (`src/lib/data/parseSnapshot.ts:24`), so re-imports can't replace earlier rows. Loaded tickers and exchanges aren't normalised (`parseSnapshot.ts:14-15`). | Canonical key: exchange + normalised ticker (case, whitespace, `.NS`/`.BO`), with ISIN when present. Import merges by `statementKey`/fingerprint (pre `8ee7c85`). Retain `source`. | High: overstated value | Re-importing the same file adds 0 rows. `heromotoco`, `HEROMOTOCO.NS` and `HEROMOTOCO ` collapse into one key. BSE and NSE stay separate and are flagged. | Unit tests plus a synthetic browser import run twice |
| F-02 | Stale JPL, closed positions active | Buy/sell rows | Active means only `status === "Active"` (`Index.tsx:559`). No buy/sell netting and no `quantity > 0` check (`src/lib/portfolio/valuation.ts:305-333`). | Port netting from pre `src/lib/portfolio/positions.ts` (`1c0735e`, `7388ae7`): active when remaining quantity > 0. Closed lots move to History. | High | Buy 10 + sell 10 drops out of active holdings and totals. Buy 10 + sell 4 leaves 6 active with realised P&L on 4. | Dashboard and Holdings both omit the closed position |
| F-03 | Today's P&L missing | Quote `change` vs previous close (`src/lib/market-data/yahoo.ts:138-149`) | `currentQuote` requires `dataMode === "realtime"` (`src/lib/financialIntegrity.ts:7-14`). Only Upstox produces realtime, and it is disabled in production, so day moves are always empty. Open F&O inflates the partial denominator (`Index.tsx:625`) without ever contributing. | New `dayMoveQuote` gate: realtime or delayed, exchange timestamp inside the current session, not stale, not cached from an earlier session. The tile shows its basis, the as-of time and the count of excluded holdings. F&O is counted only when a valid contract mark exists. | Medium | Delayed in-session counts. Previous-session, untimed, stale and closed-session quotes are excluded with a reason. F&O without a mark is disclosed and doesn't force "partial". | Tile values match a hand calculation on the fixture |
| F-04 | Realised and unrealised don't reconcile | `valuation.ts` | Holdings rows compute P&L inline in native currency from a separate `useLivePrices` call (`src/components/PortfolioTable.tsx:95, 238-249`). Realised P&L uses today's FX (`valuation.ts:350-355`). The win rate uses `calcProfitLoss` (`src/data/sampleData.ts:133`). | One position model feeds Dashboard, Holdings and win rate. One quote fetch shared by context. Realised FX basis labelled "at current USD/INR" until a historical rate is stored. | High | Sum of Holdings rows equals dashboard unrealised. Totals exclude unknown denomination and show the exclusion. | Reconciliation test on a mixed INR/USD fixture |
| F-05 | F&O panel on Dashboard | — | Separate inline block (`Index.tsx:1070-1130`). Trades uses `FnOTable`. | Remove the dashboard block only. | Low | Dashboard has no F&O panel. Trades F&O CRUD unchanged. | Existing `FnOTable.test.tsx` passes |
| F-06 | Per-stock charts gone | `/api/candles` | Pre `HoldingCharts`, `CloseBarCard`, `useCandleHistory` and `lib/charts/closeBars` were deleted in `b37a98a`. The leftover `StockLineChartWidget` (`Index.tsx:1485`) is unused and synthesises prices (`src/lib/trading.ts:39-61`). | Restore daily-close bars plus volume for each active holding, using C2 tokens. Delete the synthetic widget and `buildTrendSeries`. | Medium | Each card's series comes only from that holding's own candles. A missing candle shows an empty state, never a fabricated series. | Screenshots plus a test of chart identity per ticker |
| F-07 | Multicolour chart lost | `--chart-*` tokens | `--chart-1..4` map to primary, profit, warning and loss (`src/index.css:91-94`). | Dedicated categorical tokens `--cat-1..8`, kept provisional per DECISIONS until contrast and colour-vision checks pass. Profit and loss colours stay reserved for sign. | Low | No allocation slice uses a profit or loss token. Adjacent slices meet 3:1. | Contrast report |
| F-08 | Colour picker gone | — | Pre `AccentPicker`, `useAccent` and `lib/theme/accent` were deleted. | Restore it, remapped to the C2 navy/blue/gold system. The default stays C2 blue. | Low | Accent persists across reloads and both themes. | Screenshots |
| F-09 | Theme switching | `src/hooks/useThemeSwitch.ts` | Toggle is desktop-only (`src/components/shell/ApplicationShell.tsx:253`). Reveal takes 740 ms (`src/styles/c2.css:198`). | Toggle in the mobile account menu. Reveal at or under 400 ms. Reduced motion uses an instant swap. | Low | Toggle reachable at 320 px. Reduced motion makes no transform. | Browser check |
| F-10 | Broker file import | — | Pre `src/lib/statementImport.ts` (Groww, Zerodha detection) was deleted. Only a generic template remains. | Restore detection inside the existing `ImportTradesDialog`, labelled "Import statement file". | Medium | Groww trade-level plus scrip-level sheets import with no duplicates. Unknown formats are rejected with the reason. | Fixture tests |
| F-11 | Broker sync entry points | — | `functions/api/brokers/**`, `src/lib/brokers/**` and the Brokers page were deleted. Only the INDmoney card remains. | Restore the backend behind the current auth guard, plus a Brokers destination. Unconfigured brokers report `setup_required`, shown as "Unavailable on this deployment". | Operational | Route tests with 401/403 and invite-gated. Every state renders. Disconnected broker data is hidden (pre `02b32b1`). | Route tests and UI states. No live call. |
| F-12 | Inconsistent spacing and type | `src/index.css` | Spacing tokens (`index.css:34-37`) are never used. 17 literal font sizes, 4 table-header sizes, 86 inline styles in `Index.tsx`, about 64 arbitrary Tailwind sizes, no gold token. | See the visual system below. | Low | Lint-style grep: no new literal font size or padding in touched files. | Screenshot matrix |
| F-13 | Calendar and Brokers missing | Pre `routes.ts` | Both destinations were removed. | Restore both. Calendar keeps the `hist:{INDEX}:{YYYY-MM}` KV keys. | Medium | Calendar shows measured coverage. Gaps are labelled. | Endpoint tests plus browser check |

## Position model (F-01, F-02, F-04)

- **Key:** `market:normalisedTicker`, refined by ISIN when both rows have one. `source` stays on the row, and broker rows are grouped per source so disconnecting a broker hides only its rows.
- **Netting:** FIFO lots per key. Remaining quantity equals buys minus sells. Realised P&L comes from matched lots, and unrealised P&L from the remaining quantity at the current price. A price that isn't valid yields `null`, never zero.
- **Compatibility:** derivative rows, unknown denominations and the currency gates from Phase 6A/7B are untouched. Netting only applies to equity rows.
- **No rewrites:** the stored snapshot is unchanged. The model is derived when reading.

## Visual system (Mintora principles applied to C2)

| Property | Now | Target (from `docs/DESIGN_SYSTEM.md`) |
|---|---|---|
| Card padding | 18/20, 14/16, 11, 14 | `--space-section` 24 desktop, `--space-compact` 16 compact |
| Gaps | 10, 14, 16, 20 | 8 inside a group, 16 between tiles, 24 between sections |
| Card radius | 20, 12, 18 | controls 8, cards 16, hero 20 (concentric) |
| Font sizes | 17 literals | hero 36/44, page 24/32, section 18/24, body/table 14/20, label 12/16 |
| Table headers | 9.5 / 10 / 10.5 / 11 | 12/16 label role |
| Gold | hardcoded in 4 places | `--gold` / `--gold-surface` tokens |
| Depth | borders plus ad-hoc shadows | one strategy: `--shadow-1..3` in light mode, borders in dark mode |

Dashboard composition: a primary column (portfolio value hero, then Today, Unrealised, Invested and Win rate as separate tiles), a centre column (holding charts, allocation) and a context column (market status, alerts, news). Tiles get their own boundaries and their sizes reflect priority, so they aren't all the same. Layout collapses to two columns at 1024 px and one column at 390 px or less.

## Motion

Use the existing tokens and pull the outliers back into the documented ranges (`docs/MOTION_GUIDELINES.md`): theme reveal at most 400 ms, popovers 150–200 ms in and 100–150 ms out, sidebar indicator 250 ms. Animate only `transform` and `opacity`. Reduced motion keeps colour and opacity changes only. Financial values update immediately with no animation (DECISIONS).

## Skills applied

interface-design (primary visual authority), jakubkrehel `better-layout`, `better-typography`, `better-ui` and `better-accessibility` (component engineering; `ibelick/ui-skills` is not installed), transitions.dev and Emil Kowalski for motion. Showcase Motion is not applied, because it targets standalone showcase animations, not product UI.
