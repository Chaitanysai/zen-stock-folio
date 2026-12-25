# Phase 10.9F Stage 2.2 | Import admission and scope correction

**The messaging correction is implemented. The existing browser regression passed. A supplemental readability check failed because the dialog requires horizontal scrolling.** This remains open for owner review. No layout correction, independent acceptance or Stage 3 work was undertaken.

## Exact change

In src/components/ImportTradesDialog.tsx line 263, the prior sentence “Only confirmed listings with cost and quantity are imported.” was replaced with the following text.

> We import confirmed trades. We may also save unverified opening balances for review, outside confirmed totals. Missing trade details, purchase dates and costs remain unknown.

The existing P&L and duplicate guidance remains. Substituting the old text in memory reproduced the starting SHA-256 byte for byte. No class, control, label, parser, admission condition, financial logic, export or test changed.

## Admission and scope

Stage 2 originally allowed only minimal dialog messaging. Retaining physical worksheet offsets and distinguishing blocking errors from quarantined issues at lines 158–166 went beyond that scope. The former supports correct source references. The latter allows supported summaries to survive quarantined details while blocking errors still stop import. The earlier three-file follow-up did not name the dialog. Stage 2.2 expressly authorizes preserving that behavior under Q1 Option B. This subsequent authorization leaves the historical finding intact. No further scope expansion was used.

The missing-detail exercise saved one HEROMOTORS summary with 144 units, unknown cost and no entry date, trade ID or execution ID. The zero placeholder is excluded from confirmed calculations. The dialog alert reports the source, units and reported market value. The inspector shows unknown price and date. Repeating the file left 409 rows with one such summary. The standard import control still uses the generic label “Trade” for the preview count. The explicit review alert and export classification identify the exception.

## Verification results

| Check | Observed result |
|---|---|
| Focused dialog | 3 passed, 0 failed, 0 skipped |
| Relevant integrated suites | First run 173 passed, 1 timed out, 0 skipped. Identical retry 174 passed, 0 failed, 0 skipped across 8 files |
| Application TypeScript and ESLint | Both exited 0 |
| E01, E02, E03, E04 | All passed. Missing basis stays excluded, the INR 144 mismatch is rejected, separate execution IDs survive and sale aliases agree |
| Six protected families | All passed. Seven named tests including both rights and cell-type controls are in protected-regression-results.json |
| Existing Chrome regression | Passed 20 route views and 4 review inspector checks across light and dark at native 100% and 200% zoom |
| Actual raw and reconciled downloads | All 4 original and 4 missing-detail CSV/XLSX read-backs passed and agreed with Stage 2.1 |

The CSV order test reached the 5-second limit while other jobs ran. Its isolated run and subsequent suite run passed without changing assertions or timeouts. The cause was not independently established. Counts overlap. See engineering-verification.json for commands, exits and test names. Tests used existing protected fixtures, isolated storage and mocked connections.

### Dialog readability

Both themes showed the revised copy and alert at 320, 390, 768 and 1440 CSS pixels. The dialog had an accessible title and description, a fieldset legend and an enabled submit action. Submission at 320 pixels preserved the review record in both themes. The additional fit check failed in all eight views. The old and new paragraphs each extended beyond the visible area. With the statement preview loaded, content width was 887 pixels against client widths of 294, 364 or 670 pixels. The longest text line grew from about 795 to 827 pixels. The new paragraph occupies two lines instead of one.

A separate same-DOM comparison temporarily substituted the old wording for measurements. Outer width, height and scroll width were unchanged in all eight comparisons. This confirms geometry parity only. It does not resolve horizontal reading or constitute a screen-reader audit. A layout change needs separate approval.

## Broker and export reconciliation

Protected fixture assertions and the four original read-backs match the Phase 10.9E oracle. Groww matched 140/140 ISIN groups and realised INR 17,546.97. Zerodha realised INR -19,168.13. Together they realised INR -1,621.16.

| Scenario | Confirmed units | Review units | Confirmed cost INR | Market INR | Unrealised INR |
|---|---:|---:|---:|---:|---:|
| Original | 346 | 0 | 102,171.10 | 79,637.98 | -22,533.12 |
| Missing open detail | 202 | 144 | 80,219.74 | 65,076.70 | -15,143.04 |

Original holdings comprise HEROMOTORS 144, SILVERBEES 122 and TEMPSENS 80. When detail is absent, HEROMOTORS reported cost 21,951.36 and reported market 14,561.28 remain separate. All four review downloads show one uncounted summary and no invented trade history. The prior decimal check found Zerodha Equity C15 at 2,384.1786 against 2,384.1785 for C24:C33. This upstream INR 0.0001 difference remains unchanged.

## Historical and repository limits

The pre-Stage 2 source copies for the following paths are unavailable. The historical hashes, current hashes and evidence needed for exact attribution appear in historical-baseline-limitations.json.

- src/components/ExportPortfolio.tsx
- src/components/ImportTradesDialog.tsx
- src/lib/portfolio/csvImport.ts
- src/lib/portfolio/positions.ts
- src/lib/statementImport.ts

This limits historical line attribution and does not establish unauthorized changes. The exact Stage 2.2 edit is independently identifiable from its entry checkpoint. The standard build configuration gap and prior two development dependency findings were outside this phase.

Branch release/zenfolio-c2 and HEAD d884a58729435e906b24c9399b264dc665ff2c46 were preserved. Of 3,434 earlier paths, only the authorized dialog changed. Both workbooks, four protected inputs and all earlier evidence matched entry hashes. The index remained empty. No commit, push, merge, deployment or live database write occurred. Stopped for owner review.

