# ZenFolio interface rules

## Visual direction

ZenFolio is a portfolio workspace for investors who need to compare positions quickly and trust the figures. The language is a quiet financial terminal: flat surfaces, hairline structure, one steel-blue accent, and numbers that align column to column. Depth comes from a single border and one background step, never from shadows or blur.

## Tokens

- Light canvas: cool slate white; panels: white; inset fields: pale slate.
- Dark canvas: obsidian slate; panels: raised graphite; borders: visible cool hairlines.
- Primary accent: steel blue / indigo (`217 78% 48%` light, `217 85% 60%` dark). Used for selection, focus and primary action only.
- Warning: warm amber. It does not identify general navigation or primary actions.
- Profit and loss: semantic green and crimson, always paired with a sign, icon or label.
- Typography: Geist for interface text, Geist Mono for market values and identifiers. Financial figures use tabular numerals.
- Type scale: 11 micro (badges, table heads), 12 meta, 13 body and table cells, 14 card titles, 18 section figures, 22-26 page titles, 28-32 hero numbers. Nothing below 11px.
- Radius: 4px chips and badges, 6px controls, 8px cards and dialogs. Circles are reserved for avatars, brand marks and status dots.
- Elevation: cards, panels and tables have no shadow. Only floating layers (menus, popovers, tooltips, dialogs) carry one.
- Spacing: 4px grid. Card padding 16-18px, grid gap 14px, control height 34px (44px on coarse pointers).
- Motion: 120-260ms state feedback with `--ease-out`; no decorative movement on data cards. Honor reduced motion.

## Layout and interaction

- One flush navigation rail on the left (228px, collapsible to 60px), a compact sticky workspace bar, then the page.
- Keep section titles, amounts and identifiers left aligned; right align comparable amounts and quantities.
- At 768px and below, show Position and F&O data as stacked cards with reachable detail and row actions.
- Keep touch controls at least 44px and coarse-pointer form text at least 16px.
- Truncated names retain their full text in a title or details view. Never truncate values used for comparison.
- Empty, error and unavailable states say what is missing and what the user can do next.
- Use Lucide icons with text labels for financial states; never use emoji as interface status markers.
- Uppercase is reserved for real market codes and ticker strings, never for decorative eyebrow labels.

## Preserve

All portfolio arithmetic, provider behavior, Firebase reads and writes, API contracts, and AssistZF tools remain in their existing modules. UI changes may present those values differently but cannot change how they are produced or authorized.
