# Phase 10.9A — Git History Analysis

Verified across `E:/workspace/ZenFolio-Integration.git` (bare) and `E:/Projects/Zen-Stock-Folio/app` (plus 25 linked worktrees). Zero remote fetches or ref changes performed.

## Branch & Lineage Map

- **`origin/main` (`cb07b83`)**: Merge PR #22 from `release/zenfolio-c2`. `git diff --stat d884a58 origin/main` is empty — identical tree to `d884a58`.
- **`release/zenfolio-c2` (`d884a58`)**: Current worktree (with uncommitted Phase 9/10/10.5/10.7 changes; empty Git index).
- **`integration/zenfolio-c2` (`adc0233`)**: Sibling worktree `E:/workspace/ZenFolio-V2-Integration`.
- **Pre-C2 `origin/main` (`21a9251` → `cdd1f44`, `2026-11-01` → `2026-12-19`)**:
  - `21a9251` (`2026-11-01`): Ported `feat/indmoney-sync` (`16cd88e`) — introduced `csvImport.ts`, `manual.ts`, `fifo.ts`, `syncPlan.ts`, `parseSnapshot.ts`.
  - `becc8c9` (`2026-11-02`): Introduced `statementImport.ts` (600 lines), `csv.ts`, `importTrades.ts`, statement-first `ImportTradesDialog.tsx`.
  - `8ee7c85` (`2026-11-03`): Introduced `brokerImport.ts` (138 lines), non-date statement fingerprints, `entryPrice: null`, multi-block parsing, `"Sold"` status.
  - `1c0735e` (`2026-11-03`): Introduced `positions.ts` (838 lines), `statementPnl`, `previewImportLifecycle()`, design spec `docs/superpowers/specs/2026-11-03-active-vs-historical-portfolio-design.md`.
  - `7388ae7` (`2026-11-03`): Groww `Scrip Level` deduplication when `Trade Level` covers all instruments (explains why `obsidian` worktree hashes differ from `indmoney-obsidian` / `market-calendar-repair`).
  - `cdd1f44` (`2026-12-19`): Last commit prior to C2 promotion (`PR #21`).
- **Orphan C2 Promotion (`f714ed3` → `adc0233` → `b37a98a`, `2026-12-22`)**:
  - `b37a98a` replaced `main` with orphan C2 (`f714ed3` has zero Git parents), deleting `positions.ts`, `statementImport.ts`, `brokerImport.ts`, `importTrades.ts` and reverting `sampleData.ts` / `parseSnapshot.ts`.
  - `csvImport.ts`, `manual.ts`, `fifo.ts`, and `syncPlan.ts` survived directly from `21a9251`.

## Tags & Reflog

- Tags: **none** (`git tag -l` empty).
- Reflog confirms `cdd1f44` was the immediate prior HEAD before `b37a98a` (`2026-12-22 22:56:05 +0530`), followed by `ebab2e5`, `3a07746`, `79a73b5`, `5e8c902`, `448cce8`, and `d884a58`.

## Historical Worktree Confirmation

`market-calendar-repair`, `ui-ux-refinement`, `indmoney-obsidian`, and `zenfolio-enterprise-ui-redesign` share byte-identical `positions.ts` (`155c066724f0`), `statementImport.ts` (`6473fecae911`), and `brokerImport.ts` (`c50c9fe25996`). Only `obsidian` carries an earlier pre-`7388ae7` snapshot (`c0213b815b0f`, `e698a3ad95df`, `e6ab35e5fcae`).
