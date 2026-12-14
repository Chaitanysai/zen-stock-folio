## Context
The isolated base 77637f4 contains 14 dashboard section IDs in src/lib/navigation/routes.ts. App.tsx registers /dashboard and /dashboard/:section. Index.tsx reads the section from the URL. Dashboard Shell already binds Cmd/Ctrl+K and opens SymbolSearch. PortfolioCharts already uses the selected listing and lightweight-charts. The standalone plan file is absent in this checkout. The approved Phase 3 brief and existing OpenSpec requirements govern this work.

## Goals / Non-Goals
Extend the established visual system without touching the public hero or recomposing Overview. Keep all routes, section IDs, data sources and workflows. Exclude Phase 4.

## Decisions
- Keep /dashboard unchanged. Use the existing route helper and Navigate replace for /portfolio → /dashboard/portfolio, /trades → /dashboard/trades, /watchlist → /dashboard/watchlist, /journal → /dashboard/journal, /markets → /dashboard/charts and /ai → /dashboard/insights. Preserve query and hash. Keep History and News Feed separate.
- Use Charts for Markets because it already has the candlestick, listing selection and market session state. Pair the plot with existing holdings information. Reuse supported index presentation only where existing integrations permit. Keep data gaps explicit.
- Reuse portfolio tables, filters, financial tones, empty states and dialogs. Keep equity and F&O tabs, note editing and AssistZF distinct from AI Insights. Scope presentation to relevant sections. Use narrow stacked layouts and contained table scrolling.
- Keep the existing global shortcut and symbol integration. Check typing, arrow navigation, Enter, Escape, focus return and dialog sizing. Restrict animation to interaction feedback and respect reduced motion.

## Risks / Trade-offs
Redirects display the canonical URL after entry. Check refresh, Back, Forward and active navigation. Browser QA uses the isolated empty account and separate screenshots. Use existing populated component tests for values unavailable offline. Report unsupported live states and defer any work requiring business logic.
