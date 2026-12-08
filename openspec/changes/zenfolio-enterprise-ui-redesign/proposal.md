# Proposal

## Why

ZenFolio currently blends three incompatible UI layers—an Obsidian custom-CSS dashboard shell with decorative radial glows, italic serif display titles, odometer digit animations, and duplicate floating pill navbars; legacy Tailwind `glass-card` utility screens; and inline CSS inside F&O—creating cluttered navigation across 14 views, inconsistent financial tables and dialogs, emoji status icons, and poor mobile ergonomics. Redesigning the frontend into one restrained, high-density enterprise investment terminal creates a trustworthy daily workspace while leaving backend APIs, calculations, Firestore security rules, and the Gemini-first AssistZF runtime untouched.

## What Changes

- Establish a unified, token-driven enterprise fintech design system (surfaces, crisp borders, restrained slate/emerald/crimson/amber financial semantics, tabular numeral typography, control radii, accessible focus/hover/active states, touch ergonomics, and strict reduced-motion compliance) while removing ambient radial glows, card-hover lifts, odometer animations, and emoji icons across UI chrome.
- Replace the split icon-only rail + duplicate header pill bar with a collapsible, labeled enterprise sidebar and a compact sticky workspace header showing section context, market session status, quote freshness, global search, alerts, theme controls, and a header-integrated AssistZF trigger.
- Redesign the Portfolio Overview to surface total valuation, separated daily vs. overall returns, FX/unpriced disclosures, asset allocation, and actionable summary views above the fold without competing visual ornament.
- Standardize tabular density, column alignment, multi-cue gain/loss formatting (icon/prefix + semantic label + color), sorting/filtering, dialogs, empty/error/loading states, and true mobile responsive layouts across Portfolio Holdings, Trades, F&O, Watchlist, History, Journal, Sector Allocation, Analytics, News, Alerts, Broker Connections, Export, Settings, and Authentication screens.
- Align Charts, Market Pulse, Health Panel, AI Insights, and AssistZF under the same visual grammar while keeping AI strictly secondary to core financial workflows and preserving all seven read-only AssistZF tools and safety fences.
- Explicitly separate non-UI pre-existing defects (backend/FX currency math, `/api/quotes` GET SPA fallback, unprobed `INDSTOCKS_BASE_URL`, legacy ESLint backlog, and AssistZF Gemini live verification/multi-tool turn batching) as out-of-scope unless a read-only UI disclosure/presentation fix is required without altering calculation or API contracts.

## Capabilities

### New Capabilities
- `design-system`: Enterprise fintech tokens, light/dark themes, typography and tabular numerals, elevation/surface hierarchy, state transitions, zero-emoji iconography, reduced-motion, and mobile-native touch rules.
- `app-shell`: Unified collapsible labeled sidebar + sticky workspace header, breadcrumbs/titles, market session and freshness indicators, global search, notification popover, theme/account menus, mobile navigation drawer, and error/not-found/loading skeleton shells.
- `portfolio-overview`: Overview executive hierarchy distinguishing daily P&L from cumulative unrealised/realised returns, currency/FX/unpriced caveats, sector breakdown, compact holdings/watchlist/F&O summaries, and Market Pulse integration.
- `holdings-and-trading`: Unified enterprise data tables, mobile card layouts, sort/filter/pagination bars, and Radix transaction/import/edit/delete forms across Portfolio Holdings, Equity Trade Strategies, F&O Positions, Trade History, Trade Journal, Sector Allocation, and Trade Analytics.
- `charts-and-market-data`: Unified chart panels, controls, tooltips, provenance stamps, empty/retry states, market/currency badges, and chart-symbol UI selection across Overview, Holdings mini-charts, and Charts views.
- `watchlist-and-alerts`: High-scan Watchlist planning table/cards, Price Alerts management and trigger popovers, and Holdings News feed with iconographic non-emoji statuses and defensive long-string/empty-state handling.
- `brokers-and-integrations`: Restrained status-first Broker connection tiles and management cards, INDmoney read-only sync preview/apply flows, deliberate disconnect/credential safety friction, and aligned Health integration diagnostics.
- `ai-and-assistant`: Contextual, secondary productivity posture for AssistZF drawer/cards/thread/composer and AI Insights view while preserving all seven read-only tools, prompt fencing, and backend provider chains unchanged.
- `auth-settings-export`: Unified enterprise polish for Login/Sign-up/Reset flows, AuthModal, Display Name/Help/Data & Integrations dialogs, Portfolio CSV/XLSX export controls, and public Landing alignment without changing auth/backend logic.

### Modified Capabilities
- None (no pre-existing specs exist in `openspec/specs/`).

## Impact

- **Affected Frontend Modules**: `index.html`, `src/index.css`, `src/styles/*`, `src/pages/{Index,Login,Landing,NotFound}.tsx`, `src/components/dashboard/*`, `src/components/assistant/*`, `src/components/ui/*`, and feature components (`PortfolioTable`, `FnOTable`, `WatchlistTable`, `TradeStrategyTable`, `TradeHistory`, `TradeJournal`, `TradeAnalytics`, `SectorDiversification`, `RiskAnalysis`, `PriceAlerts`, `StockNewsFeed`, `PortfolioCharts`, `MarketCandlestick`, `MarketIndexStrip`, `Brokers`, `BrokerSyncCard`, `HealthPanel`, `AIInsights`, `ExportPortfolio`, `AuthModal`, dialog components). UI tests under `src/**/*.test.tsx(x)` will be updated/expanded where component structure or worst-case/responsive behavior is verified.
- **Explicitly Preserved / Untouched**: `functions/**` (including Gemini/OpenAI/Groq `functions/api/assistant/_lib/provider.ts` and tool registry), `firestore.rules`, `wrangler.toml`, `.env*`, Firebase Auth/Firestore adapters, valuation/FIFO/broker calculation libraries (`src/lib/portfolio/*`, `src/lib/broker/*`, `src/lib/brokers/*`, `src/lib/market-data/*`), and existing unrelated worktrees (`app/`, `assistzf-gemini-provider/`, etc.).
- **Dependencies**: No new UI frameworks or animation libraries will be added; all redesign work reuses existing React 18, Tailwind CSS, Radix UI, Lucide React, Recharts, and `lightweight-charts`.
- **Governance Documentation**: `DESIGN.md` at the redesign worktree root will only be created/updated during implementation (`apply`), per `learn-taste`, after OpenSpec approval.
