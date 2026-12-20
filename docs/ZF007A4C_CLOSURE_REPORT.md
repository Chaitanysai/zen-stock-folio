# ZF-007A.4C | Final Phase A acceptance-condition closure

PASS for the bounded A4C engineering conditions. Recommend owner review for Phase A acceptance with the recorded temporary exceptions. No owner sign-off, checkpoint or future work authorized.

Branch v2-baseline at 0c2ca51e8346ef6c0a7b819de8ac1559b390c412. A3R entry 26 modified / 147 untracked, A3R end 29 / 199 verified from end-status.txt and identical A4C entry. These counts describe successive stages. Final A4C 40 modified / 238 untracked (+11 tracked paths, 32 PNG, two results files and five reports). No staged changes or remotes. No checkpoint created. Source SHA-256 bbf9af8a250f38156c832c521ccac10b1035fd6991992f2f608fa08baf23d8f9 in E:\Projects\Zen-Stock-Folio\ZenFolio-V2\.zf\recovery\bbf9af8a250f38156c832c521ccac10b1035fd6991992f2f608fa08baf23d8f9.json identifies the tested working files independently of HEAD.

The historical A3R report describes entry. Its preserved E:\Projects\Zen-Stock-Folio\ZenFolio-V2\.zf\recovery\zf007a3r-pre-1797700200\end-status.txt matches A4C entry.txt exactly. Already dirty paths include the probe, OpenSpec records and progress journal. No changes to prior reports.

Snapshot E:\Projects\Zen-Stock-Folio\ZenFolio-V2\.zf\recovery\zf007a4c-pre-20261220-0459 with manifest SHA-256 d36b386124da43362b1c3fc3e5eb1fa3067b6f1d81e3db70a570447895365e7d. With separate rollback approval, stop local services, verify HEAD and snapshot copies against manifest.json and current targets against final.json. Preserve later edits separately and stop on drift. Copy only affected originals from files/ to matching V2 paths. Compare restored hashes and entry.txt, retaining new evidence separately. tracked.patch is a reference, never layer it over restored files. No changes to ../app.

Protected original 316/316 manifest hashes matched. Unchanged status includes 22 tracked changes, six previously recorded untracked entries and 331 additional untracked paths listed separately in uncovered.txt. No content verification of uncovered files. No writes to original.

## Implementation and evidence

E:\Projects\Zen-Stock-Folio\ZenFolio-V2\src\components\BrokerSyncCard.tsx and E:\Projects\Zen-Stock-Folio\ZenFolio-V2\local\theme-check.mjs are the only changes in the 309-file source inventory since b3932ac0537e353023cf4a225d6301f917bf38287dbe0c401cdbf8a84a95d341.

BrokerSyncCard.tsx section and the immediately adjacent .glass-card now resist vertical shrink via shrink-0 and [&+.glass-card]:shrink-0. The existing Index.tsx holdings stack is the sole vertical scroller. With overflow-hidden and default flex shrink, guidance previously extended beyond the card. The broker-only trial restored guidance but compressed the 344px table to 226px and left no wheel travel at 320. The adjacent selector is component-local. No global stack, copy, authentication, financial or integration changes. local/theme-check.mjs is the only tooling change.

At 320x740 and 320x568, guidance ends at 399.50 within 415.50. Content and visible height both 341. Wheel scroll on the parent reaches 119 and 291 respectively, card scroll stays zero. A3R 1797721796900 screenshots and settled probe 1797721989325 historically showed 399.50 vs 356.55, content 341 vs visible 282. Original onset remains unknown. Historical card overflow hidden, 0 wheel movement. The broker-only trial also compressed the short-height table to 54 of 344px. Final table height at 320 is 344 of 344. At maximum scroll, guidance bottom is 280.50 or 108.50 on the short viewport. The 14px gap is preserved.

Viewport in both themes | Guidance / panel bottom | Content / visible | Wheel travel | Page X excess
---|---|---|---|---
| 320x740 | 399.5 / 415.5 | 341 / 341 | 119 | 0 |
| 390x844 | 365.125 / 381.125 | 306 / 306 | 0 | 0 |
| 768x1024 | 270.25 / 286.25 | 211 / 211 | 0 | 0 |
| 1024x900 | 276.25 / 292.25 | 211 / 211 | 0 | 0 |
| 1440x960 | 258.375 / 274.375 | 193 / 193 | 0 | 0 |
| 320x568 | 399.5 / 415.5 | 341 / 341 | 291 | 0 |

Across both themes and six sizes each, 60 center hit tests passed after scrolling controls into view. Import and Add Trade opened and dismissed by Escape in every case. Row actions tested by hit point, not by executing operations. Last row reached after normal wheel at both 320 heights. No page horizontal excess or new nested vertical scroll observed. No file import or live sync.

