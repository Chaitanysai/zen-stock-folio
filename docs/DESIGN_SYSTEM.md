# Proposed semantic system | approval pending

Light-first design target with equal dark coverage. Existing App.tsx:34 defaults dark via next-themes class. Preserve saved choice and system preference. Use semantic aliases shared by portals, Tailwind and .zf.

Role | Light | Dark
---|---|---
canvas / surface | #F3F4F8 / #FFFFFF | #100F21 / #191638
hero / on-hero | #191638 / #FFFFFF | #191638 / #FFFFFF
ink / muted | #171923 / #475569 | #FFFFFF / #CBD5E1
action fill / text | #5341E8 / #FFFFFF | #A5B4FC / #191638
divider / control border | #E2E8F0 / #64748B | #393752 / #94A3B8
focus / selected fill | #5341E8 / #EEEDFF | #A5B4FC / #302B57
gain ink / fill | #047857 / #ECFDF5 | #6EE7B7 / #123635
loss ink / fill | #BE123C / #FFF1F2 | #FDA4AF / #411C36
warning ink / fill | #92400E / #FFFBEB | #FCD34D / #392E20
chart categories | #5341E8 #047857 #92400E #BE123C | #A5B4FC #6EE7B7 #FCD34D #FDA4AF

Calculated sRGB contrast against white for initial gain #10B981, loss #EF476F and warning #FBB522 was 2.54, 3.62 and 1.79 to one. Keep those accents decorative. Replacement inks score 5.48, 6.29 and 7.09. Action scores 6.38. Dark gain, loss, warning and focus on #191638 score 11.36, 9.15, 12.00 and 8.68. Validate every actual composite, hover, tinted fill and chart adjacency before release. Target 4.5 for normal text and 3 for large text and meaningful graphics. Use signs, labels, patterns and separators.

## Sizing and interaction

Local system sans with system monospace fallback and tabular lining numerals. No CDN. Bundle fonts only after rights review, with swap and matched fallback metrics. Hero 36/44 weight 700 (28/36 mobile), page 24/32 650, section 18/24 600, body and table 14/20 400-500, label 12/16 500, mobile fields 16/24. Right-align amounts and keep currency and sign together.

Use 4px increments, 8px base, gaps 8/16/24, cards 24 padding desktop and 16 compact. Radii 8 controls, 16 cards, 20 hero. Flat bordered cards and opaque overlays with 0 8px 24px at 12% black. Desktop >=1200 sidebar 240, utility bar 64. Tablet 768-1199 rail 72 with labelled drawer and 56 bar. Below 768 use modal navigation, single column, safe-area padding and 56 bar. Below 480 stack form controls. Test 320, 390, 768, 1024, 1200, 1440 and 200% zoom.

Minimum 44x44 touch area. Visible 2px focus outline with 2px contrasting separation. Disabled controls retain labels and explain why. Reserve skeleton dimensions, expose busy state, give empty states one useful action and errors a retry with last update. Keep financial values immediate. Use FINANCIAL_PRESENTATION_AUDIT for availability and precision. Chart tooltips must fit the viewport, support keyboard and tap, give period, unit, value and as-of. Provide a table equivalent.

## Migration

Snapshot both themes first. Map global HSL in src/index.css and scoped src/styles/dashboard.css to shared semantic primitives while preserving existing variable formats. Bridge Tailwind utilities and portalled content at the root. Replace inline colors and component CSS one family at a time after parity checks. Audit landing.css separately. Keep old sheets until computed-style, keyboard and screenshot checks pass. Revert aliases per family on drift.

## Mandatory Anti-AI-Slop Design Standard | 19 December 2026

Professional craftsmanship, original brand expression, intentional composition and financial usability are independent acceptance gates. Preserve the approved composition while refining details. Every element must serve information, function, hierarchy or the existing brand. Reject gratuitous gradients, badges, repetitive cards, unnecessary icons, artificial charts, generic type treatments, empty space without purpose, decorative motion and superficial polish. Use the prior Unslop critique and Emil interaction principles without installing or executing skills. Record evidence, exceptions and disposition under "Anti-AI-Slop Quality Assessment" in every subsequent visual implementation report. A high score cannot override this gate. This adds no implementation scope.
