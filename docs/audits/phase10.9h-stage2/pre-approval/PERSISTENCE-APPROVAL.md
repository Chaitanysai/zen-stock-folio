# Phase 10.9H Stage 2 · Separate owner decision

**Paused under Decision C and sections 5.6 and 12.** No storage or implementation edits were made. A local model can hold all observations while the process runs. The existing persisted contract cannot round-trip that model for every permitted input.

## Reproduction

Run `node docs/audits/phase10.9h-stage2/persistence-probe.cjs` with the existing dependencies. The first run exited 0. The assertions establish the limitation. The synthetic input is deliberately outside the current type to test runtime preservation. No database or real cache was involved.

| Input after JSON serialization | parseSnapshot | loadFromLocal |
|---|---|---|
| Existing stock with statementEvidence | One balance observation retained | One retained |
| Zero stocks, file A, unsupported sale header, value 291.00 | Empty snapshot | Empty snapshot |
| Zero stocks, file B, same header, value 309.00 | Same empty snapshot | Same empty snapshot |
| Stock plus independent observation | Stock retained, independent observation lost | Same |
| Undeclared extra field on a stock | Extra field retained | Extra field retained |

The final case is a useful control. Adding a new persisted stock property would itself extend the contract and still lacks a carrier when the file has no valid transaction. Creating a dummy stock or embedding serialized rows in unrelated text fields would distort portfolio semantics. Identical reader outputs cannot reconstruct the different original headers, file identities and values. This does not prevent reconstructing some economic totals from legacy stocks.

## Contract boundaries

- `src/lib/data/snapshotTypes.ts:32` defines the supported collections. Executions are INDmoney fills. `src/data/sampleData.ts:59` describes numeric statement evidence tied to a stock.
- `src/lib/data/parseSnapshot.ts:88` and `src/hooks/usePortfolioSync.ts:47` return explicit property lists. `src/pages/Index.tsx:353` reconstructs the same fields. The current dialog callback carries only stocks.
- `src/lib/data/firestorePortfolioStore.ts:51–64` reads via parseSnapshot and saves the supplied snapshot. `functions/api/_lib/firestore.ts:226–233,274–276` reconstructs a fixed field list and commits the entire snapshot. The INDmoney sync uses this path. A browser-only extension could be removed by a subsequent broker sync. This is a static finding, not a live sync test.
- The existing rules bound portfolios to 1,000 stocks and document capacity is finite. Unbounded raw observations cannot safely be appended indefinitely to a single snapshot.

## Requested authorization

Approve **local implementation and isolated verification** of a backward-compatible optional, versioned observation ledger within PortfolioSnapshot, with no automatic migration, historical backfill, deployment, or production writes. Preserve original financial cells and source provenance separately from economic rows. Use immutable IDs, exact replay deduplication, safe handling of unknown versions, and explicit capacity checks. Reject a save before replacing an existing snapshot if lossless persistence is impossible. Show the user a clear capacity error. Never silently truncate evidence. Treat unrelated personal data and credentials as outside financial observations.

Add these paths to the Stage 2 allowlist solely for the extension and preservation tests.

- `src/lib/data/snapshotTypes.ts`
- `src/hooks/usePortfolioSync.ts` and `src/hooks/usePortfolioSync.test.ts`
- `functions/api/_lib/firestore.ts` and `functions/api/_lib/firestore.test.ts` for validated round-trip preservation during sync

Activate the conditional `src/lib/data/firestorePortfolioStore.ts` path only if needed for capacity or version checks, plus `src/lib/data/firestorePortfolioStore.test.ts` for mocked adapter verification. No change to Firebase configuration, rules, endpoints or permission settings is requested.

Require checks for legacy reads, quarantine-only imports, distinct sources, repeated statements, cache reload, mocked server sync, conflicting writes, oversize input and older writers before considering release. Old clients replacing a full snapshot could still drop the field. Any need for separate documents, a migration or rules changes requires a further decision.

If durable raw observations are intentionally deferred, the alternative is to explicitly authorize a local-only ledger with session-limited provenance and reload guarantees restricted to the existing economic evidence. That would narrow the current acceptance criteria.
