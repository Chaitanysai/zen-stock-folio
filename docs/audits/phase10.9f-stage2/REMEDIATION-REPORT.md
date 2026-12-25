# Phase 10.9F Stage 2 | Importer remediation

**Four fixes implemented. Engineering verification finished with exceptions. Unqualified engineering completion withheld.** The standard build failed its Firebase configuration check. The online dependency audit found two moderate issues. No independent acceptance or Stage 3 work was performed.

## What changed

| Prior reproduction from 10.9E and Stage 1 | Stage 2 engineering result |
|---|---|
| E01 Removing the open trade dropped 144 HEROMOTORS units | The original Scrip Level row 149 survives once as summary-open-unresolved. The dialog stores 367 records with a reconciliation warning. The row has no invented date, fill or confirmed price. Reported amounts remain separate. |
| E02 Increasing the price by INR 1 without changing gross cost admitted an INR 144 inconsistency | Gross buy diagnostic, one blocking error, zero stored rows. Both inclusive boundaries and just-outside cases are covered. |
| E03 Punctuation or ordering changed the winning identity | Duplicate Trade ID variants block in either order. Under the owner's revised policy Trade ID 10 and Execution ID 11 coexist. Order, transaction and reference are separate. Repeated Note or Notes fields are exempt. |
| E04 Sale Value behaved differently from Sell Value | Single aliases agree across four quantity and four value names in both directions. Full sales close. Partial and excessive legs cannot silently become buys. Both conflicting alias controls block with zero rows. |

The prior failures are historical evidence. Current measurements come from this implementation run. The separate decimal XML calculator matched the earlier 10.9E oracle. This comparison checks the arithmetic and does not constitute independent acceptance.

### Source and tests

- `src/lib/portfolio/headerSchema.ts` adds canonical header and collision rules.
- `src/lib/portfolio/csvImport.ts` applies them to CSV mapping and lifecycle.
- `src/lib/statementImport.ts` reconciles controls, checks gross amounts and keeps identities distinct.
- `src/data/sampleData.ts` types the new basis, provenance and identity fields.
- `src/lib/portfolio/positions.ts` keeps summary exceptions outside counted positions.
- `src/components/ImportTradesDialog.tsx` preserves worksheet offsets and surfaces ambiguity and reconciliation messages.
- `src/components/ExportPortfolio.tsx` retains review rows and separates reported and counted amounts.
- `src/lib/portfolio/csvImport.test.ts` and `src/lib/statement109d.test.ts` cover corrections and regressions.

The owner explicitly extended scope to the model, positions and export. No page or style files changed.

## Original workbooks and reconciliation

INR amounts from the supplied files only. No live prices were queried.

| Source | Confirmed units | Cost | Market | Unrealised | Gross realised |
|---|---:|---:|---:|---:|---:|
| Groww | 144 | 21,951.36 | 14,561.28 | -7,390.08 | 17,546.97 |
| Zerodha | 202 | 80,219.74 | 65,076.70 | -15,143.04 | -19,168.13 |
| Combined | 346 | 102,171.10 | 79,637.98 | -22,533.12 | -1,621.16 |

The 346 units comprise HEROMOTORS 144, SILVERBEES 122 and TEMPSENS 80. Original 19,669 units equal 19,323 closed plus 346 counted. Reported gross and calculated realised P&L agree in each download. Market less cost gives the unrealised result. Groww charges of 12,104.17 leave 5,442.80. Zerodha reported charges of 2,384.1786 leave -21,552.3086 before separate adjustments of -1,113.8782. Components sum to 2,384.1785. The 0.0001 difference remains unexplained. Forty aggregate sales have no execution dates and stay out of dated chart results.

Across 368 Groww trade rows the pre-change maximum gross residual was 1.4551915228366852e-11 INR. Open cross-sheet differences were zero. Gross legs use the inclusive 0.011 INR tolerance before display rounding. Corresponding open buy prices use 0.005 INR. See e02-price-consistency-verification.json for relationships and treatment of charges.

