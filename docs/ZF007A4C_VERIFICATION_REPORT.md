# ZF-007A.4C | Engineering verification

Branch v2-baseline at 0c2ca51e8346ef6c0a7b819de8ac1559b390c412. A3R entry 26 modified / 147 untracked, A3R end 29 / 199 verified from end-status.txt and identical A4C entry. These counts describe successive stages. Final A4C 40 modified / 238 untracked (+11 tracked paths, 32 PNG, two results files and five reports). No staged changes or remotes. No checkpoint created. Source SHA-256 bbf9af8a250f38156c832c521ccac10b1035fd6991992f2f608fa08baf23d8f9 in E:\Projects\Zen-Stock-Folio\ZenFolio-V2\.zf\recovery\bbf9af8a250f38156c832c521ccac10b1035fd6991992f2f608fa08baf23d8f9.json identifies the tested working files independently of HEAD.

Entry source b3932ac0537e353023cf4a225d6301f917bf38287dbe0c401cdbf8a84a95d341 matched all 309 entries. Final 309 entries matched. Older A3R application inventory 0da123ce36d3898cdd2a68252ba33b9ec0d01f07289c6c3509a39e3b6e74930d predates final focused checks.

Snapshot E:\Projects\Zen-Stock-Folio\ZenFolio-V2\.zf\recovery\zf007a4c-pre-20261220-0459 with manifest SHA-256 d36b386124da43362b1c3fc3e5eb1fa3067b6f1d81e3db70a570447895365e7d. With separate rollback approval, stop local services, verify HEAD and snapshot copies against manifest.json and current targets against final.json. Preserve later edits separately and stop on drift. Copy only affected originals from files/ to matching V2 paths. Compare restored hashes and entry.txt, retaining new evidence separately. tracked.patch is a reference, never layer it over restored files. No changes to ../app.

Protected original 316/316 manifest hashes matched. Unchanged status includes 22 tracked changes, six previously recorded untracked entries and 331 additional untracked paths listed separately in uncovered.txt. No content verification of uncovered files. No writes to original.

## Holdings

BrokerSyncCard.tsx section and the immediately adjacent .glass-card now resist vertical shrink via shrink-0 and [&+.glass-card]:shrink-0. The existing Index.tsx holdings stack is the sole vertical scroller. With overflow-hidden and default flex shrink, guidance previously extended beyond the card. The broker-only trial restored guidance but compressed the 344px table to 226px and left no wheel travel at 320. The adjacent selector is component-local. No global stack, copy, authentication, financial or integration changes. local/theme-check.mjs is the only tooling change.

At 320x740 and 320x568, guidance ends at 399.50 within 415.50. Content and visible height both 341. Wheel scroll on the parent reaches 119 and 291 respectively, card scroll stays zero. A3R 1797721796900 screenshots and settled probe 1797721989325 historically showed 399.50 vs 356.55, content 341 vs visible 282. Original onset remains unknown.

Across both themes and six sizes each, 60 center hit tests passed after scrolling controls into view. Import and Add Trade opened and dismissed by Escape in every case. Row actions tested by hit point, not by executing operations. Last row reached after normal wheel at both 320 heights. No page horizontal excess or new nested vertical scroll observed. No file import or live sync.

Accepted local evidence E:\Projects\Zen-Stock-Folio\ZenFolio-V2\docs\screenshots\zf007a4c\1797723322318 and results.json. First attempt 1797723152344 retained for diagnosis only. Reports under docs: docs/ZF007A4C_CLOSURE_REPORT.md, docs/ZF007A4C_GOVERNANCE_RECONCILIATION.md, docs/ZF007A4C_VERIFICATION_REPORT.md, docs/ZF007A4C_SCREENSHOT_MANIFEST.md, docs/ZF007A4_ACCEPTANCE_HANDOFF.md.

## Executed checks

