# Post-launch Phase 1 review

Base `04deda0` on main matched production deployment `d811925f`. All work is on `feat/post-launch-phase-1`. No production writes, rule changes, new provider or external AI processing.

## JPL remains an open investigation

The protected Groww trade and scrip-level inputs matched their inventory hashes. They corroborate one economic event, not two sales. The trade row shows eight Jio Platforms shares (NSE, INE0BJO01010) acquired on 28 October 2026 at ₹1,391 and sold on 9 November 2026 at ₹1,410.50. Proceeds of ₹11,284 less ₹11,128 cost give ₹156 gross realised. No other matching JPL row appeared in those three sanitized inputs. The scope is those statements, not all owner activity.

The full Groww import correctly classified the exit. Snapshot serialization and parsing retained the dates, sign and quantity. Re-import added no new rows. The canonical projection counted one closed record, zero remaining units and ₹156 once. The five historical Phase 10.9H import-order scenarios in `../phase10.9h-stage2/main2-*-Reconciled.csv` agree. The new portable regression uses the documented trade facts in a minimal reconstructed sheet. A second regression runs the protected workbook fixture. No partial sale was evidenced for this lot. Existing linked partial-sale, supersession, duplicate, VOID, ambiguous record, export and parity coverage remains in place.

The reported loss reproduces arithmetically as 8 × (₹1,361.90 − ₹1,391) = −₹232.80. A matching quantity and price do not uniquely identify a stored lot. The first wrong decision **could not be reproduced**. The affected account's sanitized stored rows and matching evidence ledger were unavailable. An owner-controlled export containing JPL's source, market, dates, status, lot and parent IDs, fill and statement identities, replacement references and snapshot history would allow a comparison at import, merge, save, reload and projection. Do not infer the missing link or repair a live quantity. No financial reconciliation behavior changed.

## Market results

The original zero-of-five status is consistent with the existing closed-session gate. It does not prove a provider outage. Today now checks the exchange's full calendar at evaluation and trade time, rejects future and pre-open observations, checks the provider's change against its positive previous close within rounding tolerance and identifies explicit provider outages. The existing delayed and realtime age limits, cache exclusions, partial reporting and realised-exit rules remain.

The separate last-session figure covers equities held across both closes, grouped by NSE and US. It uses the existing one-month daily candle feed and dayPnlInr. An exact bar pair is required. Missing history, ambiguous venue, unknown entry, inconsistent prices or unavailable FX suppress unsupported values. A 30-minute post-close buffer excludes pre-settlement cache entries. Later sales are included in historical quantities. This scoped figure excludes session-day exits and derivatives. It uses reporting FX for US positions. It is not an account-wide historical return. Live price coverage for the owner's five instruments was not measured. Local browser tests disable external providers. Calendar tests include the 24 December 2026 last session on Christmas, a US half-day, an NSE special session and a missing calendar.

## Visual verification

Self-hosted Manrope Latin variable 5.3.2 from Fontsource includes tabular figures. The accompanying SIL OFL is in public/fonts. Dashboard tokens preserve the system fallback. The holdings grid uses a shared numeric rhythm, separate ticker line, consistent selection edge, focus outline and rectangular 62px rows on the review fixture. Existing compact mobile visibility remains in place. The authenticated local harness used synthetic review data, isolated Auth and Firestore emulators, and disabled external requests. The baseline loaded the four changed runtime sources from main. After the baseline captured all frames and reported no page errors, its lingering browser harness process required termination. The final capture exited normally.

| Width | Light holdings | Dark holdings | Light overview | Dark overview |
|---|---|---|---|---|
| 1440 | [Before](before/light-1440.png) · [After](after/light-1440.png) | [Before](before/dark-1440.png) · [After](after/dark-1440.png) | [Before](before/overview-light-1440.png) · [After](after/overview-light-1440.png) | [Before](before/overview-dark-1440.png) · [After](after/overview-dark-1440.png) |
| 1280 | [Before](before/light-1280.png) · [After](after/light-1280.png) | [Before](before/dark-1280.png) · [After](after/dark-1280.png) | [Before](before/overview-light-1280.png) · [After](after/overview-light-1280.png) | [Before](before/overview-dark-1280.png) · [After](after/overview-dark-1280.png) |
| 1024 | [Before](before/light-1024.png) · [After](after/light-1024.png) | [Before](before/dark-1024.png) · [After](after/dark-1024.png) | [Before](before/overview-light-1024.png) · [After](after/overview-light-1024.png) | [Before](before/overview-dark-1024.png) · [After](after/overview-dark-1024.png) |
| 390 | [Before](before/light-390.png) · [After](after/light-390.png) | [Before](before/dark-390.png) · [After](after/dark-390.png) | [Before](before/overview-light-390.png) · [After](after/overview-light-390.png) | [Before](before/overview-dark-390.png) · [After](after/overview-dark-390.png) |

## Verification

- Financial acceptance fixture passed 33/33 using protected source inputs and retained Phase 10.9H Stage 2.2 downloads for the four export checks. Those 68 CSV/XLSX artifacts were rechecked, not freshly generated.
- Firestore rules passed 30/30. Migration passed four with the existing original-password skip. Both ran on pinned demo emulators.
- Application, Functions and tooling type checks, ESLint and staging Vite build passed. Bundle inspection confirmed the staging project, no production project literal and no MarketCalendarQa chunk.
- Initial full Vitest run passed 2,151 with 35 skipped. A four-worker repeat flagged the news retry case. It passed in isolation. The final full suite passed 2,155 tests with 35 skipped across 175 passing files and three skipped files. Vite warned about chunks over 500 kB.
- Eight light/dark and viewport combinations passed the final browser checks for row radius, row overflow, viewport overflow and page errors. The screenshot index covers both dashboard and holdings.

[Exact changed paths](changed-paths.txt). See the pull request for the preview URL and signed-in verification outcome. The unresolved account discrepancy requires review. No production promotion is authorized.
