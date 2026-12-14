# ledger-accessibility Specification

## Purpose
Ensure Zen Stock Folio meets WCAG 2.2 AA accessibility requirements for keyboard operation, screen-reader semantics, financial clarity, contrast, forced-colors mode, zoom/reflow, and reduced motion while preserving Sovereign Ledger design and financial accuracy.

## Requirements

### Requirement: Contrast and forced-colors resilience
All text, interactive controls, badges, and meaningful status indicators SHALL meet WCAG 2.2 AA contrast in both light and dark themes and remain legible under `forced-colors: active`.

#### Scenario: Dark-theme brand-strong surfaces and avatars
- **WHEN** the user views the public landing final CTA, sample dashboard preview chip, or dashboard user avatar in dark mode
- **THEN** foreground text over `--brand-strong` achieves at least 4.5:1 contrast without breaking user-selected custom accents

#### Scenario: System high-contrast mode
- **WHEN** `forced-colors: active` is active
- **THEN** focus outlines, active navigation markers, buttons, and financial status badges remain distinguishable via system color keywords and borders

### Requirement: Keyboard operation and target geometry
All interactive controls SHALL be reachable and operable via keyboard without nested interactive roles, keyboard traps, or sub-minimum target sizes.

#### Scenario: Clear a selected date
- **WHEN** a user navigates to `DateField` with a value set using only the keyboard
- **THEN** focus can reach the calendar trigger and the `"Clear date"` button independently without nested interactive buttons inside `<button>`

#### Scenario: Minimum target dimensions
- **WHEN** checkboxes, chart range switches, table sort controls, and utility links are rendered on desktop (`1440px`) or mobile/coarse pointers (`<=768px`)
- **THEN** interactive hit targets meet at least `24x24` CSS pixels on desktop and `44x44` CSS pixels on mobile/coarse pointers without distorting table density

### Requirement: Screen-reader semantics, dialogs, and charts
Data tables, heading levels, modal dialogs, dynamic announcements, and canvas/SVG visualizations SHALL expose valid accessible names, descriptions, and non-visual data representations.

#### Scenario: Inspect data tables and Markets charts
- **WHEN** a screen reader traverses holdings, strategy, watchlist tables, Markets charts, or Overview close bars
- **THEN** every table column header is non-empty, heading levels progress cleanly from `<h1>` to `<h2>` without skipping levels, and visual charts pair with accessible summaries or `sr-only` data tables

#### Scenario: Open and submit modal dialogs and auth forms
- **WHEN** a user opens `AddTransactionDialog`, `EditTransactionDialog`, `PriceAlerts`, `BrokerFormDialog`, `SymbolSearch`, or submits invalid input on `/login`
- **THEN** dialogs expose a valid title and description, validation errors set `aria-invalid` and `aria-describedby` and move focus to the first invalid control, and search result counts/status announce politely

### Requirement: Non-color financial polarity
Positive, negative, and neutral financial figures SHALL communicate direction through text or iconography rather than relying on color alone.

#### Scenario: Announce profit and loss figures
- **WHEN** profit or loss amounts, percentages, or analytics metrics are displayed in tables, assistant cards, close cards, or performance metrics
- **THEN** explicit sign/directional cues and accessible gain/loss text distinguish gains from losses independently of hue

### Requirement: Zoom, reflow, and reduced motion parity
Critical workflows SHALL remain functional and legible at 200% browser zoom, 320 CSS pixels width, and `prefers-reduced-motion: reduce`.

#### Scenario: Zoom to 200% and 320px width
- **WHEN** key screens and dialogs are inspected at `320px` and 200% zoom in light and dark themes
- **THEN** text does not clip, page-level horizontal overflow does not occur, modals stay within the viewport, and reduced-motion stops nonessential animation
