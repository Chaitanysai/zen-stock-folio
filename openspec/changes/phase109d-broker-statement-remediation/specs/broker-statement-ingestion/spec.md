## ADDED Requirements

### Requirement: Deterministic input validation
The importer SHALL validate structural evidence and canonical field uniqueness before mapping either broker or template data.

#### Scenario: Misleading filename
- **WHEN** a workbook is renamed or contains only generic financial headers
- **THEN** sheet roles, sections and required field combinations determine eligibility and ambiguous input requires confirmation or an explained rejection before import

#### Scenario: Duplicate financial or identity labels
- **WHEN** normalization, punctuation or aliases map multiple labels to one financial or identity field
- **THEN** reject the ambiguous mapping with original labels while allowing harmless metadata repetition

### Requirement: Preserve broker balances
The importer SHALL distinguish reported balances from executions without inventing dates, prices, identities or lot links.

#### Scenario: Zerodha mixed aggregates
- **WHEN** the verified 41 aggregates are imported and reloaded
- **THEN** preserve 40 closed symbols and realised INR -19168.13 alongside TEMPSENS 80 and SILVERBEES 122 with cost 80219.74, market value 65076.70 and unrealised -15143.04
- **AND** retain charges 2384.1785 and other net adjustments -1113.8782 separately

#### Scenario: Groww overlapping economics
- **WHEN** independent unrealised section evidence confirms HEROMOTORS despite a matching realised date and price
- **THEN** count 144 shares once with cost 21951.36, market value 14561.28 and unrealised -7390.08, leaving any unsupported allocation unresolved

### Requirement: Account for source rows and cell types
The importer SHALL retain historical evidence, typed cell diagnostics and separate reported and computed measures.

#### Scenario: Groww control totals
- **WHEN** comparing 367 realised rows and one unrealised row to the scrip summary
- **THEN** verify 140 of 140 realised ISIN matches and document gross 17546.97, charges 12104.17 and net 5442.80 under broker definitions without adding summary rows to positions
- **AND** preserve descriptions, identifiers, dates and amounts for all 19 previously skipped records with individual supported or excluded outcomes and reasons

#### Scenario: Invalid rights valuation
- **WHEN** Scrip Level I49 for INE549A20018 contains #NUM! with zero quantity
- **THEN** retain the error metadata without creating a position, zero substitution or financial contribution and distinguish blank, text, numeric and valid or invalid cached formula cells

### Requirement: Order independent reconciliation
The system SHALL conserve quantities, preserve evidence and keep unresolved records out of confirmed totals across import orders.

#### Scenario: Conflicting executions
- **WHEN** a scoped trade identity has incompatible quantities or prices within or across imports
- **THEN** retain and quarantine all affected originals with reasons regardless of order, count identical executions once and preserve distinct fills sharing an order

#### Scenario: Break-even sale
- **WHEN** numeric realised profit rounds to zero within the documented tolerance
- **THEN** label the sale Sold and keep numeric realised and unrealised measures independent of the label

### Requirement: Consistent outputs
All financial surfaces SHALL use one reconciled result and distinguish raw source facts from confirmed, excluded and unresolved values.

#### Scenario: Export read-back
- **WHEN** reading raw and reconciled CSV and XLSX exports after reload
- **THEN** raw transactions remain traceable and reconciled original, effective, closed and unresolved quantities, costs, market values, realised and unrealised amounts and statuses agree with applicable Dashboard, Holdings and analytics measures without double counting
