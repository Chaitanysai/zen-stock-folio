# ZenFolio interface rules

## Visual direction

ZenFolio is a portfolio workspace for investors who need to compare positions quickly and trust the figures. Use cool slate surfaces with a quiet, steel-blue accent. Reserve warm amber for warning, concentration, and incomplete-data states. Profit and loss use their semantic green and crimson tokens, with a sign, icon, or label to carry meaning alongside color.

## Tokens

- Light canvas: cool slate white; panels: white; inset fields: pale slate.
- Dark canvas: obsidian slate; panels: raised graphite; borders: visible cool hairlines.
- Primary accent: steel blue / indigo (`217 78% 48%` light, `217 85% 60%` dark).
- Warning: warm amber. It does not identify general navigation or primary actions.
- Typography: Geist for interface text and Geist Mono for aligned market values. Financial figures use tabular numerals.
- Radius: 8px controls and 10px panels. Borders define hierarchy; shadows stay subtle.
- Motion: short, purposeful state feedback with `--dur-fast` and `--ease-out`; no decorative movement on data cards. Honor reduced motion.

## Layout and interaction

- Keep section titles, amounts, and identifiers left aligned; right align comparable amounts and quantities.
- At 768px and below, show Position and F&O data as stacked cards with reachable detail and row actions.
- Keep touch controls at least 44px and coarse-pointer form text at least 16px.
- Truncated names retain their full text in a title or details view. Never truncate values used for comparison.
- Empty, error, and unavailable states say what is missing and what the user can do next.
- Use Lucide icons with text labels for financial states; never use emoji as interface status markers.

## Preserve

All portfolio arithmetic, provider behavior, Firebase reads and writes, API contracts, and AssistZF tools remain in their existing modules. UI changes may present those values differently but cannot change how they are produced or authorized.