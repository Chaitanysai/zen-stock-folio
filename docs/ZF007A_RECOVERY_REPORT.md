# ZF-007A.2 | Controlled recovery

19 December 2026 · ZenFolio V2 · Owner review pending

## Recommendation

Retain the corrected Phase A foundations for independent visual review. Withhold acceptance until the exceptions in ZF007A_VERIFICATION_REPORT.md are reviewed. No authorization for B, C, dashboard reconstruction, production work or Git checkpoints. The active OpenSpec change is zf005-design-governance. All 12 binding decisions in DECISIONS.md remain in effect.

## Preservation and provenance | PASS

The standalone repository at E:\Projects\Zen-Stock-Folio\ZenFolio-V2 is on v2-baseline, documentation HEAD 0c2ca51e8346ef6c0a7b819de8ac1559b390c412, immediate parent 7b0cf2b3b4b784f3283460c0820051475594c958. No remotes or staged files. The 19 modified files (+340/−568), 50 PNGs and local/theme-check.mjs matched the A.1 inventory byte for byte by SHA-256. The recovered work is consistent with interrupted Phase A implementation. Exact authorship remains unknown. Earlier logs cannot certify the recovered or corrected tree.

The ignored snapshot is E:\Projects\Zen-Stock-Folio\ZenFolio-V2\.zf\recovery\zf007a2-pre-correction. Its manifest.json SHA-256 is dd37741d37053de421d1c64bb9a46046c0235b00a20a761e214f5f7c028e33a9. It holds 84 verified original files, tracked.patch with full binary-capable Git diff, identity.txt and RESTORE.md. Includes reviewed b7/run7 scripts, before/after and final logs, review7 image and six additional pre-edit targets. The additional seed helper was preserved separately at .zf/recovery/seed-pre-a2.mjs, SHA-256 dbd3a5671406715e11db0ed289957321513e4ff045a579f4e63fe27a14ec914f. No historical automation was executed.

## File decisions relative to the recovered working tree

| V2-relative file | Action and remaining risk |
|---|---|
| index.html | Retain removed font preconnects. |
| src/App.tsx | Retain light default and system support. |
| src/main.tsx | Resolve valid modern preference first, otherwise a valid legacy 1/0, otherwise light. Remove invalid modern values. Set the initial class before mounting. Index retires the legacy key. Denied storage falls back to light. |
| src/components/ThemeToggle.tsx | Keep resolved-theme switching. Expose destination in accessible name. |
| src/pages/Login.tsx | Replace image-dependent moving plate with solid bg-primary and text-primary-foreground on the pressed button. Minimum height 44px. Leave auth callbacks and existing mode-switch timing intact. |
| src/index.css | Keep root HSL channels, portal inheritance and tabular type. Remove unused gradient slots. Add small radius and theme-specific hero contour. Map chart slots 1–4 to the approved action, gain, warning and loss order. |
| src/styles/dashboard.css | Use complete action colors, dark hero edge and shared focus ring. Remove substring rules that also matched focus-visible:outline-none and conditional bg-primary classes. Retain table compatibility rules. |
| src/pages/Index.tsx | Source sector colors from the same chart slots. Keep weights, counts, grouping, chart populations, market and navigation behavior. Existing text status remains visible when the spinner stops. |
| src/components/HealthPanel.tsx | Replace invalid bare accent channels with hsl(var(--primary)). Inherited tx-600 fallback remains. |
| src/components/MarketCandlestick.tsx | Same complete CSS color correction, no series edits. |
| src/components/ui/button.tsx | Remove decorative destructive elevation and use restrained active feedback. Standard buttons use 44px height unless explicitly overridden. |
| src/components/AddTransactionDialog.tsx | Stack mobile ticker/name, keep price and quantity paired, give date its own row and label, increase field and close targets and allow vertical scrolling. No transaction callback, validation, quantity, FX or payload change. |
| tailwind.config.ts | Ordered sm/md/lg radii 4/8/16px. Hero 20px. |
| src/components/ErrorBoundary.tsx | Retain local font. |
| src/components/FnOTable.tsx | Retain action-ink presentation only. |
| src/components/PortfolioCharts.tsx | Retain local font. |
| src/components/ui/badge.tsx | Retain static badge treatment. |
| src/components/ui/input.tsx | Retain opaque surface and visible field boundary. |
| src/components/ui/select.tsx | Retain opaque trigger. |
| src/components/ui/skeleton.tsx | Retain static placeholder. |
| src/components/ui/tabs.tsx | Retain filled active tab. |
| src/styles/landing.css | Reviewed and retained local type and removed entrance motion. Scoped decorative styles remain outside this correction. |
| local/theme-check.mjs | Expanded the preserved untracked probe into a local-only capture and measurement harness. Requires launcher-provided ephemeral fixture access. No baseline output. |
| local/services.mjs | Two-line verification-only extension to expose theme-check through the existing launcher with the same synthetic session. Avoids copying ephemeral credentials or running ignored launchers. |
| local/seed.mjs | Opt-in ZF_RECOVERY=1 reproduces the prior 14-row synthetic dense scenario, three US rows, missing price and open FUT. Normal seed remains unchanged. Risk limited to emulator fixture setup. |
| openspec/changes/zf005-design-governance/proposal.md and tasks.md | Record recovery approval, boundaries and rollback. Acceptance and archive remain pending. |
| docs/ZF007A_RECOVERY_PROGRESS.md, ZF007A_RECOVERY_REPORT.md, ZF007A_VERIFICATION_REPORT.md, ZF007A_HYDROGEN_HANDOFF.md | Journal, evidence and manual review package. New captures and measurement JSON are confined to docs/screenshots/zf007a-recovery. |

### Palette decision

The four approved colors remain first. Existing additional series require overflow slots. Reuse the recovered blue and slate as compatibility colors for positions five and six. The blue avoids repeating the warning hue at position five. These overflow colors are provisional, without owner approval for a new categorical standard. Review adjacency and labels before wider chart rollout. No financial interpretation should be inferred from category color.

## Anti-AI-Slop Quality Assessment

The fixed indigo hero, opaque surfaces, local tabular digits and direct selection fill serve a specific reading or interaction purpose. The indigo contour separates the primary value from same-color dark cards. The form gives dates space instead of squeezing three fields into a narrow row. The legacy dashboard still has compact badges, a repeated market indication and a dense holdings table. Do not expand recovery into navigation consolidation or new cards. Compare the original logo, hierarchy, focus and legibility against the six ZF-006 plates. No numerical score substitutes for visual review.

## Rollback

1. With separate rollback approval, stop only the recovery launcher. Verify snapshot manifest hash and every listed file, including the separately preserved seed. Compare the live hashes to the final inventory. Preserve any intervening changes separately and stop on drift.
2. Restore only A2-edited files from matching relative paths under the snapshot files directory, including the original untracked probe, OpenSpec files and launcher. Use the separate seed copy for local/seed.mjs. Leave all A.1 carryovers and original evidence untouched. Keep new reports and captures separate for review.
3. Verify all 70 original hashes again, 19 unstaged tracked edits and no staged edits. The patch is an alternative against the documented HEAD, never an additional step after copying. No reset, stash, branch or Git write is necessary.

## Financial release control

ZF-UX-020 (unavailable-price signals) and ZF-UX-031 (incompatible currency aggregation) remain OPEN. The existing sector denominator and missing-price behavior are unchanged. No real quotes, FX rates or market coverage were tested. The protected original and sign-off status are covered in the verification report.
