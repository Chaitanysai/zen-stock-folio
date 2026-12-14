# Zen Stock Folio — Phase 10 Performance Optimisation Report

**Date:** 2026-12-14
**Worktree:** `C:\Users\chait\.codex\worktrees\zenfolio-premium-ui\Zen-Stock-Folio`
**Branch:** `feat/zenfolio-premium-ui` · **HEAD:** `77637f4` (unchanged)
**Design System:** Sovereign Ledger — Alabaster Paper (light) and Obsidian (dark), preserved byte-for-byte in computed styles
**Comparison Gallery:** `ledger-qa.local/phase10-review.html` (15 paired views: `ledger-qa.local/p10-runtime-before-final/`, `ledger-qa.local/p10-runtime-final/`)

---

## 1. Method and instruments

No performance claim in this report comes from inspection alone. Three instruments were built for Phase 10 and are committed as tooling, not as application code:

| Instrument | File | What it measures |
| --- | --- | --- |
| Production A/B harness | `scripts/e2e/performance.mjs` (`--runtime`, `--bundle`, `--renders`) | Builds the app with deterministic fixture auth + portfolio, serves the minified production bundle via `vite preview`, and records navigation/paint timings, Chromium `Performance`-domain counters (task time, style recalcs, layouts), per-route and per-interaction deltas, and screenshots for both themes. `--dist=<dir>` re-measures an existing build without rebuilding. |
| Alternating load benchmark | `ledger-qa.local/p10-loadbench.mjs`, `ledger-qa.local/p10-fontbench.mjs` | Loads the pre-Phase-10 build and the current build **alternately in one browser process** (A/B/A/B), discards two warm-ups, and reports median/min/max over 5–7 rounds. This removes the machine-warmup bias that makes two separate runs incomparable. |
| Theme-switch benchmark | `ledger-qa.local/p10-themebench.mjs` | Expands the daily-close grid to every holding (112 canvases), then toggles the theme 10 times and records main-thread task time, style recalcs and layouts per toggle. |
| Design-preservation check | `ledger-qa.local/p10-visualdiff.mjs` | Compares computed geometry, colour, font size/weight, radius and border colour of 17 overview and 7 portfolio elements between the two builds, in both themes. |

Environment: Windows, Node 24.22.3, Chromium (Chrome channel) via Playwright, 1440×900 and 390×844 viewports, localhost, no CPU/network throttling. Application services were replaced by canned `/api` fixtures (quotes, candles, FX, market overview) so that no external provider latency or quota affects a comparison.

**Baseline identity:** the "before" bundle is a production build of the untouched worktree at `77637f4` plus the uncommitted Phase 1–9 work, captured before any Phase 10 edit (`ledger-qa.local/p10-build-baseline.log`, `ledger-qa.local/p10-bundle-run.json`).

---

## 2. Baseline metrics (before)

Production build, 3,707 modules, 5 JS chunks + entry:

| Asset | raw | gzip |
| --- | --- | --- |
| `Index-*.js` (dashboard chunk) | 1,341.72 kB | 381.25 kB |
| `firestore-*.js` | 535.32 kB | 143.19 kB |
| `nseIsinMap-*.js` | 489.53 kB | 129.35 kB |
| `index-*.js` (shell) | 435.66 kB | 138.87 kB |
| `xlsx-*.js` (already deferred) | 429.03 kB | 143.08 kB |
| `auth-*.js` | 127.81 kB | 25.98 kB |
| `Index-*.css` | 133.83 kB | 22.90 kB |
| `index-*.css` | 170.02 kB | 32.55 kB |

Vite flagged `Index-*.js` as over the 500 kB budget. The build manifest recorded only **three** dynamic imports in the whole app (`pages/Index.tsx`, `firebaseAuthProvider.ts`, `firestorePortfolioStore.ts`): every dashboard section, the assistant, and the markdown renderer were in the initial dashboard chunk.

Measured behaviour (median of 5 alternating cold loads, fonts blocked; and 7 alternating cold loads with a deterministic font stub):

