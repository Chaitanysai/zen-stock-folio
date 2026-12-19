# ZenFolio V2 | ZF-006 dashboard blueprint

**Conditional design proposal for owner review.** 19 December 2026. Base v2-baseline at 7b0cf2b. No product implementation or owner approval. [Six annotated proposals](ZF006_REVIEW.html) | [Exact layout](RESPONSIVE_LAYOUT_SPEC.md) | [Engineering handoff](ZF007_HANDOFF.md)

## Design decision

Lead with what the portfolio is worth and how much of it can be priced. Then explain the difference between current value and invested cost through the open positions that produced it. Keep realised results in a separate card linked to History. A single indigo hero carries the value, return and coverage. Fine intersecting elliptical outlines at its right edge are decorative, have no axes or scale and disappear when the amount needs room. The small Z mark is a provisional brand study. Keep the existing LogoMark unless separately approved.

The two supporting cards answer different questions. Invested cost gives the basis for the open result. Realised P&L identifies the outcome of exits. Both include counts. Move daily change below the primary view unless reliable prior-close data exists. Keep win rate under Performance with its sample size. The previous sample had just one exit. A headline 100% would give that result undue prominence.

### Evidence used

Read the 14 manifest files in docs: ZF006_HANDOFF.md, UX_ISSUE_REGISTER.md, UX_ISSUE_ID_CROSSWALK.md, FINANCIAL_PRESENTATION_AUDIT.md, EXISTING_FEATURES.md, DESIGN_SYSTEM.md, COMPONENT_INVENTORY.md, COMPONENT_ADOPTION_MATRIX.md, MOTION_GUIDELINES.md, DESIGN_QUALITY_CHECKLIST.md, DESIGN_RESOURCES.md, DECISIONS.md, REDESIGN_PLAN.md and BASELINE_SCREENSHOTS_ZF005.md. Also checked ZF005_1_REPORT.md, AGENTS.md, local/fixtures.mjs and the existing pending proposal and tasks.

Inspected these existing PNGs, listed by filename stem. Emulator warnings are environmental.

Folder | Files | Consequence
---|---|---
baseline-screenshots-zf005 | sample-dashboard-1440, sample-dashboard-1024, sample-dashboard-390, sample-drawer-390 | Repeated market controls, icon-only tablet and stacked mobile KPIs motivate one utility bar, a labelled rail and two supporting metrics
baseline-screenshots-zf005 | dense-dashboard-1440, dense-portfolio-1440, dense-fno-1440, dense-charts-1440, empty-dashboard-1440 | Promote coverage warnings, preserve distinct names, handle missing premiums and avoid a gain arrow for no holdings
baseline-screenshots | dashboard-1440, dashboard-1024, dashboard-390 | Keep dual themes, bounded data panels and visible selected navigation
baseline-screenshots | portfolio-390, charts-390, watchlist-390, login-390 | Put holdings before broker setup. Use row cards, readable axes, explicit no-quote states and an accurate provider label

Original Mintora and full Hydrogen ZF-003, 004A, 004A.1 and 004B reports were unavailable. No direct fidelity comparison. From the documented hierarchy retain Mintora as intended reference, Emil and UI Motion Prompts for interaction restraint, Unslop for critique, BoardUI for chart grouping, PanelUI for mobile reach and Ruixen for compatible controls only. No external research rerun, assets copied, installs or new licensing assumptions. DESIGN_RESOURCES.md deferrals remain.

## Financial reading order and example

All six previews are proposed static compositions of the same synthetic sample. NSE closed reflects the captured state only. ZFALPHA has 10 units at INR 100 marked at 120, ZFBETA has 5 at 200 marked at 180. Open cost 2,000.00 and marked value 2,100.00 give open price P&L +100.00 and +5.00% on cost. ZFGAMMA exited two units at 100 against 80, contributing +40.00 realised only. No quote timestamp supplied. Both positions lack a sector, so the active cost example shows one complete Other ring. ZFDELTA has an unavailable mark and a stored entry range of INR 90-95. No threshold signal is justified. Market state and mark availability are independent.

### Hero and KPI contracts

Bindings below refer to src/pages/Index.tsx:570-632 and src/lib/portfolio/valuation.ts:189-321 at the incoming revision. They identify existing inputs. Proposed eligibility, breakdowns and suppressions require engineering confirmation and owner approval. Never change ledger arithmetic in a view.

