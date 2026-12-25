# H04 — Dashboard geometry comparison

Read-only analysis at HEAD `d884a58729435e906b24c9399b264dc665ff2c46`.

## Approved reference

- Phase 9.2 baseline screenshot: `docs/screenshots/phase92/final/light-1440-overview.png`
- Phase 9.2 verification: `docs/screenshots/phase92/verification.json` (dashboard light sha256 `d2e96ae5…c151`)
- Baseline layout: the first coverage line sits under the top bar, then the KPI summary panel begins at roughly y=152 in the 1440×960 viewport.

## Observed (Stage 3 and independent probe)

Stage 3 `persistence-independent-verification.json` (ZICD sequence, light, 1440):

| Element | Offset |
|---|---:|
| first `.c2-coverage` | 0 |
| second `.c2-coverage` | 568 |
| `.zf-kpi-row` | 610 |
| `.c2-tiles` | 1165 |

My controlled probe (`geometry-probe.cjs`, 1440×960, light, reload between states) measured:

| State | first coverage top | second coverage top | KPI row top |
|---|---:|---:|---:|
| empty / one-clean / two-clean | 110 | absent | 152 |
| any lot-issue state (duplicate, possible-duplicate, conflicting-revision, summary-unresolved, overlap, missing-from-snapshot, corroborated-only, …) | 110 | 658 | 700 |

On a clean portfolio without issues the KPI row is at y=152, matching the approved reference. On a portfolio with at least one lot notice the second coverage line appears at y=658 and the KPI row moves to y=700 (a 548 px shift in this probe; 568/610 in Stage 3). The mechanism is identical.

## Mechanism

`src/pages/Index.tsx`:

- line 955: `<div className="c2-overview">` — a CSS grid.
- line 956: first `<p className="c2-coverage">` — auto-placed into row 1.
- line 957: `{lotNotice}` — a `<p className="c2-coverage">` rendered only when `lotIssues.length > 0` (built at lines 668-691).
- line 958: `<section className="zf-kpi-row">`.
- line 1196: `<div className="c2-overview-rail">` — the rail.

`src/styles/c2.css` lines 87-95 (`@media(min-width:1320px)`):

```css
.c2-overview { grid-template-columns: minmax(0,1fr) clamp(280px,20vw,370px); }
.c2-overview .zf-kpi-row { grid-column: 1; }
.c2-overview-rail { grid-column: 2; grid-row: 2; }
```

The rail is pinned to row 2. Auto-placement fills row 1 with the first coverage line, then places the second coverage line (the notice) into row 2 column 1 — the left half of the same row that holds the rail on the right. The rail is far taller than an 18 px notice, so row 2 becomes rail-height, leaving the left column mostly empty. The KPI row, which only sets `grid-column: 1`, is auto-placed into the next free cell, i.e. row 3, which produces the 548/568 px shift.

## Classification

- **Genuine layout defect** — yes, when a notice is present.
- **Conditional warning-placement defect** — yes, the notice's unstructured grid placement is the trigger.
- **Expected data-state difference** — the notice itself is legitimate data, but its placement breaking the summary grid is not intended.
- **Browser measurement error** — no; the numbers agree between the inspection harness and the screenshot and are reproducible.

## Secondary wording defect

`lotNotice` renders whenever `lotIssues.length > 0`, including issues whose message is not a pending review (e.g. `summary-corroborated`, `possible-duplicate`) and ends with "Review them in Holdings." even when there is nothing unresolved. Stage 3 recorded a corroborated-only state with this orphaned notice.

## Smallest correction (proposal only, not implemented)

1. Place the notice(s) in a defined grid row that spans the overview, before the rail row — e.g. wrap the two coverage lines in one element with `grid-column: 1 / -1`, or move `lotNotice` inside the row 1 cell. This restores the KPI row top to y≈152 on notice states without touching the rail, the KPI cards or the approved visual direction.
2. Tighten the notice content to pending review items only (a corroborated summary is not a pending review) and make the "Review them in Holdings" line appear only when an omitted/unresolved row exists.

No style or layout was changed in this investigation.
