## Context
Base 77637f4 includes remote main e290c9a and seven UI commits. Leave divergent sync history and the prior enterprise proposal intact.

## Goals / Non-Goals
Apply plan section 8 to the foundation. Preserve routes, financial formatting, saved accents and keyboard behavior. Exclude page redesign and trade flow changes.

## Decisions
Use src/index.css as source for HSL channels consumed by Tailwind, charts and portals. Map Alabaster Paper and Obsidian Terminal to surface roles. Separate burnished gold branding from user accents and signed gain/loss colors. Measure text and control contrast on composited surfaces.
Retain scoped .zf, .zl and F&O aliases until consumers migrate. Prefer existing button, card, badge and input variants, CSS grid and targeted transitions. Keep first paint aligned with theme changes.
Use fixed local data and settled fonts for visual comparison. Avoid live portfolio screenshots.

## Risks / Trade-offs
Scoped overrides may mask tokens. Check computed styles and portal states in each theme. Compare to untouched captures and revert individual edits if regressions appear.
