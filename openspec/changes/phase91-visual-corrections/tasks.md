## 1. Evidence and approval
- [x] 1.1 Inspect Phase 9 captures and trace layout dependencies. See design.md.
- [x] 1.2 Obtain owner approval before implementation.
- [x] 1.3 Check the 220 recovered paths and capture local emulator baselines with fixed fixtures, dimensions and themes.

## 2. Correction
- [x] 2.1 Align Dashboard rail and grid at 1440px and responsive widths.
- [x] 2.2 Resolve RELIANCE shading in All positions and verify Holdings sticky behavior, selection, hover, alternate rows and separators.
- [x] 2.3 Correct navigation height, icon and label alignment, state, safe-area and floating button clearance. Test settled Calendar scrolling at 320, 390 and 768px.

## 3. Verification
- [x] 3.1 Run targeted component tests, both TypeScript projects, ESLint and synthetic production build. Check dev-only chunks.
- [x] 3.2 Compare matched light and dark screenshots, contrast, keyboard and scrolling behavior. Check all 15 destinations and recovered paths.
- [x] 3.3 Obtain separate visual-agent review of actual images and address findings.
- [x] 3.4 Record exact paths, comparisons, tests and limitations in docs/HANDOFF.md and tasks. Leave independent 95/100 open.

## Local verification · 23 December 2026

Owner approved implementation. All 220 recovery inventory paths present at both checks. [Handoff](../../../docs/HANDOFF.md) records the causes, exact measurements and remaining limits. [Comparison gallery](../../../docs/screenshots/phase91/compare.html) includes 20 matched pairs. [Final measurements](../../../docs/screenshots/phase91/final/results.json) cover 28 states including keyboard Home/End, expansion, hover, 34px simulated safe area and final Calendar scroll. [Route checks](../../../docs/screenshots/phase91/matrix/results.json) cover 120 unique combinations without page errors or horizontal page overflow.

The independent reviewer confirmed full-width 288px rail cards, separated sticky identities, single active navigation and reachable summary. Rechecked top captures, hover and clearance after feedback. Use bottom comparisons at 390 and 768 due to initial scroll carryover. Focused tests 165/165, app and functions TypeScript, lint and synthetic production build passed. No QA/demo chunks. No direct Mintora asset or hardware verification. Independent 95/100 design acceptance remains open.
