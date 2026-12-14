## Context

The UI worktree is on feat/zenfolio-premium-ui at 77637f4 with uncommitted Phase 1–3 work. The foundation spec remains under changes/sovereign-ledger-foundation. The presentation, correction and screens changes are archived. The Phase 3 gallery includes seven routes plus positions, F&O and search. It is an empty-account reference, with limited evidence of editing, asynchronous or populated states.

## Goals / Non-Goals

Make important numbers, validation and available actions easy to scan in both themes. Keep the homepage, Overview composition, route mappings, selection, business logic and existing keyboard contracts intact. No new workflows or Phase 5 work.

## Decisions

1. Use the existing Alabaster Paper and Obsidian Terminal tokens. Reserve gold and navy for emphasis and use semantic tones with text for feedback. Group related labels and tabular values, separate destructive actions and avoid decorative nested panels.
2. Scope styles to feature roots and explicit portal classes. Radix dialogs and popovers can render outside the dashboard container. Reuse existing dialog, alert-dialog, select, date-field and button primitives. Keep the close control and actions reachable with bounded vertical scrolling, stacked mobile fields and local scrolling for wide previews. Preserve focus restoration and tab order.
3. Work from the existing component owners below. Apply changes only to observed presentation gaps. Preserve all field names, validation rules, callbacks and data sources.

| Area | Existing components and review focus |
| --- | --- |
| Equity and derivatives | AddTransactionDialog, EditTransactionDialog, TradeStrategyTable, FnOTable and dashboard/PositionTable. Separate price, quantity, dates, strategy, review and destructive actions where present. |
| Files | ImportTradesDialog upload, template, broker statement review, mapping, warnings and confirmation. ExportPortfolio CSV/XLSX choices and empty state. Keep parser and downloads intact. |
| Tracking | WatchlistTable existing search, add, edit and delete. TradeJournal notes attached to an existing trade, including first note and edits. No standalone journal or new lookup. |
| Connections | dashboard/Brokers, BrokerTile, BrokerFormDialog and BrokerSyncCard. Make connection status, form guidance, preview and unlink consequences legible. Use isolated states only. |
| Notifications | PriceAlerts creation, active and triggered rows, dashboard/Shell notification menu and existing actions. Retain in-app evaluation disclosure. |
| Market information | StockNewsFeed filters, source metadata and unavailable states. Check MarketIndexStrip and PortfolioCharts controls and status without recomposing the charts. |
| Assistance | AIInsights quick prompts, pending, error and long replies. SymbolSearch idle, pending, active option, empty and failure states. Keep Cmd/Ctrl+K, selection and AssistZF behavior. |

4. Use existing durations and easing for hover, focus, press, dialog, popover and result feedback. Suppress decorative movement for reduced motion. Preserve status text independently of transitions.

## Risks / Trade-offs

Shared control changes can leak into approved screens. Prefer scoped variants and compare prior baseline routes. Long identifiers and currency values can shift actions offscreen. Test realistic lengths and preserve precision. Live connections and service failures are unsafe or unreliable to reproduce during local QA. Use deterministic browser-only fixtures, blocked external writes and no credentials. Record inaccessible states separately.

## Verification and rollback

Capture matching baseline states before presentation edits using scripts/e2e/ledger.mjs in new Phase 4 output directories. Keep earlier evidence untouched. Review paired screenshots and repeat keyboard, motion, overflow and contrast checks. Report pre-existing issues separately. Keep edits incremental and unstaged so individual Phase 4 hunks can be revised without replacing prior work.
