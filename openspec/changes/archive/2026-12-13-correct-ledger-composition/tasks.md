## 1. Diagnosis
- [x] 1.1 Inspect worktree, screenshots, DOM and computed badge and toolbar geometry.

## 2. Visual corrections
- [x] 2.1 Correct status sizing and test longer labels and optional time.
- [x] 2.2 Group supporting KPIs and refine overview hierarchy, controls and empty states.
- [x] 2.3 Recompose the sample statement, headline, CTA and trust row. Retain the existing motion sequence.

## 3. Verification
- [x] 3.1 Check both routes at 1440x960, 768x1024 and 390x844 in both themes and motion modes. Compare screenshots, status insets, toolbar bounds and overflow.
- [x] 3.2 Run TypeScript, relevant tests, changed-file lint, whitespace and strict OpenSpec checks. Report results and remaining limitations.

Verified 78 tests across 12 files, three TypeScript projects and two Chrome motion modes. Badge insets measured 13 CSS pixels for both normal and extended states. Captures are under ledger-qa.local/correction and correction-motion. Four existing Fast Refresh warnings remain. Live authentication and production build were unavailable without Firebase configuration.
