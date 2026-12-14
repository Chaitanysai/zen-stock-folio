# Phase 8 evidence register

Planning review of 18 screen families plus shared surfaces. Based on existing local captures and targeted source inspection at 77637f4 with all prior work unstaged. Earlier captures establish evidence for retesting and do not certify the current build. Paths below are relative to ledger-qa.local. No 1280px files were found. Do not count missing coverage as a defect.

## Findings
P0 broken, inaccessible or misleading. P1 major visual inconsistency. P2 minor visual inconsistency. P3 cosmetic. Observed counts are 0 / 0 / 2 / 0. No fixes applied.

| ID | Evidence and impact | Acceptance |
| --- | --- | --- |
| P2-01 | [Journal at 320](../../../../ledger-qa.local/p7-after-motion/journal-light-320.jpg) and [390](../../../../ledger-qa.local/p7-after-motion/journal-light-390.jpg). TradeJournal.tsx applies truncate beside Add Notes. Aurora Infrastructure and Engineering Limited loses its suffix. The ticker remains visible. | Scope wrapping to issuer text. Keep ticker, date and note action legible and reachable for both populated and blank notes. |
| P2-02 | [Overview at 320](../../../../ledger-qa.local/p7-after-motion/overview-dark-320.jpg). CloseBarCard.tsx renders zf-closecard-name inside the Daily closes header. The same issuer is abbreviated even with an unavailable quote. Compare [History](../../../../ledger-qa.local/p7-after-motion/history-light-320.jpg) and [expanded lots](../../../../ledger-qa.local/p6-after/lots-light-390.png). | Expose the full name without hover. Keep signed price, range controls and chart area usable for available and missing quotes. |

## Screen checklist
Each row identifies reviewed evidence and the next verification. Prefix dashboard slugs with /dashboard/. All rows require fresh captures. The files are representative examples.

| Screen | Prior evidence | Retest |
| --- | --- | --- |
| / | correction/landing-light-1440.png | Hero type, sample amounts, CTA focus, gutters and footer |
| /login | p7-after-motion/access-light-320.jpg | Mode, reset, errors, notices and loading |
| /signup | p5-after/signup-light-390.png | Confirmation, keyboard and disabled submit |
| Unmatched | p5-after/missing-light-390.png | Long path and return action |
| overview and /dashboard | p7-after-motion/overview-dark-320.jpg | P2-02, KPI alignment, dense charts and sector wrap |
| portfolio | p6-after/lots-light-390.png | Lots, source chips, native values, FX notice, import and edit |
| trades | screens/fno-dark-390.png | Equity and F&O tabs, strategy, confirmation and validation |
| history | p7-after-motion/history-light-320.jpg | Periods, table/card parity, signed precision |
| journal | p7-after-motion/journal-light-320.jpg | P2-01, filter and editor |
| charts | p6-after/markets-light-390.png | Time ranges, unavailable prices, allocation and legend order |
| sectors | p5-after/sectors-light-390.png | Long leader, meter, totals and empty state |
| performance | p7-after-motion/performance-light-320.jpg | Signed metric wrapping at rail boundary |
| watchlist | p7-after-motion/watchlist-light-390.jpg | Empty state, populated actions, form and delete |
| news | features/news-dark-390.png | Filters, sentiment, unavailable feed |
| insights | features/insights-dark-390.png | Distinguish analysis from AssistZF, long replies and errors |
| alerts | features/alerts-dark-390.png | Active, triggered, create and dismiss targets |
| export | features/export-dark-390.png | Formats, button hierarchy and disabled state |
| brokers | features/brokers-dark-390.png | Setup, disconnected, sync and unlink feedback |

Shared checks include p5-after/{navigation,name,help,data,loading}-light-390.png, p7-after/dialog-dark-769.jpg and p7-after-motion/assistant-light-320.jpg. Inspect menus, search results, shortcuts, toasts, overlays, focus return, composer, pending and failed replies. At 320 the rail controls wrap to two lines. Retain that behavior unless testing establishes clipping or lost access. Offline quote failures are fixtures.

App.tsx and lib/navigation/routes.ts map /portfolio, /trades, /watchlist and /journal to matching dashboard slugs, /markets to charts and /ai to insights. Check every alias with query, fragment, reload, Back and active navigation. Count aliases separately.
## Phase 8 verification addendum

The original counts above are planning observations. Fresh captures reproduced P2-01 and P2-02 at all six widths. Two further P2 findings at 320px raised the total to four. All four were corrected. The latest local evidence is ledger-qa.local/phase8-review.html.

| Issue | Before and after files under ledger-qa.local/p8-before and p8-after | Verified outcome |
| --- | --- | --- |
| P2-01 | journal-light-320.jpg | Issuer and date use full rows below the ticker and action. |
| P2-02 | overview-dark-320.jpg | Daily closes wraps the name and reserves space for a quote. Synthetic positive quote checked separately. |
| P2-03 | journal-light-320.jpg | The search hint previously ended at “or”. The scoped compact layout puts the count below the field and exposes “notes”. |
| P2-04 | insights-light-320.jpg | Stock AI Chat subtitle previously ended mid-sentence. It can wrap without hiding the status indicator. |

The matrix covers 22 views including 18 screen families plus loading, editor, assistant and search. Six widths, two themes and two motion settings yield 528 pairs. Run scripts/e2e/consistency.mjs with --before only on an isolated original snapshot, then without it on the revision. Use --motion for each standard pass. Generate the local gallery with scripts/e2e/consistency-review.mjs. Preserve all original evidence. Recorded figures matched between paired views. Sampled text contrast and settled bounds passed on the changed screens at 320 and 1280. Mobile checks exercised Journal editing and focus restoration, all six aliases including reload and Back, and the 14-destination drawer.

Synthetic popstate navigation to login timed out during a light standard-motion transition on both revisions. Original isolated retry and revised real-link retry passed. Capture tooling now uses the real link. No routing change. 243 tests passed in 36 suites, including the 11 focused tests. TypeScript and lint passed. Existing Firebase guard blocked production build. Offline fixtures cannot establish live auth, market, integration or assistant behavior. No device or screen reader certification.
