# ZF-007A.2 recovery journal

## A2.1 PASS | preservation

Branch v2-baseline at 0c2ca51e8346ef6c0a7b819de8ac1559b390c412. No remotes or staged files. All 70 files matched the A.1 inventory. Original 316/316 and 22 tracked changes matched, six recorded untracked entries present, 331 others outside coverage. No services. Snapshot E:\Projects\Zen-Stock-Folio\ZenFolio-V2\.zf\recovery\zf007a2-pre-correction contains 84 verified copies, including seven reviewed scripts/logs and one local review image. Manifest SHA-256 dd37741d37053de421d1c64bb9a46046c0235b00a20a761e214f5f7c028e33a9. See files/ entries for exact pre-edit hashes. No source edits.

## A2.2 PASS | governance

Created this journal and amended openspec/changes/zf005-design-governance/proposal.md and tasks.md. No service running. Source hashes unchanged from snapshot. On interruption verify snapshot and Git inventory first, then continue A2.3. Do not overwrite evidence.

## A2.3 | source corrections applied, runtime pending

- index.html 7fc75bde7f98c7e629cd5e54f3bb53496b508912ec014cfdf16513614822509d
- src/App.tsx 9126a577b351bf1be0807eba34d5c3402755689bb7910149258ac4b6972e4c29
- src/components/AddTransactionDialog.tsx 09418b5d31940db2ff1102dd2ec9ac70e0045f64fd47760f1b640be08b492e1f
- src/components/ErrorBoundary.tsx 9bb912d66d3d2ccf669456e884bcef99e8d4a036b9e8c44b97c213e262ceb539
- src/components/FnOTable.tsx 754f0c23422063dfb7bed33b6e856b6af5766713a2a0e39189f1cb0eff9e5328
- src/components/HealthPanel.tsx b1f9ab062bb61d4f6c526e72fdee8ba77d5f2ecc179ba547ed9421b25f2af99c
- src/components/MarketCandlestick.tsx a850870ddfcb14c2fe309842b35ee619b69c16a1608aeb27ec2f1c5cac575d73
- src/components/PortfolioCharts.tsx d2ce544ef3c6db3d47b406eebcaba57db0a7ed4cd14cc5dcfe0db8ea3b93c2ff
- src/components/ThemeToggle.tsx 493e303f0590a0ff32000b1e3f559c309a6284d89bff325ce7ad90b7660d7fd7
- src/components/ui/badge.tsx e36d74fca3cedcd5942c9754e49c130c78a552d9799637baa15b2c9ebdebdb9a
- src/components/ui/button.tsx 1b8b8294c06b5d7ca7c3aa31bbd4867ef2554b59d52fb61749384022714c7566
- src/components/ui/input.tsx f6c49701d5cd9c75d7ade15abb42cc79caea7bf977aa09db617d1d54b420bbf3
- src/components/ui/select.tsx ff1d385331143484d6d96eb992ed6da2d03a2f817e6bd33df42260628c1f0db5
- src/components/ui/skeleton.tsx 230ba01b88e6d456cdba345dd301e39c98d4c69253df967364725190d6812d59
- src/components/ui/tabs.tsx caae84e76a8fe1ca8562b81bfdf68e3319fc24f38d1c7dc284226a4c7f01a2ee
- src/index.css ea83d88d90538cd82faa042dc08c22148e00cd6484f442ede736e79449a99948
- src/main.tsx bb2bd1afa62aeefd7d75b0279ed6da31f63ea7a982a618f247534803bdaf603c
- src/pages/Index.tsx 99049ba5a4c6a444295df64cb2a09f84d049564974f3f6793a3d9f541bfdaee4
- src/pages/Login.tsx 5893bf0b4fc00fb53ede6a24e3172b3bb406e5bec4230403daa589544ededd52
- src/styles/dashboard.css 5d0fe25fa7294d142a2371cc1dd13426a658e29e816dd500ac21516351244ab6
- src/styles/landing.css cf21555b93178605d06d533408a8c92f6f050b45a2c5920ebf856f8c58c3674c
- tailwind.config.ts ad0812d6254097d4c551fbeda21e6d35b4ef2c78abcd8f0a9ddcdbc74f951530

Source inventory .zf/recovery/46ceed54222d7e690dacd3f85232aa2e8664c1ade506263e277b2ecabd8cf780.json. Includes recovered carryovers. New corrections cover login, action colors, geometry, control focus and mobile fit, chart order, bootstrap and accessible theme name. Landing retained. No services. Next review A2.4 tools then rerun all checks.

## A2.4 | tooling ready

