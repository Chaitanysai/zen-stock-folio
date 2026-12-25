## ADDED Requirements

### Requirement: Identity surface continuity
Both views SHALL present a single neutral row surface and preserve the sticky boundary without an independent identity tint.

#### Scenario: Table states
- **WHEN** either table is viewed at rest, hovered, focused or scrolled, or a Holdings checkbox is toggled
- **THEN** identity and neighbouring cells match in each state, column headers remain distinct, and sort, expansion, selection, row dimensions and horizontal scrolling retain their existing behaviour.

### Requirement: Keyboard focus and status
The tables SHALL use only the specified focus and status values and existing neutral tokens.

#### Scenario: Keyboard navigation
- **WHEN** a table control matches :focus-visible
- **THEN** it shows a 2px solid rgba(0, 96, 226, 0.7) outline offset 2px outside or -2px within a clipping scroller, with no persistent highlight after focus moves.

#### Scenario: Semantic status
- **WHEN** a status appears in either theme or a compact card
- **THEN** its surface and indicator use the owner's mapped colours, the label remains legible, and ordinary stock identities have no status decoration.

### Requirement: Approved Dashboard isolation
The approved Dashboard SHALL remain visually unchanged.

#### Scenario: Identical inputs
- **WHEN** both themes are rendered before and after with identical data, browser and viewport
- **THEN** Dashboard screenshots match and any difference is investigated before closure.
