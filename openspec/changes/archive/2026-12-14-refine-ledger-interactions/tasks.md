## 1. Approval and evidence
- [x] 1.1 Obtain explicit Phase 7 approval. Verify isolated branch, HEAD, existing changes and empty index. Preserve all prior work.
- [x] 1.2 Record baseline timing, theme differences, renders, shifts, JS/CSS bytes and representative recordings before edits. Use isolated offline fixtures only, blocking external requests and writes.

## 2. Implement and verify incrementally
- [x] 2.1 Consolidate scoped timing, easing, exits, bounded stagger and reduced motion. Verify shared button, tab, tooltip, dropdown, popover, dialog and sheet states without homepage regression.
- [x] 2.2 Coordinate Overview entrance, KPI and portfolio summary updates, chart reveal, empty and loading feedback. Keep final values exact and immediate.
- [x] 2.3 Refine Portfolio row hover/focus, touch, lot expansion and collapse. Verify Markets chart, tooltip, filter, allocation legend and loading transitions with dense data.
- [x] 2.4 Refine History periods, rows/cards, forms, dialogs, success and errors. Check Watchlist and Journal add/remove, filters and disclosures plus Performance metrics and empty states.
- [x] 2.5 Refine login modes, validation, account utilities, sidebar indicator, mobile navigation, search and keyboard restoration. Exercise rapid reversals and Escape.
- [x] 2.6 Refine AssistZF latest message, pending, composer, send, cards, feedback and empty thread. Preserve reading position and response speed.

## 3. Evidence and handoff
- [x] 3.1 Run focused then related component, page and navigation tests, TypeScript, changed-file ESLint and guarded build. Report exact counts and limitations. Never bypass Firebase.
- [x] 3.2 Run the full viewport/theme/motion matrix, keyboard, touch, focus, contrast, clipping, overflow, live preference changes and render/shift checks. Compare size and runtime under identical conditions.
- [x] 3.3 Create a separate local Phase 7 gallery with matched stills and replayable before/after interactions, isolated fixture labels, coverage and limitations.
- [x] 3.4 Verify scope and unstaged state, strictly validate, archive after completion and validate the resulting spec. Report all requested results. Stop for visual review without staging, committing, pushing, merging, deployment or Phase 8.
## Verification notes
Local review is ledger-qa.local/phase7-review.html. The isolated harness scripts/e2e/interactions.mjs uses --before for originals and --motion for normal motion. Run both preferences on each revision before generating the gallery with scripts/e2e/interactions-review.mjs. Preserve original captures. The comparison covers 400 stills and 32 recordings with offline fixtures. Frame sampling is browser-dependent. No live market, assistant or authentication verification.

Scoped tests passed across 36 suites (243 tests). Text clipping in the Overview sector legend was observed in the original and resolved in the revised matrix. History filter switching showed no unexpected layout shift in targeted checks. Whole-run shift totals include deliberate viewport changes and are not page-load CLS. Source gzip delta for CSS and TSX combined was +285 bytes, not a production bundle measurement. The Firebase configuration guard remains in place. No production profiling or full assistive-technology certification is claimed.
