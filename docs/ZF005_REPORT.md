# ZF-005 execution report | 19 December 2026

## 1-4. Partial | isolated documentation checkpoint

Verified V2 root `E:\Projects\Zen-Stock-Folio\ZenFolio-V2`, source `E:\Projects\Zen-Stock-Folio\ZenFolio-V2\src`, documentation `E:\Projects\Zen-Stock-Folio\ZenFolio-V2\docs\`, package.json, package-lock.json, src/index.css and src/styles/dashboard.css. Existing baseline directory contains 49 tracked PNGs. Standalone Git branch v2-baseline began clean at dbeba1a74e8fad2c35a57443f8283aefbf0cbc50. This report is part of its documentation checkpoint. Use git log -1 -- docs/ZF005_REPORT.md to resolve the resulting hash.

Protected sibling `E:\Projects\Zen-Stock-Folio\app` identified from parent inventory. No work performed there and no independent sibling Git or hash rescan under the V2-only restriction. No production requests, real credentials, package installs, application changes, pushes or deployment. Original baseline, manifest and both lockfiles excluded from changes.

Root AGENTS.md exists. docs/AGENTS.md and docs/EXISTING_FEATURES.md absent. ZF-002 supersedes ZF-001 runtime restrictions only for approved local emulators. Use Firestore 8188 in V2 instead of the generic 8080, 5197 with restricted bridge instead of historical proxy removal. Legacy handoff approvals and 316 imported files vs 1,266 historical digest scope must not be read as current verification. No matching original Hydrogen reports or Mintora image supplied. Prior 62/100 score remains unverified.

## 5-6. Stack and reuse

React 18.3.1, TS 5.8.3, Vite 5.4.21, Tailwind 3.4.17, Firebase 13.1.0, Cloudflare Pages Functions. Retain Radix primitives, Recharts 2.15.4, lightweight-charts 5.1.0, Lucide 0.462.0, Vaul 0.9.9, cmdk 1.1.1, Sonner 1.7.4, next-themes 0.3.0, react-hook-form 7.61.1, Zod 3.25.76 and tailwindcss-animate 1.0.7. Neither motion nor framer-motion found at root. No scanned direct references for @google/generative-ai, @hookform/resolvers or date-fns. Review only. Full declaration, resolution and source evidence in DEPENDENCY_REGISTER.

## 7-9. Findings

22 registered items, including 17 preserved, four additional supplied findings and one newly isolated Charts currency issue. These include preferences and hypotheses. Confirmed USD row mislabelling in text and speech, raw currency mixing in Charts, badge 3 with zero strategies, misleading zero or entry fallbacks, tiny tick rounding and the missing 100% ring. Sold ZFGAMMA contributes 7.41% in Charts. Approve scope before changing inclusion. See FINANCIAL_PRESENTATION_AUDIT and UX_ISSUE_REGISTER for source lines, tests and distinctions.

## 10-12. Evidence

22 light PNGs verified for dimensions and PNG end marker. Six priority views covered. Duplicate controls, tablet icon rail, narrow mobile fields, visible keyboard focus and horizontal table scrolling. Dense 14-row fixture shows long-name truncation, four-sector ring, FX exclusions, USD formatting defect and absent futures mark. Empty views show explicit messages. Stale replay unavailable. Manifest records each state and retry.

## 13-16. Proposed direction

Light-first, matching dark system with calibrated text colors, semantic aliases, 4/8 spacing, 44px targets and original components. Inventory and adoption matrix cover 27 surfaces. Use CSS state transitions of 80-240ms, immediate financial updates and reduced motion. No dependency additions, purchases, licensed material adaptation or independently verified external license claims.

## 17. Documentation created or extended

- Created `E:\Projects\Zen-Stock-Folio\ZenFolio-V2\docs\DESIGN_RESOURCES.md`
- Created `E:\Projects\Zen-Stock-Folio\ZenFolio-V2\docs\COMPONENT_ADOPTION_MATRIX.md`
- Created `E:\Projects\Zen-Stock-Folio\ZenFolio-V2\docs\MOTION_GUIDELINES.md`
- Created `E:\Projects\Zen-Stock-Folio\ZenFolio-V2\docs\DEPENDENCY_REGISTER.md`
- Created `E:\Projects\Zen-Stock-Folio\ZenFolio-V2\docs\DESIGN_QUALITY_CHECKLIST.md`
- Created `E:\Projects\Zen-Stock-Folio\ZenFolio-V2\docs\DESIGN_SYSTEM.md`
- Created `E:\Projects\Zen-Stock-Folio\ZenFolio-V2\docs\COMPONENT_INVENTORY.md`
- Created `E:\Projects\Zen-Stock-Folio\ZenFolio-V2\docs\UX_ISSUE_REGISTER.md`
- Created `E:\Projects\Zen-Stock-Folio\ZenFolio-V2\docs\FINANCIAL_PRESENTATION_AUDIT.md`
- Created `E:\Projects\Zen-Stock-Folio\ZenFolio-V2\docs\BASELINE_SCREENSHOTS_ZF005.md`
- Created `E:\Projects\Zen-Stock-Folio\ZenFolio-V2\docs\REDESIGN_PLAN.md`
- Created `E:\Projects\Zen-Stock-Folio\ZenFolio-V2\docs\TASK_QUEUE.md`
- Updated `E:\Projects\Zen-Stock-Folio\ZenFolio-V2\docs\DECISIONS.md`
- Updated `E:\Projects\Zen-Stock-Folio\ZenFolio-V2\docs\RISK_REGISTER.md`
- Updated `E:\Projects\Zen-Stock-Folio\ZenFolio-V2\docs\REDESIGN_PROGRESS.md`
- Updated `E:\Projects\Zen-Stock-Folio\ZenFolio-V2\docs\HANDOFF.md`
- Created `E:\Projects\Zen-Stock-Folio\ZenFolio-V2\docs\ZF005_REPORT.md`

## 18-19. Regression evidence

Check | Outcome
---|---
node local/check.mjs | Passed fixture, FIFO, valuation, zero basis, Vite guard and SDK checks
Filtered offline npm test from LOCAL_DEVELOPMENT.md | 219/219 across 16 files in 29.45s, unchanged count. Excludes live and full UI suites
Local tsc --noEmit -p tsconfig.app.json and tsconfig.node.json | Both exit 0
npm.cmd --offline run lint | 12 errors, 14 warnings, same counts as ZF-002
npm.cmd --offline run build | Stopped at missing Firebase configuration as designed. No release bundle
Isolated http://127.0.0.1:5197 | Auth 9099 and Firestore 8188 returned 200, local-health 200 KV ok, health 401 and quotes 503 LOCAL_DISABLED. Synthetic cross-owner read rejection passed
Browser | Only 127.0.0.1 on 5197, 9099 and 8188 observed by route guard. CSP, resource failures and disabled AI logged. Initial account switch timed out, recovery documented in manifest. No packet capture

## 20-24. Gates and handoff

Outstanding risks include unit errors, missing price provenance, missing design inputs, stale-state coverage and inherited release blockers. See DECISIONS for owner rulings and TASK_QUEUE for assignees. Proposed sequence A tokens, B shell, C financial primitives, D cards, E integration, F Hydrogen review, G corrections, H other screens, I final review. Each phase gated in REDESIGN_PLAN. ZF-006 can begin conditional drafting. Final visual sign-off requires reference recovery or waiver and business rulings. HANDOFF.md specifies absolute attachment paths and manifests. No external delivery or redesign begun.
