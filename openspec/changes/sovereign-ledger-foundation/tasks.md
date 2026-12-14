## 1. Baseline
- [x] 1.1 Inventory styles, theme storage, routes and component consumers. Record existing test failures and capture deterministic pre-change views.

## 2. Foundation
- [x] 2.1 Map section 8 tokens to CSS and Tailwind. Verify contrast, theme-color, logo, portal and accent behavior.
- [x] 2.2 Consolidate conflicting styles incrementally. Check aliases, financial values and layout after each change.
- [x] 2.3 Define compatible shared variants, responsive containers and grids. Correct touched mojibake. Check keyboard and reduced motion.

## 3. Verification
- [ ] 3.1 Compare before and after at 390, 768 and 1440px in both themes against the plan, CrewAI and component references.
- [x] 3.2 Run focused tests, full tests, lint and build. Report screenshots, remaining issues and uncommitted file scope.

Browser comparison completed for both routes and all six theme/size combinations using the approved foundation requirements. Direct reference comparison remains open because this checkout lacks the plan and supplied reference assets. Screenshots are in ledger-qa.local. Production build requires Firebase configuration. Repository lint still reports errors outside the modified files.