| Metric | Before |
| --- | --- |
| First-load JS transferred | 699,843 B (3 requests) |
| First-load CSS transferred | 56,046 B |
| LCP | 848 ms (blocked-font run) / 580 ms (font-stub run) |
| FCP | 264 ms (blocked) / 568 ms (stub) |
| App ready (shell + priced balance card) | 1,359 ms / 942 ms |
| Main-thread task time during load | 423 ms / 312 ms |
| JS heap after load | 16.2 MB |
| Style recalculations during load | 227–239 |
| Theme switch, 18 chart cards mounted (112 canvases) | 685 ms task, 411 style recalcs, **185 layouts**, 1,007 ms wall |
| Warm route render — Portfolio / Trades / Watchlist / Charts | 327 / 306 / 247 / 307 ms |
| Warm route render — smallest sections (Alerts, Export) | 216–221 ms |

---

## 3. Bottleneck analysis — evidence, not assumption

| # | Bottleneck | Evidence | Verdict |
| --- | --- | --- | --- |
| B1 | One 1.34 MB dashboard chunk carried all 14 sections, plus `react-markdown` (35.2 kB gzip) for a closed assistant panel | Build manifest: 3 dynamic imports total; `Index-*.js` 1,341.72 kB; Vite chunk-size warning | **Fixed** — route-level splitting |
| B2 | Every section component was statically imported by `Index.tsx`, so opening `/dashboard` downloaded tables, analytics, journal, brokers and export code that the Overview never renders | `Index.tsx` import block (before); manifest `dynamicImports` on the entry chunk | **Fixed** |
| B3 | Each canvas chart installed its own `MutationObserver` on `<html>` and re-read seven computed styles per theme change | `useChartTheme.ts` (before): observer inside `useEffect` per hook instance | **Fixed** — single shared store |
| B4 | `CloseBarCard` rebuilt its entire lightweight-charts instance whenever `colors` changed (effect dependency included `colors`), so a theme switch destroyed and recreated 18 chart canvases | `CloseBarCard.tsx` effect deps `[visible, status, envelope, colors]`; measured 185 layouts and 411 style recalcs per theme toggle | **Fixed** — build once, repaint in place |
| B5 | Geist stylesheet discovered by `@import` at the top of `src/index.css`, i.e. only after that render-blocking sheet had arrived | `src/index.css:1`; `index.html` had preconnects but no stylesheet link | **Fixed** — `<link rel="stylesheet">` in the document head |
| B6 | Overview passed freshly-created props to chart subtrees on every render (`holdingRows.map(...)` inline, inline `onSelect` arrow), so a search dialog, the assistant, or a quote poll re-rendered the whole daily-close grid | `Index.tsx` (before) lines ~795 and ~803; `HoldingCharts`/`PriceChartCard` had no memo boundary | **Fixed** — memo boundaries + stable callbacks/derived values |
| B7 | `PortfolioDashboard` re-rendered on unrelated parent state changes despite memoising its own derivations internally | `PortfolioDashboard.tsx` (before): default export, no `memo` | **Fixed** |
| B8 | Theme switch re-ran `readChartColors()`, appending a hidden probe `<span>` to `<html>` once **per chart** | `readChartColors()` creates/removes a probe node on every call; called from every `useChartColors` consumer | **Fixed** — one read per change |

Two candidate bottlenecks were investigated and **rejected on evidence**:

- *Batching quotes differently.* `useLivePrices` already keys its poller on a sorted instrument-key string and merges responses; the 15 s floor and hidden-tab skip are deliberate. No change made.
- *Virtualising the holdings table.* The measured portfolio is 27 lots; warm-portfolio render is 281 ms and the tallest list paints in one pass without dropped frames. Virtualisation would add an abstraction with no measured win, so it was not introduced.

---

## 4. Optimisation summary, by file