Run 1797723322318 contains 16 reviewed acceptance PNGs with 12 initial states and four wheel views. Exclude 16 diagnostic images from 1797723152344. A3R comparison 1797721796900 at 320x740, both themes. See ZF007A4C_SCREENSHOT_MANIFEST.md for individual hashes and measurements. Earlier captures were retained. No matching pre-A zoom evidence.

Accepted local evidence E:\Projects\Zen-Stock-Folio\ZenFolio-V2\docs\screenshots\zf007a4c\1797723322318 and results.json. First attempt 1797723152344 retained for diagnosis only. Reports under docs: docs/ZF007A4C_CLOSURE_REPORT.md, docs/ZF007A4C_GOVERNANCE_RECONCILIATION.md, docs/ZF007A4C_VERIFICATION_REPORT.md, docs/ZF007A4C_SCREENSHOT_MANIFEST.md, docs/ZF007A4_ACCEPTANCE_HANDOFF.md.

## Anti-AI-Slop Quality Assessment

Direct observation in both themes shows the same heading scale, controls, restrained panel edges and row spacing. The full guidance fits above the table. Small screens trade simultaneous row visibility for normal scrolling. No decoration, additional cards, gradients, motion, visual tokens or brand assets changed. Compact shell title and existing table horizontal scrolling remain. ZF-007A.3 on 19 Dec 2026 reported 84/100. The owner-supplied ZF-007A.4C brief received 20 Dec 2026 records Hydrogen ZF-007A.3V CONDITIONAL PASS, 88/100 and craftsmanship 5/5 after 44 images plus eight comparisons. Exact 3V issue date and standalone report unavailable. These historical assessments do not certify engineering tests or Git state. See ZF007A3R_SCREENSHOT_MANIFEST.md. The final dashboard separately requires 90+ and the Anti-AI-Slop gate.

## Verification

Isolation and both TypeScript projects passed. Vitest passed 219/219 scoped, 2/2 theme (15 filtered), 16 broker and 8 portfolio table tests. Table suite emitted a dialog description warning. ESLint exited 1 with 12 errors and 14 warnings. All 26 match inherited file, severity, rule, message and multiplicity, ignoring coordinates. Zero new diagnostics. The prior 17 snapshot duplicates remain separate. Build guard intact, production build deliberately not rerun.

13/13 destinations per theme, 12 authentication selection states at 320, 390 and 1440, persisted theme after reload, open dialog theme switch, select list, six dialog returns and sign-out exercised. Reduced motion recorded zero running after 100ms in both themes. Account Escape still returns BODY. A3R six invalid and eight focus cases are historical.

Synthetic sample checks found 2.1K portfolio and 2.0K invested (INR 2100 and 2000 expected), +INR 100 unrealised, +5.0%, +INR 40 realised, two open and one closed. Display checks use compact strings, not an independent ledger recomputation. Created ZFNEW at 120 with quantity 3, edited to 4, observed 4 after reload and checked the sample again without ZFNEW.

Launcher exit 0. Only loopback origins 5197, 9099 and 8188 recorded. No blocked requests or page exceptions recorded. Console categories CSP 54, resource 67 and AI disabled 2 vs A3R 30, 43 and 2. Counts increased in this expanded run. No new category, exact causes unverified. Ports 5197, 9099, 8188 and 8789 available after shutdown.

Screen readers, device keyboards and genuine zoom were not verified. Inherited account focus and shell targets remain B, charts D/E and wider controls H. No real account, token, synchronization, real market data, production build or deployment. ZF-UX-020 and ZF-UX-031 remain open Phase C financial release blockers.

ZF-AQA-003 remains open under a temporary Phase A exception only. CSS zoom 2 compresses cards, truncates Dashboard and may detach the plus sign. A2 to A3R showed no worsening. No matching pre-A capture or verified provenance. Genuine 200% browser-menu zoom remains untested. Before D/E acceptance verify both themes with real browser zoom and separately with equivalent narrow CSS viewports. Record reflow, readable headings, intact financial signs, currencies and amounts, no lost content or inaccessible controls. Neither CSS zoom nor resizing proves browser zoom or accessibility compliance.

Dedicated categorical direction approved. Exact HEX values are provisional until D/E contrast, adjacency and color-vision testing. Preserve signed gain, loss and warning semantics.

## Governance reconciliation

