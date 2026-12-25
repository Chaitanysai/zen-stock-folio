## Context

Use the exact locally held Phase 10.9C sanitized data. Check the inventory and both original digests before and after work. Mask account information and keep workbooks, private maps and raw intermediate data outside the repository. The external stage2.patch inventory digest contains 65 characters. Exclude that patch and inspect historical Git objects directly.

## Goals / Non-Goals

Recover evidence-backed statement semantics across the existing V2 pipeline. Preserve uncertainty and original inputs. Exclude inferred trades, a second calculation engine, UI redesign and historical restoration.

## Decisions

1. Inspect historical implementations before each correction. Trace routing from the dialog through csvImport and statementImport. Validate file structure, sheets, section markers and required fields together before choosing a route. Group original labels by canonical field before converting to keyed objects. Keep original cell types and cached formula validity through validation.
2. Separate statement balances from executions. Carry source, section, instrument, quantities, reported amounts and available dates through snapshot parsing. A statement balance can establish current exposure without establishing which purchase lot was sold. Require independent evidence and safe overlap checks before counting it. A scrip summary validates trade totals and contributes no second valuation.
3. Preserve source precision, separate charges and adjustments, and compare like measures only. Document rounding scale and tolerances from broker data before asserting results. Derive lifecycle labels from numeric results. Keep unknowns unavailable.
4. Inspect the union of incoming and existing records before deduplication. Group by scoped execution identity, retain provenance and distinguish identical repeats from incompatible economics. Recompute exclusions across imports. Expose unresolved reasons through the existing canonical result.
5. Prefer importer fixes. Before touching positions, valuation, transactionContract or brokers/merge, record a minimal failure, exact cause, why boundary correction fails, regression risk and a focused failing test.

## Risks / Trade-offs

Aggregate rows lack execution detail. Conflicting balances, ambiguous lot matches and unsupported corporate actions must remain visible and excluded where unproven. Fixture access is local. Missing or changed inputs block verification. Exercise reload and browser exports with isolated local state and network isolation. Skip and disclose any check that requires prohibited writes.

## Migration Plan

No database migration. Check legacy snapshots and new local round trips. Keep edits separable by defect and record before and after digests. Preserve the starting worktree and all historical evidence.