Manifest .zf/recovery/69e46e9eafb8f2904dc55b534490f4a3ebc987844a5e7c7d973926cbe59f2194.json covers 309 code, fixture and configuration files. local/services.mjs adds only theme-check to the existing launcher. local/seed.mjs adds opt-in synthetic dense records with ZF_RECOVERY=1 (original also saved as .zf/recovery/seed-pre-a2.mjs). local/theme-check.mjs verifies pinned cache locations, local package metadata and executable hash, guards origins and writes unique captures. Node syntax passed. No services running. OS listener enumeration denied, use exclusive local binds before launching. Next run engineering checks and start isolated launcher only after isolation passes.

## A2.5 | engineering results, browser in progress

.zf/recovery/checks-20261219222518/status.txt and source.txt record isolation, both type projects, scoped 219 and targeted two theme tests passing. Lint exited 1 with 17 extra snapshot diagnostics, all 26 application identities matched .zf/after7.log. Build exited 1 at expected Firebase guard. During checks only local/services.mjs (preserve mixed endings) and local/theme-check.mjs (zoom/disabled probes) changed. Runtime inventory .zf/recovery/134c85e91b35602bf4cb0e1794d2ffe80661aa0a77706a8a88cb57fa42367e92.json supersedes initial manifest. No app changes. First interactive localhost run passed readiness and saved three fixtures but did not progress to screenshots. Stopped its process tree by interrupt. Repeat through same launcher with piped seed/theme-check/stop, demo ports 9099/8188/5197/8789, see .zf/recovery/runtime-*.log. On resume check for launcher exit and no competing listeners first. Never run baseline capture.

## A2.5 | first browser attempt FAIL, retry in progress

Run 1797699660342 (134c85e9…) timed out waiting for dialog dismissal with validation toast. Pixel review invalidated its mobile signup captures because the login transition ignored rapid input. Launcher stopped. Only local/theme-check.mjs changed. Now require route and selected mode and allow distinct toast/dialog Escape. Recovery manifest .zf/recovery/994489c19c05e02ba200de43b7f2d8da2984f478335510046f791ddc2eb3da92.json. Rerun via the same isolated launcher and verify latest results.json complete before using. Retain failed runs. No app source changes.

## A2.5 | full run PASS for execution, acceptance PARTIAL

Run 1797699783315 produced 60 images, 26 section visits, all requested widths, startup probes, sample reconciliation, validation and 3 to 4 persistence. Sign-out observed. Launcher exit 0. Exact source .zf/recovery/994489c19c05e02ba200de43b7f2d8da2984f478335510046f791ddc2eb3da92.json and hash-matched probe retained as .zf/recovery/full-probe.txt. Account menu Escape returned focus to BODY. Some legacy targets undersized. Wrote docs/ZF007A_RECOVERY_REPORT.md. Only local/theme-check.mjs extended for settled portal, tooltip and reflow checks. Follow-up launcher under ZF_FOLLOWUP=1, manifest .zf/recovery/ded08511982c3786ec4313969de21f0a64d49d4849088b161f0895f14aef7ca5.json. Verify latest launcher exit then complete reports, original manifest and Git check.

## A2.5 and final handoff | PARTIAL, stop for review

Supplement 1797699970754 completed with eight captures. Both tooltip and settled portal checks passed, 720×480 date reachable. No launcher running, four loopback ports bindable after shutdown. Inventory .zf/recovery/ded08511982c3786ec4313969de21f0a64d49d4849088b161f0895f14aef7ca5.json matched all 309 inputs. Rechecked 89 capture hashes (68 usable, 21 failed), 50 historic PNGs, snapshot and protected 316/316, no extra tracked status in original. See reports below. No uncommitted source changes after the supplemental probe. OpenSpec stays active, owner acceptance pending. Resume only with independent visual review and separately authorized next work. Keep account focus loss, hit targets, zoom readability and financial blockers 020 and 031 open. No staging or release.

- docs/ZF007A_HYDROGEN_HANDOFF.md d6019dbeeb844dac9b905da71d67740eb6d3f46065e504c81422ddc41ab21f69
- docs/ZF007A_RECOVERY_REPORT.md 5a2898f32869f804ac377e530fb5c1b407ec915eef9db37f8622858cb94ed096
- docs/ZF007A_VERIFICATION_REPORT.md 4e416b95240a8d87a7147423c39eee5e0315556c5f00ae9a89291fddbb33fee6

## A.3R R1
Owner authorized only targeted corrections following PARTIAL QA. Snapshot .zf/recovery/zf007a3r-pre-1797700200/ manifest c8d420f56ca56c68b546ffe5a4e7cda09df4d20800e94028bb358877d30d082b. 309 source and 173 final hashes matched. Prior snapshot verified. Resume with R2.

R2–R5. Preflight launcher cache mismatch stopped before captures. Retry 1797701694611 selected range 2.74 / 1.99. Shared panel weight rule masked explicit foreground after prior forced white removal. Extra snapshot extra.json c99dd9c4c730c395d4d396bc3fcc506e1fea16ef8314aac347f2210e9aea60fd. Inline focus summary, 44px shared controls and recovery copy lint separation applied. Pending tests and screenshots.