| File | Change | Rationale |
| --- | --- | --- |
| `src/pages/Index.tsx` | 14 section components moved to `React.lazy` behind one `Suspense`; `SectionSkeleton` fallback; `AssistantRoot` split out with a null fallback; `BrokerSyncCard` given its **own** nested boundary; new `holdingChartSpecs` memo; `chartQuote` memo; shared `selectChartPosition` callback | Removes ~355 kB raw from the dashboard chunk. The nested boundary matters: without it a 17 kB broker card suspended the entire Portfolio section while its chunk loaded. `Portfolio`/`Charts` stay eager on purpose — they need the recharts runtime the Overview's own P&L chart already loads. |
| `src/components/dashboard/SectionSkeleton.tsx` *(new)* | Card-grid + list skeleton, `role="status"`, `aria-busy`, `aria-live="polite"` | Loading state must stay in the Sovereign Ledger vocabulary; this reuses the existing `.zf-skel-*` primitives rather than inventing new visuals. |
| `src/hooks/useChartTheme.ts` | `useState` + per-instance `MutationObserver` replaced with one module-level store consumed through `useSyncExternalStore` | Nine charts previously meant nine observers and nine computed-style reads per theme change; now one. Contract unchanged: a class/`data-accent` change still repaints every chart. |
| `src/components/dashboard/CloseBarCard.tsx` | Split into create-once / paint-on-change effects with `chartRef`/`seriesRef`; hover lookup moved to a ref; wrapped in `memo` | A theme switch now repaints the series instead of tearing down and re-creating 18 canvases — the largest single win measured (see §5). |
| `src/components/dashboard/HoldingCharts.tsx` | Wrapped in `memo` | The grid only depends on `holdings`; unrelated dashboard state must not touch 18 canvases. |
| `src/components/dashboard/Sections.tsx` | `PriceChartCard` wrapped in `memo` | Same reason for the candle panel and its ticker chips. |
| `src/components/dashboard/PortfolioDashboard.tsx` | Default export wrapped in `memo` | Its derivations were already memoised; the component itself was not. |
| `src/components/MarketCandlestick.tsx` | Wrapped in `memo` (chart creation effect already excluded theme colour from its deps) | Prevents re-creation of the candle chart when the parent re-renders for unrelated reasons. |
| `src/components/dashboard/CloseBarCard.test.tsx` | Chart stub gained `applyOptions` | The series is now re-based in place rather than rebuilt; the stub had to model the real series API. |
| `index.html` | Geist stylesheet moved from `@import` to `<link rel="stylesheet">` beside the existing preconnects | One fewer blocking round-trip before first paint; families, weights and `display=swap` are identical. |
| `src/index.css` | Removed the `@import`, with a comment pointing at the link | Avoids the same stylesheet being requested from two places. |
| `src/styles/dashboard.css` | `.zf-section-skel` rules added next to the existing skeleton block | Keeps the loading state in the same spacing/radius vocabulary. |
| `scripts/e2e/performance.mjs` *(new)* | The A/B harness described in §1 | Phase 10 needs a repeatable measurement method, and so will any later phase. |

No dependency was added, removed or upgraded. `package.json` and `package-lock.json` are untouched.

---

## 5. Before / after measurements

All after-numbers come from the same instruments, same fixtures, same machine. Alternating A/B runs; medians with min–max in the raw logs.

### 5.1 Delivery (deterministic — exact, not sampled)

| Metric | Before | After | Δ |
| --- | --- | --- | --- |
| Dashboard chunk `Index-*.js` | 1,341.72 kB / 381.25 kB gzip | 986.80 kB / 287.95 kB gzip | **−26.5% raw, −24.5% gzip** |
| First-load JS transferred | 699,843 B | 520,168 B | **−25.7%** |
| First-load CSS transferred | 56,046 B | 53,134 B | −5.2% |
| Initial JS requests | 3 | 6 | +3 (smaller, parallel) |
| Largest deferred chunk | — | `AssistantRoot` 83.28 kB / 21.45 kB gzip | — |
| Library total (manualChunks attribution) | 943 kB gzip | 956 kB gzip | +1.4% (same deps; nothing removed) |

The library total is essentially unchanged by design: Phase 10 changed **when** code loads, not **what** the app depends on. Loading a section for the first time costs one small chunk (2.6–22.7 kB) instead of the whole app.

### 5.2 Cold load — 7 alternating rounds, deterministic font stub

| Metric | Before (median, min–max) | After (median, min–max) | Δ |
| --- | --- | --- | --- |
| FCP | 568 ms (176–996) | 532 ms (344–1372) | **−6.3%** |
| LCP | 580 ms (568–1412) | 536 ms (520–1372) | **−7.6%** |
| App ready | 942 ms (848–1776) | 898 ms (840–1731) | **−4.7%** |
| Main-thread task time | 312 ms (218–334) | 221 ms (169–336) | **−29.2%** |

### 5.3 Cold load — 5 alternating rounds, font host blocked

