## 1. Approval and baseline
- [x] 1.1 Obtain explicit Phase 6 approval. Recheck branch, HEAD, staged state and existing changes before editing.
- [x] 1.2 Inspect the actual series and row owners. Prepare isolated offline fixtures for zero, seven and at least twelve holdings, long similar names, multiple lots, signed values and missing FX. Block external calls and writes.
- [x] 1.3 Capture originals and record financial text, keyboard behavior and baseline failures before touching UI. Identify compliant states to retain.

## 2. Presentation
- [x] 2.1 Implement the Markets allocation disclosure and verify ordering, exact count, full identities, percentage parity, accessible state and focus at seven and above.
- [x] 2.2 Test Overview summaries and chart access without hover. Correct confirmed presentation gaps only.
- [x] 2.3 Compare desktop and mobile expanded positions and lots. Correct verified containment or interaction gaps only. Preserve actions and data.

## 3. Verification
- [x] 3.1 Add focused component tests for boundaries, keyboard controls and parity. Run relevant regression suites, changed-file lint, TypeScript and the guarded build. Record pre-existing blockers.
- [x] 3.2 Verify the spec matrix in both themes and motion modes. Include keyboard, touch, zoom, contrast, overflow, focus and route navigation checks.
- [x] 3.3 Publish a separate local comparison gallery with fixture, route, state, theme, width and coverage notes. Review changes against the originals.
- [x] 3.4 Verify scope, whitespace and unstaged state. Strictly validate, archive after completion, validate the resulting spec and stop for visual review without release actions.

## Review evidence

The local gallery is ledger-qa.local/phase6-review.html. Run scripts/e2e/populated.mjs with --before on the original UI, then without flags, with --motion and with --probe on the revised UI. Run scripts/e2e/populated-review.mjs last. Keep the original capture directory intact during review.

The fixture includes twelve domestic tickers, an extra lot and a US position with missing FX. Browser checks cover allocation order and percentages, visible result amounts, lot details, focus and touch. The 720 by 480 viewport simulates the layout at 200% zoom on a 1440 by 960 desktop. Native browser zoom and live upstream services were not exercised. The offline candle error is expected. Production build verification remains blocked by the Firebase configuration guard.
