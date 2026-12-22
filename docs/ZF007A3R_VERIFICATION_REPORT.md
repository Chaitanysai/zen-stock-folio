# ZF-007A.3R | Verification report

## Isolated runs

Offline demo-zenfolio-v2. Launcher local/services.mjs with seed, theme-check and stop, using Auth 9099, Firestore 8188, Vite 5197 and bridge 8789. Readiness 200/200/200/401/503 LOCAL_DISABLED. No external provider, production build or installation. Initial cache-path mismatch stopped before capture. Retry pinned the verified profile cache. Logs, source and diagnostics under .zf/recovery/zf007a3r-pre-1797700200/. Reproduce with ZF_RECOVERY=1, ZF_CACHE_ROOT set to the real profile AppData/Local, ZF_SOURCE_ID set to the matching .zf/recovery manifest stem. Use ZF_FOLLOWUP=1 and ZF_HIT_CHECK=1 for the final focused pass. Earlier full and supplemental probe retained as reviewed-probe.mjs for attribution. No runtime code difference between these final correction passes.

|Run|Completed|Screens|Console groups|Blocked routes|
|---|---|---|---|---|
| 1797701694611 | true | 2 | CSP 4, resource 8 | 0 |
| 1797701830959 | true | 8 | CSP 8, resource 14 | 0 |
| 1797721796900 | true | 26 | CSP 30, resource 43, AI disabled 2 | 0 |
| 1797721989325 | true | 8 | CSP 20, resource 20 | 0 |

Console not clean. CSP, offline resources and disabled AI categories captured. No page exception or uncategorized console error in successful runs. Emulator denial logs retained. No assumption of production behavior.

## Checks

- Both TypeScript configs passed --noEmit. local/check.mjs passed fixture, FIFO, valuation, zero basis, rejection and SDK wiring. Scoped regression 219/219 in 16 files, two theme tests passed with 15 unrelated tests filtered. Both modes visited 13 sections. Theme preference and persistence checks, selected auth controls, settled portal parity and motion samples passed. Zero running animations at 100ms in each reduced-motion sample. Account Escape still BODY.
- Sample displayed INR 2.1K and 2.0K, +100, +5.0%, +40, two open and one closed, consistent with INR 2100/2000 fixture. Verified again after separate empty-fixture trade. Corrected draft ZFNEW at 120 quantity 3, edit to 4, reload persisted 4. No production valuation claim.
- 1 Day in PortfolioCharts.tsx, settled opaque button with no opacity, filter, pseudo-element or image interference. Light rgb(23,25,35) on rgb(83,65,232) 2.74 to white 6.38. Dark white on rgb(165,180,252) 1.99 to rgb(25,22,56) 8.68. Both exceed 4.5.
- Six invalid states. One summary, focus contained on Tab, title, close, Market and error center hits verified. Top/bottom rounded CSS px for close, error, Market respectively 42–86 / 94–172 / 184–200 at 320, 57–101 / 109–187 / 199–215 at 390, 23–67 / 81–139 / 160–176 at 720. All inputs and submit reached after scroll. Escape restored trigger in six desktop/mobile checks. No screen-reader, physical touch keyboard or browser zoom certification.

## Follow-up measurements

Early animated rectangles measured about 42.7–43.12px. A separate settled pass after 600ms found all tested inputs, dialog buttons, select triggers and options at least 44px high and wide in both themes at 320, 390, 720 and 1440. Submit click actionability after scrolling and actual close with focus restoration passed 8/8. At 320 and 720 the title and close scroll with the content. They are visible when the validation appears. At 320, guidance bottom 399.50 vs section bottom 356.55, overflow hidden, scrollHeight 341 vs clientHeight 282. Wheel left scrollTop 0 in both themes.

## Integrity

All 44 new PNGs reviewed and hashes matched. Source IDs in screenshot manifest map to .zf/recovery/<id>.json. Last hit probe changed only local/theme-check.mjs from the main corrected inventory. Final 309 hashes verified. Original 316/316 matched before and after, 22 tracked status entries unchanged, all 28 working-tree.txt lines present, 331 additional untracked paths recorded separately in uncovered.txt under the snapshot. No assurance of their content. No remaining launcher. 5197, 8188, 9099 and 8789 independently bindable after shutdown. No staging, commit or remote.