Absolute document | Prior inconsistency | Correction and current authority | Line | Check
---|---|---|---|---
| E:\Projects\Zen-Stock-Folio\ZenFolio-V2\docs\PROJECT_CONTEXT.md | Legacy baseline only | Current scope and handoff pointer | 1 | PASS |
| E:\Projects\Zen-Stock-Folio\ZenFolio-V2\docs\DECISIONS.md | Older undecided defaults | 18 binding decisions and historical separation | 1 | PASS |
| E:\Projects\Zen-Stock-Folio\ZenFolio-V2\docs\DESIGN_SYSTEM.md | Approval and dark default stale | Light default, preference retention, semantic implementation and provisional palette | 1 | PASS |
| E:\Projects\Zen-Stock-Folio\ZenFolio-V2\docs\DESIGN_QUALITY_CHECKLIST.md | Only baseline and future gates | 51 baseline, 84 and 88 historical reviews, separate 90+ and zoom gate | 1 | PASS |
| E:\Projects\Zen-Stock-Folio\ZenFolio-V2\docs\DASHBOARD_BLUEPRINT.md | Owner choice and denominator stale | Priced exposure, coverage, separate units and asset classes | 1 | PASS |
| E:\Projects\Zen-Stock-Folio\ZenFolio-V2\docs\RESPONSIVE_LAYOUT_SPEC.md | Drawer and URL choices pending | Approved drawer and validated history, mandatory real zoom | 1 | PASS |
| E:\Projects\Zen-Stock-Folio\ZenFolio-V2\docs\REDESIGN_PLAN.md | Roadmap denied implementation | A2 through A4C sequencing, separate future gates | 1 | PASS |
| E:\Projects\Zen-Stock-Folio\ZenFolio-V2\docs\UX_ISSUE_REGISTER.md | No QA crosswalk | 13 QA dispositions linked without renumbering | 43 | PASS |
| E:\Projects\Zen-Stock-Folio\ZenFolio-V2\docs\HANDOFF.md | Old emulator handoff | Live identity, counts, safety, scope, next decision | 1 | PASS |
| E:\Projects\Zen-Stock-Folio\ZenFolio-V2\docs\REDESIGN_PROGRESS.md | Historical progress only | A4C outcome and supersession | 1 | PASS |
| E:\Projects\Zen-Stock-Folio\ZenFolio-V2\docs\ZF007A_RECOVERY_PROGRESS.md | No C1-C7 entry | Snapshot and local verification trail | 72 | PASS |
| E:\Projects\Zen-Stock-Folio\ZenFolio-V2\openspec\changes\zf005-design-governance\proposal.md | A2 scope only | A3R, A3V, exception and closure | 1 | PASS |
| E:\Projects\Zen-Stock-Folio\ZenFolio-V2\openspec\changes\zf005-design-governance\tasks.md | Duplicate unchecked R2–R7 | Evidence-backed completion and open gates | 36 | PASS |

Reread all 13 current records. Searched approval, authorization, default, denominator, palette and handoff language. Historical statements remain explicitly contextualized. R2/R3 and R4-R7 each have completion evidence without conflicting unchecked entries. Eight future gates remain unchecked including real zoom, owner acceptance and checkpoint. 31 distinct canonical UX IDs retained, with 13 QA dispositions. The active handoff supersedes the archived text preserved in the snapshot. Earlier engineering reports unchanged.

Decision and binding status | Location in docs/DECISIONS.md and related record | Implementation / phase | Further authorization
---|---|---|---
| 1. Overall visual design approved with refinements. | L3 and docs/REDESIGN_PLAN.md | A implemented, dashboard D/E | Yes for future work. Phase A acceptance separate. |
| 2. Light default for new users; preserve valid saved theme preferences. | L4 and docs/DESIGN_SYSTEM.md | A verified | None for this decision. Phase A acceptance separate. |
| 3. Sector allocation based on current priced market exposure. | L5 and docs/DASHBOARD_BLUEPRINT.md | C planned | Yes for future work. Phase A acceptance separate. |
| 4. Separate incompatible currencies unless verified FX exists. | L6 and docs/DASHBOARD_BLUEPRINT.md | C planned | Yes for future work. Phase A acceptance separate. |
| 5. Incomplete valuation uses priced subtotal with coverage disclosure. | L7 and docs/DASHBOARD_BLUEPRINT.md | C planned | Yes for future work. Phase A acceptance separate. |
| 6. Suppress actionable signals from stale or unavailable quotes until verified. | L8 and docs/DASHBOARD_BLUEPRINT.md | C planned | Yes for future work. Phase A acceptance separate. |
| 7. Separate equity and F&O financial breakdowns. | L9 and docs/DASHBOARD_BLUEPRINT.md | C planned | Yes for future work. Phase A acceptance separate. |
| 8. Approved proposed navigation architecture. | L10 and docs/RESPONSIVE_LAYOUT_SPEC.md | B planned | Yes for future work. Phase A acceptance separate. |
| 9. Approved section URL parameters and browser history behavior. | L11 and docs/RESPONSIVE_LAYOUT_SPEC.md | B planned | Yes for future work. Phase A acceptance separate. |
| 10. Preserve the existing ZenFolio LogoMark. | L12 and docs/DASHBOARD_BLUEPRINT.md | A preserved | None for this decision. Phase A acceptance separate. |
| 11. Direct Mintora fidelity verification waived. | L13 and docs/DECISIONS.md | Waived | None for this decision. Phase A acceptance separate. |
| 12. Phase A implementation only. | L14 and openspec/changes/zf005-design-governance/tasks.md | A only | None for this decision. Phase A acceptance separate. |
| 13. Targeted Phase A corrections approved. | L15 and openspec/changes/zf005-design-governance/proposal.md | A3R complete | None for this decision. Phase A acceptance separate. |
| 14. Verified inherited accessibility defects may be temporarily deferred to their assigned phases. | L16 and docs/UX_ISSUE_REGISTER.md | Temporary B, D/E, H | Yes for future work. Phase A acceptance separate. |
| 15. Dedicated categorical chart palette direction approved. Exact HEX values remain provisional pending contrast, adjacent-category distinction and color-vision testing during Phase D/E. | L17 and docs/DESIGN_SYSTEM.md | D/E proposed values | Yes for future work. Phase A acceptance separate. |
| 16. ZF-AQA-003: Temporary deferral to Phase D/E approved, with mandatory genuine browser zoom verification before Phase D/E acceptance. | L18 and docs/RESPONSIVE_LAYOUT_SPEC.md | Open D/E verification | Yes for future work. Phase A acceptance separate. |
| 17. ZF-AQA-006: Minimal targeted holdings clipping correction approved. | L19 and docs/UX_ISSUE_REGISTER.md | A4C verified | None for this decision. Phase A acceptance separate. |
| 18. Governance-document reconciliation approved. | L20 and docs/HANDOFF.md | A4C reconciled | None for this decision. Phase A acceptance separate. |

