# Phase 10.5 OpenSpec investigation

**OWNER DECISION REQUIRED** for historical disposition. No historical files changed.

The initial `openspec validate --all --strict --no-interactive` returned exit 1, 4 passed and 6 failed ([log](strict-before.log)). After adding the prospective Phase 10.5 proposal the same command returned exit 1, 5 passed and 6 failed ([log](strict-proposed.log)). The new change alone passed strict validation with exit 0 ([log](proposal-validation.log)). This adds one item without resolving any historical failure.

Each failed folder has proposal and task records but lacks a requirement delta. I inspected those records, the [10.4 inventory](../phase10.4/openspec-verification.json), path histories with `git log --all --oneline -- openspec/changes/<name>` and historical spec paths with `git log --all --name-only --pretty=format: -- 'openspec/**/spec.md'`. No corresponding delta appeared under these six names in locally available refs. Related implementation records and unrelated archived specs cannot establish the original approved wording.

| Change | Historical purpose | Local commits touching folder |
|---|---|---|
| c2-production-integration | Integrate C2 presentation and responsive shell across existing workflows while preserving backend contracts | b37a98a, adc0233 |
| fno-direction-costs | Establish explicit derivative opening direction and treatment of costs and unknowns | b37a98a, adc0233 |
| phase6a-integrity | Correct 5D-01 through 08 and UX-020/031 under the frozen presentation | b37a98a, adc0233 |
| phase7a-remediation | Correct ZF-7-01 through 10 including scoped valuation, write acknowledgement and routing | b37a98a, adc0233 |
| zf005-design-governance | Record design decisions and verify shared foundations, guidance and row visibility in both themes | b37a98a, 63f6fd6, 0c2ca51, 74385fa |
| zf007b-shell | Introduce validated query navigation, responsive destination groups and shared controls | b37a98a, adc0233 |

For each change the owner can identify an authenticated approved delta for separate restoration review, authorize a separately labelled retrospective specification review, or leave the failure open. The governance tasks include visible UI work, so a documentation-only classification is unsupported. No waiver, skip flag, deletion, archiving or reconstruction was applied. The prospective financial proposal does not authorize any historical disposition.