**Missing-detail control.** Zero confirmed execution-derived open units, 202 supported Zerodha aggregate units and 144 unresolved Groww units. The reported market total remains 79,637.98 including 14,561.28 excluded. The reported 21,951.36 basis remains unconfirmed. Counted cost 80,219.74 and market 65,076.70 give -15,143.04 unrealised. Gross realised remains -1,621.16. Acquisition history needs supporting evidence. The condensed browser fixture places the control at row 143. Internal Active and zero placeholders are compatibility fields. The exclusion, warning and unknown cost govern valuation.

## Protected regressions

| Family | Result |
|---|---|
| R109C-01 | Pass. Structural Zerodha recognition survives reversal and rejects lookalikes. |
| R109C-02 | Pass. 41 aggregate records produce 40 closed components and both open balances. No invented dates. |
| R109C-04 | Pass. All 140 ISIN groups match. Of 19 unmapped rows, 18 historical sales retain 2,225.05 gross contribution. |
| R109C-06 | Pass. The one-unit rights exception with typed #NUM! at I49 creates no holding. Four nonfinancial lines remain excluded. |
| F108-03 | Pass. Break-even closes as Sold without invented profit or loss. |
| F108-05 | Pass. Conflicting revisions survive for review, neither counted. Replay and distinct fills remain separate. |

Seeded tests covered 1,600 permutations over 400 partial, full, excess and conflicting cases, 30 reorderings per broker and 50 additional order probes. No property failures. See quantity-conservation.json and transaction-identity-verification.json.

## Verification and limits

- Integrated Vitest passed 2,093, failed 0 and skipped 27 across 172 passing and three skipped files. No emulator writes. Final focused run passed 174 across eight files with no skips or failures. These runs overlap. Earlier runs and filter skips are in engineering-verification.json.
- Application and Functions TypeScript passed. Initial lint found one redundant regex escape. Final lint and focused tests passed after removal. Integrated tests started before that equivalent regex cleanup.
- Standard build exited 1 for absent Firebase configuration. The isolated synthetic build exited 0 with Zod annotation, mixed lightweight-charts import and chunk size warnings. Production configuration remains unverified.
- Registry DNS failed on the first audit. Online retry exited 1 with two moderate findings involving @tailwindcss/typography and postcss-selector-parser. No high or critical findings and no upgrades.
- Seven dialog controls, four genuine downloads, four conflict checks and four summary-review downloads ran in isolation. Separate CSV and OOXML read-back matched 366 Groww sales and 40 Zerodha sales in all four original raw and reconciled outputs of 409 rows each. See downloads.json and export-verification.json.
- Twenty Chrome views covered overview, holdings, analytics, charts and export across light and dark at native 100% and 200%. No page errors, unnamed visible buttons by heuristic or document/main overflow. Four review views verified warning and inspector details. Compact rows at 200% require opening the inspector for quantity. Earlier harness attempts assumed inline quantity and then selected historical rows too. The final harness targets the excluded row and verifies 144 units and unknown entry price and date. These are geometry and interaction checks with isolated storage, without pixel comparison, screen reader certification or production connectivity.

## Reproduction and preservation

Run from the repository root in an isolated copy to avoid replacing evidence. Set GROWW_BOOK and ZERODHA_BOOK to the original read-only XLSX files, ZF_FIXTURES to the protected fixture directory and PYTHON to the Python 3.13 executable. Verify hashes against starting-state.json. Use the existing Node dependencies, Playwright and Chrome. Follow the commands and exit codes in engineering-verification.json, using final harness versions. Run oracle.py with Python, then package.py for comparisons and preserve.py final for the inventory. The latter requires the same Git checkpoint. Historical failed harness versions are described above.

Branch release/zenfolio-c2, HEAD d884a58729435e906b24c9399b264dc665ff2c46, empty index. The 3,312 prior paths were compared using the 10.9D checkpoint and manifest. For the 38 additional 10.9E and Stage 1 files the comparison starts at Stage 2 entry. The older external patch inventory was not used as proof. Both workbooks and four protected inputs were rehashed. See repository-preservation.json and changed-path-manifest.json for scope and digests. The manifest omits its own recursive digest. No staging, commit, push, merge, deployment or historical cleanup. Stop for owner review.

