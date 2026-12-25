# Phase 10.5 financial reconciliation

**Engineering verdict — FIXED — ENGINEERING VERIFIED for F104-01 through F104-05.** Local synthetic evidence only. Historical OpenSpec validation remains failed. Independent acceptance, release preparation and external verification remain outside this phase.

## Financial results

[Defect register](defect-register.json) · [Before](before-financial-verification.json) · [After](financial-regression.json) · [Test failures before fixes](red.log) · [Additional parent conflict](parent-red.log)

| Finding | Reproduced before | Verified correction |
|---|---|---|
| F104-01 P1 | Zerodha RELIANCE, NSE INE002A01018, missing purchase date, ten at ₹100 marked ₹120, four sold. Ten shares and ₹1,200 counted. | Two originals remain. Opening shows Needs reconciliation. Zero confirmed value, with actual remainder unknown. No inferred date or six-share assumption. |
| F104-02 P1 | Two TWIN purchases of ten, lot IDs a and b. Both were superseded by sale 18. | Two unresolved openings, no assigned quantity, one recorded sale of ten. No fabricated full closure. |
| F104-03 P2 | Original JPL quantity ten was marked Yes. Raw Yes subtotal ₹7,250 versus ₹6,770 reconciled. | Both formats report original ten, four confirmed closed, six effective, Partial, ₹720 open and +₹120 effective P&L. The ₹480 overstatement disappears. |
| F104-04 P2 | Missing parent left ten active. Conflicting seven and five under one ID left three. | Each disputed balance and the unverified sales are excluded. The extended browser ledger shows all five affected records and their explanations. |
| F104-05 P2 | A priced lot with unknown cost was attributed to missing price or rate. | One missing price and one unknown basis are identified separately. The combined chart identifies excess sales, uncertain allocation, missing references and revision conflicts. |

### Allocation and identity

[Quantity proof](quantity-conservation.json) checks **138 permutations of 15 scenarios**, including replay, immutability, allocation under both capacity bounds, active remainder and proof of every full closure. The model indexes openings before allocating sales. Exact execution replays count once. Competing candidates cannot share a confirmed sale. Invalid totals are never clamped. Valid linked slices of four and three leave three from ten. Two distinct linked sales of seven and five cause over-closure. A conflicting pair under one execution ID has no confirmed allocation or realised result.

The existing standalone sale history remains distinct from an allocation against a purchase. An independently recorded sale in a different account, broker or instrument cannot consume the other opening. Its invalid reference is disclosed. An unlinked sale with its own recorded economics can contribute to realised history without certifying an opening balance. Legacy duplicate detection still uses normalized records when stable IDs are absent. Two economically indistinguishable rows with no distinguishing evidence cannot establish separate executions. Distinct order, lot and trade identities remain available to distinguish purchases. The statement adapter already preserves the absent date and parsed both RELIANCE rows. No adapter or storage migration was needed.

### Cross-surface comparison

The [19-row original fixture](ledger.json) and [24-row extended fixture](browser-ledger.json) produce the same confirmed totals. The five extra records isolate the two F104-04 cases. [Every row and grouped position](cross-surface-reconciliation.json) is compared to the corresponding real downloads. Aggregate surfaces were checked for the figures they expose.

| Measure | Previous ledger | Corrected ledger |
|---|---:|---:|
| Open market value | ₹6,770 | ₹5,570 |
| Priced capital with known basis | ₹4,600 | ₹3,600 |
| Unrealised P&L | +₹970 | +₹770 |
| Realised, all recorded eligible exits | +₹1,320 | +₹1,320 |
| Combined P&L | +₹2,290 | +₹2,090 |

The ₹1,200 valuation reduction comes from RELIANCE. TWIN changes from closed to review without adding an unproved balance. Six openings remain, five priced. BASIS contributes ₹1,200 market value but no invented gain. STALE retains known cost and no mark. Priced capital excludes STALE and BASIS. Market value minus priced capital therefore does not equal unrealised P&L. Analytics reports 12 included records and six priced exits averaging +₹220. [Charts](chart-classification.json) report +₹1,200 across five dated exits. The additional +₹120 sale has no exit date and contributes only to the all-period result.

### Downloads and rendered evidence

[Raw verification](raw-export-verification.json) · [Reconciled verification](reconciled-export-verification.json) · [Browser checks](browser-verification.json)

SheetJS read all eight final browser downloads. Both formats matched by header and row, including blanks and ISO dates. Raw has 24 rows and reconciled has 12. Sum **Open Value INR** for Yes and Partial rows. Historical sales have zero effective open quantity. No rows carry no confirmed value. Raw invested, current/final and P&L fields describe the original record. Effective open fields and Amount Basis identify the current contribution. Closed Quantity on an opening and the corresponding sale describe the same event and must not be added together. Unresolved Quantity is the amount of the record under review, not an estimate of remaining holdings.

