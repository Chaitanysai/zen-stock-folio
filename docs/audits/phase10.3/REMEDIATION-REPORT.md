# ZenFolio V2 | Phase 10.3 remediation

**Local remediation complete for P102-F1–F5 and S1–S2. P102-G1 remains open.** This report records engineering results only. No independent acceptance, release preparation, Phase 10.4, staging, commit, push, merge or deployment.

## Recovery

- Resumed the authorized change on release/zenfolio-c2 at d884a58729435e906b24c9399b264dc665ff2c46. Original [manifest](starting-state.json), [Git inventory](starting-git-status.txt) and [comparison script](manifest.cjs) retained. The separate original authorization text was unavailable. The owner directed continuation using the supplied policy, the 10.2 audit and the recovered work.
- At entry 2,211 of 2,219 non-audit manifest paths matched. [Resume](resume.json) identifies all eight expected modifications, no additions or removals. Six regression files correspond to [initial failures](before.log). The prior session had separated open and closed fills, scoped broker identity, guarded linked over-sales and retained cost on unchanged broker lots. [20 position tests](positions.log) and [one focused cost case](cost.log) had passed. Prior provisional assertions counted unlinked balances. The explicit continuation decision supersedes that treatment.
- Verified C:/Users/chait/AppData/Local/Temp/zf103.zip by opening every entry in memory. All 35 selected source, test and harness files were readable and matched their start hashes. [Archive manifest](archive-check.json) records archive digest and per-entry comparison. This is a selective snapshot, not a full repository backup. It was neither extracted nor altered.

## Financial policy and implementation

Visible records and counted positions have separate roles. The stored opening and sale remain available for inspection and existing edits, using original row references. Only confirmed active quantities enter valuation. An excluded opening has no inferred remaining balance. Recorded closed transactions remain in history and realised analytics. This preserves the reported sale without creating a short or certifying that an over-sale was economically correct. Supported F&O direction handling is unchanged.

| Finding | Correction and regression |
|---|---|
| P102-F1 | Same-ID purchases and disposals can coexist. Exact replays are skipped, same-side revisions still conflict. Match explicit parents within source/account/instrument/venue and test both orders, distinct executions and full closures. |
| P102-F2 | Default Holdings now receives the same effective quantities as All positions. Display, sorting, value, allocation, inspector and analytics use derived quantities. Both edit forms address the original row. |
| P102-F3 | An unmatched 4 against 10 is **Needs reconciliation**, excluded from active totals with an explanation. No inferred 6 or 10. A mixed linked and unlinked balance also remains unresolved. Positive CMP flagged unknown is unpriced. The existing internal sentinel produces blank or unavailable price, value and gain, never a zero valuation. Verified quote overlays can restore pricing without writes. |
| P102-F4 | Retained the interrupted merge correction. Unknown incoming cost preserves a verified basis only under matching lot evidence. Changed quantities, identities, acquisitions and missing-snapshot re-entry do not inherit unsupported costs. Verified corrections and explicitly confirmed zero take precedence. |
| P102-F5 | Linked 12 against 10 produces over-closed, not ambiguous-overlap. No confirmed open balance or invented negative position. Single and cumulative excessive sales, duplicated slices and complete closure covered. |

### Cross-surface evidence

[Shared fixture](../../../src/test/reconciliationFixture.ts) · [render and download handlers](cross.log) · [calculation probe](financial-probe.ts) · [financial results](financial-verification.json) · [All positions CSV](history-fixture.csv). All inputs synthetic, INR 100 per share cost, 120 mark, 130 exit where applicable.

| Case | Dashboard / confirmed totals | Holdings and All positions | Analytics / reconciled CSV and XLSX |
|---|---|---|---|
| JPL linked 10 − 4, same trade ID | 6 × 120 = 720 | 6 held, 4 sold, open cost 600 | +120 open and +120 realised. Raw opening remains 10. |
| STALE positive unknown mark | Unpriced, excluded from priced subtotal | 10 shares, missing market value | Blank CMP, value, INR reference and gain. Known acquisition cost retained. |
| REVIEW 10 and unlinked 4 | No counted opening | Review status and unlinked reason | Opening omitted, original sale 4 retained (+120). Raw opening marked No. |
| OVER 10 and linked 12 | No counted opening | Review status and excess sale reason | Opening omitted, sale 12 retained (+360). Raw opening marked No. |
| COST unknown refresh | 1,200 value, 1,000 invested | 10 at preserved cost 100 | +200 open in exports and analytics |
| FULL 10 − 10 | No open balance | Closed, 10 sold | One sale, +300 realised |

Two priced positions out of three eligible openings. Confirmed marked value **₹1,920**, priced capital **₹1,600**, unrealised **+₹320**. Recorded sales total **+₹900** including ₹480 on rows paired with unresolved openings. Seven reconciled records versus ten raw. Exact replay adds zero. Original HEROMOTORS alias duplicate counts ten shares once (₹1,200), JPL full sale leaves none open. The probe checks numeric outputs, the shell test checks displayed totals and row states, and the export test reads both actual download formats. These are complementary checks, not live account verification.

## Security

