# Phase 10.9F Stage 2.1 | Engineering exceptions and scope review

**C. NOT READY — CORRECTIVE IMPLEMENTATION REQUIRED**

The four financial fixes and all six protected families passed the existing regressions. The outstanding correction concerns what the import dialog tells the user about records it saves. There is also a scope exception. This review made no application, test, dependency or configuration changes. Stage 3 has not started.

## Why the gate remains closed

**Observed behavior.** In the missing-detail case the importer retains a flagged 144-unit summary. ImportTradesDialog.tsx line 263 still says only confirmed listings with cost and quantity are imported. Lines 267–269 explain that the summary is excluded from totals. Exclusion from totals and omission from storage have different consequences for a user deciding whether to import.

**Authorization.** Stage 1 Option B and the owner's explicit follow-up cover sampleData.ts, positions.ts and ExportPortfolio.tsx. The original messaging-only restriction on ImportTradesDialog.tsx remained. Lines 158–166 retain worksheet offsets and use hasBlockingErrors to decide whether results can proceed. The admission decision is functional. Stage 2 documented the row handling, but no additional authorization for that dialog behavior was found. Successful tests cannot supply it.

**Proposed correction, pending approval.** Retain physical worksheet row numbers and explicitly authorize the rule that a nonempty import can proceed with quarantined summaries only when no blocking error exists. Change the first part of line 263 to “Only confirmed positions contribute to totals. Summary-only positions are saved for review.” Preserve the existing fee and duplicate guidance. Check mixed blocking and review cases, reload, both export modes and all protected regressions under separate approval. No arithmetic change is proposed.

## Scope evidence

All nine source and test hashes match the Stage 2 manifest. Four line sets could be established exactly. headerSchema.ts is new. Removing the added model fields and union member, reversing the CSV test additions and retaining the first 147 lines of statement109d.test.ts reproduced their respective starting hashes in memory. The protected statement tests remain intact.

For csvImport.ts, statementImport.ts, positions.ts, ImportTradesDialog.tsx and ExportPortfolio.tsx, the starting hashes identify prior versions but do not contain their text. No matching copies were found in the checked inventory or reachable Git history at those paths. The scope JSON records actual zero-context Git hunk ranges for tracked files and current line locations for all nine. Earlier local edits and untracked files preclude attributing every line to Stage 2 from HEAD. Supply hash-matched earlier copies for exact historical attribution or acknowledge that limitation. No file was restored.

The importer alone could not exclude a stored Active summary from canonical counts or preserve an excluded row through a counted-only export filter. positions.ts therefore changes eligibility and identity matching. ExportPortfolio.tsx changes reconciled membership and provenance fields. Verify mixed legacy IDs, linked sales, duplicate replay and column consumers independently if Stage 3 is later authorized.

## Fresh engineering measurements

- Existing Vitest suite selected for the importer, positions, transaction contract, workbook guard, dialog and exports ran with cache disabled. Eight files and 174 tests passed, zero failed or skipped. This was a focused run. The prior integrated result of 2,093 passed and 27 skipped was not rerun.
- E01 retained the unresolved summary without inventing dates or basis. E02 rejected the INR 144 discrepancy. Gross checks use 0.011 INR and the corroborated open buy price uses 0.005 INR. E03 retained distinct fills under a shared order and rejected identity collisions. E04 handled equivalent sale aliases and blocked ambiguity.
- R109C-01 recognition, R109C-02 open balances, R109C-04 historical sales, R109C-06 rights errors, F108-03 break-even status and F108-05 conflicting revisions passed. Exact test names appear in protected-regression-verification.json.
- Existing property checks passed 1,600 permutations and 30 fixture reorderings per broker. The unmodified browser and property harnesses ran with evidence output redirected in memory to this directory. Chrome used isolated storage and protected fixture matrices. The fresh download results equal the prior evidence.

| Original inputs | Units | Cost INR | Market INR | Unrealised INR | Gross realised INR |
|---|---:|---:|---:|---:|---:|
| Groww | 144 | 21,951.36 | 14,561.28 | -7,390.08 | 17,546.97 |
| Zerodha | 202 | 80,219.74 | 65,076.70 | -15,143.04 | -19,168.13 |
| Combined | 346 | 102,171.10 | 79,637.98 | -22,533.12 | -1,621.16 |

The original 10.9E decimal oracle agrees with the protected fixture run and four original raw/reconciled CSV/XLSX downloads. Groww matched 140/140 ISIN groups. The holdings are HEROMOTORS 144, SILVERBEES 122 and TEMPSENS 80. Original quantity 19,669 equals 19,323 closed plus 346 counted.

With the open detail deliberately omitted, all four downloads show 202 counted and 144 unresolved. Reported cost 21,951.36 and reported market 14,561.28 remain separate. The summary has no trade ID, entry date, confirmed price or counted cost. Raw files preserve stored records, not every source worksheet cell. Earlier full sale multiset checks are identified as prior evidence.

## Independent decimal calculation

The first difference exists in Zerodha Equity worksheet numeric cells. C15 contains 2384.1786. The ten literals in C24:C33 sum to 2384.1785. Their difference is **+0.0001 INR** before JavaScript or export. No formula or individual transaction allocation explains it. Undisclosed broker rounding is possible and unproven.

The importer reads 2384.1786 and displays -19168.1300 minus 2384.1786 = -21552.3086 before separate adjustments. Substituting the components would give -21552.3085. Both display as -21552.31. The equity records and CSV/XLSX layouts contain no aggregate charge or net field. There is no observed effect on gross P&L, holdings, cost or valuation. Preserve the reported total and component precision, flag the residual and round once for display. No oracle adjustment.

## Build and dependency exceptions

**Build.** The verified Stage 2 logs show that npm.cmd run build failed in Vite configuration loading before bundling. The checkout has the documented template. A real Firebase Web app configuration is required. The synthetic build used a separate process and output directory and cannot establish production configuration parity. Neither build was rerun in this read-only review. The owner can verify compilation in a separately configured environment with legitimate non-production Web settings and return redacted results. Production parity requires evidence from the intended environment.

**Dependencies.** Fresh production audit exited 0 with zero findings. Full audit exited 1 with two moderate findings on one development chain. Typography 0.5.20 pins selector parser 6.0.10. The root parser is 6.1.6. Tailwind registers animate only. No production or broker input path to the nested parser was identified. Both advisories concern CPU exhaustion during selector parsing. Version 6.1.6 covers both 6.x ranges. See [GHSA-rj75-hqrm-r3gf](https://github.com/advisories/GHSA-rj75-hqrm-r3gf) and [GHSA-67xj-gfww-g738](https://github.com/advisories/GHSA-67xj-gfww-g738). Review removal of the unused plugin or a compatible parent update separately. No forced downgrade or update performed.

## Preservation and next decisions

The full entry status, 3,410 path hashes and six external input hashes are recorded in repository-checkpoint.json. The two Stage 2 self-reporting files created after its own status snapshot were verified against their final digests. The final verification records the status delta and secret-pattern scan limits. Historical integrity is relative to the supplied checkpoints. The earlier malformed external patch reference remains unverifiable and was not used.

See remaining-owner-actions.json for the narrowly scoped proposal, outstanding evidence and decision requests. This review grants no independent acceptance or release approval.

