# Historical feature-parity inventory

Comparison of the earlier application at `b37a98a~1` (`cdd1f44`) with the current C2 release at `d884a58`. Every deletion listed below happened in the release commit `b37a98a`, which replaced the whole application tree with the independently accepted C2 build (`docs/HANDOFF.md`, Phase 8A). That commit gives no reason for individual removals. "Reason for removal" therefore means **dropped by the tree replacement** unless a later commit says otherwise.

Each row gives the proposed location in the 15-destination layout the owner approved on 23 Dec 2026. That layout is the current 13 destinations plus Brokers and Market Calendar.

Column key:
- **Safe** means restoration is safe and supported in this environment.
- ✅ yes
- ⚠ yes, with the condition given in the row
- ✖ not recommended

## A. Dashboard and portfolio views

| # | Feature | Earlier implementation · commits | Now | Dependencies | Safe | Location | Tests and acceptance |
|---|---|---|---|---|---|---|---|
| H-01 | Position netting, active vs complete history | `lib/portfolio/positions.ts` · `1c0735e` → `7388ae7` | Absent. Each stored row stands alone. | FIFO lots, FX, quote gates | ⚠ owner-authorized. Reconcile with Phase 6A/7B currency and unknown-denomination rules. | Shared model behind Dashboard, Holdings and History | Buy + full sell gives no active row. Partial sell leaves the remainder. Dashboard equals the sum of Holdings rows. |
| H-02 | Summary tiles: value with FX caption, Today's P&L with top gainer and top loser, invested, unrealised | `dashboard/Summary.tsx`, `lib/dashboard/overview.ts` · `37d24cc` → `fb085ff` | Partial. `DashboardStats`, no gainer or loser. | H-01, quotes, FX | ✅ | Dashboard, each metric in its own tile | Gainer and loser come only from eligible quotes. No quote means not ranked. |
| H-03 | Asset-mix inset (Equity / F&O / Watchlist links) | `Summary.tsx` · `fb085ff` | Absent | H-01 | ✅ | Dashboard hero tile | Link targets resolve. Shares add up to the total. |
| H-04 | Active holdings day-move list | `overview.ts` `dailyMovers` · `b7e0daf` | Absent | quotes (delayed basis per owner decision 1) | ✅ | Dashboard context column | Each row shows the as-of time. Stale rows are excluded and the count is shown. |
| H-05 | Per-holding daily-close bar charts with volume | `HoldingCharts`, `CloseBarCard`, `useCandleHistory`, `lib/charts/closeBars` · `7a39416` → `6b4b834` | Absent. The leftover `StockLineChartWidget` fabricates prices. | `/api/candles` (present) | ✅ | Dashboard, one card per active holding, 8 shown plus "Show all" | Each card plots only its own ticker's candles. Gaps show as empty, never interpolated. |
| H-06 | P&L chart set: Realised (Monthly/Yearly), Unrealised by holding, Combined, Profit vs loss, Broker breakdown | `dashboard/PortfolioDashboard.tsx`, `PnlChart`, `UnrealisedChart` · `1c0735e` → `d6c70c6` | Partial. Charts tab has candlestick, P&L per stock and allocation only. | H-01, H-16 for broker breakdown | ✅ | Charts | Monthly sums equal History realised. Broker breakdown sums to the total. |
| H-07 | Complete-history table: 10 status filters, broker filter, date range, sortable headers with `aria-sort`, 10-row pages, expandable lots with per-lot edit, filtered CSV, typed-phrase reset | `dashboard/PositionTable.tsx` (792 lines), `ui/date-field.tsx` · `1c0735e` → `d6c70c6` | Partial. Search, status filter, 3 sorts, bulk delete. | H-01 | ✅ | Holdings ("All positions" view) | Each filter has a fixture case. CSV matches the filtered rows. Reset requires the exact phrase. |
| H-08 | Holdings quick filter (All / In gain / In loss) and sortable value columns | `dashboard/Holdings.tsx` | Absent | H-01 | ✅ | Holdings | Sort is stable and keyboard operable. |
| H-09 | Sector meter with ≥40% concentration warning | `lib/portfolio/sectorMeter.ts` · `7a39416` | Replaced by a pie | categorical tokens | ✅ | Sector (beside the pie) and a Dashboard tile | Warning appears at 40.0%, not at 39.9%. |
| H-10 | Manual refresh control that spins only while a request is in flight | `RefreshControl.tsx` · `a86abf6` → `8942f24` | Partial. The shell refresh button has no in-flight state. | quotes hook | ✅ | Shell header | Spins only during a request. A failure is announced. |

