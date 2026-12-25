## Why

Phase 10.9C found that real statements can lose open holdings and historical transactions, mix realised and unrealised amounts and misread Excel errors. Phase 10.8 also found ambiguous input routes, duplicate headers, incorrect neutral sale labels and order-dependent trade conflicts. Each can change what a user believes is confirmed.

## What Changes

- Validate broker and template structures before mapping financial headers. Explain ambiguity and invalid cells.
- Preserve Zerodha open balances and separately reported Groww holdings with source evidence. Account for every skipped historical record.
- Keep broker measures distinct through reconciliation, reload and export. Retain conflicting originals and exclude uncertain quantities from confirmed values.
- Bind permanent regressions to verified Phase 10.9C fixtures and verify actual downloads, financial surfaces and visual preservation.

## Capabilities

### New Capabilities

- `broker-statement-ingestion` covers deterministic statement validation, evidence, reconciliation and export for Groww and Zerodha.

### Modified Capabilities

None.

## Impact

Importer, preview, snapshot parsing and exports, with conditional narrow corrections to shared reconciliation only after a failing test proves necessity. Preserve Phase 9.2 geometry and the existing engine. Local and unstaged only. No INDmoney, AI, external financial services, Firestore writes, dependency upgrades, historical edits, deployment or independent acceptance.