## Lint

Full npm offline lint exit 1, 12 errors and 14 warnings, all 26 identical by path, severity, message, rule and multiplicity to inherited application identities. ESLint separation excludes archival copies only. No new application identity.

### Prior 17 duplicate snapshot findings

| Path | Location | Severity | Rule | Reason |
|---|---|---|---|---|
| .zf/recovery/zf007a2-pre-correction/files/src/components/AddTransactionDialog.tsx | 20:14 | warning | react-refresh/only-export-components | Fast refresh only works when a file only exports components. Use a new file to share constants or functions between components |
| .zf/recovery/zf007a2-pre-correction/files/src/components/AddTransactionDialog.tsx | 42:14 | warning | react-refresh/only-export-components | Fast refresh only works when a file only exports components. Use a new file to share constants or functions between components |
| .zf/recovery/zf007a2-pre-correction/files/src/components/AddTransactionDialog.tsx | 49:14 | warning | react-refresh/only-export-components | Fast refresh only works when a file only exports components. Use a new file to share constants or functions between components |
| .zf/recovery/zf007a2-pre-correction/files/src/components/AddTransactionDialog.tsx | 58:14 | warning | react-refresh/only-export-components | Fast refresh only works when a file only exports components. Use a new file to share constants or functions between components |
| .zf/recovery/zf007a2-pre-correction/files/src/components/AddTransactionDialog.tsx | 68:14 | warning | react-refresh/only-export-components | Fast refresh only works when a file only exports components. Use a new file to share constants or functions between components |
| .zf/recovery/zf007a2-pre-correction/files/src/components/AddTransactionDialog.tsx | 78:17 | warning | react-refresh/only-export-components | Fast refresh only works when a file only exports components. Use a new file to share constants or functions between components |
| .zf/recovery/zf007a2-pre-correction/files/src/components/PortfolioCharts.tsx | 22:52 | error | @typescript-eslint/no-explicit-any | Unexpected any. Specify a different type |
| .zf/recovery/zf007a2-pre-correction/files/src/components/PortfolioCharts.tsx | 50:27 | error | @typescript-eslint/no-explicit-any | Unexpected any. Specify a different type |
| .zf/recovery/zf007a2-pre-correction/files/src/components/PortfolioCharts.tsx | 51:28 | error | @typescript-eslint/no-explicit-any | Unexpected any. Specify a different type |
| .zf/recovery/zf007a2-pre-correction/files/src/components/PortfolioCharts.tsx | 62:16 | error | @typescript-eslint/no-explicit-any | Unexpected any. Specify a different type |
| .zf/recovery/zf007a2-pre-correction/files/src/components/PortfolioCharts.tsx | 127:21 | error | @typescript-eslint/no-explicit-any | Unexpected any. Specify a different type |
| .zf/recovery/zf007a2-pre-correction/files/src/components/ui/badge.tsx | 29:17 | warning | react-refresh/only-export-components | Fast refresh only works when a file only exports components. Use a new file to share constants or functions between components |
| .zf/recovery/zf007a2-pre-correction/files/src/components/ui/button.tsx | 50:18 | warning | react-refresh/only-export-components | Fast refresh only works when a file only exports components. Use a new file to share constants or functions between components |
| .zf/recovery/zf007a2-pre-correction/files/src/pages/Index.tsx | 1484:27 | error | @typescript-eslint/no-explicit-any | Unexpected any. Specify a different type |
| .zf/recovery/zf007a2-pre-correction/files/src/pages/Index.tsx | 1485:28 | error | @typescript-eslint/no-explicit-any | Unexpected any. Specify a different type |
| .zf/recovery/zf007a2-pre-correction/files/src/pages/Index.tsx | 1573:19 | error | @typescript-eslint/no-explicit-any | Unexpected any. Specify a different type |
| .zf/recovery/zf007a2-pre-correction/files/tailwind.config.ts | 103:13 | error | @typescript-eslint/no-require-imports | A `require()` style import is forbidden |

### Current application findings

