# Phase 10.5 financial reconciliation

## Why

The Phase 10.4 independent audit found that an undated RELIANCE opening contributed ₹1,200 without reliable lineage and one TWIN sale retired two purchases. Raw JPL downloads overstated the counted opening by ₹480. Unresolved parent links, conflicting executions and inaccurate chart notes also obscured uncertainty.

## What Changes

- F104-01 and F104-02. Evaluate candidate relationships across the ledger before assigning any sale quantity. Preserve undated purchases individually. Show unresolved balances for review and exclude them from confirmed totals.
- F104-04. Validate parent and execution identities before allocation. Preserve conflicting originals and distinguish supported corrections from uncertain revisions.
- F104-03. Separate historical quantity and amounts from effective quantity and value, known closures, unresolved quantities, reconciliation status, inclusion and reasons in both export formats.
- F104-05. Explain omissions with the actual missing inputs and reconciliation issues.

## Capabilities

### New Capabilities

- `financial-reconciliation` specifies shared quantity and eligibility rules for existing surfaces.

## Impact

Limit work to affected import, reconciliation, valuation, display and download paths, tests and local audit evidence. Preserve storage, APIs, dependencies, the Phase 9.2 layout, themes and accents. Use synthetic data and isolated local emulators. Historical OpenSpec investigation remains separate and read-only. No release actions.
