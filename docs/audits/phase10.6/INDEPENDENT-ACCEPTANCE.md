# Phase 10.6 independent acceptance audit

**FAIL — 83/100. Threshold 95. Three P1 findings remain open.** All five original Phase 10.4 examples passed in their original paths. New tests produced material errors in the portfolio CSV template and in stored transaction handling. The strict governance gate also failed. No release preparation is authorized.

[Score](acceptance-score.json) · [Reproductions and recommendations](defect-reproduction.json) · [Remaining blockers](remaining-blockers.json)

## What changes the verdict

### F106-01 · P1 · Reordering two CSV records changes confirmed value by ₹1,200

The same isolated account starts with a confirmed JPL balance of six worth ₹720. Import the two files separately into fresh copies of that account. Each contains a purchase of ten NODATE shares at ₹100 marked at ₹120 and a sale of four at ₹130. Neither row supplies a purchase date. Only row order differs.

| Actual observation | [Opening first](opening-first.csv) | [Sale first](sale-first.csv) |
|---|---|---|
| Preview | [Missing exit price, one row offered](opening-first/preview.png) | [Two rows offered](sale-first/preview.png) |
| After accepting the offered import | [Ten confirmed](opening-first/holdings.png) | [Opening needs reconciliation](sale-first/holdings.png) |
| Total open value | ₹1,920 | ₹720 |
| Contribution of the disputed opening | ₹1,200 and +₹200 unrealised | No confirmed contribution |
| Raw downloads | [CSV](opening-first/raw.csv) · [XLSX](opening-first/raw.xlsx) | [CSV](sale-first/raw.csv) · [XLSX](sale-first/raw.xlsx) |

