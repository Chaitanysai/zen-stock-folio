## 1. Baseline
- [x] 1.1 Preserve Phase 1 captures and edits. Inspect current hero, SVG, overview, navigation and motion selectors.

## 2. Homepage
- [x] 2.1 Adjust grid height, wrapping, CTA grouping, illustrative plot and anchored sample card.
- [x] 2.2 Coordinate copy, SVG, markers, card drift, CTA feedback and fail-safe section reveals. Verify reduced motion.

## 3. Dashboard
- [x] 3.1 Refine sidebar, collapsed and mobile states, toolbar grouping and focus.
- [x] 3.2 Harmonize five KPIs, asset mix, unrealised P&L, sectors, holdings, chart, AI Insights and empty states.
- [x] 3.3 Check selective entry, hover, chart updates and dialog motion without changing data or keyboard behavior.

## 4. Verification
- [x] 4.1 Compare both routes in both themes at 1440x960, 768x1024 and 390x844. Check normal and reduced motion, overflow and dialog fit.
- [x] 4.2 Run relevant tests, TypeScript, changed-file lint, OpenSpec and configured production build if available. Report evidence, limitations and uncommitted Git status.

Verification used the local empty-account harness in both motion modes, with separate Phase 1 and Phase 2 capture folders. All 78 selected tests passed. The production build was skipped because Firebase configuration is absent.