| Capture | Light | Dark |
|---|---|---|
| Dashboard | [Light](final-light/dashboard.png) | [Dark](final-dark/dashboard.png) |
| Holdings | [Light](final-light/holdings.png) | [Dark](final-dark/holdings.png) |
| All positions | [First](final-light/all.png) / [Second](final-light/all2.png) | [First](final-dark/all.png) / [Second](final-dark/all2.png) |
| Charts | [Light](final-light/charts.png) | [Dark](final-dark/charts.png) |
| Analytics | [Light](final-light/analytics.png) | [Dark](final-dark/analytics.png) |
| Mobile | [Light](final-light/mobile.png) | [Dark](final-dark/mobile.png) |
| Raw | [CSV](final-light/raw.csv) / [XLSX](final-light/raw.xlsx) | [CSV](final-dark/raw.csv) / [XLSX](final-dark/raw.xlsx) |
| Reconciled | [CSV](final-light/reconciled.csv) / [XLSX](final-light/reconciled.xlsx) | [CSV](final-dark/reconciled.csv) / [XLSX](final-dark/reconciled.xlsx) |

[Before views](before/views.json) reproduce the prior state. The intermediate light and dark folders document the first implementation. Final captures include page two and grouped notices. Each final theme includes desktop at 1920×1100, reload and 390×844 mobile emulation. No page overflow, browser exceptions or unexpected origins. [24 accent checks](final-accents/accents.json) at 1440×960 cover six presets on Dashboard and Holdings in both themes. Primary colours changed, semantic P&L colours, row heights and content width remained stable within each comparison. No CSS or global layout changes. Review text takes space where required. This is not a pixel-identity claim or physical device certification.

## Engineering

[Commands, exits and warnings](engineering-verification.json) · [Integrated results](integrated.json) · [Regression output](adjacent.log)

| Check | Exit | Evidence |
|---|---:|---|
| App and Functions TypeScript, ESLint | 0 each | No errors |
| Integrated Vitest | 0 | 1,978 passed, 27 skipped, 0 failed, 169 passed files and 3 skipped. 13 more passing tests than 10.4. |
| Isolated Firestore rules | 0 | 22/22 |
| Isolated migration | 0 | 4 passed, 1 skipped. Original password round-trip remains blocked by the existing emulator limitation. |
| Vite configuration | 0 | 18/18 |
| Synthetic production build | 0 | No MarketCalendarQa chunk or string in output. Never served or deployed. |
| Full / production dependency audit | 1 / 0 | Two moderate development findings involving @tailwindcss/typography and postcss-selector-parser. Zero high or critical. Zero runtime findings. |
| Strict OpenSpec | 1 | 5 passed and 6 failed including the new passing change. Individual Phase 10.5 exit 0. |

The integrated run skipped the 27 emulator tests. Separate suites passed 26 of them. This yields 2,004 distinct passing Vitest cases with one remaining skip. Never add the focused reruns to this total. The grouped warning copy changed during the integrated run. The final Index suite was rerun separately with 36/36 passing, followed by final app TypeScript, lint, build and browser checks. Existing financial and adjacent coverage passed, including HEROMOTORS, JPL, full and over-closure, trade IDs, basis preservation, missing prices, Groww, Zerodha, workbook checks and credential redaction. Synthetic F&O long and short gross results were +₹500 and −₹500, net +₹485 and −₹515. Unknown direction returned unavailable. The equity chart does not derive option direction.

Vitest emitted 281 act warnings and four dialog-description warnings, matching the previous audit. Emulator CLI update checks and migration metadata lookup were unavailable. Rules denials and SIGINT shutdown messages appear in the raw logs. The browser harness enforces loopback and disables live requests, so 401/503 guards are expected. The build warns about mixed lightweight-charts imports and three chunks over 500 kB. Registry access succeeded on retry after sandbox DNS failure. No warnings were suppressed.

## Source changes and preservation

- `src/lib/portfolio/positions.ts` validates relationships and sale revisions, scopes candidate matching, conserves allocation and preserves distinct imported sale revisions.
- `src/pages/Index.tsx` carries review issues to charts and groups repeated warning text without changing the table or grid.
- `src/components/ExportPortfolio.tsx` shares the effective projection and typed export cells between serializers.
- `src/components/dashboard/PnlCharts.tsx` classifies missing inputs and reports upstream reconciliation omissions.
- The corresponding positions, ExportPortfolio and PnlCharts test files cover allocation and identity, both real serialization paths and rendered chart explanations.

[Starting manifest](starting-state.json) · [Final path inventory and hashes](repository-preservation.json) · [Historical investigation](openspec-investigation.md) · [Remaining gates](remaining-blockers.json)

Branch release/zenfolio-c2 at d884a58729435e906b24c9399b264dc665ff2c46. Index empty. The 220 recovered and 2,127 baseline inventories overlap. All present. All earlier audit bytes and three archive digests preserved. Changes relative to the start cover seven existing source/test files and additions confined to this evidence directory and the approved prospective change. No removal, staging, commits, historical cleanup, deployment or release actions. The unavailable 164-path list was not reconstructed.

## Repeat locally

Use the repository root with the existing toolchain, cached emulator and browser binaries. Use a separate evidence copy for a rerun to retain these results. The pre-fix capture is frozen evidence. Run the following on the corrected source.

```powershell
$d = 'docs/audits/phase10.5'
node "$d/probe.mjs" *> "$d/ledger.log"
& "./$d/browser.ps1" light
& "./$d/browser.ps1" dark
& "./$d/browser.ps1" accents
node "$d/verify.mjs" *> "$d/readback.log"
```

The browser harness uses the isolated local seed, synthetic demo project and disabled external integrations. Run emulator suites separately from the browser to avoid port conflicts. The verifier checks the raw UTF-8 CSV after BOM handling and reads actual XLSX bytes. The preservation script compares to the original manifest and must run last. Historical governance decisions remain with the owner. This phase stops here pending independent review.
