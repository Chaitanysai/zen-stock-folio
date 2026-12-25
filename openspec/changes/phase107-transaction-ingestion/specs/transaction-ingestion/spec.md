## ADDED Requirements

### Requirement: Deterministic order-independent CSV import
The importer SHALL parse template headers from the full header row with blank cells preserved as empty strings, independently of transaction row order, and SHALL never silently accept a ticker whose related rows failed validation.

#### Scenario: Opening-first and sale-first equivalence
- **WHEN** `opening-first.csv` and `sale-first.csv` are imported into fresh accounts
- **THEN** both yield identical parsed records, validation findings, reconciliation results, open value, and realised/unrealised P&L

#### Scenario: Partial import isolation
- **WHEN** a CSV contains an invalid row for ticker A and valid rows for unrelated ticker B
- **THEN** all rows for ticker A are blocked with exact row numbers and reasons, and ticker B is importable only after explicit user confirmation

### Requirement: Unknown transaction dates and chronology integrity
Missing transaction dates SHALL remain unknown across CSV import, statement import, snapshot loading, and broker sync, separate from import/sync timestamps, and inverted chronology (`exitDate < entryDate`) SHALL never establish confirmed closure.

#### Scenario: Undated equal-quantity import
- **WHEN** equal-quantity opening and sale rows have blank purchase dates and exit date `2026-01-04`
- **THEN** both rows retain unknown purchase dates, never receive the import date, and reconcile as `ambiguous-overlap` rather than `superseded`

#### Scenario: Manual Add Trade visible default
- **WHEN** a user opens Add Trade
- **THEN** today's date MAY appear as a visible editable default, while blank imported dates remain unknown

#### Scenario: Reversed chronology
- **WHEN** a closed row or linked sale has a known exit date earlier than the known opening date
- **THEN** reconciliation classifies the relationship as `invalid-chronology` and excludes the uncertain balance from confirmed totals

### Requirement: Authoritative transaction status validation
A single shared contract SHALL classify transaction direction and lifecycle using explicit token allowlists (no substring traps) across CSV import, statement import, snapshot parsing, reconciliation, history, UI badges, analytics, and exports.

#### Scenario: Invalid CSV status
- **WHEN** a CSV row has status `VOID`, `Cancelled`, `Canceled`, `Rejected`, `Reversed`, `Pending`, `Failed`, blank, `not sold`, or `profitless`
- **THEN** the importer rejects it with a row-level error preserving the raw status and never converts it to `Active` or a closed sale

#### Scenario: Invalid stored status
- **WHEN** a stored snapshot row carries status `VOID` even with a valid `parentLotId`
- **THEN** `parseSnapshot` preserves the original row for review, `reconcileLots` flags `invalid-status` without consuming the parent or booking realised P&L, and UI/export surfaces never display it as a closed loss or historical sale
