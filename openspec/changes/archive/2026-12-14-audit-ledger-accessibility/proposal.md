# Phase 9 — Sovereign Ledger accessibility refinement and inclusive audit

## Why
Phases 1–8 established Sovereign Ledger across public, authentication and signed-in surfaces, yet an inclusive accessibility audit revealed concrete WCAG 2.2 AA barriers: dark-theme contrast failures on `--brand-strong`/`--on-brand` surfaces (`.zf-avatar`, `.zl-final`, `.zl-pv-chip`), missing `forced-colors` support, nested or sub-24px desktop controls (`DateField`, checkboxes, compact buttons), empty table headers, skipped chart headings, unlabelled canvas/Recharts graphics, financial polarity relying heavily on color/punctuation without semantic gain/loss announcements, and form validation errors surfaced only via ephemeral toasts without field-level association or focus movement.

## What Changes
- Fix dark-mode `--on-brand` contrast and add `@media (forced-colors: active)` high-contrast safeguards without altering Sovereign Ledger visual identity or calculations.
- Correct semantic structure, heading levels, table headers, dialog descriptions, accessible names, live announcements, and nested-button structure in `DateField`, navigation groups, and dialogs.
- Ensure charts (`MarketCandlestick`, `CloseBarCard`, `PortfolioCharts`) provide non-visual summaries/tables and financial gain/loss values carry non-color semantic polarity for screen readers.
- Associate form validation errors (`Login`, `AddTransactionDialog`, `EditTransactionDialog`, `PriceAlerts`, `BrokerFormDialog`) with fields via `aria-invalid`/`aria-describedby` and focus the first invalid field when client validation fails.
- Meet WCAG 2.5.8 (`>=24x24px` desktop) and `>=44x44px` mobile/coarse target sizes across checkboxes, compact buttons, and action controls.
- Document the audit report and verified before/after visual comparisons for accessibility changes without modifying calculations, workflows, authentication security, APIs, or Phase 1–8 work.

## Impact
New capability `ledger-accessibility`. No new npm dependencies, financial calculation changes, auth logic changes, API/Firebase/Cloudflare changes, or route changes. Preserve all Phase 1–8 changes and review galleries.