Metric and source | Meaning and normal format | Missing, partial and zero | Interaction
---|---|---|---
Portfolio value / current, activeCurr and fnoActiveCurr | INR marked open positions under the existing approved valuation convention. Currency sign, grouped amount and two decimals. Neutral ink | If any required mark or FX is unknown, replace headline label with Priced subtotal and show priced / total plus exclusions. Show unavailable if no valid subset. Distinguish empty from a genuine zero | Coverage disclosure opens a breakdown by position, unit, mark type, source, timestamp and exclusion reason
Unrealised / pnl and pnlPct | Existing open price result and percentage on positive matched cost, signed cash and two decimal percent. Do not imply total FX return or annual performance | Flat result has no plus sign or arrow. Zero basis has no percentage. Hide unmatched or incomplete percentage unless an approved same-subset basis exists | Link to Open P&L and expose equity versus derivatives contributions
Invested cost / invested, activePos and fnoOpen | Open capital at existing cost convention. INR two decimals, quantity of positions below. Neutral even if positive | Zero cost can be valid. Absent basis or FX requires scoped subtotal or unavailable. Missing marks alone need not erase a known cost | Open Portfolio with active context. Retain access to open F&O via Trades
Realised P&L / totalRealised, closedPos and fnoClosed | Closed outcomes only, all time, signed INR two decimals. Label closed count using same included set | No exits shows No closed positions. Flat exits show neutral 0.00. Missing FX or fills suppress full result and list incomplete coverage | History for equity and linked F&O closed list. Confirm combined drill-down coverage before enabling
Daily change / todayPnl | Secondary only, INR two decimals with actual trading session and complete inputs | Suppress while prior comparison or required moves are absent. No substitute signed zero | Performance details, subject to supported session scope
Equity win rate / winRate | Secondary, whole percent with winners / closed equity count | No exits uses dash. Zero wins with exits is 0%. Exclude unaudited classifications | Performance or History, equity only

Use a plus and gain ink for positive returns, a minus and loss ink for negative, plain neutral zero for valid flat results. Cost and value are unsigned unless the domain explicitly allows a negative balance. Large amounts get the full row, reduced type down to 24px and a second line for the unit. Only then use an explicit compact scale with tap, focus and accessible exact value. Do not split digits or ellipsize money. Hero timestamp follows coverage, with timezone and true observation time. Different times require a range or per-row disclosure. Last refresh is a different event. Light and dark retain the indigo hero. Dark adds a visible violet contour. Empty hero says No open positions with no return chip. Keep one Add trade action. Preserve closed history.

## Chart family

Use the existing Recharts stack for summaries and lightweight-charts for real instrument candles. An equity P&L comparison replaces an unsupported portfolio history line. The preview has no verified time series. A future aggregate trend requires a separate approved historical source, interval coverage and cash-flow methodology.

- **Open P&L** compares active, priced equity rows only. Header puts title left and Amount / Return at right. Default amount in a single unit. Return is percentage on valid positive basis. Same population and consistent order while switching, with exclusions announced. Use a linear diverging axis with a distinct zero rule, 1px muted grid lines at labelled ticks, 16-22px bars, security at left and exact signed value at right. Example domain -100 to +200 has a one-third zero crossing. Use up to five rows on wide screens and three on phones, ranked by absolute amount within currency then stable listing key. Label Top N of M and provide all rows. Use alphabetical order if incomparable. No stacking gains onto losses.
- **Ticks** choose a common divisor from range and tick step. Below 1,000 use unscaled numbers. INR uses en-IN grouping, K from 1,000, L from 1,00,000 and Cr from 1,00,00,000. USD uses en-US and K/M/B. Label the unit once per axis. Test -499, -1, 0, 1, 499, 999 and thresholds on both sides. Increase precision or reduce tick count to keep unique labels. Never round a nonzero amount to signed zero. Show very small values with significant digits or a signed bound plus exact detail. Currency and minus sign precede magnitude consistently.
- **Sector allocation** uses a circle at exactly 100%, with text in the centre and a matching legend. Multiple sectors use separated arcs starting at twelve, sorted by contribution. Show up to four named groups and disclose the remainder separately from unclassified holdings. Legend includes name, absolute amount and percentage. In dense mode use the total in the centre and expand the card vertically. Provide a list equivalent, patterns or labelled keys as well as color. No ring at nonpositive denominator. Negative exposures require an approved alternative such as a signed list.
- **Denominator A, shown:** active equity cost using the existing INR view, only where FX policy permits. Exclude sold rows. Explicitly label Active cost. **B, proposed for owner choice:** active market exposure by eligible marked value, with exclusions and an explicit Priced exposure label. No substitution of cost for a missing mark. Historical deployed capital belongs in a separately defined report. No silent denominator switch.
- **Instrument detail** opens from a security and preserves market plus ticker, range and focus. Existing ranges only. Allocate 280px plot height wide, 240px compact, plus title and controls. Distinguish a missing interval from a zero price. Break gaps, label delayed sources and offer Retry retaining selection. Disabled endpoints show an unavailable explanation instead of repeated automatic attempts.
- **Input parity** hover, tap or focus opens an opaque bounded tooltip with listing, amount, currency, scope, basis, as-of and availability. Keep inside viewport, flip at edges, dismiss on Escape, tap outside or focus departure. No hover-only information. Data table opens the same selection and full values with column headers, focus return and correct reading order. Arrow keys change segment, Tab leaves group. One polite announcement per completed refresh.

