# Design

## Context

See [proposal.md](./proposal.md) for motivation. Structurally, ZenFolio spans three visual layers:
1. **Obsidian Shell + Overview**: Token-driven custom CSS (`src/styles/dashboard.css`, `src/index.css`) featuring radial `--atmosphere` dot-grids, `DayGlow` mood gradients, `Instrument Serif` large headings, rolling `OdometerInr` numbers, pill-shaped `999px` floating navigation (`Shell.tsx`), and hover-lift cards.
2. **Feature Sub-Screens**: Legacy Tailwind `.glass-card` markup (`PortfolioTable`, `TradeAnalytics`, `TradeHistory`, `TradeJournal`, `RiskAnalysis`, `PriceAlerts`, `StockNewsFeed`, `AIInsights`) mixed with bespoke inline CSS (`FnOTable.tsx` `<style>{CSS}</style>`).
3. **Hard Constraints**: All backend handlers (`functions/**`), Firestore rules, Auth/Firestore storage adapters, valuation/FIFO/FX/broker calculation engines (`src/lib/portfolio/*`, `src/lib/brokers/*`, `src/lib/broker/*`, `src/lib/market-data/*`), and the Gemini-primary AssistZF runtime + 7 read-only tools + safety fences must remain untouched. No new UI frameworks or animation packages may be installed.

## Goals / Non-Goals

**Goals:**
- Consolidate the entire application onto a single, restrained enterprise fintech token layer (`src/index.css`) and cohesive modular stylesheets/components.
- Replace dual redundant navigation (icon-only rail + centered pill nav) with one collapsible, labeled enterprise sidebar and a compact sticky workspace top bar.
- Maximize financial scan speed, alignment (`tabular-nums`), and data-to-chrome ratio across Overview and all 14 views in both light and dark modes.
- Enforce zero-emoji iconography across UI controls, strict non-color-only gain/loss semantics, and real mobile usability at `390px` and `768px`.
- Embed engineering craft (`emil-design-eng`), worst-case resilience (`break-ui`), mobile platform hygiene (`mobile-native`), optional isolated direction validation (`prototype` only if helpful for complex surfaces without touching production code), and durable rules capture (`learn-taste` into `DESIGN.md` during implementation).

**Non-Goals (Explicitly Out-of-Scope Pre-Existing Defects):**
- Changing portfolio calculation math (`valuation.ts`, `fifo.ts`, `positions.ts`, `overview.ts`), snapshot schema (`snapshotTypes.ts`), or Firestore rules (`firestore.rules`).
- Fixing `/api/quotes` GET (and other method-only Pages Functions) SPA fallback behavior in `functions/`.
- Modifying `functions/api/assistant/_lib/provider.ts` (including `gemini-3.5-flash-lite` model choice, `toGeminiContents` multi-tool batching, or making live Gemini/OpenAI requests).
- Running live `INDSTOCKS_BASE_URL` broker probes or altering Cloudflare KV/secret configuration (`wrangler.toml`, `.env*`).
- Refactoring untouched `api/*.ts` legacy files for unrelated ESLint backlog items. (Note: UI components touched during redesign must pass ESLint cleanly; chart/UI currency labels and chart symbol market display bugs such as hardcoded `₹` in `Holdings.tsx` or static `"Powered by Groq"` text in `AIInsights.tsx` receive presentation-only fixes without changing underlying API contracts.)

## Decisions

### 1. Enterprise Terminal Visual System (`src/index.css` + Shared Primitives)
- **Palette & Surfaces**: Shift from atmospheric frosted glass + large glowing radial backdrops to crisp matte enterprise surfaces:
  - *Dark theme*: obsidian-slate canvas (`#0B0E14` range), elevated card surface (`#111620`), secondary/inset (`#171D29`), subtle crisp `1px` borders, restrained steel-blue / amber-gold structural accents alongside user-selectable `AccentPicker` compatibility, semantic emerald (`--profit`) and crimson (`--loss`) tested for >= 4.5:1 text contrast.
  - *Light theme*: crisp cool alabaster-slate canvas (`#F6F8FA`), pure `#FFFFFF` cards with crisp `1px` slate hairlines (`--border`), high-contrast graphite ink (`--foreground`).
- **Typography & Radii**: Retire oversized italic `Instrument Serif` page headers and glowing highlights; standardize on crisp `Geist` (`--ff-body`, tighter enterprise scale `20px–24px` page titles, `13px–14px` UI copy) and `Geist Mono` (`--ff-mono`) + `tabular-nums` on every financial figure. Replace ubiquitous `999px` pill containers with disciplined radii (`6px` inputs/buttons/chips, `10px–12px` cards/dialogs, reserving pills strictly for compact status badges).
- **Motion Discipline (`emil-design-eng`)**: Replace `OdometerInr` slot animations, `TiltCard` transforms, card hover lifts (`translateY(-3px)`), `backdrop-filter` blur blooms, and any `transition: all` with explicit property transitions (`transform`, `background-color`, `border-color`, `opacity`) using `--ease-out: cubic-bezier(0.23, 1, 0.32, 1)` under `100ms–250ms` (`:active scale(0.97)` on interactive buttons, origin-aware popovers, zero animation on frequent nav/keyboard toggles, strict `prefers-reduced-motion: reduce` overrides).
- **Alternatives Considered**: Keeping the Obsidian floating pill chrome with darker colors — rejected because icon-only rail + duplicate TopBar pills and ambient glass/glow remain visually dated and noisy under dense tabular workloads.