## ZF-007A.4C | QA dispositions

Local QA references supplement the canonical IDs above. A3R evidence is in ZF007A3R_VERIFICATION_REPORT.md. A4C evidence is in ZF007A4C_VERIFICATION_REPORT.md.

QA | Canonical relationship | Evidence and provenance | Status and assignment
---|---|---|---
ZF-AQA-001 | ZF-UX-013 trade form | A2 mobile toast covered heading, origin uncertain. A3R six invalid cases | Resolved A
ZF-AQA-002 | ZF-UX-001 tokens | Panel foreground conflict. A3R 6.38 and 8.68 after shared correction | Resolved A
ZF-AQA-003 | Dashboard reflow | A2 and A3R simulated zoom compression, origin unknown | Open, temporary exception 16, real browser zoom mandatory D/E
ZF-AQA-004 | ZF-UX-017 related keyboard behavior | Inherited account Escape to BODY in A3R | Open B
ZF-AQA-005 | Navigation and ZF-UX-013 related | A3R settled 44px shared controls. Smaller legacy shell, chart and custom controls | Shared fix passed, inherited exceptions B, D/E and H
ZF-AQA-006 | ZF-UX-023 and 005 related | A3R guidance cut at 320, introduction unknown | Corrected A4C, both themes, 12 viewport cases and four wheel captures
ZF-AQA-007 | Chart hover | Bright overlay in A2 dark tooltip, onset unknown | Open D/E
ZF-AQA-008 | Categories | Existing semantic reuse in dense chart, provisional overflow | Direction approved, HEX and accessibility tests open D/E
ZF-AQA-009 | Inline error | Existing ticker wrap in A3R dark error | Open H
ZF-AQA-010 | Tooling | 17 duplicate preserved-file lint identities separated in A3R | Reconciled, retain application diagnostics
ZF-AQA-011 | ZF-UX-020 | Legacy unavailable marks may signal stops | Open critical C release blocker
ZF-AQA-012 | ZF-UX-031 | Existing chart aggregation mixes currencies | Open C release blocker
ZF-AQA-013 | ZF-UX-021 | Repeated signed zero-like axis labels in A2, onset unknown | Open C and D/E


The complete standalone ZF-007A.3V report was unavailable. The supplied A4C instructions explicitly record the findings, scope and decisions. Sufficient for these bounded changes, insufficient to attest to the full independent report or its date. No OpenSpec design.md was present or created. No independent re-score.

## Owner decision

Next decision for the owner is whether to accept Phase A with decision 16 and the recorded exceptions. Separately authorize a checkpoint only after reviewing the full diff. Proposed contents are reviewed Phase A UI, theme and test files, isolated launcher and verification tooling, OpenSpec, canonical documents, reports and selected successful evidence with source inventories. Exclude ignored .zf snapshots, logs, credentials, environment files, caches, failed or superseded runs, unrelated edits and protected original. Preserve excluded evidence locally. No bulk staging. Phase B and release each need separate approval.