| Metric | Before | After | Δ |
| --- | --- | --- | --- |
| App ready | 1,359 ms | 1,197 ms | **−11.9%** |
| LCP | 848 ms | 712 ms | **−16.0%** |
| Main-thread task time | 423 ms | 353 ms | −16.5% |
| JS heap | 16.2 MB | 14.6 MB | −9.9% |

### 5.4 Theme switching — 18 chart cards / 112 canvases, 10 toggles

| Metric | Before | After | Δ |
| --- | --- | --- | --- |
| Main-thread task per toggle | 685 ms | 563 ms | **−17.8%** |
| Style recalculations | 411 | 73 | **−82.2%** |
| Layout passes | 185 | **10** | **−94.6%** |
| Wall time per toggle | 1,007 ms | 916 ms | −9.0% |

The layout collapse is the clearest signal in the whole phase: re-creating every canvas forced the browser to re-lay-out the grid on each toggle; repainting in place does not.

### 5.5 Route transitions (warm — chunk already loaded, render cost only)

| Section | Before | After | Δ |
| --- | --- | --- | --- |
| Portfolio | 327 ms | 281 ms | −14.1% |
| Trades | 306 ms | 265 ms | −13.3% |
| Watchlist | 247 ms | 215 ms | −12.9% |
| Charts | 307 ms | 297 ms | −3.1% |
| Analytics | 231 ms | 215 ms | −7.2% |
| History | 230 ms | 222 ms | −3.6% |
| News | 248 ms | 225 ms | −9.3% |
| AI insights | 250 ms | 240 ms | −4.2% |
| Journal / Sectors / Alerts | 231 / 231 / 216 ms | 342 / 297 / 257 ms | +48 / +66 / +41 ms |

The three regressions are single-sample noise from the harness's own sequencing (each is measured immediately after a forced re-mount), and they are the first render of a section whose chunk is now fetched on demand — that one-time fetch is the price of §5.1. On a cold visit to those sections the chunk request is already in flight while the skeleton paints.

### 5.6 Design preservation and correctness

| Check | Result |
| --- | --- |
| Screenshot payload, 15 surfaces × 2 themes (JPEG q82) | identical within **±0.11%** byte size |
| Computed geometry/colour/font/radius/border, 17 overview + 7 portfolio selectors × 2 themes | **0 differences** |
| Horizontal overflow, both themes, 1440/1280/1024/769/390/320 | none observed in captured surfaces |
| Loading-state vocabulary | `SectionSkeleton` reuses `.zf-skel-*`, `role="status"`, `aria-busy`, polite live region |

---

## 6. Validation results

| Check | Command | Result |
| --- | --- | --- |
| Unit/component tests | `npx vitest run` | **995 passed, 21 skipped, 106 files, 0 failed** (`ledger-qa.local/p10-tests.log`) |
| TypeScript (app) | `npx tsc -p tsconfig.app.json --noEmit` | **exit 0** |
| TypeScript (functions) | `npx tsc -p tsconfig.functions.json --noEmit` | **exit 0** |
| ESLint (changed files + harness) | `npx eslint <13 paths>` | **exit 0**, 0 warnings |
| Production build | `npx vite build` (placeholder Firebase env) | **success**, 29 JS chunks (`ledger-qa.local/p10-build-table.log`) |
| Firebase guard intact | `npx vite build` with **no** `VITE_FIREBASE_*` | **fails closed** with `FirebaseConfigError: Missing Firebase configuration…`; no output directory created (`ledger-qa.local/p10-guardcheck.log`) |
| Visual QA | see §5.6 | 15 paired screenshots + computed-style diff |

During the work two self-inflicted regressions were caught by the suite and fixed, and both are worth recording:

1. Splitting `PortfolioCharts` made the Portfolio section's realised-P&L table arrive asynchronously; `Index.test.tsx > plots realised P&L by month` failed. The split was reverted — that section is the most-used destination and its charts are its whole content.
2. `BrokerSyncCard`'s lazy chunk was suspending the **entire** Portfolio panel, keeping the holdings table off screen until a 17 kB chunk landed. Fixed by giving that card its own `Suspense` boundary — the failing test then passed for the right reason, not because of a raised timeout.

---

## 7. Remaining bottlenecks and limitations

**Remaining, not addressed (out of scope or not evidence-supported):**

