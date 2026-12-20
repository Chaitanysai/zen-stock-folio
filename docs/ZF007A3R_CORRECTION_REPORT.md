# ZF-007A.3R | Targeted correction report

Owner authorization covers Phase A corrections only. The full ZF-007A.3 review in the conversation is the finding source. The earlier 84/100 is historical and provisional. Owner acceptance, Git checkpoint and release remain pending.

## Implementation

- src/components/AddTransactionDialog.tsx replaces the missing-fields and invalid-trade overlays with one in-flow focusable group between heading and Market. Its accessible name and description reference the visible copy. Focus moves after render and the dialog returns to its top. The next input clears the summary. Closing clears the message while preserving existing form behavior. The success toast is unchanged. No second error toast, duplicate live region, financial or payload changes.
- src/components/ui/dialog.tsx expands the close button to 44 square, retaining the 16px icon and reserving heading space. src/components/ui/select.tsx uses 44px triggers and at least 44px options. src/components/ui/input.tsx aligns default inputs to 44px. Caller overrides and native controls remain separate.
- src/styles/dashboard.css excludes explicit text-primary-foreground from the shared panel font-weight color override. PortfolioCharts.tsx already requests the correct pair. HEAD forced white on primary buttons. Phase A removed that broad override but the more specific weight selector still defeated the utility. This explains the new light foreground error and the continuing dark error. No claim of measured HEAD contrast.
- eslint.config.js ignores only .zf/recovery/*/files/** archival copies. local/theme-check.mjs limits capture to changed states, records chart layers, measures scrollers and tests real dialog focus, geometry, input and submit reachability. Global toast position, logo, warning and semantic colors are unchanged.

## Preservation and rollback

Branch v2-baseline, HEAD 0c2ca51e8346ef6c0a7b819de8ac1559b390c412. Entry 26 modified, 147 untracked, zero staged, no remotes. Verified ded08511982c3786ec4313969de21f0a64d49d4849088b161f0895f14aef7ca5 (309 entries), all 173 final hashes and prior 84 files plus three metadata entries. New ignored snapshot .zf/recovery/zf007a3r-pre-1797700200/ includes tracked.patch and original/status inventories. manifest.json SHA-256 c8d420f56ca56c68b546ffe5a4e7cda09df4d20800e94028bb358877d30d082b and extra.json c99dd9c4c730c395d4d396bc3fcc506e1fea16ef8314aac347f2210e9aea60fd (dashboard CSS added before editing it). With separate rollback authority, stop the launcher, check HEAD, both manifest hashes and every preserved copy, compare live files with final-targets.json and stop on later drift. Copy only changed existing paths from files/ back to the identical V2 paths. Retain new reports and evidence separately. Verify original hashes and compare status.txt and tracked.patch allowing for retained evidence. Do not apply patch over copies or touch the protected original.

## Owner decision reconciliation

1. Retain approved design and refinements. Changes limited to validation, contrast and geometry.
2. Preserve light default and saved preferences. Verify via local preference probe.
3. Priced current exposure supersedes the static active-cost label. Phase C.
4. Separate incompatible currencies absent verified FX. Phase C, 031 open.
5. Priced subtotal with coverage disclosure remains Phase C.
6. Suppress stale/unavailable signals in Phase C, 020 open.
7. Separate equity and derivatives breakdowns in Phase C.
8. Navigation approved for B only.
9. Validated URL parameters and history remain B.
10. Keep existing LogoMark over conceptual marks.
11. Mintora fidelity waived. No comparison claimed.
12. A only. OpenSpec stays active. Later owner decisions supersede older pending language.

## Anti-AI-Slop Quality Assessment

The compact validation group uses existing loss color, ordinary supporting type and no decorative icon, motion or new card stack. Foreground correction leaves chart content and hierarchy intact. Close icon remains small inside a larger hit area. Preserve emulator warning and vertical scrolling. No independent score or completed-dashboard claim.

## QA finding disposition

| ZF-AQA | Evidence and provenance | Disposition, verification and impact |
|---|---|---|
|001|A2 validation PNGs cover title, close and Market at 320 and part of header at 390. Radix toast viewport fixed at top on mobile. Origin of collision unverified.|Corrected in A. One focused summary, six validation geometry and reachability checks passed. Independent visual check pending.|
|002|Selected 1 Day failed in both themes. Shared cascade regression in light, dark had prior forced white. No HEAD runtime ratio claimed.|Corrected in A. 6.38 and 8.68 after correction.|
|003|CSS zoom repeats A2 title ellipsis and isolated plus sign in both themes. No matching pre-A zoom run. No confirmed digit loss or proof of all controls reachable.|Unverified origin. Genuine browser comparison outstanding. Engineering investigation, D/E for inherited grid.|
|004|ZF-UX-017 covers menu presentation. Related keyboard follow-up under the same ID per coordinator. Escape lands on BODY in both themes as in A2.|Inherited. Phase B, deferred.|
|005|Inherited undersized close and select plus other shell targets. Mobile dialog inputs, triggers, submit and close measured 44px high. Icon stays 16px.|Shared defaults corrected. Navigation 26/36/38px exceptions reported previously remain B. Range button 28px remains D/E. Caller-specific overrides require wider review.|
|006|Holdings guidance cut through a line at 320 both themes. No overflowing auto/scroll vertical ancestor. BrokerSyncCard section uses overflow-hidden inside shrinking flex stack. Same mechanism in HEAD, A2 pixels match. No equivalent pre-A 320 holdings capture.|Reachability failure. Timing of first clipping unverified. No demonstrated Phase A regression. Wider rollout investigation.|
|007|Bright grey chart hover in prior dark tooltip. Origin unverified.|Deferred D/E. No chart reskin.|
|008|Provisional category slots and reused semantic hues in prior dense view.|Owner decision then D/E. No palette adoption.|
|009|Price lookup error wraps around ticker, reproduced in dark draft.|Inherited presentation, wider rollout.|
|010|17 diagnostic copies under the A2 snapshot, tooling artifact.|Separated. Matched 26 application diagnostics, no new identities.|
|011|ZF-UX-020 unavailable quote signals. Existing zero-like state is unsafe.|Phase C release blocker, open.|
|012|ZF-UX-031 mixed units in charts. Existing dense warning does not establish safety.|Phase C release blocker, open.|
|013|Repeated zero-like P&L axis labels in chart captures. Origin unverified.|C and D/E coordination. Deferred.|

## Enlarged layout verification

The pinned Chromium headless shell provides no browser chrome zoom menu. CSS zoom 2 on 1440 by 960 kept the desktop grid and document width 1440 in both themes. A2 shows the same issue. The separate 720 by 480 viewport invokes responsive layout and cannot prove real zoom. No substitution with device scale or pinch. For manual verification start the documented isolated launcher, seed synthetic sample, open 127.0.0.1:5197 in a clean local browser at 1440 by 960 content area and reset zoom with Ctrl+0. Use the browser menu to set 200%. Record inner width, title, complete signs, currencies, decimals, CTA and focused controls after scrolling in each theme. Repeat against a separately authorized pre-A V2 baseline, never the original. Reset zoom and stop the launcher. Keep attribution open until compared.

## Disposition

PARTIAL overall. Targeted corrections verified. Focused independent review pending. No genuine zoom comparison. No claim of full accessibility, owner acceptance or release. See companion verification report and screenshot manifest.
