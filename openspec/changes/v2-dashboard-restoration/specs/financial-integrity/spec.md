## ADDED Requirements

### Requirement: Lot reconciliation and provenance integrity
The system SHALL reconcile equity lots without mutating stored records, preserving fill identity, snapshot lifecycle state, and explicit uncertainty for missing market prices, acquisition dates, and acquisition costs.

#### Scenario: Duplicate and closed-copy reconciliation
- **WHEN** stored rows contain an exact normalized duplicate (case, whitespace, or `.NS`/`.BO` variation) or an open lot matching a closed copy of the same buy
- **THEN** the duplicate is counted once and the superseded open copy is excluded from active totals, while both remain visible in Holdings with exclusion reasons.

#### Scenario: Distinct trade IDs with identical economics
- **WHEN** an imported statement supplies two rows with identical economics and distinct `tradeId` values
- **THEN** both rows are accepted and counted separately, an exact replay is skipped, and changed economics reusing an existing `tradeId` are surfaced as a conflicting revision.

#### Scenario: Partial sales and unlinked overlap
- **WHEN** a closed slice carries a `parentLotId` matching an open lot's `lotId`
- **THEN** remaining active quantity is reduced by the linked closed quantity; unlinked open and closed rows sharing date, price, ticker, and source with differing quantities are flagged as ambiguous overlap without blind subtraction.

#### Scenario: Missing broker snapshot fields
- **WHEN** a complete broker holdings snapshot omits a previously active holding or supplies no market price, acquisition date, or confirmed cost basis
- **THEN** the omitted holding is flagged `missing_from_snapshot` and excluded from active totals without fabricating a sale, missing marks stay unpriced, missing acquisition dates stay empty, and unconfirmed zero cost stays unknown across Dashboard, History, and Exports.

#### Scenario: Reconciled and raw exports
- **WHEN** the user exports portfolio CSV or XLSX
- **THEN** the default reconciled ledger matches counted Dashboard and Holdings totals and includes provenance columns, while raw stored records remain separately selectable and explicitly labelled with exclusion reasons.

### Requirement: Same-day F&O exit coverage disclosure
The system SHALL disclose unscoreable same-day F&O exits inside Today's P&L coverage.

#### Scenario: Unknown-direction exit today
- **WHEN** a closed F&O contract exits today with an unknown direction alongside a scoreable move
- **THEN** Today's P&L marks coverage as partial and lists the excluded F&O exit reason.