Isolation and both TypeScript projects passed. Vitest passed 219/219 scoped, 2/2 theme (15 filtered), 16 broker and 8 portfolio table tests. Table suite emitted a dialog description warning. ESLint exited 1 with 12 errors and 14 warnings. All 26 match inherited file, severity, rule, message and multiplicity, ignoring coordinates. Zero new diagnostics. The prior 17 snapshot duplicates remain separate. Build guard intact, production build deliberately not rerun.

13/13 destinations per theme, 12 authentication selection states at 320, 390 and 1440, persisted theme after reload, open dialog theme switch, select list, six dialog returns and sign-out exercised. Reduced motion recorded zero running after 100ms in both themes. Account Escape still returns BODY. A3R six invalid and eight focus cases are historical.

Synthetic sample checks found 2.1K portfolio and 2.0K invested (INR 2100 and 2000 expected), +INR 100 unrealised, +5.0%, +INR 40 realised, two open and one closed. Display checks use compact strings, not an independent ledger recomputation. Created ZFNEW at 120 with quantity 3, edited to 4, observed 4 after reload and checked the sample again without ZFNEW.

Launcher exit 0. Only loopback origins 5197, 9099 and 8188 recorded. No blocked requests or page exceptions recorded. Console categories CSP 54, resource 67 and AI disabled 2 vs A3R 30, 43 and 2. Counts increased in this expanded run. No new category, exact causes unverified. Ports 5197, 9099, 8188 and 8789 available after shutdown.

Existing isolated launcher and local/theme-check.mjs with new geometry and action probes. Log directory E:\Projects\Zen-Stock-Folio\ZenFolio-V2\.zf\recovery\zf007a4c-pre-20261220-0459 including final-tests.txt and final-lint.log. Lint comparison against E:\Projects\Zen-Stock-Folio\ZenFolio-V2\.zf\recovery\checks-20261219222518\comparison.json. Test invocation pattern with final log filenames prefixed final-

```powershell
$d='.zf/recovery/zf007a4c-pre-20261220-0459';$env:npm_config_offline='true';$env:npm_config_cache="$PWD/.zf/a2-npm"
function Invoke-ZenCheck($label,[scriptblock]$task){ & $task *> "$d/$label.log"; "$label $LASTEXITCODE" | Tee-Object -FilePath "$d/tests.txt" -Append }
Invoke-ZenCheck isolation {node local/check.mjs}
Invoke-ZenCheck app {node_modules/.bin/tsc.cmd -p tsconfig.app.json --noEmit}
Invoke-ZenCheck node {node_modules/.bin/tsc.cmd -p tsconfig.node.json --noEmit}
Invoke-ZenCheck regression {npm.cmd --offline run test -- src/lib/portfolio src/lib/config/firebaseConfig.test.ts src/lib/market/ src/lib/alerts/evaluator.test.ts src/lib/dashboard/presentation.test.ts --maxWorkers=3 --minWorkers=1}
Invoke-ZenCheck theme {npm.cmd --offline run test -- src/pages/Index.test.tsx -t theme --maxWorkers=1 --minWorkers=1}
Invoke-ZenCheck holdings {npm.cmd --offline run test -- src/components/BrokerSyncCard.test.tsx src/components/PortfolioTable.test.tsx --maxWorkers=1 --minWorkers=1}
Invoke-ZenCheck lint {npm.cmd --offline run lint}
```

ZF-AQA-003 remains open under a temporary Phase A exception only. CSS zoom 2 compresses cards, truncates Dashboard and may detach the plus sign. A2 to A3R showed no worsening. No matching pre-A capture or verified provenance. Genuine 200% browser-menu zoom remains untested. Before D/E acceptance verify both themes with real browser zoom and separately with equivalent narrow CSS viewports. Record reflow, readable headings, intact financial signs, currencies and amounts, no lost content or inaccessible controls. Neither CSS zoom nor resizing proves browser zoom or accessibility compliance.

Screen readers, device keyboards and genuine zoom were not verified. Inherited account focus and shell targets remain B, charts D/E and wider controls H. No real account, token, synchronization, real market data, production build or deployment. ZF-UX-020 and ZF-UX-031 remain open Phase C financial release blockers.