The opening-first preview **does warn**. The error is false and the partial import can still be accepted. SheetJS omits empty fields from the first data object at [ImportTradesDialog.tsx line 82](../../../src/components/ImportTradesDialog.tsx#L82). [csvImport.ts line 103](../../../src/lib/portfolio/csvImport.ts#L103) takes headers from that object. The populated exit column in the following record is never mapped. [Four parser reproductions](template-order.json) show the same problem for sales of four and ten. Read columns independently of the first populated row. Retain exceptions and avoid certifying an opening when a related sale failed to parse.

### F106-02 · P1 · Imported blanks create false evidence of closure

[Input](template.csv) · [All positions](challenge/all.png) · [Raw export](challenge/raw.csv)

The equal-quantity NODATE purchase and sale both had empty purchase dates. Both became **24 Dec 2026**, the machine's import date. The recorded exit was **4 Jan 2026**, before that fabricated entry. All positions marked the lot Closed. The raw opening shows ten closed and zero unresolved. The [CSV adapter](../../../src/lib/portfolio/csvImport.ts#L170) passes an absent date to [manual entry defaults](../../../src/lib/portfolio/manual.ts#L55). The [exact-match condition](../../../src/lib/portfolio/positions.ts#L288) then accepts the generated dates as evidence. Preserve missing dates on import, check chronology and require genuine evidence for closure. The quantity arithmetic alone cannot detect a false relationship.

### F106-03 · P1 · Invalid transaction status becomes a purchase or a sale

The template [preview](challenge/preview.png) accepted BADSTATE with status VOID as Open. It added ₹1,200 and +₹200 unrealised. In a separate stored-data control, [BROKEN](stored.json) has a ten-share opening and a four-share record with status VOID and a valid parent. Before the template import, [Holdings](challenge/stored.png) already showed six remaining and +₹120 realised on the invalid record. [Charts](challenge/charts.png) and [downloads](challenge/reconciled.xlsx) propagated the error. The combined challenge ledger shows ₹2,640 open and +₹540 realised. These are observations of faulty calculations.

[Template status parsing](../../../src/lib/portfolio/csvImport.ts#L69) defaults unknown text to Active. [Snapshot normalization](../../../src/lib/data/parseSnapshot.ts#L11) retains unsupported status values. [Reconciliation](../../../src/lib/portfolio/positions.ts#L242) treats every non-Active status as closed. Require validated transaction states and surface unsupported records for review before allocation or valuation. The stored example was injected into a local emulator. No claim is made that a live broker emits this status.

## Independent checks of the five original findings

| Original | Result on the original example | Evidence |
|---|---|---|
| F104-01 | Zerodha RELIANCE parsed both records with blank dates. The opening was visible, excluded and under review. Neither six nor ten was confirmed. | [Parsed cases](financial-verification.json) · [Holdings](supplied/holdings.png) |
| F104-02 | Both TWIN openings remained under review, with one historical sale of ten, no assignment and no full closures. | [Second page](supplied/all2.png) · [Allocation checks](quantity-conservation.json) |
| F104-03 | JPL retained original ten, four closed and six effective. Partial inclusion, ₹720 current open value and +₹120 open P&L agreed in both modes. | [Raw](raw-export-verification.json) · [Reconciled](reconciled-export-verification.json) |
| F104-04 | Missing parent and seven/five conflicting revisions produced no confirmed remainder or realised result. Independently identified sales, replay and account, instrument and broker separation behaved as expected. | [Expanded records](supplied/expanded2.png) |
| F104-05 | The independent chart separated unknown basis, missing market price and missing FX. It also identified overlap, over-closure, missing references and conflicting sales. | [Rendered chart](independent/charts.png) · [Classification](chart-classification.json) |

A zero in **Effective Counted Quantity** denotes zero contribution. Unresolved openings have a review status, unresolved quantity and no proved closure. A genuinely closed ten-share opening has ten closed, zero unresolved and a distinct status. Summing the opening's closed quantity with the corresponding historical sale would count one event twice. Original native amounts in raw records are historical.

Zerodha missing ISIN resolved by the supported symbol lookup. A conflicting INFY symbol paired with RELIANCE's ISIN was explicitly skipped at preview. Only the valid purchase remained in that preview. This is a parse exception, not a resolved two-record allocation. Review the skipped row before accepting such a subset. Two undated purchases with distinct order or lot identities remained separate. Fully indistinguishable legacy rows still lack evidence to distinguish a replay from separate fills.

## Independent property and financial checks

[Generator](challenge.mjs) · [Input hashes and every run](independent-property-tests.json) · [Fixtures](fixtures.json) · [Calibration limitations](harness-calibration.json)

Seed **1062412** generated 329 equity scenarios with original, reversed and seeded shuffled orders, **987 executions**. Small sets can repeat a permutation. No generated cases skipped. Three separate derivative controls ran. Across 987 equity runs, no sale or opening exceeded its numeric capacity and no supersession lacked an equal quantity edge. **978 runs met their expectations and nine failed**, IDs 978–986. Invalid template direction, undated template closure and invalid stored direction each failed in three orders. F106-01 was detected separately by parsing actual sparse workbooks and uploading the two CSV files. Its browser checks are not added to 987.

The generator checks replay, incremental import, order, repeated calculation, immutability, explicit and ambiguous allocations and cumulative quantities. Exact replays can remove duplicate diagnostic rows on import, so full result equality for incremental import is only asserted when no duplicate diagnostic exists. The probe checks numerical limits on reported allocations and separately checks expected eligibility. It cannot prove arbitrary future ledgers. Calibration exposed one generated ID collision, missing template headers and a NaN-versus-null assertion. An intermediate run stopped when the blank exit columns were missing from the first in-memory object. These were corrected in the audit harness, all scenario families reran and sparse worksheet behavior was tested separately. No repository tests changed.

### Recomputed financial totals

[Underlying records](../phase10.5/browser-ledger.json) · [Independent arithmetic](financial-verification.json) · [Rendered row comparison](cross-surface-reconciliation.json)

| Eligible opening | Quantity | Value | Known priced capital | Unrealised |
|---|---:|---:|---:|---:|
| JPL | 6 | ₹720 | ₹600 | +₹120 |
| HEROMOTORS | 10 | ₹1,200 | ₹1,000 | +₹200 |
| STALE | 10 | Unpriced | Excluded | Unavailable |
| BASIS | 10 | ₹1,200 | Unknown | Unavailable |
| COST | 10 | ₹1,200 | ₹1,000 | +₹200 |
| UPDATED | 10 | ₹1,250 | ₹1,000 | +₹250 |
| Total | | **₹5,570** | **₹3,600** | **+₹770** |

Six eligible recorded exits yield ₹120 + ₹300 + ₹360 + ₹120 + ₹120 + ₹300 = **₹1,320**. Combined P&L is **₹2,090**. The period chart excludes the undated ₹120 sale and shows ₹1,200. Recorded sales are assessed independently from their ability to establish a remaining balance. The unpriced lot and unknown basis explain why subtracting priced capital from total value is not the gain.

Historical Phase 10.4 CSV and XLSX read-back reproduced ₹7,250 filtered raw versus ₹6,770 reconciled. The ₹480 difference is four excess JPL shares at ₹120. Removing the unconfirmed ten-share RELIANCE opening from ₹6,770 accounts for exactly ₹1,200. TWIN changes from closed to unresolved with no extra confirmed value. No other eligible opening disappeared in this comparison.

The [new 23-row ledger](custom.json) produced ₹2,580 value, ₹1,748 priced capital, +₹472 unrealised, +₹1,190 realised and +₹1,662 combined. JPL ₹720, BASIS ₹360, HERO ₹600 and KEPT ₹900 make up the marked total. KEPT retained its ₹72 basis after an unknown refresh. The six exits included a ₹40 loss. [Analytics](independent/analytics.png) reported five winners, one loser and 11 INR-view records versus 12 reconciled records including one US position without FX. Its native record is preserved without an INR contribution.

The [independent reader](readback.py) used Python CSV and ZIP/XML parsing, separate from SheetJS. It compared every equity cell by column in **20 fresh downloads across five sessions** plus four historical files. It also compared the derivative sheets in the challenge run. All formats agreed, including when upstream input handling was wrong. All five Holdings tables matched after reload. [Short and long futures](challenge/derivatives.png) returned gross +₹324 and −₹324, net +₹307 and −₹341. Unknown direction was unavailable with a confirmation prompt. Equity P&L charts do not score derivative contracts.

## Design, navigation and accessibility

[Browser summary](browser-verification.json) · [Full matrix](browser/runtime.json) · [Focus checks](accessibility-verification.json) · [Approved comparison](../../screenshots/phase92/final/results.json)

All 15 destinations in both themes at 1920, 1440, 1024, 768, 390 and 320 CSS pixels gave 180 visits. Chrome tab zoom at 200% produced 30 more at 720 CSS pixels and device pixel ratio 2. Keyboard search and destination heading focus succeeded throughout. No measured page/main overflow, clipping, missing design tokens or flagged small targets. Six sampled focus states had visible outlines including the scroller pseudo-elements. Reduced motion disabled the sampled refresh animation. Both themes had six distinct accents with stable profit, loss, warning and open-border colours. Three dark calendar colour-vision simulations are limited evidence.

The [Dashboard](geometry/light-1440-overview.png) and [Holdings](geometry/dark-1440-holdings.png) measured surface arrays matched Phase 9.2 in both themes at 1440. All positions had one differing card height, 749 versus 489 px, with a different row set. Top, padding, radius, border and shadow matched. No pixel identity claim. The overview preserves its dominant valuation, compact performance summaries and secondary watchlist. The table makes status, unit price and quantity independently scannable. Anti-AI-Slop passes. No redesign was performed.

## Engineering and security

[Commands, exits and warnings](engineering-verification.json) · [Integrated results](integrated.json) · [Security](security-verification.json) · [Full npm audit](npm-audit-fresh.json) · [Runtime npm audit](npm-runtime.json)

| Check | Result | Exit |
|---|---|---:|
| Application and Functions TypeScript, ESLint | All passed | 0 each |
| Integrated Vitest | 1,978 passed, 27 skipped, zero failed. 169 files passed, three skipped. | 0 |
| Rules emulator | 22/22 | 0 |
| Migration emulators | Four passed, one skipped | 0 |
| Vite configuration | 18/18 | 0 |
| Synthetic production build | Passed, no MarketCalendarQa match | 0 |
| Full / production dependency audits | Two moderate development findings / zero runtime findings. No high or critical findings. | 1 / 0 |
| Strict OpenSpec / Phase 10.5 only | Five passed and six failed / individual proposal passed | 1 / 0 |

**2,004 distinct Vitest passes, one skip** after replacing the 27 skipped emulator cases with their separate results. Focused runs and standalone probes are excluded. Warnings include 281 React act and four dialog-description messages, CLI metadata checks, emulator shutdown signals, two ignored Zod annotations, mixed chart imports and three large chunks. Browser console warnings included 45 chart-width messages and one other warning. No matrix page exceptions. Live services were deliberately unavailable and generated local 503 responses.

The installed [dependency chain](dependency-paths.log) leads through development-only typography 0.5.20 to selector parser 6.0.10. Tailwind's other paths use 6.1.6. No direct application use of the affected typography path was found. Redaction passed 100 synthetic probes with no leaked sentinel or dropped event. ZIP metadata, compression boundaries, malformed workbooks, CSV NULs including the last byte and valid Groww/Zerodha imports were exercised. Repeating the Groww and Zerodha imports added no further records. Local security checks passed. External security clearance is unverified.

### Imported-password skip

[Independent control](auth-control.json) · [Emulator setup](../../../local/test-emulators.mjs#L14) · [Test project](../../../src/lib/migration/authImport.emulator.test.ts#L38)

The runner uses demo-zenfolio-migration while the test initializes demo-zenfolio-auth. On firebase-tools 14.11.0 both account creation methods were retrievable by Admin. Under the alternate project, both client calls returned EMAIL_NOT_FOUND. Under the matching project, native account sign-in succeeded while the imported account returned INVALID_PASSWORD. The namespace mismatch explains the lookup failure and does not establish password compatibility. The installed emulator stores imported material but its local sign-in path expects its own representation. This is not evidence of a production authentication failure. The skipped original-password test remains skipped. X01 requires an authorized staging rehearsal.

## Governance, preservation and decision

[OpenSpec inventory](openspec-verification.json) · [Repository checkpoint](entry.json) · [Final comparison](repository-preservation.json) · [External verification](external-verification.json)

All six original changes lack authentic requirement deltas in the available evidence. They cover C2 integration, derivative direction and costs, Phase 6A integrity, Phase 7A remediation, design governance and responsive shell work. No waiver, archive or requirement reconstruction. The owner can supply authenticated deltas or authorize a separate retrospective review. X01 and X02 require owner action. Physical devices and screen readers (X03) and comprehensive colour-vision and high-contrast checks (X04) remain unverified.

The release worktree stayed at d884a58729435e906b24c9399b264dc665ff2c46 on release/zenfolio-c2 with an empty index. All 220 recovered and 2,127 baseline paths are present. These counts overlap. All three archives and seven Phase 10.5 changed paths were checked. The historical 164-path exclusion list was unavailable. The comparison covers Git-visible files and prior audit evidence, excluding environment and credential paths. Only the new audit directory was authorized.

## Score rationale

| Category | Points | Reason |
|---|---:|---|
| Visual design and consistency | 24/25 | Matched primary geometry and theme semantics. Full pixel equivalence unproved. |
| Functional completeness | 16/20 | All destinations worked locally. Template order, validation and review behavior failed. |
| Financial integrity | 13/20 | Original examples and capacity bounds passed. Fabricated dates and invalid statuses changed balances and results. |
| Accessibility and responsiveness | 13/15 | Matrix, keyboard and sampled motion passed. Physical and full contrast testing outstanding. |
| Engineering quality | 9/10 | Checks passed except historical strict governance. One distinct skip remains. |
| Security and release readiness | 8/10 | Local controls passed. Two development findings and external evidence gaps remain. |

Mandatory failures are financial integrity, zero unresolved P0/P1 and OpenSpec governance. Security clearance is incomplete. Repository preservation passes for the observable inventory. No score can override those gates.

## Reproduction notes

The audit was performed in the same working session as remediation. Independence here comes from fresh execution, a separate generator, manually selected arithmetic and a separate export parser. The browser transport and security regression probes reuse local 10.4/10.5 scaffolding. This is not a separate human sign-off.

Use fresh evidence paths to preserve original captures. From repository root, run the commands in engineering-verification.json. The byte-checked scratch copy was created with shadow.py and a temporary node_modules junction to installed packages. No dependencies were installed. Browser runs used browser.ps1 with the copy path and each name/probe pair below, sequentially, outside the emulator suites. A sandbox worker lost its loopback connection on the first attempt. The standard Windows temporary directory worked.

| Output | Probe |
|---|---|
| browser | check |
| geometry | geometry |
| supplied, independent, challenge | finance |
| opening-first | opening |
| sale-first | sale |

The generated inputs are retained beside the scripts. challenge.mjs runs via run.cjs and writes the fixture directory records. order.mjs repeats sparse template parsing. readback.py checks the captured files and summarize.py assembles verification evidence. checkpoint.py compares the exit state to entry.json. All tests used synthetic demo data. No live market or broker coverage is claimed.

**Stop pending owner decision.** No corrections, historical cleanup, release preparation, staging, commit, push, merge or deployment.