### 2. Navigation & Workspace Shell Architecture (`Shell.tsx`, `Index.tsx`)
- **Single Collapsible Sidebar + Streamlined Top Header**:
  - Desktop (`>= 1024px`): Persistent `228px` expanded sidebar (collapsible to `60px` icon-with-tooltip rail, persisted in `localStorage`) displaying all 3 groups (`Main`, `Insight`, `Tools`) and all 14 destinations with active left/background highlight (`aria-current="page"`).
  - Top Utility Header (`52px–56px`): Active section breadcrumb/title left, compact NSE session pill + IST quote freshness timestamp + Sync/Refresh indicator + Search (`⌘K`/dialog button) + Alerts popover + Integration Health button + Theme toggle + compact AssistZF toggle button (`⌘/Ctrl+J` + header trigger instead of obscuring floating bottom-right pill) + Account dropdown right.
  - Mobile (`< 1024px`): Compact header + accessible `Sheet` drawer containing grouped destinations, theme/accent controls, and account actions (`48px` rows, `env(safe-area-inset-*)`).
- **Alternatives Considered**: Consolidating/removing minor tabs (History, Journal, Sectors, Analytics) into sub-tabs — rejected per strict requirement to preserve all existing routes/destinations (`/dashboard/:section`) and product functionality; instead, each destination shares a unified page header, toolbar rhythm, and card frame.

### 3. Component & Stylesheet Consolidation
- Extract reusable enterprise primitives (`SectionHeader`, `MetricCard`, `DataPanel`, `StatusIndicator`, `FilterToolbar`, `ResponsiveTable` / mobile stacked card helper) and migrate `FnOTable.tsx` (removing its inline `<style>{CSS}</style>` block) and all legacy `.glass-card` views onto semantic utility + token classes.
- Replace all UI emojis (`🟢`, `✅`, `❌`, `🎯`, `🛑`, `⚠️`) in `PriceAlerts.tsx`, `AddTransactionDialog.tsx`, `EditTransactionDialog.tsx`, `TradeHistory.tsx`, and `sampleData.ts` UI badge descriptors with Lucide vector icons + accessible text labels. (API prompt builders remain semantically unchanged.)
- Audit `ui/chart.tsx` and `HealthPanel.tsx` to eliminate hardcoded hex/`rgb()` values in favor of CSS custom properties.

### 4. Mobile & Worst-Case Engineering (`mobile-native` + `break-ui`)
- Gate all hover rules behind `@media (hover: hover) and (pointer: fine)`; enforce `touch-action: manipulation`, `-webkit-tap-highlight-color: transparent`, `100dvh`, `>= 16px` input font sizes on touch screens (`@media (pointer: coarse)` / `max-width: 768px`), and `user-select: none` on controls only (never table cells/copyable data).
- Provide true mobile readability on wide tables (`PositionTable`, `PortfolioTable`, `FnOTable`, `WatchlistTable`, `TradeHistory`) via responsive card lists below `768px` (or pinned symbol column + clean horizontal scroll container with visible scroll cue where tabular comparison is essential), ensuring long 40+ character company names truncate cleanly with `title` attributes and `min-width: 0`.
- During implementation verification, exercise `break-ui` worst-case data (long company names, 9-digit rupee amounts, negative `-99.9%`, `null`/unpriced lots, `0` items, `1` item, `100+` items) via ephemeral test/dev harness verification without shipping dev toggles to production.

### 5. Secondary AI & Multi-Currency Presentation Clarity
- Integrate AssistZF into the workspace header (`AssistZF` button alongside search/alerts) opening the clean enterprise slide-over drawer (`AssistantPanel.tsx`), replacing the floating bottom-right bubble (`AssistantLauncher.tsx`) while retaining `⌘/Ctrl+J` and all `AssistantRoot` `chartEntity`/section context wiring.
- Fix UI presentation inaccuracies strictly within UI components: ensure `Holdings.tsx` respects currency formatting (`formatNative` or explicit `INR` notice matching `PortfolioTable`), ensure searched symbol market propagation displays accurate market tags where UI selection originates, and align `AIInsights.tsx` header copy with reality without hardcoding a single model when legacy `/api/ai` falls back across providers.

## Risks / Trade-offs

- **CSS specificity collisions between legacy `.zf-tab-panel !important` rules and refactored Tailwind classes** -> Remove overrides methodically in lockstep with migrating each feature component so dual rules never coexist silently.
- **Breaking existing Vitest / React Testing Library selectors or role/label queries** -> Preserve semantic ARIA roles, accessible names, `data-testid` attributes (e.g., `portfolio-history-unavailable`), and form labels; update test suites cleanly whenever structural navigation markup changes (e.g., collapsible sidebar replacing floating pill nav).
- **Large frontend bundle (`Index-DaeQybWd.js` currently `1,342 kB`)** -> Keep lazy-loaded route/chart splitting intact (`Recharts`, `xlsx`), avoid adding runtime dependencies, and eliminate duplicate component styles/dead CSS.
- **Unauthenticated vs Authenticated local browser verification** -> Capture both unauthenticated/public (`/`, `/login`, `/signup`) and authenticated workspace views (using Firebase emulator or mock-auth verification fixture/tests cleanly in read-only dev verification, never against real user prod data).

## Confirmed Decisions (Approved 2026-12-06)

- **Default Brand Accent**: Use institutional steel-blue / indigo (`217 78% 48%` / `217 85% 60%`) as the primary default brand accent in `DEFAULT_ACCENT` and CSS `:root`/`.dark` tokens, retaining warm ember/amber strictly for warning and concentration states while keeping `AccentPicker` presets active.
- **Wide-Table Mobile Presentation (`<= 768px`)**: Render structured stacked summary cards below `768px` for `PositionTable` and `FnOTable`, preserving expandable lot details and existing edit/delete actions alongside `>= 44px` touch filter/search controls.
- **Landing Page Scope**: Apply targeted visual and token harmonization to `src/pages/Landing.tsx` and `src/styles/landing.css` while preserving all copy and route structure.
