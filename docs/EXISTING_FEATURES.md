# Preservation inventory | 74385fa | 19 Dec 2026

Existing capabilities only. Sources under src. Evidence comes from ARCHITECTURE.md, BASELINE_TEST_REPORT.md, both screenshot inventories and targeted code review. A captured view proves rendering only. No new runtime verification in ZF-005.1.

Surface | Existing behavior and entry point | Verification boundary
---|---|---
Session and navigation | App.tsx:19-45 shows loading, public Landing or authenticated Index at /, Login at /login and /signup, fallback NotFound. Index.tsx:59-92,214 has 13 local sections with sidebar, mobile drawer and quick navigation | Existing 39 section visits. No deep-link guarantee
Authentication | pages/Login.tsx:43,145-159,332-333 email sign-in and registration, verification resend, password reset and Google entry. Firebase Auth and owner-scoped Firestore snapshots | Synthetic login, persistence and logout previously exercised. External OAuth and mail delivery unverified
Settings | App.tsx:34 next-themes class, dark default and system support. Index:875-899 identity and sign out, header theme control | Account and both themes captured. No separate full settings screen verified
Dashboard | Index:908-1350 summary, daily and realised P&L, invested value, win rate, breakdown, sectors, positions, watchlist, insights, F&O and selected price view | Sample, dense and empty evidence. Preserve disclosure and selection behavior subject to issue register
Portfolio | Index:1368-1379, PortfolioTable:70-119,223-241 and AddTransactionDialog:387-431. Manual position entry, edit, deletion, selection, import CSV/XLSX, dates and open/closed status. Native INR/USD rows, FX summaries and FIFO history | Prior add and edit persisted. Import, deletion and actual FX feeds unverified
Broker | BrokerSyncCard above holdings for signed-in owner, INDmoney read-only holdings and trade-book sync with link flow | Unlinked state captured only. No real tokens or sync
Trades | Index:1386-1410 Equity strategy table with targets, stop and edit/delete. FnOTable:312-371,522-585,701 futures/options modal, lots, dates, open/closed records and LTP refresh | Empty strategies and populated synthetic futures seen. No strategy add action verified. Live derivatives unavailable
History and Journal | Index:1418-1419 TradeHistory INR view and TradeJournal notes updates | History period filters previously checked. Notes persistence unverified
Charts, Sectors and Performance | Index:1416-1420 PortfolioCharts listing and range, candles, P&L and allocation. SectorDiversification and TradeAnalytics use INR view | Charts rendered with blocked candles. Currency and scope defects tracked
Watchlist and Alerts | Index:1414,1421 watchlist add/edit/delete, entry ranges, indicators and status. PriceAlerts add/delete/dismiss | Display verified. Threshold delivery and mutation coverage unverified
News Feed and AI Insights | Index:1415,1422 StockNewsFeed and AIInsights with analysis, suggestions and chat. AIInsights:313,398,415 | Disabled upstreams. Error and empty screens only, no generated advice or live articles verified
Export | Index:1423-1424 native rows to ExportPortfolio:27-63 CSV and XLSX downloads | Screen captured. Download contents unverified
State handling | Session loading, empty holdings and setups, partial FX notes, no exposure, unavailable marks and candle loading/error | Preserve distinctions. Never treat the local emulator banner or provider denial as production content

V2 uses Auth 9099, Firestore 8188 and Vite 5197 via restricted bridge 8789. Local health probes are allowed. Upstream quotes, candles, FX, broker, AI and news are unavailable. No operational scripts, cloud migration, live trade execution or other new capabilities are implied.
