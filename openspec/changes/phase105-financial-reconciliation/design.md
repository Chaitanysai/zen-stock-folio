# Design

## Context and goals

The dated overlap guard misses RELIANCE. Independent per-opening searches can reuse the same TWIN sale. Raw mode combines a stored row with a boolean inclusion decision. Chart notes collapse several eligibility checks into one explanation.

## Decisions

1. Keep stored rows immutable. Extend the reconciliation result by original row reference. Use available broker, account and instrument identities including exchange and ISIN. Never treat absent identifiers or dates as positive evidence. Preserve existing verified duplicate and distinct-fill behavior.
2. Resolve exact duplicates, supported corrections and conflicts before allocating. Validate references against the whole ledger, then restrict allocation to eligible openings in scope. Distinguish absent linkage, dangling, invalid, cross-account, cross-broker and conflicting references. Flag implicated balances without contaminating unrelated accounts.
3. Evaluate reliable links together and check cumulative capacities before confirming. Check remaining candidates on both sides for uniqueness and existing supported proof. A unique partial overlap alone proves no allocation. Reject arbitrary ordering, proportional splits and clamping. Preserve valid independent sale history separately from evidence of an opening balance.
4. Derive confirmed, closed and unresolved quantities from the same result. Use unavailable for unknown amounts. Keep unresolved openings visible in the existing review UI. Pass exclusion metadata to charts even when rows are filtered upstream. Preserve eligible numerical results.
5. Share export row semantics across serializers. Separate raw original fields from confirmed open amounts. Include explicit full, partial, excluded or historical status and reasons. Reconciled rows use effective quantities and retain eligible sales. Check sums only over confirmed open amounts.

## Risks and controls

Missing identity can create false matches. Test unrelated undated purchases, isolation, repeated imports and permutations. Check export consumers for assumptions about Counted. Stop for owner direction if evidence requires a new financial policy. No persisted migration. Changes can be withdrawn without changing original transactions.