Not found: **no sector or market heatmap ever existed.** `heatScale` was used only by Market Calendar. A sector heatmap would be new work, not restoration, so it is left out unless the owner asks for it.

## B. Market data

| # | Feature | Earlier · commits | Now | Dependencies | Safe | Location | Tests and acceptance |
|---|---|---|---|---|---|---|---|
| H-11 | Market Calendar heat map (index monthly returns, session detail, mobile sheet) | `components/market-calendar/**`, `lib/market/calendar*`, `heatScale`, `monthGrid`, `tradingCalendar`, `useIndexHistory`; `functions/api/index-history.ts` and `_lib/{indexHistory,historySchema,kvHistoryCache,indexRegistry}` · `9cb8d77`, `cdd1f44` | Absent | Yahoo history (owner-accepted residual risk), `PRICE_CACHE` KV `hist:{INDEX}:{YYYY-MM}` | ⚠ production Functions route. Key shape kept exactly. Needs the H-23 header fix. | Market Calendar destination | Endpoint and range tests ported. Coverage shown as measured first and last date. Missing sessions labelled, not filled. |
| H-12 | Multi-exchange status (NSE, NYSE, NASDAQ, DST-aware) | `MarketStatusIndicator`, `lib/market/exchangeStatus.ts` · `3d45458` | Partial. NSE only. | checked-in holiday calendars | ✅ | Shell header | DST changeover and holiday fixtures. Fails closed when the calendar year is missing. |
| H-13 | Chart theme bridge for lightweight-charts | `hooks/useChartTheme.ts` · `37d24cc` → `6b4b834` | Absent | chart library | ✅ | Shared by H-05 and the candlestick | Colours update on theme switch without remounting. |

## C. Brokers and import

| # | Feature | Earlier · commits | Now | Dependencies | Safe | Location | Tests and acceptance |
|---|---|---|---|---|---|---|---|
| H-14 | Broker statement import (Groww trade-level and scrip-level, Zerodha P&L), ISIN to symbol | `lib/statementImport.ts`, `portfolio/brokerImport.ts`, `importTrades.ts`, `market-data/nseIsinMap.json` · `becc8c9` → `7388ae7` | Partial. Generic template only. | `xlsx` (present), ISIN map. Regenerate it from the NSE master because the stored copy is dated. | ✅ | Holdings → Import statement | Same file imported twice adds 0 rows. Trade-level and scrip-level together give no duplicate. Unknown format rejected with a reason. |
| H-15 | Safe re-import by statement key and fingerprint | `planBrokerImport` · `8ee7c85` | Absent. Appends blindly. | H-14 | ⚠ owner-authorized | Import flow | Re-import replaces only rows from the same source. |
| H-16 | Live broker sync: Zerodha, Groww, Upstox, 9-state connection model | `functions/api/brokers/**` (36 files), `src/lib/brokers/**`, `Brokers.tsx`, `BrokerTile`, `BrokerFormDialog`, `useBrokerConnections` · `0c56bd9`, `0379232`, `3d45458` | Absent. INDmoney card only. | `BROKER_STORE` KV (still declared), `BROKER_CREDENTIALS_KEYS`, `BROKER_CREDENTIALS_ACTIVE_KEY_VERSION`, `BROKER_PUBLIC_ORIGIN`, per-broker `BROKER_*_ENABLED`; the owner's registered broker apps | ⚠ owner-authorized. Must be moved to the invitation-only auth from `448cce8` and the restored headers (H-23). Not verifiable live without sandbox credentials. | Brokers destination. INDmoney card moves there from Holdings. | Port the 640-line route test file. 401, 403 and invite-gated. Each state renders. Unset secrets give "Unavailable on this deployment". |
| H-17 | Hide a disconnected broker's data | `lib/brokers/visibility.ts` · `02b32b1` | Absent | H-16 | ✅ | Dashboard and Holdings | A disconnected broker's rows are excluded from totals, with a notice. |

