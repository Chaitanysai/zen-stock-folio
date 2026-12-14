## Context

On 14 December 2026 the UI worktree was on feat/zenfolio-premium-ui at 77637f4. The baseline includes unstaged and untracked work. The standalone redesign plan is absent here. The audit used the active ledger-foundation spec, ledger-presentation, ledger-screens, ledger-features and the inventories in ledger-qa.local/phase3-review.html and phase4-review.html. A missing gallery entry establishes a coverage gap. Confirm visual problems in the browser before making edits.

## Goals / Non-Goals

Complete the remaining journeys without recomposing accepted screens. Preserve calculations, data filtering, dates, currencies, trade and sync workflows, file parsing, auth, Firestore, APIs, AI prompts, routing, keyboard commands and environment. The Phase 4 F&O date conversion and CSV recognition observations require separate functional assessment. No migration or production work.

## Decisions

| Priority and owner | Evidence from current source | Treatment and proof |
| --- | --- | --- |
| 1. /dashboard/history · TradeHistory.tsx | An 860px minimum table and separate mobile cards share 7 Days, 30 Days and All Time controls. | Keep count and selected period together. Align signed values and dates. Compare cards with matching rows. Distinguish no history from an empty period. Keep scrolling local. |
| 1. /dashboard/performance · TradeAnalytics.tsx | Metrics switch from two to four columns at md. Labels and notes use 11px text. | Test tablet width and long positive and negative figures. Let labels wrap without losing the associated number or explanation. |
| 1. /dashboard/sectors · SectorDiversification.tsx | A side-by-side leader summary and meter use a legend with ellipsized names. | Stack the leader when needed. Make full names accessible without hover, align percentages and values, and preserve the meter summary and empty state. |
| 2. /login, /signup and reset mode · Login.tsx | One component owns mode changes, LoginHeroVisuals, minimal festival artwork and focus on reset/back. | Preserve artwork and existing actions. Check active tab contrast, password controls, inline errors, notices, loading and keyboard focus. No new reset route. |
| 2. Unmatched public path · NotFound.tsx | Existing path and Return to home link. | Check a long path, focus and theme parity. Preserve routing and the home destination. |
| 3. dashboard/Shell.tsx and pages/Index.tsx | Mobile Sheet and desktop menu expose different actions. Display name, Where things are and Data and integrations use separate dialogs. | Verify each where available. Keep the current destination distinct, explanations readable and close actions reachable. Check focus when a menu hands off to a dialog. |
| 3. components/assistant/AssistantPanel, AssistantThread, AssistantCards and AssistantComposer | AssistZF uses a 440px desktop sheet, truncated header text and an h-8 w-8 clear control. Phase 4 exercised AIInsights separately. | Measure the actual target and review long replies. Keep the composer reachable, preserve disclosures and cards, and check Cmd/Ctrl+J independently of Cmd/Ctrl+K search. |

Reuse Alabaster Paper and Obsidian Terminal tokens, tabular amounts and semantic financial tones. Reserve gold for emphasis and focus. Scope styles to owners and their portals. Use brief optional feedback with reduced-motion parity. Avoid shared primitive changes unless regression evidence covers other consumers.

## Risks / Trade-offs

Index.tsx supplies the same INR view and conditional notice to the three reports. Compare signs, units, precision, counts and notices with identical fixtures. Never infer missing prices. Use synthetic identities, a fixed clock and isolated browser service responses. Block external requests and writes. Reset sessions between cases. Do not use real credentials, send mail, submit trades or sync accounts.

## Verification and rollback

Keep existing galleries intact. Capture original states before UI edits in new Phase 5 directories under ledger-qa.local. Pair by state, theme, fixture and viewport. Record unsupported or unavailable states. Probe 768/769px layout changes in addition to the standard matrix. Keep incremental edits unstaged so Phase 5 hunks can be reviewed independently without restoring whole files.