R6 in progress. Types, isolation, 219 and 2 tests passed. Lint 26 identical findings. Short and chart run 1797701830959 passed 6.38 and 8.68. Full run log .zf/recovery/zf007a3r-pre-1797700200/full.log. Check launcher and results before resuming.

## R7 complete | PARTIAL
44 new verified PNGs in 1797701694611, 1797701830959, 1797721796900, 1797721989325. Final inventory b3932ac0537e353023cf4a225d6301f917bf38287dbe0c401cdbf8a84a95d341. See ZF007A3R_CORRECTION_REPORT.md and companion reports. No pending services. All four ports free. Original 316 matched. Lint 26 inherited. Open issues browser zoom, clipped guidance and independent disposition. Retain all evidence. Check final-targets.json before any future edits.

## ZF-007A.4C | C1
Entry 29/199 matches A3R final. Inventory and original verified. Snapshot .zf/recovery/zf007a4c-pre-20261220-0459/ SHA-256 d36b386124da43362b1c3fc3e5eb1fa3067b6f1d81e3db70a570447895365e7d. Owner authorized local broker flex correction, temporary zoom exception and governance only.

C3 first probe excluded. Single shrink guard shifted clipping to adjacent holdings table. Restrict second guard to its adjacent glass-card. Recheck actual wheel reach, row hit tests and all viewport geometries.

C2, C3, C6 and C7. ZF-007A.4C | 20 Dec 2026. ZF-AQA-006 passed in twelve local holdings cases including short height. ZF-AQA-003 stays open under decision 16. See docs/ZF007A4C_VERIFICATION_REPORT.md and docs/ZF007A4C_GOVERNANCE_RECONCILIATION.md. Phase A foundations implemented. Owner acceptance and Git checkpoint each require separate authorization. B and later implementation, staging and release remain unauthorized. ZF-UX-020 and ZF-UX-031 block release. At 320x740 and 320x568, guidance ends at 399.50 within 415.50. Content and visible height both 341. Wheel scroll on the parent reaches 119 and 291 respectively, card scroll stays zero. A3R 1797721796900 screenshots and settled probe 1797721989325 historically showed 399.50 vs 356.55, content 341 vs visible 282. Original onset remains unknown. Both tsc, 219 regression, 2 theme and 24 holdings tests passed. Lint exit 1, 26 matched. 16 final images reviewed, launcher exited, four ports free. Source bbf9af8a250f38156c832c521ccac10b1035fd6991992f2f608fa08baf23d8f9

C4 and C5. Governance reconciled and reread. Branch v2-baseline at 0c2ca51e8346ef6c0a7b819de8ac1559b390c412. A3R entry 26 modified / 147 untracked, A3R end 29 / 199 verified from end-status.txt and identical A4C entry. These counts describe successive stages. Final A4C 40 modified / 238 untracked (+11 tracked paths, 32 PNG, two results files and five reports). No staged changes or remotes. No checkpoint created. Source SHA-256 bbf9af8a250f38156c832c521ccac10b1035fd6991992f2f608fa08baf23d8f9 in E:\Projects\Zen-Stock-Folio\ZenFolio-V2\.zf\recovery\bbf9af8a250f38156c832c521ccac10b1035fd6991992f2f608fa08baf23d8f9.json identifies the tested working files independently of HEAD. Protected original 316/316 manifest hashes matched. Unchanged status includes 22 tracked changes, six previously recorded untracked entries and 331 additional untracked paths listed separately in uncovered.txt. No content verification of uncovered files. No writes to original. Launcher exit 0. Only loopback origins 5197, 9099 and 8188 recorded. No blocked requests or page exceptions recorded. Console categories CSP 54, resource 67 and AI disabled 2 vs A3R 30, 43 and 2. Counts increased in this expanded run. No new category, exact causes unverified. Ports 5197, 9099, 8188 and 8789 available after shutdown. See ZF007A4_ACCEPTANCE_HANDOFF.md for owner review.

## ZF-007A.5C.1

Phase A accepted with documented temporary exceptions. ZF-007A.5P inventory complete. ZF-007A.5C.1 authorizes governance amendments, portable metadata, staging and verification of exactly 115 paths. Verification pending at amendment time. Local commit requires separate ZF-007A.5C.2 authorization. Phase B and later implementation, push, deployment and release remain unauthorized. ZF-UX-020 and ZF-UX-031 remain open release blockers.

No further Hydrogen audit is required for Phase A. Every visual implementation report must include an Anti-AI-Slop Quality Assessment. The final dashboard requires an independent 90+ assessment and a separate Anti-AI-Slop pass.

Corrected A4C end-status.txt SHA-256 cabca469a88c0a346876024d74d5a6ac7b0672e2cb127675e49788790fca1ccc. Direct entry comparison matched.