| Path | Location | Severity | Rule | Reason |
|---|---|---|---|---|
| src/components/AddTransactionDialog.tsx | 20:14 | warning | react-refresh/only-export-components | Fast refresh only works when a file only exports components. Use a new file to share constants or functions between components |
| src/components/AddTransactionDialog.tsx | 42:14 | warning | react-refresh/only-export-components | Fast refresh only works when a file only exports components. Use a new file to share constants or functions between components |
| src/components/AddTransactionDialog.tsx | 49:14 | warning | react-refresh/only-export-components | Fast refresh only works when a file only exports components. Use a new file to share constants or functions between components |
| src/components/AddTransactionDialog.tsx | 58:14 | warning | react-refresh/only-export-components | Fast refresh only works when a file only exports components. Use a new file to share constants or functions between components |
| src/components/AddTransactionDialog.tsx | 68:14 | warning | react-refresh/only-export-components | Fast refresh only works when a file only exports components. Use a new file to share constants or functions between components |
| src/components/AddTransactionDialog.tsx | 78:17 | warning | react-refresh/only-export-components | Fast refresh only works when a file only exports components. Use a new file to share constants or functions between components |
| src/components/PortfolioCharts.tsx | 22:52 | error | @typescript-eslint/no-explicit-any | Unexpected any. Specify a different type |
| src/components/PortfolioCharts.tsx | 50:27 | error | @typescript-eslint/no-explicit-any | Unexpected any. Specify a different type |
| src/components/PortfolioCharts.tsx | 51:28 | error | @typescript-eslint/no-explicit-any | Unexpected any. Specify a different type |
| src/components/PortfolioCharts.tsx | 62:16 | error | @typescript-eslint/no-explicit-any | Unexpected any. Specify a different type |
| src/components/PortfolioCharts.tsx | 127:21 | error | @typescript-eslint/no-explicit-any | Unexpected any. Specify a different type |
| src/components/PortfolioTable.tsx | 107:7 | error | @typescript-eslint/no-unused-expressions | Expected an assignment or function call and instead saw an expression |
| src/components/SectorDiversification.tsx | 12:45 | error | @typescript-eslint/no-explicit-any | Unexpected any. Specify a different type |
| src/components/ui/badge.tsx | 29:17 | warning | react-refresh/only-export-components | Fast refresh only works when a file only exports components. Use a new file to share constants or functions between components |
| src/components/ui/button.tsx | 50:18 | warning | react-refresh/only-export-components | Fast refresh only works when a file only exports components. Use a new file to share constants or functions between components |
| src/components/ui/command.tsx | 24:11 | error | @typescript-eslint/no-empty-object-type | An interface declaring no members is equivalent to its supertype |
| src/components/ui/form.tsx | 129:10 | warning | react-refresh/only-export-components | Fast refresh only works when a file only exports components. Use a new file to share constants or functions between components |
| src/components/ui/navigation-menu.tsx | 111:3 | warning | react-refresh/only-export-components | Fast refresh only works when a file only exports components. Use a new file to share constants or functions between components |
| src/components/ui/sidebar.tsx | 636:3 | warning | react-refresh/only-export-components | Fast refresh only works when a file only exports components. Use a new file to share constants or functions between components |
| src/components/ui/sonner.tsx | 27:19 | warning | react-refresh/only-export-components | Fast refresh only works when a file only exports components. Use a new file to share constants or functions between components |
| src/components/ui/toggle.tsx | 37:18 | warning | react-refresh/only-export-components | Fast refresh only works when a file only exports components. Use a new file to share constants or functions between components |
| src/contexts/AuthContext.tsx | 149:14 | warning | react-refresh/only-export-components | Fast refresh only works when a file only exports components. Use a new file to share constants or functions between components |
| src/pages/Index.tsx | 1480:27 | error | @typescript-eslint/no-explicit-any | Unexpected any. Specify a different type |
| src/pages/Index.tsx | 1481:28 | error | @typescript-eslint/no-explicit-any | Unexpected any. Specify a different type |
| src/pages/Index.tsx | 1569:19 | error | @typescript-eslint/no-explicit-any | Unexpected any. Specify a different type |
| tailwind.config.ts | 103:13 | error | @typescript-eslint/no-require-imports | A `require()` style import is forbidden |
