# Phase 10.9G Stage 1 · Independent diagnostic investigation

**A. ROOT CAUSE IDENTIFIED — READY FOR SEPARATELY AUTHORIZED REMEDIATION.**

Both P1 defects are open. No remediation, independent acceptance or release clearance. All evidence is local. The diagnostic package is the only addition.

## Historical finding

The premise of an earlier fully successful integration is only partly supported. The earliest tested correct Zerodha gross was 8ee7c85. The first tested correct Groww open quantity and gross were at 7388ae7. Its own listing resolver and broker planner retained 363 rows on identical replay but lost the 144-unit opening when an incomplete statement arrived last. It did not recover the two Zerodha opening positions. The old release template parser also ignored compact sale headers. No recovered release proves both workflows together. See [historical comparison](previous-vs-current-architecture.md) and [authentic replay](historical-implementation-investigation.json). Do not restore the old planner.

## E01 · P1 · First sale retained without its corroboration

| Groww order with Zerodha | Confirmed | Cost INR | Value INR | Unrealised INR | Gross realised INR |
|---|---:|---:|---:|---:|---:|
| Incomplete only | 202 | 80,219.74 | 65,076.70 | −15,143.04 | −1,621.16 |
| Complete only | 346 | 102,171.10 | 79,637.98 | −22,533.12 | −1,621.16 |
| Incomplete then complete | 202 | 80,219.74 | 65,076.70 | −15,143.04 | −1,621.16 |
| Complete then incomplete | 346 | 102,171.10 | 79,637.98 | −22,533.12 | −1,621.16 |

Both mixed orders store 410 rows. Two of 366 duplicate sales differ only in statementControl. positions.ts recordKey excludes that field. findDuplicateImports drops the later evidence. With no corroboration on the nine-unit sale at 152.44, reconcileLots marks the entire 144-unit opening ambiguous. Switching only that sale's control flips the outcome in both directions. Removing the summary after admission does not repair it.

13 of 26 mixed sequences lose ₹14,561.28. All 26 retain a review row even when complete evidence exists. Raw review flags can sum to 288 for one balance. All 41 sequences replay with identical financial outputs. In 29, empty Zerodha dates are normalized away, so byte-level digests differ. See [matrix](e01-import-order-matrix.json) and [hypotheses](e01-root-cause-analysis.json).

## E04 · P1 · Unmapped disposal evidence

SaleValue, SalesValue, SoldValue and SellValue lose word boundaries before lookup. They bypass both the spaced registry and the unknown whole-word guard. The template admits two Active units at 100 marked at 105, discarding proceeds and creating ₹210 of unsupported value. The statement parser also admits units. All 24 compact route/order controls fail the no-open criterion. Action and Sale(Value) expose adjacent gaps. No duplicate or persistence step is needed.

**Use [the corrected scalar matrix](e04-validated-scalar-matrix.json).** The original named matrix is retained because the first harness incorrectly supplied array-valued template cells. The corrected 360 observations supersede it. [Test record](test-execution-results.json) includes both runs and the export harness failure and retry.

## Financial and regression controls

The [decimal baseline](broker-reconciliation-baseline.json) confirms 140/140 ISIN groups, Groww gross ₹17,546.97, Zerodha gross −₹19,168.13 and the unadjusted ₹0.0001 charges difference. No forced balancing. The 174 existing focused passes include the six protected families. Another 57 adjacent tests passed. Original ₹144 rejection and all 20 price cases, 120 identity permutations, 12 collision rejects and 96 paired sale controls held.

[Surface trace](cross-surface-defect-tracing.json) and [32 serialization checks](export-roundtrips.json) show both formats reproduce the source defects. Fresh checks were in memory, including the actual export handlers with simulated UI and download sinks. Stage 3 supplied local browser evidence. No fresh production, browser download or remote persistence claim.

## Decision and preservation

The failures share loss of evidence before projection. Their mechanisms require separate changes. Review the [minimal proposal](phase109g-remediation-proposal.md) before authorizing any correction. No automatic repair of existing records.

The [preservation record](repository-preservation.json) compares the initial checkpoint and prior audits. One unrelated AssistZF patch has a 65-character historical digest, so its historical match cannot be certified. Its measured bytes remained stable. Earlier audit files, including the checkpoint and focused run, were retained. Work stops at owner review.