## Availability contract and state catalogue

Each view receives an explicit scope, unit, coverage counts, exclusion reasons and available source metadata. Amount and status travel together. An input may have a recorded value while freshness remains unknown. No inference from the browser clock or chart geometry. See FINANCIAL_PRESENTATION_AUDIT.md for the technical trace.

State | Visible result and required behavior
---|---
Populated | Show reconciled value, cost, realised and open positions. Every preview links to the underlying screen
Empty / closed only | Neutral hero and no directional indicator. Keep realised history and creation access. Collapse empty graphics into short explanations
Initial loading | Reserve panel dimensions, static skeletons, region busy and descriptive status. No dummy totals or signals
Refresh / failure | Keep last verified data labelled with provenance, announce outcome and enable retry. Never advance quotation time on failure
Partial | Put subtotal label and coverage in hero before amounts can be mistaken for a full total. List missing positions and reasons on activation
Missing CMP or LTP | Dash plus Unavailable. Block dependent price P&L, target, stop and entry status. Recorded fills remain labelled fills. F&O entry is never a live mark
Stale / unknown freshness | Stale plus real as-of if verified. Otherwise Quote time unavailable. Suppress actionable signals pending provenance policy
Known zero | Preserve valid zero RSI, zero movement and true flat return. RSI 0 cannot be recovered from ambiguous legacy records without provenance. Do not assume an instrument allows a zero price
Estimate | Explicit Estimate with method and source. Keep out of verified totals and triggers unless separate rules are approved
Missing FX / mixed | Keep native INR and USD labels in text, speech and tooltips. Separate currency groups without an approved timestamped rate. Do not rank or add unlike units. Disclose any approved converted subtotal and excluded holdings
Single / multiple sectors | Full circle or segmented ring with labelled list. Empty denominator uses explanation. See denominator variants above
Dense / long names / large values | Bounded preview, full list link and expandable names. Use listing key, market and currency to disambiguate. Preserve precision on drill-down
Gain / loss / flat | Signed amounts and text, optional directional icon only for movement. Neutral flat state and missing state remain distinct
Broker disabled | Holdings remain primary. Compact integration status below or secondary action. Explain unavailable sync and disable connection in isolated mode
AI disabled | A short unavailable state with existing navigation. No model output, unrelated ticker recommendation or fabricated insight
Chart error | Preserve scope and height, state what failed and offer retry where possible. Data table remains reachable when usable
Drawer / account open | Opaque panels with real labels, dismissal and focus restoration. See responsive specification

## Quality review of intent

This is a design target, not an observed product score. Hydrogen's provisional 51/100 covers 17 prior screenshots. The following is an editorial estimate for the blueprint only.

Criterion | Target | Reason and residual risk
---|---|---
Hierarchy | 14/15 | One value anchor and two distinct comparison cards. Test partial copy length
Composition | 14/15 | Paired wide panels and single reading path on phone. Dense expansion remains to test
Type and spacing | 14/15 | Tabular numbers and matched rows. Verify fallback glyphs
Financial readability | 13/15 | Units and availability explicit. FX and scope require approval
Consistency | 9/10 | Shared cards, overlays and states. Other screens remain unmigrated
Navigation | 9/10 | Single action and labelled rail. History policy pending
Responsive | 9/10 | Six compositions. Keyboard and zoom still unmeasured in app
Visible accessibility | 8/10 | Text and keyboard alternatives specified. Screen reader and motion tests pending

**Design intent target 90/100.** Any financial, functional or accessibility failure overrides the number. No implemented score, external review or visual sign-off is claimed.
