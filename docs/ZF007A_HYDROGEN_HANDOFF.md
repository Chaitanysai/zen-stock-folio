# Independent Hydrogen visual QA | ZF-007A.2

Status PARTIAL. Review only. No editing, execution, external transfer, Git actions or phase expansion. The owner coordinates the transfer manually. No Phase A acceptance has been recorded.

Root E:\Projects\Zen-Stock-Folio\ZenFolio-V2

Use docs\DECISIONS.md (binding 12 decisions), DESIGN_QUALITY_CHECKLIST.md, DASHBOARD_BLUEPRINT.md, RESPONSIVE_LAYOUT_SPEC.md, ZF007A_RECOVERY_REPORT.md and ZF007A_VERIFICATION_REPORT.md under docs. Review the working tree against documentation HEAD 0c2ca51. Hash identifiers are in the verification report. The exact authorship of the pre-recovery edits is unknown.

## Attachments for the coordinator

1. All six PNGs under docs\zf006 (proposed compositions). Treat the existing LogoMark as binding. No Mintora fidelity claim.
2. Prior implementation images in docs\screenshots\zf007a, especially login-*-390, trade-dialog-*-390, dashboard-*-1440 and dashboard-*-320. Earlier baseline pairs are under before.
3. All 60 PNGs and results.json from docs\screenshots\zf007a-recovery\1797699783315. Use signin and signup separately. Compare 320, 390, 768, 1024, 1200 and 1440 dashboards. Include focus, account, select, validation, date, holdings, trade, zoom, dense, empty, loading and error. All are local synthetic scenarios. Keep emulator warnings visible.
4. Eight PNGs and results.json from docs\screenshots\zf007a-recovery\1797699970754 covering chart tooltip, switched open portal and 720×480 reflow. The switched filename denotes destination theme.
5. Exclude the incomplete 1797699660342 attempt from visual acceptance. Do not send ignored logs, browser data, snapshots or credentials.

## Review questions

- Are both login modes immediately identifiable using keyboard and pointer? Check 320px text fit and the bottom emulator banner independently.
- Compare the hero border, tabular financial digits, controlled emphasis, separators, menu opacity, listbox, toast and focus treatment. Inspect the mobile date row and validation toast overlap. Check number wrapping at zoom.
- Distinguish inherited shell and focus problems from introduced defects. Account Escape loses focus, several controls fall below 44px, and CSS zoom compresses the current card grid. Verify whether any issue blocks Phase A specifically.
- Assess the existing four categorical colors and provisional overflow blue/slate. Check contrast without assigning profit/loss semantics to sectors. Owner input is still needed for permanent overflow choices.
- Preserve ZF-UX-020 and ZF-UX-031 as open release blockers. Ignore missing later dashboard reconstruction, proposed URL changes and unimplemented financial policy for this foundation-only decision.

Return findings by severity and screenshot filename, with exact visual evidence, regression versus inherited classification, minimal correction scope and PASS / PARTIAL / FAIL recommendation. Include an Anti-AI-Slop Quality Assessment. Leave final acceptance and checkpoint decisions to the owner.