## D. Trading, history and reports

| # | Feature | Earlier | Now | Safe | Location | Tests and acceptance |
|---|---|---|---|---|---|---|
| H-18 | "Find a trade by ticker" search | `ScreenFilter.tsx` in `TradeStrategyTable` | Absent. Rest of the strategy table kept. | ✅ | Trades | Live result count announced. |
| H-19 | History: holding days and a "no cost basis" marker | `TradeHistory.tsx` (171 lines, now 121) | Not confirmed which parts are missing. | ✅ after a line-by-line diff | History | Holding days equal exit minus entry in trading days. |
| H-20 | Trade analytics, risk analysis, export (CSV/XLSX), watchlist, alerts | same files | Kept. Restyled, no sub-feature loss found. "Position size" became a risk weight in Phase 7. | — | unchanged | Existing suites |

## E. Assistant

| # | Feature | Earlier · commits | Now | Dependencies | Safe | Location | Tests and acceptance |
|---|---|---|---|---|---|---|---|
| H-21 | Conversational assistant with tools: summary, holdings, holding detail, symbol search, price, market status, navigate to section. Floating panel, saved thread, structured cards. | `functions/api/assistant/**`, `components/assistant/**`, `lib/assistant/**` · `d3c5540` → `9cb8d77` | Partial. `AIInsights` chat and analysis, with no tools or saved thread. | Server-side Firestore reads, quotes, Groq only (`5e8c902` removed OpenAI and OpenRouter) | ⚠ the provider layer must be cut down to Groq. Behind invitation-only access. Read-only. | Floating panel available on every destination. AI Insights keeps analysis. | Port the assistant tests. Tool output is marked untrusted. Navigation tool works with H-22. |
| H-22 | Bookmarkable section URLs with working Back/Forward | `lib/navigation/routes.ts`, `RouteTransition` · `656be4f` | Partial. `?section=` query, which C2 deliberately preserved (ZF-007B). | — | ✅ keep the current query scheme and redirect the old `/dashboard/:section` links to it | Router | Old links resolve. Back returns to the previous section. |

## F. Platform

| # | Feature | Earlier | Now | Safe | Location | Tests and acceptance |
|---|---|---|---|---|---|---|
| H-23 | Security headers on `/api/*` responses | `functions/_middleware.ts`, `_lib/securityHeaders.ts` | **Absent.** `public/_headers` covers static assets only. | ✅ required before H-11, H-16 and H-21 | Functions | A route test asserts the headers on every `/api` response. |
| H-24 | Accent picker (6 presets) | `AccentPicker`, `useAccent`, `lib/theme/accent` · `7a39416` → `43485de` | Absent | ✅ remapped to C2 tokens | Account menu and mobile sheet | Persists across reloads and both themes. Contrast holds for each preset. |
| H-25 | Theme reveal on mobile | `useThemeReveal`, Shell mobile menu · `a07428b` | Partial. Toggle is desktop only. | ✅ | Account menu | Reachable at 320 px. |

## Not recommended for restoration

| # | Feature | Reason |
|---|---|---|
| H-26 | Festival animations (Diwali, Christmas; `components/events/**`, 1,422-line canvas scene) | Decorative. Its last change (`bc9ccb3`) removed the pause control, which fails WCAG 2.2.2. Conflicts with the C2 restraint rules. Restorable later as a separate change with a pause control. |
| H-27 | three.js landing hero, preloader and scroll story | `three` was removed. It adds bundle weight and replaces the accepted C2 landing page. |
| H-28 | Tilt cards, animated count-up numbers | DECISIONS: financial values update immediately with no animation. |
