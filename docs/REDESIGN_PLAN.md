# Proposed roadmap | no implementation authorized

ZF-006 is a blueprint. Before implementation require owner direction, an approved OpenSpec proposal and explicit scope. Roll back by reverting the affected phase in V2. Keep snapshots, selectors and backend contracts stable.

Phase | Dependency | Work | Exit evidence
---|---|---|---
A | Approved blueprint and token policy | Alias tokens and typography | Both themes, portals and contrast reviewed, no font requests
B | A and navigation decision | Responsive shell and navigation | Keyboard, deep links, mobile safe area and Add Trade reachable
C | A, shell boundaries from B and financial rulings | Unit-aware displays and verified fixes | Domain and component regressions for 007,008,015,019-021,025,028,029,031. No mixed raw totals
D | A-C and allocation definition | Dashboard cards and charts | Empty, one, many, stale and missing states with accessible equivalents
E | B-D | Connect dashboard to existing data | Totals reconcile and interactions survive all widths in both themes
F | E and agreed review pack | Hydrogen independent review | Annotated differences with severity, evidence and decision owner
G | F | Correct and retest | High risks closed, scoped suite green, inherited failures tracked
H | G and separate scope approval | Extend by screen, starting with tables and forms | Each migrated screen passes checklist with feature parity
I | H and release review authorization | Visual, functional, accessibility and security review | Signed evidence including build, recovery, isolation and unresolved risks. Deployment separate

## OpenSpec readiness | 19 Dec 2026

Root AGENTS.md section 6 requires a proposal for design decisions, new features, dependencies, schema changes or roughly three or more files. The overlapping openspec/changes/zf005-design-governance/ already contains proposal.md and tasks.md. Both remain pending. No nested instructions, spec tree, delta template, local validation script or naming rule beyond changes/<name>/ found. Lowercase hyphenated name and proposal.md follow the existing example. tasks.md is explicitly referenced by the root rules. No repository-mandated CLI command or delta format established.

- [ ] ZF-006: reference the existing proposal, preserve features, flag uncertain contracts and document blueprint variants. No implementation.
- [ ] Before ZF-007 implementation: reconcile overlap, update proposal scope and tasks, document affected behavior, acceptance tests and rollback. Confirm any additional delta or validation requirements with the maintainer. Record explicit owner approval.
- [ ] Implement only from approved tasks, verify tests and diffs, obtain review and archive only after completion. No permission to deploy.