- **P102-S1.** Nested field removal and inline redaction cover camelCase, snake_case, hyphens, mixed case, quoted and unquoted assignments, query values, headers, cookies, Error fields and credential-shaped keys. Synthetic tests retain status and nonsecret context. [Final targeted log](security-verified.log). A malformed newline in an intermediate test fixture was corrected before the integrated suite.
- **P102-S2.** Reject a nonempty ZIP member with zero compressed bytes before inflation, including inside a mixed archive. Permit legitimate 0/0 members beside data. Full bounded CSV scan catches the final byte. Existing file, entry, 25 MiB decompression and 100:1 ratio limits remain. The preliminary TypeScript failure exposed an ignored empty-member fixture option. The corrected helper explicitly writes empty and invalid central directory sizes. [Adjacent checks](adjacent.log).
- [Fresh npm audit](npm-audit.json) returned exit 1 with two moderate entries, @tailwindcss/typography and postcss-selector-parser, zero high or critical. No dependency or production configuration changes. Remaining platform controls and provider approvals are outside these fixes.

## Engineering and browser verification

| Check | Result |
|---|---|
| Application and Functions TypeScript | Both exit 0. [App](app-final.log), [Functions](functions-final.log). |
| ESLint | [Repository](lint-final.log) clean. [Additional evidence probe](probe-lint.log) clean. |
| Integrated Vitest, one run | [169 files passed, 3 deferred](integrated.json). 1,965 passed, 27 skipped, 0 failed. 15 tests explicitly tagged P102. 285 React act or missing description warning lines remain. |
| Rules and migration | [22 rules](rules.log) and [4 migration](migration.log) passed on pinned demo emulators. Of the 27 deferred, one remains skipped, src/lib/migration/authImport.emulator.test.ts:75. Emulator account import does not prove original-password sign-in. |
| Distinct test results | **1,991 passed, 1 skipped, 0 failed of 1,992**. No focused reruns added. [Vite configuration](vite-config.log) separately passed 18/18. |
| Production build | [Vite production mode](build.log) with synthetic configuration to .zf/p103-build-17388. No MarketCalendarQa artifact or text match. Chunk warning persists (Index 1,483,596, Firestore 549,359, XLSX 500,059 bytes). No production connection or release artifact promotion. |
| Browser | [Runtime](browser-final/runtime.json), [verification summary](browser-verification.json). All 15 destinations × two themes × 320/390/768/1024/1440/1920 plus 30 actual 200% tab zoom cases at 720 CSS px/DPR 2. All 210 visits reached the intended heading via keyboard. Zero page/main overflow, sampled card clipping, missing tokens, measured sub-24px main controls or uncaught page errors. |
| Browser imports and controls | Synthetic Groww XLSX and Zerodha BSE XLSX and CSV previews passed. Spoofed XLSX rejected. Six keyboard focus checks, 12 theme/accent samples, reduced motion and three simulated calendar colour-vision captures. Preview tests did not connect to a broker. |
| Browser limitations | Local services deliberately disabled. 162 HTTP 503 responses, 208 console errors and 43 warnings including 42 width warnings. Counts overlap. No external browser origins. Earlier attempt stopped at six visits due to Vite reloading edited test files. Count only the isolated retry. Browser used ordinary fixtures. Mixed-link boundary and later logging tests are covered in the final suite, not by live broker screens. |

**Design preservation.** [Before and after](geometry.jpg), 10.2 left and 10.3 right. Dashboard and Holdings measured surfaces match across all 28 comparable theme/width/zoom visits. 1440px PNG hashes differ, so no pixel-identity claim. No stylesheet, palette, typography, grid or global spacing edits. Existing data-driven review labels and explanations are the only intentional presentation changes. No independent visual score awarded.

## P102-G1 | Strict OpenSpec

[Before](strict-before.log) and [current](strict.log) both report **four passed and six failed**. The passes are phase6b-completeness, phase91-visual-corrections, phase92-table-surfaces and v2-dashboard-restoration. Each failure below has proposal.md and tasks.md but no specs/ requirement delta. There is no orphan delta to reattach in the reviewed change folders.

| Failed change | Evidence of substantive scope in proposal/tasks |
|---|---|
| c2-production-integration | Production application integration |
| fno-direction-costs | Direction and cost semantics |
| phase6a-integrity | Financial behaviour |
| phase7a-remediation | Targeted application corrections |
| zf005-design-governance | Phase A implementation, theme, focus and control tasks as well as governance |
| zf007b-shell | Responsive shell implementation |

Owner decision required on provenance and disposition. Supply authentic approved deltas if they exist, or authorize reviewed retrospective specifications based on the applicable historical decisions. No skip flags, invented scenarios, archival, deletion or historical edits. Strict validation remains red.

## Preservation and handoff

[Final comparison](repository-preservation.json) · [hashes and exact paths](changed-paths.json) · [engineering summary](engineering-verification.json). Outside Phase 10.3 evidence, **19 modified, 1 added, 0 removed**, relative to start. 2,200 of 2,219 original manifest paths unchanged. All 220 recovered and 2,127 baseline paths present. These inventories overlap. Historical audit files unchanged. The historical 164-path exclusion manifest was already absent and cannot be recertified. No staged changes, branch or HEAD movement. The original archive hash was rechecked. No dependency refresh, production data, credential, authentication or deployment changes.

External boundaries remain unchanged. Original-password rehearsal needs an authorized isolated Firebase environment. Broker applications, credentials, licensing, provider permissions and live exchange coverage remain unverified. Physical touch, screen reader and comprehensive colour-vision checks remain external. Distributed rate enforcement and OAuth state concurrency still need the previously documented operational review. Deferred layout work is untouched. Stop here for owner direction.
