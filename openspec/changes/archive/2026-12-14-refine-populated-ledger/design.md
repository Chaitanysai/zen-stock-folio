## Context

Reviewed the isolated feat/zenfolio-premium-ui worktree at 77637f4 with 94 existing status entries. The Phase 3 route harness defaults to empty holdings. Phase 4 covers separate feature states including Markets. Phase 5 adds populated reports and account utilities. The gallery inventories do not establish coverage of more than seven allocations or expanded multi-lot comparisons. The original design plan remains absent here. Leave the Phase 1 external-reference comparison open.

## Decisions

| Priority and route | Evidence | Proposed treatment |
| --- | --- | --- |
| 1. /dashboard/charts | src/components/PortfolioCharts.tsx plots allocationData but limits legend rows with slice(0, 7) and truncates names. | Retain order and the existing denominator. Add a count-labelled disclosure after seven rows, accessible by touch and keyboard. Show full identifying text and existing percentages. Keep chart geometry independent of expanded list height. |
| 2. /dashboard | dashboard/UnrealisedChart.tsx limits tooltip labels to 180px. Summary.tsx shares the financial context. | Probe long similar names, negative and zero values. Use an existing accessible equivalent if sufficient, otherwise provide a compact text alternative from the same displayed series. Preserve current series limits and price notices. |
| 3. /dashboard/portfolio | dashboard/PositionTable.tsx has distinct mobile and desktop renderers, truncated mobile tickers and a 17-column detail span. | Compare expanded lots and row actions at the layout boundary. Wrap identifiers, align amounts and contain table scrolling only where failures reproduce. Keep compliant surfaces unchanged. |

These are source observations. Only the seven-row cap is a confirmed coverage limitation. Confirm rendered issues after approval. Reuse Sovereign Ledger surfaces, semantic gain/loss tones, tabular numerals and existing focus tokens. Prefer a disclosure over shrinking labels or changing the dataset. Keep local state scoped to the chart.

## Risks and safeguards

Use synthetic holdings with distinguishable names, multiple lots, mixed markets and available/unavailable FX. Compare each view with its own baseline because eligibility can differ. Preserve rounding, currencies, signs, exclusions, zero states, warnings and sort order. Block service traffic and writes. Never place trades. Keep the Phase 4 date and CSV observations separate. If evidence points to a calculation defect, document it and stop that fix for separate approval.

## Review and rollback

Keep prior galleries intact. Record originals and revised images under separate Phase 6 local paths, with explicit notes for new, unchanged and unavailable states. Isolate Phase 6 hunks for independent reversal without restoring shared files. Stop at visual review.
