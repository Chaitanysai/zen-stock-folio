## Why
The Phase 1 screenshots show a low headline, a detached sample card and a visually isolated daily P&L tile. The current browser checks suppress motion.

## What Changes
- Fit the existing hero copy and illustrative chart into a compact two-column composition. Anchor the sample card to the plot and stack it below the copy on narrow screens.
- Sequence copy, CTAs, line, points and card. Keep content readable without animation.
- Refine existing dashboard navigation, toolbar, KPI hierarchy, overview sections and empty states in both themes.
- Extend local QA to verify motion separately from repeatable stills.

## Capabilities
### New Capabilities
- `ledger-presentation`: Responsive presentation and motion for the public hero and dashboard overview.

### Modified Capabilities
None.

## Impact
Landing, HeroScene, dashboard presentation, scoped styles and local visual tests. Preserve Phase 1, routes, controls, data, security, configuration and dependencies.