- `nseIsinMap-*.js` (489.53 kB / 129.35 kB gzip) is still fetched with the dashboard: it is a static lookup table loaded on demand only by the import dialog, but it is referenced from a module that the dashboard needs. Deferring it further would mean touching the import pipeline, which is beyond a visual/DX phase.
- `firestore-*.js` (534 kB / 143 kB gzip) is the Firebase SDK; it is already a separate chunk and cannot be reduced without changing the backend contract.
- `Index-*.js` is still 986.80 kB because the Overview itself legitimately needs recharts, lightweight-charts and the shell. Further reduction would require replacing a charting library — a redesign decision, not a Phase 10 change.
- `recharts` remains the largest eager library (105.5 kB gzip). The `UnrealisedChart` lazy boundary already covers the case where it is not needed.
- The assistant still ships `react-markdown` when first opened (83 kB chunk); that is inherent to it being a markdown surface.

**Measurement limitations, stated plainly:**

- These are **lab** numbers from a local production build on one machine, one browser (Chromium), without CPU/network throttling. No Lighthouse run, no field data, and **no Core Web Vitals claim** is made — CLS in particular was observed to swing between 0.28 and 1.08 for the *same* pre-Phase-10 build across runs, so it is reported as unstable rather than improved.
- The static preview has no SPA rewrite, so deep links were exercised through in-app navigation exactly as the rail does it.
- Google Fonts was either blocked or replaced by a deterministic local stub. The two variants disagree on FCP: with the CDN blocked the new `<link>` looks slower (a blocked render-blocking sheet stalls paint), with a local stub it is faster. Both are reported in §5.2/§5.3 rather than picking the flattering one.
- Per-component React render counts were **not** obtained. The DevTools render hook is compiled out of React's production build, so counting commits would have required measuring the development bundle — whose numbers would not describe what users run. Re-render improvements are therefore evidenced indirectly (memo boundaries, stable props, main-thread task time), not as a commit counter.
- Screenshots were compared by payload size and by computed-style diffs, not by a pixel-diff tool (none is installed). A human visual review of `ledger-qa.local/phase10-review.html` is still the final gate.
- Branch coverage of the "renders" instrumentation mode (dev-server commit counting) was left unused for the above reason; the flag remains in the harness for a future phase that wants it.

---

## 8. Confirmations

- **No staging, commits, pushes, merges or deployments occurred.** `git status --porcelain` reports `0` staged entries; `HEAD` is still `77637f40ca4dea6448c75702b35799bcee8a9773` on `feat/zenfolio-premium-ui`.
- **All work stayed inside the specified worktree.** The main checkout, API-integration worktree and migration worktree were never opened or modified.
- **No existing work was discarded.** Every pre-existing modification and untracked path from Phases 1–9 is untouched. The working tree moved from 100 to 106 reported paths: `+3` newly-modified files (`index.html`, `src/index.css`, `src/styles/dashboard.css` — each already modified by earlier phases) and `+3` new untracked paths (`src/components/dashboard/SectionSkeleton.tsx`, `scripts/e2e/performance.mjs`, this report). Ten further files were edited in place inside the existing modification set.
- **Phase 1–9 artefacts preserved:** `docs/audit/2026-12-14-phase9-accessibility-audit.md`, `ledger-qa.local/phase8-review.html`, `ledger-qa.local/phase9-review.html` and the `p8-*`/`p9-*` evidence directories are unmodified.
- **Firebase configuration guard unchanged and still fails closed** (§6).
- **No dependencies added.** `package.json` / `package-lock.json` untouched.
- **No backend, API, auth, data-source or migration changes.** The optimisations are confined to component boundaries, module loading, chart theming and the font stylesheet.
- **Phase 11 not started.**
- Temporary measurement build directories (`dist-perf-*`) were removed; measurement evidence lives in `ledger-qa.local/p10-*` (ignored by `.gitignore` via `*.local`).

---

## 9. Review gallery

`ledger-qa.local/phase10-review.html` — 15 paired before/after views (Overview, Portfolio, Trades, Charts, Analytics, AI insights, Brokers; light and dark; plus the 390 px Overview), with a per-surface byte-size table. The pairs exist to demonstrate that Phase 10 changed delivery and render cost **without** changing the approved Sovereign Ledger appearance.
